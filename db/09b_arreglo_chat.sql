-- Valentino · Arreglo del chat: el cálculo que protege contra abusos usaba una función que en Supabase está en otro lugar.
-- Pegar completo en Supabase > SQL Editor > Run.
create or replace function public.chat_ip() returns text
language plpgsql stable security definer set search_path = public as $$
declare h text;
begin
  begin h := current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for'; exception when others then h := null; end;
  return encode(sha256(convert_to(coalesce(split_part(h, ',', 1), 'sin-ip') || 'valentino-chat', 'UTF8')), 'hex');
end $$;
select 'Listo: chat arreglado' as resultado;
