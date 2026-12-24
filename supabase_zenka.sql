-- Zenka, diciembre de 2026: que no se pierda ningún turno y que cada peluquero tenga lo suyo.
--
-- Todo o nada: si al terminar falta un turno, o alguno cambió, se deshace solo y la base queda como estaba.
-- Correrla dos veces no hace daño. La versión anterior de la app sigue andando con esto puesto.

begin;
set local lock_timeout = '5s';

create temp table antes on commit drop as
  select id, md5(row(employee_id, service_id, recurring_id, client_name, client_phone, date, start_time, end_time, status, price, created_at)::text) as huella from public.appointments;


-- 1. COPIA DE TODO, en un lugar que no se ve desde internet.

create schema if not exists copia;
revoke all on schema copia from public, anon, authenticated;
create table if not exists copia.turnos_2026_12 as table public.appointments;
create table if not exists copia.fijos_2026_12 as table public.recurring_appointments;
create table if not exists copia.peluqueros_2026_12 as table public.employees;
create table if not exists copia.servicios_2026_12 as table public.services;
create table if not exists copia.horarios_2026_12 as table public.schedules;
create table if not exists copia.dias_especiales_2026_12 as table public.schedule_exceptions;

-- Desde ahora queda anotado cómo estaba cada turno antes de cada cambio: siempre se puede volver atrás.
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


-- 2. CERRAR LAS PUERTAS.

-- busy_slots es para mirar qué horas están ocupadas. También dejaba escribir: con la clave pública de la página,
-- cualquiera podía borrar o cambiar turnos sin tener una cuenta.
revoke all on public.busy_slots from anon, authenticated;
grant select on public.busy_slots to anon, authenticated;

-- Quien no tiene cuenta solo necesita mirar y sacar turno.
revoke insert, update, delete on public.employees, public.services, public.schedules, public.schedule_exceptions, public.recurring_appointments, public.staff_profiles from anon;
revoke update, delete on public.appointments from anon;
revoke insert, update, delete on public.staff_profiles from authenticated;
revoke truncate, references, trigger on public.employees, public.services, public.schedules, public.schedule_exceptions, public.recurring_appointments, public.appointments, public.staff_profiles from anon, authenticated;


-- 3. NADA SE BORRA. Un turno borrado pasa a cancelado; un servicio o un turno fijo, a apagado; un peluquero, se pausa.

create or replace function public.no_borrar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Solo para quien administra la base, desde el editor SQL y a propósito:  set local zenka.borrar = 'si';
  if current_setting('zenka.borrar', true) = 'si' then return old; end if;
  if tg_table_name = 'employees' then raise exception 'Un peluquero no se borra, porque se perderían sus turnos. Ponelo en pausa.'; end if;
  if pg_trigger_depth() > 1 then raise exception 'No se puede borrar: tiene turnos guardados.'; end if;
  if tg_table_name = 'appointments' then update public.appointments set status = 'cancelado' where id = old.id and status <> 'cancelado';
  elsif tg_table_name = 'services' then update public.services set active = false where id = old.id;
  else update public.recurring_appointments set active = false where id = old.id;
  end if;
  return null;
end $$;
drop trigger if exists no_borrar on public.appointments;
create trigger no_borrar before delete on public.appointments for each row execute function public.no_borrar();
drop trigger if exists no_borrar on public.recurring_appointments;
create trigger no_borrar before delete on public.recurring_appointments for each row execute function public.no_borrar();
drop trigger if exists no_borrar on public.services;
create trigger no_borrar before delete on public.services for each row execute function public.no_borrar();
drop trigger if exists no_borrar on public.employees;
create trigger no_borrar before delete on public.employees for each row execute function public.no_borrar();


-- 4. LOS TURNOS: de dónde vino cada uno, quién lo canceló, y que la página no pueda anotar cualquier cosa.

alter table public.appointments add column if not exists source text, add column if not exists cancelled_at timestamptz, add column if not exists cancelled_by text;
alter table public.employees add column if not exists color text, add column if not exists address text, add column if not exists instagram text, add column if not exists paused boolean not null default false;

create or replace function public.turno_nuevo() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  ahora timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
  pel public.employees; ser public.services; esp public.schedule_exceptions;
  desde int; hasta int; abierto int4multirange;
begin
  -- Desde el editor SQL o una función del servidor no se controla nada.
  if session_user <> 'authenticator' or auth.role() = 'service_role' then return new; end if;
  if public.current_staff_role() = 'owner' or public.current_staff_employee_id() = new.employee_id then
    new.source := 'panel';
    return new;
  end if;

  -- De acá para abajo, un cliente desde la página.
  select * into pel from public.employees where id = new.employee_id;
  if not found or not pel.active or pel.paused then raise exception 'Por ahora no se puede sacar turno en esta página.'; end if;
  select * into ser from public.services where id = new.service_id and employee_id = new.employee_id and active;
  if not found then raise exception 'Ese servicio ya no está. Actualizá la página y elegí otro.'; end if;
  new.client_name := left(btrim(new.client_name), 80);
  new.client_phone := left(btrim(new.client_phone), 60);
  if new.client_name = '' then raise exception 'Falta tu nombre.'; end if;
  if new.client_phone = '' then raise exception 'Falta tu celular.'; end if;
  if new.date + new.start_time < ahora - interval '5 minutes' then raise exception 'Ese horario ya pasó. Elegí otro.'; end if;
  if new.date > ahora::date + 61 then raise exception 'Se puede reservar hasta 60 días antes.'; end if;

  desde := extract(hour from new.start_time)::int * 60 + extract(minute from new.start_time)::int;
  hasta := desde + ser.duration_minutes;
  select * into esp from public.schedule_exceptions where employee_id = new.employee_id and date = new.date;
  if found and esp.is_closed then raise exception 'Ese día está cerrado. Elegí otro.'; end if;
  if found and esp.start_time is not null and esp.end_time is not null then
    if esp.end_time > esp.start_time then abierto := int4multirange(int4range((extract(epoch from esp.start_time) / 60)::int, (extract(epoch from esp.end_time) / 60)::int)); end if;
  else
    select range_agg(int4range((extract(epoch from h.start_time) / 60)::int, (extract(epoch from h.end_time) / 60)::int)) into abierto
      from public.schedules h where h.employee_id = new.employee_id and h.day_of_week = extract(dow from new.date) and h.active and h.end_time > h.start_time;
  end if;
  if abierto is null or not abierto @> int4range(desde, hasta) then raise exception 'Ese horario ya no está disponible. Elegí otro.'; end if;

  if (select count(*) from public.appointments a where a.employee_id = new.employee_id and a.status = 'confirmado' and a.recurring_id is null and a.date >= ahora::date and public.phones_match(a.client_phone, new.client_phone)) >= 8 then
    raise exception 'Ya hay 8 turnos reservados con ese celular. Si necesitás otro, escribile a la peluquería.';
  end if;

  new.end_time := case when hasta >= 1440 then time '24:00' else new.start_time + make_interval(mins => ser.duration_minutes) end;
  new.price := ser.price;
  new.status := 'confirmado';
  new.recurring_id := null;
  new.source := 'web';
  new.created_at := now();
  new.cancelled_at := null;
  new.cancelled_by := null;
  return new;
end $$;
drop trigger if exists turno_nuevo on public.appointments;
create trigger turno_nuevo before insert on public.appointments for each row execute function public.turno_nuevo();

create or replace function public.turno_cambia() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'cancelado' then
    new.cancelled_at := null;
    new.cancelled_by := null;
  elsif old.status <> 'cancelado' then
    new.cancelled_at := now();
    new.cancelled_by := case when public.current_staff_role() is null and auth.role() in ('anon', 'authenticated') then 'cliente' else 'panel' end;
  end if;
  return new;
end $$;
drop trigger if exists turno_cambia on public.appointments;
create trigger turno_cambia before update of status on public.appointments for each row execute function public.turno_cambia();

-- "Mis turnos" de una sola peluquería: antes un mismo celular veía los de todas juntas.
create or replace function public.my_appointments(p_employee uuid, p_phone text)
returns table (id uuid, date date, start_time time, service_name text, employee_name text, is_fixed boolean)
language sql stable security definer set search_path = '' as $$
  select a.id, a.date, a.start_time, coalesce(s.name, 'Turno'), e.name, a.recurring_id is not null
  from public.appointments a join public.employees e on e.id = a.employee_id left join public.services s on s.id = a.service_id
  where a.employee_id = p_employee and a.status = 'confirmado' and public.phones_match(a.client_phone, p_phone)
    and (a.date + a.start_time) > (now() at time zone 'America/Argentina/Buenos_Aires')
  order by a.date, a.start_time limit 50
$$;
alter function public.phones_match(text, text) set search_path = '';


-- 5. CADA PELUQUERO, CON LO SUYO: su plan, su link y sus fotos.

create table if not exists public.plans (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  status text not null default 'trial' check (status in ('trial', 'active', 'suspended')),
  trial_ends_at date,
  created_at timestamptz not null default now()
);
create table if not exists public.app_config (key text primary key, value text not null default '');
create table if not exists public.old_slugs (slug text primary key, employee_id uuid not null references public.employees(id) on delete cascade);
create table if not exists public.signups (id bigint generated always as identity primary key, origin text not null, created_at timestamptz not null default now());

alter table public.plans enable row level security;
alter table public.app_config enable row level security;
alter table public.old_slugs enable row level security;
alter table public.signups enable row level security; -- sin reglas: solo la usa el servidor
revoke all on public.plans, public.app_config, public.old_slugs, public.signups from anon, authenticated;
grant all on public.plans, public.app_config, public.old_slugs, public.signups to service_role;
grant select on public.app_config, public.old_slugs to anon, authenticated;
grant insert, update on public.app_config to authenticated;
grant select, insert, update on public.plans to authenticated;

drop policy if exists "owner full access plans" on public.plans;
create policy "owner full access plans" on public.plans to authenticated using ((select public.current_staff_role()) = 'owner') with check ((select public.current_staff_role()) = 'owner');
drop policy if exists "staff read own plan" on public.plans;
create policy "staff read own plan" on public.plans for select to authenticated using (employee_id = (select public.current_staff_employee_id()));
drop policy if exists "public read app_config" on public.app_config;
create policy "public read app_config" on public.app_config for select using (true);
drop policy if exists "owner write app_config" on public.app_config;
create policy "owner write app_config" on public.app_config to authenticated using ((select public.current_staff_role()) = 'owner') with check ((select public.current_staff_role()) = 'owner');
drop policy if exists "public read old_slugs" on public.old_slugs;
create policy "public read old_slugs" on public.old_slugs for select using (true);

-- Los que ya están quedan al día, sin fecha de vencimiento.
insert into public.plans (employee_id, status, created_at) select id, 'active', created_at from public.employees on conflict do nothing;
insert into public.app_config (key) values ('precio_mensual'), ('contacto_whatsapp'), ('contacto_instagram') on conflict do nothing;

create or replace function public.plan_cambia() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.employees set paused = (new.status = 'suspended') where id = new.employee_id and paused <> (new.status = 'suspended');
  return null;
end $$;
drop trigger if exists plan_cambia on public.plans;
create trigger plan_cambia after insert or update on public.plans for each row execute function public.plan_cambia();

create or replace function public.link_valido(p_slug text) returns boolean language sql immutable set search_path = '' as $$
  select length(p_slug) between 3 and 40 and p_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and p_slug not in ('admin', 'api', 'app', 'assets', 'ayuda', 'contacto', 'entrar', 'gestion', 'index', 'ingresar', 'login', 'mis-turnos', 'panel', 'peluqueros', 'precio', 'precios', 'privacidad', 'registro', 'soporte', 'terminos', 'turno', 'zenka')
$$;
create or replace function public.peluquero_cuidar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    -- El plan y la pausa los maneja solo quien administra Zenka.
    if auth.uid() is not null and public.current_staff_role() is distinct from 'owner' then
      new.id := old.id; new.active := old.active; new.paused := old.paused; new.created_at := old.created_at;
    end if;
    if new.slug = old.slug then return new; end if;
  end if;
  if not public.link_valido(new.slug) then raise exception 'Ese link no se puede usar. Probá con otro.'; end if;
  if exists (select 1 from public.old_slugs o where o.slug = new.slug and o.employee_id <> new.id) then raise exception 'Ese link ya lo usa otro peluquero. Probá con uno distinto.'; end if;
  if tg_op = 'UPDATE' then
    -- El link de antes sigue llevando a su página.
    delete from public.old_slugs where slug = new.slug;
    insert into public.old_slugs (slug, employee_id) values (old.slug, old.id) on conflict (slug) do update set employee_id = excluded.employee_id;
  end if;
  return new;
end $$;
drop trigger if exists peluquero_cuidar on public.employees;
create trigger peluquero_cuidar before insert or update on public.employees for each row execute function public.peluquero_cuidar();

-- Cada uno sube y borra solo sus fotos. Antes, cualquier cuenta podía borrar las de todos.
create or replace function public.foto_propia(p_ruta text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.current_staff_role() = 'owner' or exists (
    select 1 from public.employees e where e.id = public.current_staff_employee_id()
      and (split_part(p_ruta, '/', 1) = e.id::text or (position('/' in p_ruta) = 0 and starts_with(p_ruta, e.slug || '-'))))
$$;
drop policy if exists "staff delete logos" on storage.objects;
create policy "staff delete logos" on storage.objects for delete to authenticated using (bucket_id = 'logos' and public.foto_propia(name));
drop policy if exists "staff update logos" on storage.objects;
create policy "staff update logos" on storage.objects for update to authenticated using (bucket_id = 'logos' and public.foto_propia(name)) with check (bucket_id = 'logos' and public.foto_propia(name));
drop policy if exists "staff upload logos" on storage.objects;
create policy "staff upload logos" on storage.objects for insert to authenticated with check (bucket_id = 'logos' and public.foto_propia(name));
update storage.buckets set file_size_limit = 8388608, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'] where id = 'logos';


-- 6. DAR DE ALTA UN PELUQUERO, y lo que ve quien administra Zenka.

-- Todo junto o nada: nunca queda una cuenta a medias. La llama solo el servidor (función "cuentas").
create or replace function public.crear_peluquero(p_user uuid, p_nombre text, p_telefono text, p_servicio text, p_precio numeric, p_minutos int, p_dias int[], p_desde time, p_hasta time)
returns table (id uuid, slug text) language plpgsql security definer set search_path = '' as $$
declare
  nuevo uuid := gen_random_uuid();
  raiz text := btrim(left(regexp_replace(translate(lower(btrim(p_nombre)), 'áéíóúüñàèìòùç', 'aeiouunaeiouc'), '[^a-z0-9]+', '-', 'g'), 34), '-');
  link text; n int := 1;
begin
  if length(raiz) < 3 then raiz := btrim('peluqueria-' || raiz, '-'); end if;
  link := raiz;
  while not public.link_valido(link) or exists (select 1 from public.employees e where e.slug = link) or exists (select 1 from public.old_slugs o where o.slug = link) loop
    n := n + 1;
    link := raiz || '-' || n;
  end loop;
  insert into public.employees (id, slug, name, phone) values (nuevo, link, btrim(p_nombre), nullif(btrim(p_telefono), ''));
  insert into public.staff_profiles (user_id, role, employee_id) values (p_user, 'staff', nuevo);
  insert into public.plans (employee_id, status, trial_ends_at) values (nuevo, 'trial', (now() at time zone 'America/Argentina/Buenos_Aires')::date + 30);
  insert into public.services (employee_id, name, price, duration_minutes) values (nuevo, coalesce(nullif(btrim(p_servicio), ''), 'Corte'), greatest(p_precio, 0), least(greatest(p_minutos, 5), 480));
  insert into public.schedules (employee_id, day_of_week, start_time, end_time) select nuevo, d, p_desde, p_hasta from (select distinct unnest(p_dias) as d) x where d between 0 and 6;
  return query select nuevo, link;
end $$;

-- Para la administración: cuánto se usa cada página. Solo totales, sin datos de los clientes.
create or replace function public.resumen_gestion() returns table (employee_id uuid, mail text, entro timestamptz, turnos_30 bigint, web_30 bigint, por_venir bigint, ultimo timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, (select string_agg(u.email::text, ', ') from public.staff_profiles p join auth.users u on u.id = p.user_id where p.employee_id = e.id),
    (select max(u.last_sign_in_at) from public.staff_profiles p join auth.users u on u.id = p.user_id where p.employee_id = e.id),
    count(a.id) filter (where a.created_at > now() - interval '30 days' and a.status <> 'cancelado'),
    count(a.id) filter (where a.created_at > now() - interval '30 days' and a.status <> 'cancelado' and a.source = 'web'),
    count(a.id) filter (where a.date >= (now() at time zone 'America/Argentina/Buenos_Aires')::date and a.status <> 'cancelado'),
    max(a.created_at)
  from public.employees e left join public.appointments a on a.employee_id = e.id
  where public.current_staff_role() = 'owner' group by e.id
$$;

-- Quién puede llamar a cada función desde internet.
revoke execute on function public.crear_peluquero(uuid, text, text, text, numeric, int, int[], time, time), public.resumen_gestion(), public.my_appointments(uuid, text), public.foto_propia(text),
  public.no_borrar(), public.turno_nuevo(), public.turno_cambia(), public.plan_cambia(), public.peluquero_cuidar(), public.link_valido(text) from public, anon, authenticated;
grant execute on function public.crear_peluquero(uuid, text, text, text, numeric, int, int[], time, time) to service_role;
grant execute on function public.my_appointments(uuid, text) to anon, authenticated;
grant execute on function public.resumen_gestion(), public.foto_propia(text) to authenticated;


-- 7. CONTROL FINAL. Si algo no coincide, se deshace todo lo de arriba.

do $$
declare faltan int; distintos int; copiados int; habia int;
begin
  select count(*) into habia from antes;
  select count(*) into faltan from antes a where not exists (select 1 from public.appointments t where t.id = a.id);
  select count(*) into distintos from antes a join public.appointments t on t.id = a.id
    where a.huella <> md5(row(t.employee_id, t.service_id, t.recurring_id, t.client_name, t.client_phone, t.date, t.start_time, t.end_time, t.status, t.price, t.created_at)::text);
  select count(*) into copiados from copia.turnos_2026_12;
  if faltan > 0 or distintos > 0 or (copiados = 0 and habia > 0) then
    raise exception 'Se deshizo todo: faltaban % turnos, % cambiaron y se copiaron %.', faltan, distintos, copiados;
  end if;
end $$;

commit;

select count(*) as turnos, (select count(*) from copia.turnos_2026_12) as en_la_copia, (select count(*) from public.recurring_appointments) as fijos, (select count(*) from public.employees) as peluqueros from public.appointments;
