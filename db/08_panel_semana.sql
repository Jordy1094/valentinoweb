-- Pruebas: panel del consultorio, tira de la semana (cuántas citas y domicilios por aprobar tiene cada día).
-- Correr UNA vez en Supabase > SQL Editor, después de 07_panel.sql.
create or replace function public.panel_semana(p_desde date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.panel_exigir();
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'dia', to_char(g.d, 'YYYY-MM-DD'),
      'citas', (select count(*) from public.citas c
                where c.inicio >= g.d::timestamp at time zone 'America/Lima'
                  and c.inicio < (g.d + 1)::timestamp at time zone 'America/Lima'
                  and c.estado not in ('pendiente', 'cancelada', 'rechazada')),
      'pendientes', (select count(*) from public.citas c
                where c.inicio >= g.d::timestamp at time zone 'America/Lima'
                  and c.inicio < (g.d + 1)::timestamp at time zone 'America/Lima'
                  and c.estado = 'pendiente')) order by g.d), '[]'::jsonb)
    from (select (p_desde + i)::date as d from generate_series(0, 6) i) g);
end $$;

revoke all on function public.panel_semana(date) from public, anon;
grant execute on function public.panel_semana(date) to authenticated;
