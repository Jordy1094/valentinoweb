-- Valentino · Paso 2: DNI con RENIEC, correo opcional, QR del pase, "¿Perdiste tu pase?" y bloqueos
-- Pegar completo en Supabase > SQL Editor > Run. Se puede correr más de una vez.

-- correo opcional (en consultorio)
alter table public.pacientes alter column correo drop not null;
alter table public.citas alter column correo drop not null;
-- código secreto del QR y marca de DNI comprobado
alter table public.citas add column if not exists qr uuid not null default gen_random_uuid();
alter table public.citas add column if not exists dni_verificado boolean not null default false;
create unique index if not exists citas_qr_uq on public.citas (qr);

-- nombres traídos de RENIEC (para no gastar consultas dos veces)
create table if not exists public.reniec_cache (
  dni text primary key check (dni ~ '^\d{8}$'),
  nombres text not null, ap_paterno text not null default '', ap_materno text not null default '',
  consultado timestamptz not null default now());
-- registro de consultas (para limitar abusos)
create table if not exists public.consultas_log (
  id bigint generated always as identity primary key, tipo text not null, ip text, dni text, creado timestamptz not null default now());
create index if not exists consultas_log_idx on public.consultas_log (tipo, ip, creado);
create index if not exists consultas_log_dni on public.consultas_log (tipo, dni, creado);
-- personas reportadas por fraude o extorsión
create table if not exists public.bloqueados (
  id bigint generated always as identity primary key,
  dni text, celular text, correo text, motivo text not null, detalle text,
  cita_codigo text, reportado_por uuid references auth.users(id), creado timestamptz not null default now());
create index if not exists bloqueados_dni on public.bloqueados (dni);
create index if not exists bloqueados_cel on public.bloqueados (celular);

alter table public.reniec_cache enable row level security;
alter table public.consultas_log enable row level security;
alter table public.bloqueados enable row level security;
revoke all on public.reniec_cache, public.consultas_log, public.bloqueados from anon, authenticated;
grant select, insert on public.bloqueados to authenticated;
drop policy if exists bloq_equipo_ver on public.bloqueados;
create policy bloq_equipo_ver on public.bloqueados for select to authenticated using (public.es_equipo());
drop policy if exists bloq_equipo_crear on public.bloqueados;
create policy bloq_equipo_crear on public.bloqueados for insert to authenticated with check (public.es_equipo());

-- reservar (versión 2)
drop function if exists public.reservar(text, text, date, time, text, text, text, text, text, boolean, boolean);
create or replace function public.reservar(
  p_servicio text, p_modalidad text, p_fecha date, p_hora time,
  p_nombre text, p_dni text, p_celular text, p_correo text,
  p_direccion text default null, p_consentimiento boolean default false, p_entiende_domicilio boolean default false
) returns table (codigo text, estado text, inicio timestamptz, fin timestamptz, qr uuid, dni_verificado boolean)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_min int; v_ini timestamptz; v_fin timestamptz; v_ab int; v_cie int; v_dow int;
  v_pac uuid; v_cod text; v_est text; v_pend int;
  v_qr uuid := gen_random_uuid(); v_ver boolean := false; v_rn text;
  v_nom text := btrim(p_nombre); v_mail text := nullif(lower(btrim(coalesce(p_correo, ''))), ''); v_dir text := nullif(btrim(coalesce(p_direccion, '')), '');
begin
  -- datos
  if coalesce(p_consentimiento, false) is not true then raise exception 'Falta aceptar el uso de datos' using errcode = 'P0001'; end if;
  if length(v_nom) < 3 or length(v_nom) > 80 then raise exception 'Revisa tu nombre' using errcode = 'P0001'; end if;
  if p_dni !~ '^\d{8}$' then raise exception 'El DNI debe tener 8 dígitos' using errcode = 'P0001'; end if;
  if p_celular !~ '^9\d{8}$' then raise exception 'El celular debe tener 9 dígitos' using errcode = 'P0001'; end if;
  -- correo: opcional en consultorio, obligatorio en domicilio
  if v_mail is null and p_modalidad = 'domicilio' then raise exception 'Para una visita a domicilio necesitamos tu correo' using errcode = 'P0001'; end if;
  if v_mail is not null and (v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_mail) > 120) then raise exception 'Revisa tu correo' using errcode = 'P0001'; end if;
  -- personas bloqueadas por fraude o extorsión: mensaje neutro
  if exists (select 1 from public.bloqueados b where b.dni = p_dni or b.celular = p_celular or (v_mail is not null and b.correo = v_mail)) then
    raise exception 'No hay horarios disponibles en este momento.' using errcode = 'P0001';
  end if;
  -- DNI comprobado con RENIEC: se usa el nombre oficial
  select btrim(r.nombres || ' ' || r.ap_paterno || ' ' || r.ap_materno) into v_rn from public.reniec_cache r where r.dni = p_dni;
  if v_rn is not null then v_ver := true; v_nom := initcap(lower(v_rn)); end if;
  if p_modalidad not in ('consultorio', 'domicilio') then raise exception 'Modalidad no válida' using errcode = 'P0001'; end if;

  select s.minutos into v_min from public.servicios s where s.id = p_servicio and s.activo;
  if v_min is null then raise exception 'Servicio no disponible' using errcode = 'P0001'; end if;

  v_ini := (p_fecha + p_hora) at time zone 'America/Lima';
  v_fin := v_ini + make_interval(mins => v_min);
  if v_ini < now() + interval '1 hour' then raise exception 'Elige una hora más adelante' using errcode = 'P0001'; end if;
  if v_ini > now() + interval '90 days' then raise exception 'Solo se puede reservar hasta 90 días antes' using errcode = 'P0001'; end if;
  if extract(minute from p_hora)::int not in (0, 30) then raise exception 'Hora no válida' using errcode = 'P0001'; end if;

  if p_modalidad = 'consultorio' then
    if exists (select 1 from public.feriados f where f.fecha = p_fecha) then raise exception 'Ese día es feriado' using errcode = 'P0001'; end if;
    v_dow := extract(isodow from p_fecha)::int;               -- 1 lunes … 7 domingo
    v_ab := 17 * 60; v_cie := case when v_dow >= 6 then 20 * 60 else 21 * 60 end;
    if extract(hour from p_hora) * 60 + extract(minute from p_hora) < v_ab
       or extract(hour from p_hora) * 60 + extract(minute from p_hora) + v_min > v_cie then
      raise exception 'Fuera del horario del consultorio' using errcode = 'P0001';
    end if;
    v_est := 'confirmada';
  else
    if coalesce(p_entiende_domicilio, false) is not true then raise exception 'Falta confirmar que la visita se aprueba antes' using errcode = 'P0001'; end if;
    if v_dir is null or length(v_dir) < 6 then raise exception 'Escribe tu distrito y dirección' using errcode = 'P0001'; end if;
    if extract(hour from p_hora) < 8 or extract(hour from p_hora) > 20 then raise exception 'Elige una hora entre 8 a. m. y 8 p. m.' using errcode = 'P0001'; end if;
    v_est := 'pendiente';
  end if;

  -- paciente (si ya existe por DNI no se cambian sus datos guardados)
  insert into public.pacientes (dni, nombre, celular, correo, consentimiento)
  values (p_dni, v_nom, p_celular, v_mail, now())
  on conflict (dni) do update set correo = coalesce(public.pacientes.correo, excluded.correo);
  select id into v_pac from public.pacientes where dni = p_dni;

  -- máximo 3 citas futuras activas por DNI (evita abusos)
  select count(*) into v_pend from public.citas c
  where c.paciente_id = v_pac and c.inicio > now() and c.estado in ('confirmada', 'pendiente', 'aprobada');
  if v_pend >= 3 then raise exception 'Ya tienes 3 citas por venir. Para otra, espera a la siguiente.' using errcode = 'P0001'; end if;

  v_cod := 'VAL-' || to_char(p_fecha, 'DDMM') || '-' || lpad((floor(random() * 10000))::int::text, 4, '0');
  while exists (select 1 from public.citas c where c.codigo = v_cod) loop
    v_cod := 'VAL-' || to_char(p_fecha, 'DDMM') || '-' || lpad((floor(random() * 10000))::int::text, 4, '0');
  end loop;

  begin
    insert into public.citas (codigo, paciente_id, servicio_id, modalidad, inicio, fin, nombre, celular, correo, direccion, estado, qr, dni_verificado)
    values (v_cod, v_pac, p_servicio, p_modalidad, v_ini, v_fin, v_nom, p_celular, v_mail, v_dir, v_est, v_qr, v_ver);
  exception when exclusion_violation then
    raise exception 'Ese horario se acaba de ocupar. Elige otro.' using errcode = 'P0001';
  end;

  return query select v_cod, v_est, v_ini, v_fin, v_qr, v_ver;
end $$;


revoke all on function public.reservar(text, text, date, time, text, text, text, text, text, boolean, boolean) from public;
grant execute on function public.reservar(text, text, date, time, text, text, text, text, text, boolean, boolean) to anon, authenticated;

-- ¿Perdiste tu pase? DNI + celular completo -> sus próximas citas
create or replace function public.ver_pase(p_dni text, p_celular text)
returns table (codigo text, servicio text, modalidad text, inicio timestamptz, estado text, nombre text, qr uuid)
language plpgsql volatile security definer set search_path = public as $$
declare v_n int;
begin
  if p_dni !~ '^\d{8}$' or p_celular !~ '^9\d{8}$' then raise exception 'Revisa tu DNI y tu celular' using errcode = 'P0001'; end if;
  select count(*) into v_n from public.consultas_log l where l.tipo = 'pase' and l.dni = p_dni and l.creado > now() - interval '1 hour';
  if v_n >= 8 then raise exception 'Hiciste muchos intentos. Inténtalo de nuevo en una hora.' using errcode = 'P0001'; end if;
  insert into public.consultas_log (tipo, dni) values ('pase', p_dni);
  return query
    select c.codigo, s.nombre, c.modalidad, c.inicio, c.estado, c.nombre, c.qr
    from public.citas c join public.pacientes p on p.id = c.paciente_id join public.servicios s on s.id = c.servicio_id
    where p.dni = p_dni and c.celular = p_celular and c.inicio > now() - interval '3 hours'
      and c.estado in ('confirmada', 'pendiente', 'aprobada')
    order by c.inicio limit 3;
  if not found then raise exception 'No encontramos citas con ese DNI y celular.' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.ver_pase(text, text) from public;
grant execute on function public.ver_pase(text, text) to anon, authenticated;

select 'Listo: paso 2 instalado (RENIEC, correo opcional, QR, ver pase, bloqueos)' as resultado;
