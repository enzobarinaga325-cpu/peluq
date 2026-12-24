-- Zenka, 24 de diciembre de 2026: lo urgente, para correr antes que nada.
--
-- Hace dos cosas y ninguna cambia cómo se usa la app: guarda una copia de todos los turnos (y anota cada cambio de acá
-- en más), y cierra la puerta por la que cualquiera, sin cuenta, podía borrarlos.
--
-- Todo o nada: si al terminar falta un turno, o alguno cambió, se deshace solo. Correrla dos veces no hace daño.
-- Después va supabase_zenka.sql, que es la de la versión nueva.

begin;
set local lock_timeout = '5s';

create temp table antes on commit drop as
  select id, md5(row(employee_id, service_id, recurring_id, client_name, client_phone, date, start_time, end_time, status, price, created_at)::text) as huella from public.appointments;


-- 1. COPIA DE TODO, en un lugar que no se ve desde internet.

create schema if not exists copia;
revoke all on schema copia from public, anon, authenticated;
create table if not exists copia.turnos_primera as table public.appointments;
create table if not exists copia.fijos_primera as table public.recurring_appointments;
create table if not exists copia.peluqueros_primera as table public.employees;
create table if not exists copia.servicios_primera as table public.services;
create table if not exists copia.horarios_primera as table public.schedules;
create table if not exists copia.dias_especiales_primera as table public.schedule_exceptions;

-- Desde ahora queda anotado cómo estaba cada turno antes de cada cambio o borrado: siempre se puede volver atrás.
create table if not exists copia.cambios (
  id bigint generated always as identity primary key,
  cuando timestamptz not null default now(),
  quien uuid,                 -- la cuenta que lo cambió; vacío si fue el cliente desde la página
  que text not null,          -- UPDATE o DELETE
  turno uuid not null,
  antes jsonb not null
);
create index if not exists cambios_turno on copia.cambios (turno);
create or replace function copia.anotar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' or old is distinct from new then
    insert into copia.cambios (quien, que, turno, antes) values (auth.uid(), tg_op, old.id, to_jsonb(old));
  end if;
  return null;
end $$;
revoke all on function copia.anotar() from public;
drop trigger if exists anotar_cambio on public.appointments;
create trigger anotar_cambio after update or delete on public.appointments for each row execute function copia.anotar();


-- 2. LA PUERTA. busy_slots es para mirar qué horas están ocupadas; también dejaba escribir. Ahora solo se mira.

revoke all on public.busy_slots from anon, authenticated;
grant select on public.busy_slots to anon, authenticated;


-- 3. CONTROL FINAL. Si algo no coincide, se deshace todo lo de arriba.

do $$
declare faltan int; distintos int; sin_copia int; abierta boolean;
begin
  select count(*) into faltan from antes a where not exists (select 1 from public.appointments t where t.id = a.id);
  select count(*) into distintos from antes a join public.appointments t on t.id = a.id
    where a.huella <> md5(row(t.employee_id, t.service_id, t.recurring_id, t.client_name, t.client_phone, t.date, t.start_time, t.end_time, t.status, t.price, t.created_at)::text);
  -- La segunda vez que se corre, los turnos nuevos no están en la primera copia, y está bien.
  select count(*) into sin_copia from antes a join public.appointments t on t.id = a.id
    where t.created_at < (select max(c.created_at) from copia.turnos_primera c) and not exists (select 1 from copia.turnos_primera c where c.id = a.id);
  abierta := has_table_privilege('anon', 'public.busy_slots', 'insert, update, delete') or has_table_privilege('authenticated', 'public.busy_slots', 'insert, update, delete')
    or not has_table_privilege('anon', 'public.busy_slots', 'select');
  if faltan > 0 or distintos > 0 or sin_copia > 0 or abierta then
    raise exception 'Se deshizo todo: faltaban % turnos, % cambiaron, % quedaron sin copia, puerta mal cerrada: %.', faltan, distintos, sin_copia, abierta;
  end if;
end $$;

commit;

select count(*) as turnos, (select count(*) from copia.turnos_primera) as en_la_copia,
  has_table_privilege('anon', 'public.busy_slots', 'delete') as puerta_abierta from public.appointments;
