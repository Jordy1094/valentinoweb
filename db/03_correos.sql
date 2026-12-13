-- Valentino · Paso 3: correos (pase al paciente + aviso al consultorio)
-- Se puede correr más de una vez sin problema.
-- "avisado" guarda el último estado que ya se avisó por correo, para no mandar dos veces lo mismo.
alter table public.citas add column if not exists avisado text;

-- Las citas que ya existen no reciben correo de golpe al activar el envío
update public.citas set avisado = estado where avisado is null;

select 'Listo: paso 3 instalado' as resultado;
