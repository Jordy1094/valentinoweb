-- ============================================================
-- Valentino · Fase 1: reservas
-- Pegar completo en Supabase → SQL Editor → Run
-- ============================================================

create extension if not exists btree_gist with schema extensions;

-- ---------- servicios y tiempo que bloquean ----------
create table if not exists public.servicios (
  id       text primary key,
  nombre   text not null,
  area     text not null check (area in ('pod', 'inj')),
  minutos  int  not null check (minutos between 10 and 240),
  activo   boolean not null default true
);

insert into public.servicios (id, nombre, area, minutos) values
  ('fresado',        'Corte y fresado de uñas',                  'pod', 60),
  ('encarnada',      'Tratamiento de uña encarnada',             'pod', 60),
  ('hongos',         'Tratamiento de hongos en las uñas',        'pod', 60),
  ('engrosadas',     'Tratamiento de uñas engrosadas',           'pod', 60),
  ('callos',         'Retiro de callos y durezas',               'pod', 60),
  ('talon',          'Tratamiento de grietas en los talones',    'pod', 60),
  ('diabetico',      'Podología para pie diabético',             'pod', 60),
  ('geriatrica',     'Podología geriátrica',                     'pod', 60),
  ('pedicura',       'Pedicura clínica',                         'pod', 60),
  ('reconstruccion', 'Reconstrucción de uñas',                   'pod', 60),
  ('spa',            'Spa de pies',                              'pod', 60),
  ('reflexologia',   'Reflexología podal',                       'pod', 60),
  ('domicilio',      'Atención podológica a domicilio',          'pod', 60),
  ('im',             'Inyectables intramusculares',              'inj', 30),
  ('sc',             'Inyectables subcutáneos',                  'inj', 30),
  ('iv',             'Inyectables intravenosos o endovenosos',   'inj', 60),
  ('vitc',           'Cóctel de vitamina C',                     'inj', 60)
on conflict (id) do update set nombre = excluded.nombre, area = excluded.area, minutos = excluded.minutos;

-- ---------- feriados de Perú (no se atiende en consultorio) ----------
create table if not exists public.feriados (
  fecha  date primary key,
  nombre text not null
);

insert into public.feriados (fecha, nombre) values
  ('2026-12-08', 'Inmaculada Concepción'),
  ('2026-12-09', 'Batalla de Ayacucho'),
  ('2026-12-25', 'Navidad'),
  ('2027-01-01', 'Año Nuevo'),
  ('2027-03-25', 'Jueves Santo'),
  ('2027-03-26', 'Viernes Santo'),
  ('2027-05-01', 'Día del Trabajo'),
  ('2027-06-07', 'Batalla de Arica y Día de la Bandera'),
  ('2027-06-29', 'San Pedro y San Pablo'),
  ('2027-07-23', 'Día de la Fuerza Aérea'),
  ('2027-07-28', 'Fiestas Patrias'),
  ('2027-07-29', 'Fiestas Patrias'),
  ('2027-08-06', 'Batalla de Junín'),
  ('2027-08-30', 'Santa Rosa de Lima'),
  ('2027-10-08', 'Combate de Angamos'),
  ('2027-11-01', 'Todos los Santos'),
  ('2027-12-08', 'Inmaculada Concepción'),
  ('2027-12-09', 'Batalla de Ayacucho'),
  ('2027-12-25', 'Navidad')
on conflict (fecha) do nothing;

-- ---------- pacientes ----------
create table if not exists public.pacientes (
  id               uuid primary key default gen_random_uuid(),
  dni              text not null unique check (dni ~ '^\d{8}$'),
  nombre           text not null,
  celular          text not null,
  correo           text not null,
  consentimiento   timestamptz not null,
  creado           timestamptz not null default now()
);

-- ---------- citas ----------
create table if not exists public.citas (
  id           uuid primary key default gen_random_uuid(),
  codigo       text not null unique,
  paciente_id  uuid not null references public.pacientes (id),
  servicio_id  text not null references public.servicios (id),
  modalidad    text not null check (modalidad in ('consultorio', 'domicilio')),
  inicio       timestamptz not null,
  fin          timestamptz not null,
  -- datos de contacto tal como los escribió en esta reserva
  nombre       text not null,
  celular      text not null,
  correo       text not null,
  direccion    text,
  estado       text not null check (estado in ('confirmada', 'pendiente', 'aprobada', 'rechazada', 'cancelada', 'atendida')),
  nota         text,
  creado       timestamptz not null default now(),
  check (fin > inicio)
);

-- Nunca dos citas al mismo tiempo (la base de datos lo impide aunque dos personas reserven a la vez)
do $$ begin
  alter table public.citas add constraint citas_sin_cruce
    exclude using gist (tstzrange(inicio, fin) with &&)
    where (estado in ('confirmada', 'aprobada', 'atendida'));
exception when duplicate_object or duplicate_table then null; end $$;

create index if not exists citas_inicio on public.citas (inicio);

-- ---------- equipo del consultorio (para el panel con clave, más adelante) ----------
create table if not exists public.equipo (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  rol      text not null check (rol in ('jefe', 'podologa', 'recepcion'))
);

-- ---------- seguridad: nadie de afuera lee ni escribe tablas directo ----------
alter table public.servicios enable row level security;
alter table public.feriados  enable row level security;
alter table public.pacientes enable row level security;
alter table public.citas     enable row level security;
alter table public.equipo    enable row level security;

revoke all on public.servicios, public.feriados, public.pacientes, public.citas, public.equipo from anon, authenticated;

create or replace function public.es_equipo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.equipo where user_id = auth.uid());
$$;

-- solo el equipo (con su clave) ve y gestiona pacientes y citas
grant select, update on public.pacientes, public.citas to authenticated;
grant select on public.servicios, public.feriados, public.equipo to authenticated;
drop policy if exists equipo_ve_pacientes on public.pacientes;
create policy equipo_ve_pacientes on public.pacientes for all to authenticated using (public.es_equipo()) with check (public.es_equipo());
drop policy if exists equipo_ve_citas on public.citas;
create policy equipo_ve_citas on public.citas for all to authenticated using (public.es_equipo()) with check (public.es_equipo());
drop policy if exists equipo_lee_servicios on public.servicios;
create policy equipo_lee_servicios on public.servicios for select to authenticated using (true);
drop policy if exists equipo_lee_feriados on public.feriados;
create policy equipo_lee_feriados on public.feriados for select to authenticated using (true);
drop policy if exists equipo_se_ve on public.equipo;
create policy equipo_se_ve on public.equipo for select to authenticated using (user_id = auth.uid());

-- ============================================================
-- Lo único que la web pública puede hacer
-- ============================================================

-- 1) Ver qué horas están ocupadas (solo horas, sin nombres ni datos)
create or replace function public.horas_ocupadas(desde date, hasta date)
returns table (inicio timestamptz, fin timestamptz)
language sql stable security definer set search_path = public as $$
  select c.inicio, c.fin
  from public.citas c
  where c.estado in ('confirmada', 'aprobada', 'atendida')
    and c.inicio >= (desde::timestamp at time zone 'America/Lima')
    and c.inicio <  ((hasta + 1)::timestamp at time zone 'America/Lima')
    and hasta - desde <= 62
  order by c.inicio;
$$;

-- 2) Reservar (consultorio = se confirma al instante; domicilio = queda pendiente de aprobación)
create or replace function public.reservar(
  p_servicio text, p_modalidad text, p_fecha date, p_hora time,
  p_nombre text, p_dni text, p_celular text, p_correo text,
  p_direccion text default null, p_consentimiento boolean default false, p_entiende_domicilio boolean default false
) returns table (codigo text, estado text, inicio timestamptz, fin timestamptz)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_min int; v_ini timestamptz; v_fin timestamptz; v_ab int; v_cie int; v_dow int;
  v_pac uuid; v_cod text; v_est text; v_pend int;
  v_nom text := btrim(p_nombre); v_mail text := lower(btrim(p_correo)); v_dir text := nullif(btrim(coalesce(p_direccion, '')), '');
begin
  -- datos
  if coalesce(p_consentimiento, false) is not true then raise exception 'Falta aceptar el uso de datos' using errcode = 'P0001'; end if;
  if length(v_nom) < 3 or length(v_nom) > 80 then raise exception 'Revisa tu nombre' using errcode = 'P0001'; end if;
  if p_dni !~ '^\d{8}$' then raise exception 'El DNI debe tener 8 dígitos' using errcode = 'P0001'; end if;
  if p_celular !~ '^9\d{8}$' then raise exception 'El celular debe tener 9 dígitos' using errcode = 'P0001'; end if;
  if v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_mail) > 120 then raise exception 'Revisa tu correo' using errcode = 'P0001'; end if;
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
  on conflict (dni) do nothing;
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
    insert into public.citas (codigo, paciente_id, servicio_id, modalidad, inicio, fin, nombre, celular, correo, direccion, estado)
    values (v_cod, v_pac, p_servicio, p_modalidad, v_ini, v_fin, v_nom, p_celular, v_mail, v_dir, v_est);
  exception when exclusion_violation then
    raise exception 'Ese horario se acaba de ocupar. Elige otro.' using errcode = 'P0001';
  end;

  return query select v_cod, v_est, v_ini, v_fin;
end $$;

revoke all on function public.horas_ocupadas(date, date) from public;
revoke all on function public.reservar(text, text, date, time, text, text, text, text, text, boolean, boolean) from public;
revoke all on function public.es_equipo() from public;
grant execute on function public.horas_ocupadas(date, date) to anon, authenticated;
grant execute on function public.reservar(text, text, date, time, text, text, text, text, text, boolean, boolean) to anon, authenticated;
grant execute on function public.es_equipo() to authenticated;

select 'Listo: tablas de reservas creadas' as resultado;
