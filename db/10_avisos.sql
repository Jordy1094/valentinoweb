-- Valentino · Paso 10: avisos al celular (notificaciones del panel) y correo "te respondimos" del chat
-- Cada celular o computadora del equipo que activa los avisos queda en push_subs.
-- La función "avisos" (Edge Function) manda la notificación; estos disparadores la llaman solos.
-- Pegar completo en Supabase > SQL Editor > Run. Se puede correr más de una vez.

create extension if not exists pg_net;

-- equipos que reciben avisos
create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  nombre text not null default 'Mi celular' check (char_length(nombre) between 1 and 40),
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  tipos jsonb not null default '{"reservas":true,"domicilios":true,"chat":true,"cancelaciones":true}',
  activo boolean not null default true,
  creado timestamptz not null default now(),
  ultimo_envio timestamptz
);
-- llaves de los avisos (las crea la función la primera vez; nadie de afuera las lee)
create table if not exists public.push_vapid (
  id int primary key default 1 check (id = 1),
  publica text not null,
  privada text not null
);
-- registro para no avisar dos veces lo mismo
create table if not exists public.push_log (
  clave text primary key,
  creado timestamptz not null default now()
);
alter table public.chat_hilos add column if not exists aviso_correo_en timestamptz;

alter table public.push_subs enable row level security;
alter table public.push_vapid enable row level security;
alter table public.push_log enable row level security;
revoke all on public.push_subs, public.push_vapid, public.push_log from anon, authenticated;
grant select, insert, update, delete on public.push_subs, public.push_vapid, public.push_log to service_role;
grant select, update on public.chat_hilos to service_role;
grant select on public.chat_mensajes, public.citas, public.servicios to service_role;

-- ---------- panel: lista y ajustes de los equipos ----------
create or replace function public.panel_push_lista() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.panel_exigir();
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre, 'tipos', s.tipos, 'activo', s.activo, 'mio', s.user_id = auth.uid(),
      'endpoint_fin', right(s.endpoint, 24), 'creado', s.creado, 'ultimo_envio', s.ultimo_envio,
      'quien', (select split_part(u.email, '@', 1) from auth.users u where u.id = s.user_id), 'rol', (select e.rol from public.equipo e where e.user_id = s.user_id))
      order by s.creado) from public.push_subs s), '[]'::jsonb);
end $$;

create or replace function public.panel_push_guardar(p_endpoint text, p_p256dh text, p_auth text, p_nombre text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s public.push_subs;
begin
  perform public.panel_exigir();
  if coalesce(p_endpoint, '') !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then raise exception 'Este equipo no pudo activar los avisos'; end if;
  if (select count(*) from public.push_subs) >= 20 and not exists (select 1 from public.push_subs where endpoint = p_endpoint) then raise exception 'Ya hay 20 equipos con avisos. Quita alguno que no uses.'; end if;
  insert into public.push_subs (user_id, nombre, endpoint, p256dh, auth)
  values (auth.uid(), left(coalesce(nullif(btrim(regexp_replace(p_nombre, '[<>]', '', 'g')), ''), 'Mi celular'), 40), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, nombre = excluded.nombre, activo = true
  returning * into s;
  return jsonb_build_object('id', s.id);
end $$;

create or replace function public.panel_push_cambiar(p_id uuid, p_activo boolean default null, p_tipos jsonb default null, p_nombre text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.panel_exigir();
  if p_tipos is not null and (jsonb_typeof(p_tipos) <> 'object' or exists (select 1 from jsonb_object_keys(p_tipos) k where k not in ('reservas', 'domicilios', 'chat', 'cancelaciones'))) then
    raise exception 'Tipo de aviso no válido'; end if;
  update public.push_subs set activo = coalesce(p_activo, activo), tipos = coalesce(tipos || p_tipos, tipos),
    nombre = coalesce(left(nullif(btrim(regexp_replace(p_nombre, '[<>]', '', 'g')), ''), 40), nombre)
  where id = p_id;
  if not found then raise exception 'Ese equipo ya no existe'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.panel_push_borrar(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.panel_exigir();
  delete from public.push_subs where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.panel_push_lista(), public.panel_push_guardar(text, text, text, text), public.panel_push_cambiar(uuid, boolean, jsonb, text), public.panel_push_borrar(uuid) from public, anon;
grant execute on function public.panel_push_lista(), public.panel_push_guardar(text, text, text, text), public.panel_push_cambiar(uuid, boolean, jsonb, text), public.panel_push_borrar(uuid) to authenticated;

-- ---------- disparadores: llaman a la función "avisos" ----------
-- Solo mandan qué tabla y qué id cambió. La función vuelve a leer los datos de la base.
create or replace function public.avisos_disparar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if TG_TABLE_NAME = 'citas' and TG_OP = 'UPDATE' then
    if NEW.estado is not distinct from OLD.estado and NEW.inicio is not distinct from OLD.inicio then return NEW; end if;
  end if;
  perform net.http_post(
    url := 'https://efjwljwnhfumqrwaengt.supabase.co/functions/v1/avisos',
    body := jsonb_build_object('tabla', TG_TABLE_NAME, 'op', TG_OP, 'id', NEW.id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 5000);
  return NEW;
exception when others then
  return NEW; -- si el aviso falla, la reserva o el mensaje igual se guardan
end $$;

drop trigger if exists avisos_citas on public.citas;
create trigger avisos_citas after insert or update of estado, inicio on public.citas
  for each row execute function public.avisos_disparar();
drop trigger if exists avisos_chat on public.chat_mensajes;
create trigger avisos_chat after insert on public.chat_mensajes
  for each row execute function public.avisos_disparar();

-- las citas que ya existían no se avisan como "cambiadas"
insert into public.push_log (clave)
select 'cita:' || id || ':fecha:' || (extract(epoch from inicio) * 1000)::bigint from public.citas where inicio > now() - interval '1 day'
on conflict do nothing;

-- limpieza: el registro de avisos solo guarda 30 días
delete from public.push_log where creado < now() - interval '30 days';

select 'Listo: paso 10 instalado (avisos al celular)' as resultado;
