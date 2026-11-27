-- =====================================================================
--  Registro de actividad de residentes · instalación en Supabase
--  Pega TODO este archivo en Supabase › SQL Editor y pulsa «Run».
--  Se puede ejecutar más de una vez sin perder datos.
-- =====================================================================

-- ---------- Tablas ----------

-- Personas: la tutora y los residentes. El correo sirve para entrar; el alias es lo que se ve.
create table if not exists public.personas (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email = lower(btrim(email)) and email like '%_@_%'),
  alias       text not null check (length(btrim(alias)) between 1 and 30),
  rol         text not null default 'residente' check (rol in ('tutora', 'residente')),
  anio_inicio int  check (anio_inicio between 2000 and 2100),   -- curso en que fue R1 (2025 = curso 2025-26)
  activo      boolean not null default true,                     -- false = no puede registrar
  prueba      boolean not null default false,                    -- true = cuenta de prueba, fuera de las estadísticas
  user_id     uuid unique references auth.users (id) on delete set null,
  creado      timestamptz not null default now(),
  check (rol = 'tutora' or anio_inicio is not null)
);
create unique index if not exists personas_alias_unico on public.personas (lower(alias));
alter table public.personas add column if not exists prueba boolean not null default false;  -- V0.03

-- Catálogo de pruebas por año de residencia.
create table if not exists public.catalogo (
  id     bigint generated always as identity primary key,
  nivel  int  not null check (nivel between 1 and 4),
  area   text not null check (length(btrim(area)) between 1 and 80),
  prueba text not null check (length(btrim(prueba)) between 1 and 120),
  activo boolean not null default true,
  unique (area, prueba)
);

-- Registros de actividad. Sin datos de pacientes.
create table if not exists public.registros (
  id            uuid primary key default gen_random_uuid(),
  residente_id  uuid not null references public.personas (id) on delete restrict,
  fecha         date not null,
  nivel         int  not null default 0,          -- R1..R4 en la fecha de la prueba (se calcula solo)
  area          text not null check (length(area) between 1 and 80),
  prueba        text not null check (length(prueba) between 1 and 120),
  participacion text not null check (participacion in ('realizada', 'informada', 'ambas')),
  cantidad      int  not null default 1 check (cantidad between 1 and 50),
  nota          text not null default '' check (length(nota) <= 200),
  creado        timestamptz not null default now(),
  creado_por    uuid
);
create index if not exists registros_residente_fecha on public.registros (residente_id, fecha);

-- ---------- Funciones de apoyo ----------

-- Mes en que empieza el curso (6 = junio). El curso va de junio a mayo.
create or replace function public.mes_inicio_curso() returns int
language sql immutable as $$ select 6 $$;

create or replace function public.es_tutora() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from personas where user_id = auth.uid() and rol = 'tutora' and activo);
$$;

create or replace function public.mi_persona_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from personas where user_id = auth.uid();
$$;

create or replace function public.puedo_registrar() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from personas where user_id = auth.uid() and rol = 'residente' and activo);
$$;

-- Antes de guardar un registro: valida y calcula el año de residencia.
create or replace function public.registros_antes_de_guardar() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p personas;
  curso int;
begin
  select * into p from personas where id = new.residente_id;
  if p.id is null or p.rol <> 'residente' then
    raise exception 'Residente no válido.';
  end if;
  if new.fecha > (now() at time zone 'Europe/Madrid')::date then
    raise exception 'La fecha no puede ser futura.';
  end if;
  curso := extract(year from new.fecha)::int
         - case when extract(month from new.fecha) < mes_inicio_curso() then 1 else 0 end;
  new.nivel      := curso - p.anio_inicio + 1;
  new.area       := btrim(new.area);
  new.prueba     := btrim(new.prueba);
  new.nota       := btrim(coalesce(new.nota, ''));
  new.creado     := now();
  new.creado_por := auth.uid();
  return new;
end $$;

drop trigger if exists registros_antes_de_guardar on public.registros;
create trigger registros_antes_de_guardar before insert on public.registros
  for each row execute function public.registros_antes_de_guardar();

-- Al crear una cuenta: la primera es la de la tutora; las demás solo si la tutora dio de alta ese correo.
create or replace function public.al_crear_cuenta() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  correo text := lower(btrim(new.email));
  p personas;
begin
  if not exists (select 1 from personas where rol = 'tutora') then
    insert into personas (email, alias, rol, user_id) values (correo, 'Tutora', 'tutora', new.id);
    return new;
  end if;
  select * into p from personas where email = correo;
  if p.id is null then
    raise exception 'CORREO_NO_AUTORIZADO';
  end if;
  if p.user_id is not null then
    raise exception 'CUENTA_YA_EXISTE';
  end if;
  update personas set user_id = new.id where id = p.id;
  return new;
end $$;

drop trigger if exists al_crear_cuenta on auth.users;
create trigger al_crear_cuenta after insert on auth.users
  for each row execute function public.al_crear_cuenta();

-- ---------- Permisos ----------
-- Nadie sin cuenta puede leer ni escribir nada. Con cuenta, cada fila se filtra por las reglas de abajo.

revoke all on public.personas, public.catalogo, public.registros from anon, authenticated;
grant select on public.personas, public.catalogo, public.registros to authenticated;
grant insert (email, alias, anio_inicio, activo, prueba), update (email, alias, anio_inicio, activo, prueba), delete
  on public.personas to authenticated;
grant insert (nivel, area, prueba, activo), update (nivel, area, prueba, activo) on public.catalogo to authenticated;
grant insert (residente_id, fecha, area, prueba, participacion, cantidad, nota), delete
  on public.registros to authenticated;

revoke execute on function public.al_crear_cuenta() from public, anon, authenticated;
revoke execute on function public.registros_antes_de_guardar() from public, anon, authenticated;

alter table public.personas  enable row level security;
alter table public.catalogo  enable row level security;
alter table public.registros enable row level security;

-- Personas: cada uno se ve a sí mismo; la tutora ve y gestiona a todos los residentes.
drop policy if exists personas_ver on public.personas;
create policy personas_ver on public.personas for select to authenticated
  using (user_id = auth.uid() or public.es_tutora());
drop policy if exists personas_alta on public.personas;
create policy personas_alta on public.personas for insert to authenticated
  with check (public.es_tutora() and rol = 'residente');
drop policy if exists personas_editar on public.personas;
create policy personas_editar on public.personas for update to authenticated
  using (public.es_tutora() and rol = 'residente') with check (public.es_tutora() and rol = 'residente');
drop policy if exists personas_borrar on public.personas;
create policy personas_borrar on public.personas for delete to authenticated
  using (public.es_tutora() and rol = 'residente');

-- Catálogo: todos lo leen; solo la tutora lo cambia.
drop policy if exists catalogo_ver on public.catalogo;
create policy catalogo_ver on public.catalogo for select to authenticated using (true);
drop policy if exists catalogo_alta on public.catalogo;
create policy catalogo_alta on public.catalogo for insert to authenticated with check (public.es_tutora());
drop policy if exists catalogo_editar on public.catalogo;
create policy catalogo_editar on public.catalogo for update to authenticated
  using (public.es_tutora()) with check (public.es_tutora());

-- Registros: cada residente ve, añade y borra solo los suyos; la tutora, todos.
drop policy if exists registros_ver on public.registros;
create policy registros_ver on public.registros for select to authenticated
  using (public.es_tutora() or residente_id = public.mi_persona_id());
drop policy if exists registros_alta on public.registros;
create policy registros_alta on public.registros for insert to authenticated
  with check (public.es_tutora() or (residente_id = public.mi_persona_id() and public.puedo_registrar()));
drop policy if exists registros_borrar on public.registros;
create policy registros_borrar on public.registros for delete to authenticated
  using (public.es_tutora() or residente_id = public.mi_persona_id());

-- ---------- Catálogo inicial (puedes cambiarlo después desde la app) ----------

insert into public.catalogo (nivel, area, prueba) values
  (1, 'Neurología', 'Consulta externa'),
  (1, 'Neurología', 'Paciente de planta'),
  (1, 'Neurología', 'Interconsulta'),
  (1, 'Neurología', 'Guardia'),
  (1, 'Psicología', 'Entrevista / valoración'),
  (1, 'Psicología', 'Test neuropsicológico'),
  (1, 'Neuropediatría', 'Consulta externa'),
  (1, 'Neuropediatría', 'Paciente de planta'),
  (1, 'Neurofisiología', 'EEG (aprendizaje)'),
  (1, 'Neurofisiología', 'EMG / ENG (aprendizaje)'),
  (1, 'Neurofisiología', 'Potenciales evocados (aprendizaje)'),
  (2, 'EEG adulto', 'EEG basal de vigilia'),
  (2, 'EEG adulto', 'EEG con privación de sueño'),
  (2, 'EEG adulto', 'Vídeo-EEG prolongado'),
  (2, 'EEG adulto', 'EEG portátil / UCI'),
  (2, 'EEG adulto', 'Polisomnografía'),
  (2, 'EEG infantil', 'EEG neonatal'),
  (2, 'EEG infantil', 'EEG pediátrico de vigilia'),
  (2, 'EEG infantil', 'EEG pediátrico de sueño'),
  (2, 'EEG infantil', 'Vídeo-EEG pediátrico'),
  (3, 'Electroneurografía', 'Conducción nerviosa motora'),
  (3, 'Electroneurografía', 'Conducción nerviosa sensitiva'),
  (3, 'Electroneurografía', 'Reflejos (H, F, parpadeo)'),
  (3, 'Electromiografía', 'EMG con aguja'),
  (3, 'Estudio de placa', 'Estimulación repetitiva'),
  (3, 'Estudio de placa', 'EMG de fibra única'),
  (4, 'Potenciales evocados', 'PEV (visuales)'),
  (4, 'Potenciales evocados', 'PEATC (auditivos de tronco)'),
  (4, 'Potenciales evocados', 'PESS (somatosensoriales)'),
  (4, 'Potenciales evocados', 'PEM (motores)'),
  (4, 'Monitorización intraoperatoria', 'Cirugía de columna'),
  (4, 'Monitorización intraoperatoria', 'Cirugía de fosa posterior'),
  (4, 'Monitorización intraoperatoria', 'Cirugía supratentorial / mapeo'),
  (4, 'Monitorización intraoperatoria', 'Cirugía vascular'),
  (4, 'Monitorización intraoperatoria', 'Otra cirugía')
on conflict (area, prueba) do nothing;

-- Listo. Si ves «Success. No rows returned», todo ha ido bien.
