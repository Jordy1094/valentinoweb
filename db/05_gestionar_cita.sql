-- Valentino · Paso 5: el paciente cambia o cancela su cita con un enlace secreto
-- Se puede correr más de una vez sin problema.
-- gestion = enlace secreto propio de cada cita (distinto del QR, que se muestra en pantalla y en fotos).
alter table public.citas add column if not exists gestion uuid not null default gen_random_uuid();
create unique index if not exists citas_gestion_uk on public.citas (gestion);
alter table public.citas add column if not exists cambios int not null default 0;

-- Ver la cita desde el enlace
drop function if exists public.mi_cita(uuid);
create or replace function public.mi_cita(p_token uuid)
returns table (codigo text, servicio_id text, servicio text, modalidad text, inicio timestamptz, fin timestamptz,
               estado text, nombre text, direccion text, qr uuid, puede_cambiar boolean, cambios int, tiene_correo boolean)
language sql stable security definer set search_path = public as $$
  select c.codigo, c.servicio_id, s.nombre, c.modalidad, c.inicio, c.fin, c.estado, split_part(c.nombre, ' ', 1), c.direccion, c.qr,
         (c.estado in ('confirmada', 'pendiente', 'aprobada') and c.inicio > now() + interval '3 hours') as puede_cambiar,
         c.cambios, (c.correo is not null)
  from public.citas c join public.servicios s on s.id = c.servicio_id
  where c.gestion = p_token;
$$;

-- Cancelar (hasta 3 horas antes)
create or replace function public.cancelar_cita(p_token uuid)
returns text language plpgsql volatile security definer set search_path = public as $$
declare c record;
begin
  select * into c from public.citas where gestion = p_token for update;
  if not found then raise exception 'No encontramos esa cita.' using errcode = 'P0001'; end if;
  if c.estado not in ('confirmada', 'pendiente', 'aprobada') then raise exception 'Esta cita ya no está activa.' using errcode = 'P0001'; end if;
  if c.inicio <= now() + interval '3 hours' then raise exception 'Faltan menos de 3 horas para tu cita: ya no se puede cancelar desde aquí.' using errcode = 'P0001'; end if;
  update public.citas set estado = 'cancelada', nota = concat_ws(' · ', nota, 'Cancelada por el paciente ' || to_char(now() at time zone 'America/Lima', 'DD/MM HH24:MI')) where id = c.id;
  return c.codigo;
end $$;

-- Cambiar día y hora (hasta 3 horas antes, máximo 2 cambios). Mismo servicio y modalidad.
create or replace function public.cambiar_cita(p_token uuid, p_fecha date, p_hora time)
returns table (codigo text, estado text, inicio timestamptz, fin timestamptz)
language plpgsql volatile security definer set search_path = public as $$
declare c record; v_min int; v_ini timestamptz; v_fin timestamptz; v_ab int; v_cie int; v_dow int; v_est text;
begin
  select * into c from public.citas where gestion = p_token for update;
  if not found then raise exception 'No encontramos esa cita.' using errcode = 'P0001'; end if;
  if c.estado not in ('confirmada', 'pendiente', 'aprobada') then raise exception 'Esta cita ya no está activa.' using errcode = 'P0001'; end if;
  if c.inicio <= now() + interval '3 hours' then raise exception 'Faltan menos de 3 horas para tu cita: ya no se puede cambiar desde aquí.' using errcode = 'P0001'; end if;
  if c.cambios >= 2 then raise exception 'Ya cambiaste esta cita 2 veces. Si necesitas otra fecha, cancélala y reserva de nuevo.' using errcode = 'P0001'; end if;

  select s.minutos into v_min from public.servicios s where s.id = c.servicio_id;
  v_ini := (p_fecha + p_hora) at time zone 'America/Lima';
  v_fin := v_ini + make_interval(mins => v_min);
  if v_ini = c.inicio then raise exception 'Elige un día u hora distinta.' using errcode = 'P0001'; end if;
  if v_ini < now() + interval '1 hour' then raise exception 'Elige una hora más adelante' using errcode = 'P0001'; end if;
  if v_ini > now() + interval '90 days' then raise exception 'Solo se puede reservar hasta 90 días antes' using errcode = 'P0001'; end if;
  if extract(minute from p_hora)::int not in (0, 30) then raise exception 'Hora no válida' using errcode = 'P0001'; end if;

  if c.modalidad = 'consultorio' then
    if exists (select 1 from public.feriados f where f.fecha = p_fecha) then raise exception 'Ese día es feriado' using errcode = 'P0001'; end if;
    v_dow := extract(isodow from p_fecha)::int;
    v_ab := 17 * 60; v_cie := case when v_dow >= 6 then 20 * 60 else 21 * 60 end;
    if extract(hour from p_hora) * 60 + extract(minute from p_hora) < v_ab
       or extract(hour from p_hora) * 60 + extract(minute from p_hora) + v_min > v_cie then
      raise exception 'Fuera del horario del consultorio' using errcode = 'P0001';
    end if;
    v_est := 'confirmada';
  else
    if extract(hour from p_hora) < 8 or extract(hour from p_hora) > 20 then raise exception 'Elige una hora entre 8 a. m. y 8 p. m.' using errcode = 'P0001'; end if;
    v_est := 'pendiente';   -- un domicilio cambiado vuelve a revisión
  end if;

  begin
    update public.citas set inicio = v_ini, fin = v_fin, estado = v_est, cambios = c.cambios + 1, avisado = null,
      nota = concat_ws(' · ', nota, 'Cambiada por el paciente (antes ' || to_char(c.inicio at time zone 'America/Lima', 'DD/MM HH24:MI') || ')')
    where id = c.id;
  exception when exclusion_violation then
    raise exception 'Ese horario se acaba de ocupar. Elige otro.' using errcode = 'P0001';
  end;
  return query select c.codigo, v_est, v_ini, v_fin;
end $$;

revoke all on function public.mi_cita(uuid) from public;
revoke all on function public.cancelar_cita(uuid) from public;
revoke all on function public.cambiar_cita(uuid, date, time) from public;
grant execute on function public.mi_cita(uuid) to anon, authenticated;
grant execute on function public.cancelar_cita(uuid) to anon, authenticated;
grant execute on function public.cambiar_cita(uuid, date, time) to anon, authenticated;

-- "¿Perdiste tu pase?" también devuelve el enlace para cambiar o cancelar
drop function if exists public.ver_pase(text, text);
create or replace function public.ver_pase(p_dni text, p_celular text)
returns table (codigo text, servicio text, modalidad text, inicio timestamptz, estado text, nombre text, qr uuid, gestion uuid)
language plpgsql volatile security definer set search_path = public as $$
declare v_n int;
begin
  if p_dni !~ '^\d{8}$' or p_celular !~ '^9\d{8}$' then raise exception 'Revisa tu DNI y tu celular' using errcode = 'P0001'; end if;
  select count(*) into v_n from public.consultas_log l where l.tipo = 'pase' and l.dni = p_dni and l.creado > now() - interval '1 hour';
  if v_n >= 8 then raise exception 'Hiciste muchos intentos. Inténtalo de nuevo en una hora.' using errcode = 'P0001'; end if;
  insert into public.consultas_log (tipo, dni) values ('pase', p_dni);
  return query
    select c.codigo, s.nombre, c.modalidad, c.inicio, c.estado, c.nombre, c.qr, c.gestion
    from public.citas c join public.pacientes p on p.id = c.paciente_id join public.servicios s on s.id = c.servicio_id
    where p.dni = p_dni and c.celular = p_celular and c.inicio > now() - interval '3 hours'
      and c.estado in ('confirmada', 'pendiente', 'aprobada')
    order by c.inicio limit 3;
  if not found then raise exception 'No encontramos citas con ese DNI y celular.' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.ver_pase(text, text) from public;
grant execute on function public.ver_pase(text, text) to anon, authenticated;

select 'Listo: paso 5 instalado' as resultado;
