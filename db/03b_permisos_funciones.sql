-- Valentino · Permiso para las funciones internas de Supabase (correos, RENIEC)
-- El proyecto se creó con "auto-grant" apagado, así que el rol interno service_role no podía leer las tablas.
-- service_role solo lo usan las funciones del servidor; la web nunca lo tiene.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
select 'Listo: permisos instalados' as resultado;
