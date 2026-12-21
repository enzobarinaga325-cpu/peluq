-- Varias peluquerías en la misma base. Pegar y ejecutar en el SQL Editor de Supabase.
-- No borra ni cambia ningún turno, peluquero, servicio ni horario: solo agrega la columna
-- "salon_id" y asigna todo lo que existe hoy a la peluquería actual.
-- Se puede ejecutar más de una vez sin problema.

-- ============ 0) COPIA DE SEGURIDAD (con RLS activado, nadie la lee desde la web) ============
create table if not exists backup_20261221_employees as select * from employees;
create table if not exists backup_20261221_services as select * from services;
create table if not exists backup_20261221_schedules as select * from schedules;
create table if not exists backup_20261221_schedule_exceptions as select * from schedule_exceptions;
create table if not exists backup_20261221_recurring_appointments as select * from recurring_appointments;
create table if not exists backup_20261221_appointments as select * from appointments;
create table if not exists backup_20261221_staff_profiles as select * from staff_profiles;
alter table backup_20261221_employees enable row level security;
alter table backup_20261221_services enable row level security;
alter table backup_20261221_schedules enable row level security;
alter table backup_20261221_schedule_exceptions enable row level security;
alter table backup_20261221_recurring_appointments enable row level security;
alter table backup_20261221_appointments enable row level security;
alter table backup_20261221_staff_profiles enable row level security;

-- ============ 1) PELUQUERÍAS ============
create table if not exists salons (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  logo_url text,
  is_default boolean not null default false,
  trial_ends_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists salons_one_default on salons (is_default) where is_default;
alter table salons enable row level security;

-- La peluquería que ya existe (se puede cambiar el nombre desde Configuración)
insert into salons (slug, name, is_default)
select 'principal', 'Mi peluquería', true
where not exists (select 1 from salons);

alter table employees add column if not exists salon_id uuid references salons(id) on delete cascade;
alter table staff_profiles add column if not exists salon_id uuid references salons(id) on delete cascade;

update employees set salon_id = (select id from salons where is_default) where salon_id is null;
update staff_profiles sp set salon_id = coalesce(
  (select e.salon_id from employees e where e.id = sp.employee_id),
  (select id from salons where is_default)
) where sp.salon_id is null;

alter table employees alter column salon_id set not null;
create index if not exists idx_employees_salon on employees (salon_id);

-- ============ 2) FUNCIONES ============
create or replace function current_salon_id() returns uuid
language sql stable security definer set search_path = public as $$
  select salon_id from staff_profiles where user_id = auth.uid()
$$;

create or replace function employee_in_my_salon(p_employee uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from employees e
    where e.id = p_employee and e.salon_id = (select salon_id from staff_profiles where user_id = auth.uid())
  )
$$;

-- Un empleado nuevo creado desde el panel queda en la peluquería de quien lo crea
create or replace function set_employee_salon() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.salon_id is null then new.salon_id := current_salon_id(); end if;
  if new.salon_id is null then raise exception 'No se pudo saber la peluquería'; end if;
  return new;
end $$;
drop trigger if exists trg_employee_salon on employees;
create trigger trg_employee_salon before insert on employees
  for each row execute function set_employee_salon();

-- Alta de una peluquería nueva: la llama el usuario recién registrado
create or replace function register_salon(p_name text, p_slug text) returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  sid uuid;
  clean text := lower(trim(p_slug));
begin
  if uid is null then raise exception 'Tenés que iniciar sesión'; end if;
  if exists (select 1 from staff_profiles where user_id = uid) then raise exception 'Este usuario ya tiene una peluquería'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Poné el nombre de la peluquería'; end if;
  if clean !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(clean) < 3 then raise exception 'El link solo puede tener letras, números y guiones (mínimo 3)'; end if;
  if clean in ('admin','registro','p','api','principal') then raise exception 'Ese link no está disponible'; end if;
  if exists (select 1 from salons where slug = clean) or exists (select 1 from employees where slug = clean) then
    raise exception 'Ese link ya está en uso';
  end if;
  insert into salons (slug, name, trial_ends_at) values (clean, trim(p_name), now() + interval '30 days') returning id into sid;
  insert into staff_profiles (user_id, role, employee_id, salon_id) values (uid, 'owner', null, sid);
  return clean;
end $$;
revoke all on function register_salon(text, text) from public;
grant execute on function register_salon(text, text) to authenticated;

-- ============ 3) PERMISOS: cada dueño ve y edita solo su peluquería ============
drop policy if exists "owner full access employees" on employees;
create policy "owner full access employees" on employees for all
  using (current_staff_role() = 'owner' and salon_id = current_salon_id())
  with check (current_staff_role() = 'owner' and salon_id = current_salon_id());

drop policy if exists "owner full access services" on services;
create policy "owner full access services" on services for all
  using (current_staff_role() = 'owner' and employee_in_my_salon(employee_id))
  with check (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));

drop policy if exists "owner full access schedules" on schedules;
create policy "owner full access schedules" on schedules for all
  using (current_staff_role() = 'owner' and employee_in_my_salon(employee_id))
  with check (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));

drop policy if exists "owner full access schedule_exceptions" on schedule_exceptions;
create policy "owner full access schedule_exceptions" on schedule_exceptions for all
  using (current_staff_role() = 'owner' and employee_in_my_salon(employee_id))
  with check (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));

drop policy if exists "owner full access recurring_appointments" on recurring_appointments;
create policy "owner full access recurring_appointments" on recurring_appointments for all
  using (current_staff_role() = 'owner' and employee_in_my_salon(employee_id))
  with check (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));

drop policy if exists "owner read appointments" on appointments;
create policy "owner read appointments" on appointments for select
  using (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));

drop policy if exists "owner update appointments" on appointments;
create policy "owner update appointments" on appointments for update
  using (current_staff_role() = 'owner' and employee_in_my_salon(employee_id))
  with check (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));

drop policy if exists "owner delete appointments" on appointments;
create policy "owner delete appointments" on appointments for delete
  using (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));

drop policy if exists "owner insert appointments" on appointments;
create policy "owner insert appointments" on appointments for insert
  with check (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));

do $$
begin
  if to_regclass('public.employee_settings') is not null then
    drop policy if exists "owner full access employee_settings" on employee_settings;
    create policy "owner full access employee_settings" on employee_settings for all
      using (current_staff_role() = 'owner' and employee_in_my_salon(employee_id))
      with check (current_staff_role() = 'owner' and employee_in_my_salon(employee_id));
  end if;
end $$;

-- Datos de la peluquería: el público ve solo nombre, link y logo; el dueño edita nombre y logo
revoke all on salons from anon, authenticated;
grant select (id, slug, name, logo_url, is_default) on salons to anon;
grant select on salons to authenticated;
grant update (name, logo_url) on salons to authenticated;

drop policy if exists "public read salons" on salons;
create policy "public read salons" on salons for select to anon using (true);
drop policy if exists "member read own salon" on salons;
create policy "member read own salon" on salons for select to authenticated using (id = current_salon_id());
drop policy if exists "owner update own salon" on salons;
create policy "owner update own salon" on salons for update to authenticated
  using (id = current_salon_id() and current_staff_role() = 'owner')
  with check (id = current_salon_id() and current_staff_role() = 'owner');

-- ============ 4) COMPROBACIÓN (tiene que dar lo mismo que la copia) ============
select
  (select count(*) from appointments) as turnos,
  (select count(*) from backup_20261221_appointments) as turnos_copia,
  (select count(*) from employees) as empleados,
  (select count(*) from backup_20261221_employees) as empleados_copia,
  (select count(*) from services) as servicios,
  (select count(*) from backup_20261221_services) as servicios_copia;
