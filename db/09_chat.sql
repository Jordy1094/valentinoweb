-- Valentino · Paso 9: chat dentro de la web (diseño A "Conserje")
-- El paciente escribe desde la web (solo su nombre; correo opcional). El consultorio responde desde el panel.
-- El horario del chat se configura en el panel. Fuera de horario: "déjanos tu mensaje" u ocultar el chat.
-- Pegar completo en Supabase > SQL Editor > Run. Se puede correr más de una vez.

create extension if not exists pgcrypto;

-- configuración (una sola fila)
create table if not exists public.chat_config (
  id int primary key default 1 check (id = 1),
  encendido boolean not null default true,              -- interruptor principal
  pausa_hasta timestamptz,                               -- pausado hasta esta hora
  fuera_modo text not null default 'mensaje' check (fuera_modo in ('mensaje', 'ocultar')),
  -- horario por día ISO (1 = lunes … 7 = domingo): ["17:00","21:00"] o null si ese día no hay chat
  horario jsonb not null default '{"1":["17:00","21:00"],"2":["17:00","21:00"],"3":["17:00","21:00"],"4":["17:00","21:00"],"5":["17:00","21:00"],"6":["17:00","20:00"],"7":["17:00","20:00"]}',
  respuestas jsonb not null default '["Sí, atendemos a domicilio: reserva en la web y lo confirmamos por correo.","Puedes reservar tu cita aquí mismo en la web, eliges día y hora.","Gracias por escribirnos 🙌"]',
  actualizado timestamptz not null default now()
);
insert into public.chat_config (id) values (1) on conflict (id) do nothing;

create table if not exists public.chat_hilos (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),  -- secreto que guarda el navegador del paciente
  nombre text not null check (char_length(nombre) between 1 and 60),
  correo text check (correo is null or correo ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  ip_hash text,
  creado timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  sin_leer int not null default 0,        -- mensajes del paciente que el consultorio no ha visto
  pac_sin_leer int not null default 0,    -- respuestas que el paciente no ha visto
  fuera_horario boolean not null default false,
  bloqueado boolean not null default false,
  aviso_correo_pend boolean not null default false  -- hay respuesta que avisar por correo
);
create index if not exists chat_hilos_ultimo on public.chat_hilos (ultimo desc);

create table if not exists public.chat_mensajes (
  id bigserial primary key,
  hilo uuid not null references public.chat_hilos (id) on delete cascade,
  de text not null check (de in ('pac', 'cons')),
  texto text not null check (char_length(texto) between 1 and 1000),
  fuera_horario boolean not null default false,
  creado timestamptz not null default now()
);
create index if not exists chat_mensajes_hilo on public.chat_mensajes (hilo, id);

-- nadie lee las tablas directo: todo pasa por las funciones de abajo
alter table public.chat_config enable row level security;
alter table public.chat_hilos enable row level security;
alter table public.chat_mensajes enable row level security;
revoke all on public.chat_config, public.chat_hilos, public.chat_mensajes from anon, authenticated;

-- ¿el chat está abierto ahora? (hora de Lima)
create or replace function public.chat_abierto_ahora() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare c public.chat_config; l timestamp := now() at time zone 'America/Lima'; h jsonb;
begin
  select * into c from public.chat_config where id = 1;
  if not c.encendido then return false; end if;
  if c.pausa_hasta is not null and c.pausa_hasta > now() then return false; end if;
  h := c.horario -> extract(isodow from l)::int::text;
  if h is null or jsonb_typeof(h) <> 'array' then return false; end if;
  return l::time >= (h ->> 0)::time and l::time < (h ->> 1)::time;
end $$;

-- estado para la web (sin datos privados)
create or replace function public.chat_estado() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('abierto', public.chat_abierto_ahora(), 'encendido', c.encendido, 'pausa_hasta', c.pausa_hasta,
    'modo', c.fuera_modo, 'horario', c.horario, 'ahora', now())
  from public.chat_config c where c.id = 1;
$$;

-- huella del que escribe (para limitar abusos; no se guarda la IP, solo un resumen)
create or replace function public.chat_ip() returns text
language plpgsql stable security definer set search_path = public as $$
declare h text;
begin
  begin h := current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for'; exception when others then h := null; end;
  return encode(sha256(convert_to(coalesce(split_part(h, ',', 1), 'sin-ip') || 'valentino-chat', 'UTF8')), 'hex');
end $$;

-- empezar una conversación: devuelve el token secreto
create or replace function public.chat_iniciar(p_nombre text, p_correo text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare n text := left(btrim(regexp_replace(coalesce(p_nombre, ''), '[<>]', '', 'g')), 60);
        m text := nullif(lower(btrim(coalesce(p_correo, ''))), ''); ip text := public.chat_ip(); h public.chat_hilos;
begin
  if n = '' then raise exception 'Escribe tu nombre'; end if;
  if (select modo from (select fuera_modo modo from public.chat_config where id = 1) x) = 'ocultar' and not public.chat_abierto_ahora() then
    raise exception 'El chat está cerrado en este momento'; end if;
  if (select count(*) from public.chat_hilos where ip_hash = ip and creado > now() - interval '1 hour') >= 5 then
    raise exception 'Demasiadas conversaciones nuevas. Intenta más tarde.'; end if;
  if (select count(*) from public.chat_hilos where creado > now() - interval '1 hour') >= 60 then
    raise exception 'El chat está muy ocupado. Intenta en unos minutos.'; end if;
  if m is not null and m !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Ese correo no parece válido'; end if;
  if m is not null and exists (select 1 from public.bloqueados b where b.correo = m) then raise exception 'No podemos abrir el chat. Escríbenos más tarde.'; end if;
  insert into public.chat_hilos (nombre, correo, ip_hash, fuera_horario) values (n, m, ip, not public.chat_abierto_ahora()) returning * into h;
  return jsonb_build_object('token', h.token, 'nombre', h.nombre);
end $$;

-- el paciente envía un mensaje
create or replace function public.chat_enviar(p_token uuid, p_texto text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare h public.chat_hilos; t text := btrim(coalesce(p_texto, '')); ab boolean := public.chat_abierto_ahora(); m public.chat_mensajes;
begin
  select * into h from public.chat_hilos where token = p_token for update;
  if not found then raise exception 'Conversación no encontrada'; end if;
  if h.bloqueado then raise exception 'No podemos recibir más mensajes de esta conversación.'; end if;
  if t = '' then raise exception 'Escribe tu mensaje'; end if;
  if char_length(t) > 1000 then t := left(t, 1000); end if;
  if not ab and (select fuera_modo from public.chat_config where id = 1) = 'ocultar' then raise exception 'El chat está cerrado en este momento'; end if;
  if (select count(*) from public.chat_mensajes where hilo = h.id and de = 'pac' and creado > now() - interval '1 minute') >= 6 then
    raise exception 'Vas muy rápido. Espera un momento.'; end if;
  if (select count(*) from public.chat_mensajes where hilo = h.id and de = 'pac' and creado > now() - interval '1 day') >= 60 then
    raise exception 'Llegaste al límite de mensajes por hoy.'; end if;
  insert into public.chat_mensajes (hilo, de, texto, fuera_horario) values (h.id, 'pac', t, not ab) returning * into m;
  update public.chat_hilos set ultimo = now(), sin_leer = sin_leer + 1, fuera_horario = fuera_horario or not ab where id = h.id;
  return jsonb_build_object('id', m.id, 'de', m.de, 'texto', m.texto, 'creado', m.creado);
end $$;

-- el paciente lee su conversación (desde el último id que ya tiene)
create or replace function public.chat_leer(p_token uuid, p_desde bigint default 0) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare h public.chat_hilos;
begin
  select * into h from public.chat_hilos where token = p_token;
  if not found then return jsonb_build_object('existe', false); end if;
  if h.pac_sin_leer > 0 then update public.chat_hilos set pac_sin_leer = 0 where id = h.id; end if;
  return jsonb_build_object('existe', true, 'nombre', h.nombre, 'tiene_correo', h.correo is not null, 'bloqueado', h.bloqueado,
    'estado', public.chat_estado(),
    'mensajes', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'de', m.de, 'texto', m.texto, 'creado', m.creado) order by m.id)
                          from public.chat_mensajes m where m.hilo = h.id and m.id > coalesce(p_desde, 0)), '[]'::jsonb));
end $$;

-- ¿tengo respuestas nuevas? (para el numerito del botón, sin marcar como leído)
create or replace function public.chat_pendientes(p_token uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select pac_sin_leer from public.chat_hilos where token = p_token), 0);
$$;

-- ===== panel =====
create or replace function public.panel_chat_hilos() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.panel_exigir();
  return coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'nombre', h.nombre, 'tiene_correo', h.correo is not null,
      'creado', h.creado, 'ultimo', h.ultimo, 'sin_leer', h.sin_leer, 'fuera_horario', h.fuera_horario, 'bloqueado', h.bloqueado,
      'ult', (select jsonb_build_object('de', m.de, 'texto', left(m.texto, 120)) from public.chat_mensajes m where m.hilo = h.id order by m.id desc limit 1))
      order by h.ultimo desc)
    from (select * from public.chat_hilos where ultimo > now() - interval '60 days' order by ultimo desc limit 200) h), '[]'::jsonb);
end $$;

create or replace function public.panel_chat_mensajes(p_hilo uuid, p_desde bigint default 0) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare h public.chat_hilos;
begin
  perform public.panel_exigir();
  select * into h from public.chat_hilos where id = p_hilo;
  if not found then raise exception 'Conversación no encontrada'; end if;
  if h.sin_leer > 0 then update public.chat_hilos set sin_leer = 0 where id = h.id; end if;
  return jsonb_build_object('id', h.id, 'nombre', h.nombre, 'correo', h.correo, 'creado', h.creado, 'bloqueado', h.bloqueado, 'fuera_horario', h.fuera_horario,
    'mensajes', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'de', m.de, 'texto', m.texto, 'creado', m.creado, 'fuera', m.fuera_horario) order by m.id)
                          from public.chat_mensajes m where m.hilo = h.id and m.id > coalesce(p_desde, 0)), '[]'::jsonb));
end $$;

create or replace function public.panel_chat_responder(p_hilo uuid, p_texto text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare t text := btrim(coalesce(p_texto, '')); m public.chat_mensajes; h public.chat_hilos;
begin
  perform public.panel_exigir();
  if t = '' then raise exception 'Escribe tu respuesta'; end if;
  select * into h from public.chat_hilos where id = p_hilo for update;
  if not found then raise exception 'Conversación no encontrada'; end if;
  insert into public.chat_mensajes (hilo, de, texto) values (p_hilo, 'cons', left(t, 1000)) returning * into m;
  update public.chat_hilos set ultimo = now(), sin_leer = 0, pac_sin_leer = pac_sin_leer + 1, aviso_correo_pend = (correo is not null) where id = p_hilo;
  return jsonb_build_object('id', m.id, 'de', m.de, 'texto', m.texto, 'creado', m.creado);
end $$;

-- bloquear (amenaza, extorsión o abuso): queda registrado como evidencia
create or replace function public.panel_chat_bloquear(p_hilo uuid, p_motivo text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare h public.chat_hilos; txt text;
begin
  perform public.panel_exigir();
  select * into h from public.chat_hilos where id = p_hilo for update;
  if not found then raise exception 'Conversación no encontrada'; end if;
  select string_agg(to_char(m.creado at time zone 'America/Lima', 'DD/MM HH24:MI') || ' ' || case m.de when 'pac' then h.nombre else 'Consultorio' end || ': ' || m.texto, E'\n' order by m.id)
    into txt from public.chat_mensajes m where m.hilo = h.id;
  update public.chat_hilos set bloqueado = true where id = h.id;
  insert into public.bloqueados (dni, celular, correo, motivo, detalle, cita_codigo, reportado_por)
  values (null, null, h.correo, left(coalesce(nullif(btrim(p_motivo), ''), 'Chat bloqueado'), 120), left('Chat de "' || h.nombre || E'":\n' || coalesce(txt, ''), 4000), null, auth.uid());
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.panel_chat_config() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.panel_exigir();
  return (select to_jsonb(c) || jsonb_build_object('abierto', public.chat_abierto_ahora()) from public.chat_config c where id = 1);
end $$;

create or replace function public.panel_chat_guardar(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k text; v jsonb;
begin
  perform public.panel_exigir();
  if p ? 'horario' then
    for k, v in select * from jsonb_each(p -> 'horario') loop
      if k !~ '^[1-7]$' then raise exception 'Día no válido'; end if;
      if jsonb_typeof(v) = 'array' and ((v ->> 0)::time >= (v ->> 1)::time) then raise exception 'La hora de cierre debe ser después de la de apertura'; end if;
    end loop;
  end if;
  update public.chat_config set
    encendido = coalesce((p ->> 'encendido')::boolean, encendido),
    pausa_hasta = case when p ? 'pausa_min' then case when (p ->> 'pausa_min')::int > 0 then now() + make_interval(mins => (p ->> 'pausa_min')::int) else null end else pausa_hasta end,
    fuera_modo = coalesce(p ->> 'fuera_modo', fuera_modo),
    horario = coalesce(p -> 'horario', horario),
    respuestas = coalesce(p -> 'respuestas', respuestas),
    actualizado = now()
  where id = 1;
  return public.panel_chat_config();
end $$;

-- permisos
revoke all on function public.chat_abierto_ahora(), public.chat_estado(), public.chat_ip(), public.chat_iniciar(text, text),
  public.chat_enviar(uuid, text), public.chat_leer(uuid, bigint), public.chat_pendientes(uuid),
  public.panel_chat_hilos(), public.panel_chat_mensajes(uuid, bigint), public.panel_chat_responder(uuid, text),
  public.panel_chat_bloquear(uuid, text), public.panel_chat_config(), public.panel_chat_guardar(jsonb) from public;
grant execute on function public.chat_estado(), public.chat_iniciar(text, text), public.chat_enviar(uuid, text),
  public.chat_leer(uuid, bigint), public.chat_pendientes(uuid) to anon, authenticated;
grant execute on function public.panel_chat_hilos(), public.panel_chat_mensajes(uuid, bigint), public.panel_chat_responder(uuid, text),
  public.panel_chat_bloquear(uuid, text), public.panel_chat_config(), public.panel_chat_guardar(jsonb) to authenticated;
grant execute on function public.chat_abierto_ahora(), public.chat_ip() to anon, authenticated;
grant select, insert, update, delete on public.chat_config, public.chat_hilos, public.chat_mensajes to service_role;
grant usage, select on sequence public.chat_mensajes_id_seq to service_role;

select 'Listo: paso 9 instalado (chat de la web)' as resultado;
