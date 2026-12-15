-- Valentino · Paso 7: panel del consultorio (entrar con clave, ver la agenda, QR, llegó/atendido,
-- aprobar o rechazar domicilios, cancelar y reportar fraude)
-- Pegar completo en Supabase > SQL Editor > Run. Se puede correr más de una vez.

-- hora en que llegó y en que se atendió; nuevo estado "no_vino"
alter table public.citas add column if not exists llegada timestamptz;
alter table public.citas add column if not exists atendido_en timestamptz;
alter table public.citas drop constraint if exists citas_estado_check;
alter table public.citas add constraint citas_estado_check
  check (estado in ('confirmada', 'pendiente', 'aprobada', 'rechazada', 'cancelada', 'atendida', 'no_vino'));

-- solo el equipo puede usar estas funciones
create or replace function public.panel_exigir() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.es_equipo() then raise exception 'Tu usuario no tiene permiso para el panel' using errcode = '42501'; end if;
end $$;

-- ¿quién soy? (rol del equipo)
create or replace function public.panel_yo() returns text
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.panel_exigir();
  return (select e.rol from public.equipo e where e.user_id = auth.uid());
end $$;

-- una cita en formato para el panel
create or replace function public.panel_fila(c public.citas) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', c.id, 'codigo', c.codigo, 'servicio_id', c.servicio_id, 'servicio', s.nombre, 'area', s.area,
    'modalidad', c.modalidad, 'inicio', c.inicio, 'fin', c.fin, 'nombre', c.nombre, 'dni', p.dni,
    'dni_verificado', c.dni_verificado, 'celular', c.celular, 'correo', c.correo, 'direccion', c.direccion,
    'estado', c.estado, 'llegada', c.llegada, 'atendido_en', c.atendido_en, 'cambios', c.cambios,
    'visitas', (select count(*) from public.citas x where x.paciente_id = c.paciente_id and x.estado = 'atendida' and x.inicio < c.inicio),
    'bloqueado', exists (select 1 from public.bloqueados b where b.dni = p.dni or b.celular = c.celular))
  from public.servicios s, public.pacientes p
  where s.id = c.servicio_id and p.id = c.paciente_id;
$$;

-- agenda de un día (hora de Lima) + domicilios por aprobar
create or replace function public.panel_dia(p_fecha date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d0 timestamptz := p_fecha::timestamp at time zone 'America/Lima';
begin
  perform public.panel_exigir();
  return jsonb_build_object(
    'citas', coalesce((select jsonb_agg(public.panel_fila(c) order by c.inicio) from public.citas c
                       where c.inicio >= d0 and c.inicio < d0 + interval '1 day' and c.estado <> 'pendiente'), '[]'::jsonb),
    'pendientes', coalesce((select jsonb_agg(public.panel_fila(c) order by c.inicio) from public.citas c
                       where c.estado = 'pendiente' and c.inicio > now() - interval '1 day'), '[]'::jsonb));
end $$;

-- buscar por QR, código o DNI (citas de hoy y las que vienen)
create or replace function public.panel_buscar(p_texto text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t text := upper(regexp_replace(coalesce(p_texto, ''), '\s', '', 'g')); u uuid; d0 timestamptz;
begin
  perform public.panel_exigir();
  d0 := (now() at time zone 'America/Lima')::date::timestamp at time zone 'America/Lima';
  if t like 'VALENTINO:%' then t := substr(t, 11); end if;
  begin u := t::uuid; exception when others then u := null; end;
  return coalesce((select jsonb_agg(public.panel_fila(c) order by c.inicio) from public.citas c
    join public.pacientes p on p.id = c.paciente_id
    where c.inicio >= d0 and c.estado in ('confirmada', 'aprobada', 'pendiente', 'atendida')
      and ((u is not null and c.qr = u) or c.codigo = t or (t ~ '^\d{8}$' and p.dni = t))), '[]'::jsonb);
end $$;

-- llegó, atendido, no vino, cancelar, aprobar, rechazar
create or replace function public.panel_accion(p_id uuid, p_accion text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c public.citas;
begin
  perform public.panel_exigir();
  select * into c from public.citas where id = p_id for update;
  if c.id is null then raise exception 'No encontramos esa cita' using errcode = 'P0001'; end if;
  begin
    if p_accion = 'llego' then
      if c.estado not in ('confirmada', 'aprobada') then raise exception 'Esta cita ya no está activa' using errcode = 'P0001'; end if;
      update public.citas set llegada = coalesce(llegada, now()) where id = p_id;
    elsif p_accion = 'atendido' then
      if c.estado not in ('confirmada', 'aprobada') then raise exception 'Esta cita ya no está activa' using errcode = 'P0001'; end if;
      update public.citas set estado = 'atendida', atendido_en = now(), llegada = coalesce(llegada, now()) where id = p_id;
    elsif p_accion = 'no_vino' then
      if c.estado not in ('confirmada', 'aprobada') then raise exception 'Esta cita ya no está activa' using errcode = 'P0001'; end if;
      update public.citas set estado = 'no_vino' where id = p_id;
    elsif p_accion = 'cancelar' then
      if c.estado not in ('confirmada', 'aprobada', 'pendiente') then raise exception 'Esta cita ya no está activa' using errcode = 'P0001'; end if;
      update public.citas set estado = 'cancelada',
        nota = concat_ws(' · ', nullif(nota, ''), 'Cancelada por el consultorio ' || to_char(now() at time zone 'America/Lima', 'DD/MM HH24:MI'))
      where id = p_id;
    elsif p_accion = 'aprobar' then
      if c.estado <> 'pendiente' then raise exception 'Esta solicitud ya fue revisada' using errcode = 'P0001'; end if;
      update public.citas set estado = 'aprobada' where id = p_id;
    elsif p_accion = 'rechazar' then
      if c.estado <> 'pendiente' then raise exception 'Esta solicitud ya fue revisada' using errcode = 'P0001'; end if;
      update public.citas set estado = 'rechazada' where id = p_id;
    else
      raise exception 'Acción no válida' using errcode = 'P0001';
    end if;
  exception when exclusion_violation then
    raise exception 'A esa hora ya hay otra cita. Cambia una de las dos antes de aprobar.' using errcode = 'P0001';
  end;
  select * into c from public.citas where id = p_id;
  return public.panel_fila(c);
end $$;

-- reportar fraude o extorsión (opcional: bloquear DNI y celular, cancelar sin aviso)
create or replace function public.panel_reportar(p_id uuid, p_motivo text, p_detalle text, p_bloquear boolean, p_cancelar boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c public.citas; v_dni text;
begin
  perform public.panel_exigir();
  select * into c from public.citas where id = p_id for update;
  if c.id is null then raise exception 'No encontramos esa cita' using errcode = 'P0001'; end if;
  if length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Elige un motivo' using errcode = 'P0001'; end if;
  select dni into v_dni from public.pacientes where id = c.paciente_id;
  if coalesce(p_bloquear, false) then
    insert into public.bloqueados (dni, celular, correo, motivo, detalle, cita_codigo, reportado_por)
    values (v_dni, c.celular, c.correo, left(p_motivo, 120), left(nullif(btrim(p_detalle), ''), 2000), c.codigo, auth.uid());
  else
    -- queda registrado aunque no se bloquee (dni vacío para que no impida reservar)
    insert into public.bloqueados (dni, celular, correo, motivo, detalle, cita_codigo, reportado_por)
    values (null, null, null, left(p_motivo, 120) || ' (sin bloqueo) DNI ' || v_dni, left(nullif(btrim(p_detalle), ''), 2000), c.codigo, auth.uid());
  end if;
  if coalesce(p_cancelar, false) and c.estado in ('confirmada', 'aprobada', 'pendiente') then
    -- avisado = cancelada: así la función de correos NO le envía nada
    update public.citas set estado = 'cancelada', avisado = 'cancelada',
      nota = concat_ws(' · ', nullif(nota, ''), 'Cancelada por reporte de fraude')
    where id = p_id;
  end if;
  select * into c from public.citas where id = p_id;
  return public.panel_fila(c);
end $$;

-- permisos: solo usuarios con clave (y la función revisa que sean del equipo)
revoke all on function public.panel_exigir(), public.panel_yo(), public.panel_fila(public.citas), public.panel_dia(date),
  public.panel_buscar(text), public.panel_accion(uuid, text), public.panel_reportar(uuid, text, text, boolean, boolean) from public, anon;
grant execute on function public.panel_yo(), public.panel_dia(date), public.panel_buscar(text),
  public.panel_accion(uuid, text), public.panel_reportar(uuid, text, text, boolean, boolean) to authenticated;
grant execute on function public.panel_exigir(), public.panel_fila(public.citas), public.es_equipo() to authenticated;

select 'Listo: paso 7 instalado (panel del consultorio)' as resultado;
