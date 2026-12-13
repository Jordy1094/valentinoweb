-- Valentino · Paso 6: solo se permite cambiar la cita UNA vez (después solo se puede cancelar)
-- Se puede correr más de una vez sin problema. No borra datos.
-- Cambiar día y hora (hasta 3 horas antes, solo 1 cambio). Mismo servicio y modalidad.
create or replace function public.cambiar_cita(p_token uuid, p_fecha date, p_hora time)
returns table (codigo text, estado text, inicio timestamptz, fin timestamptz)
language plpgsql volatile security definer set search_path = public as $$
declare c record; v_min int; v_ini timestamptz; v_fin timestamptz; v_ab int; v_cie int; v_dow int; v_est text;
begin
  select * into c from public.citas where gestion = p_token for update;
  if not found then raise exception 'No encontramos esa cita.' using errcode = 'P0001'; end if;
  if c.estado not in ('confirmada', 'pendiente', 'aprobada') then raise exception 'Esta cita ya no está activa.' using errcode = 'P0001'; end if;
  if c.inicio <= now() + interval '3 hours' then raise exception 'Faltan menos de 3 horas para tu cita: ya no se puede cambiar desde aquí.' using errcode = 'P0001'; end if;
  if c.cambios >= 1 then raise exception 'Ya cambiaste esta cita una vez. Si necesitas otra fecha, cancélala y reserva de nuevo.' using errcode = 'P0001'; end if;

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

select 'Listo: paso 6 instalado' as resultado;
