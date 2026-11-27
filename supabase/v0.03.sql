-- =====================================================================
--  Actualización V0.03 · pégalo en Supabase › SQL Editor y pulsa «Run».
--  Se puede ejecutar más de una vez sin problema.
-- =====================================================================

-- 1. Cuentas de prueba: no cuentan en las estadísticas.
alter table public.personas add column if not exists prueba boolean not null default false;
grant insert (prueba), update (prueba) on public.personas to authenticated;

-- 2. «EMG de fibra única» y «Estimulación repetitiva» pasan al grupo «Estudio de placa»,
--    también en los registros que ya existían, para que las estadísticas sigan cuadrando.
update public.catalogo  set area = 'Estudio de placa'
 where area = 'Electromiografía' and prueba in ('EMG de fibra única', 'Estimulación repetitiva');
update public.registros set area = 'Estudio de placa'
 where area = 'Electromiografía' and prueba in ('EMG de fibra única', 'Estimulación repetitiva');

-- 3. Pide a la API que relea la estructura de la base de datos.
notify pgrst, 'reload schema';

-- Si ves «Success. No rows returned», todo ha ido bien.
