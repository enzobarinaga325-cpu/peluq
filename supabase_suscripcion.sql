-- Zenka: la suscripción mensual con Mercado Pago. Va después de supabase_zenka.sql.
--
-- Un mes gratis y después el precio que se carga en /gestion. La plata entra directo a la cuenta de Mercado Pago de quien administra Zenka.
-- Las peluquerías que ya estaban trabajando antes de la versión nueva no pagan nunca.
--
-- Todo o nada: si al terminar falta un turno, o alguna página quedó en pausa, se deshace solo. Correrla dos veces no hace daño.

begin;
set local lock_timeout = '5s';

create temp table antes on commit drop as
  select id, md5(row(employee_id, service_id, recurring_id, client_name, client_phone, date, start_time, end_time, status, price, created_at)::text) as huella from public.appointments;
create temp table paginas_antes on commit drop as select id, md5(row(e.*)::text) as huella from public.employees e;


-- 1. EL PLAN DE CADA UNO: hasta cuándo tiene, y quién no paga nunca.

alter table public.plans
  add column if not exists free_forever boolean not null default false,                               -- no paga nunca
  add column if not exists paid_until date,                                                           -- hasta cuándo está pago
  add column if not exists pause_reason text check (pause_reason in ('unpaid', 'manual'));            -- 'unpaid' la pone y la saca el sistema; 'manual', solo quien administra
alter table public.plans drop constraint if exists gratis_no_se_pausa_por_pago;
alter table public.plans add constraint gratis_no_se_pausa_por_pago check (not free_forever or pause_reason is distinct from 'unpaid');

update public.plans p set free_forever = true, trial_ends_at = null, paid_until = null, pause_reason = case when p.status = 'suspended' then 'manual' end
  from public.employees e where e.id = p.employee_id and e.created_at < '2026-12-20' and not p.free_forever;


-- 2. LAS SUSCRIPCIONES. Cada renglón es un link de pago y lo que Mercado Pago dice de él. Los escribe solo el servidor.

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  status text not null default 'link' check (status in ('link', 'authorized', 'paused', 'cancelled', 'old')), -- 'link': todavía no se suscribió; 'old': un link que se cambió por otro
  account text not null,                        -- la cuenta de Mercado Pago que cobra
  plan_id text unique,                          -- vacío mientras se está creando
  link text,                                    -- a dónde va el peluquero a suscribirse
  free_days int not null default 0 check (free_days >= 0),
  amount numeric not null check (amount > 0),
  preapproval_id text unique,                   -- la suscripción, cuando ya la hizo
  card_link text,                               -- para cambiar la tarjeta
  next_charge date,
  last_charge date,
  last_amount numeric,
  failing boolean not null default false,       -- no se pudo cobrar y Mercado Pago lo está intentando de nuevo
  created_at timestamptz not null default now(),
  checked_at timestamptz
);
create index if not exists subscriptions_peluquero on public.subscriptions (employee_id);
-- Un solo link abierto por peluquero: si toca dos veces el botón, no quedan dos.
create unique index if not exists subscriptions_un_link on public.subscriptions (employee_id) where status = 'link';

alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant all on public.subscriptions to service_role;
grant select on public.subscriptions to authenticated;
drop policy if exists "owner read subscriptions" on public.subscriptions;
create policy "owner read subscriptions" on public.subscriptions for select to authenticated using ((select public.current_staff_role()) = 'owner');
drop policy if exists "staff read own subscriptions" on public.subscriptions;
create policy "staff read own subscriptions" on public.subscriptions for select to authenticated using (employee_id = (select public.current_staff_employee_id()));

-- A quien no paga nunca, la base no deja ni armarle el link de pago.
create or replace function public.cobro_cuidar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.plans p where p.employee_id = new.employee_id and p.free_forever) then raise exception 'Esta página no paga nunca.'; end if;
  return new;
end $$;
drop trigger if exists cobro_cuidar on public.subscriptions;
create trigger cobro_cuidar before insert on public.subscriptions for each row execute function public.cobro_cuidar();

-- La clave de Mercado Pago y la de la revisión diaria. Sin reglas: no la puede leer nadie desde internet, solo el servidor.
create table if not exists public.app_secrets (key text primary key, value text not null, updated_at timestamptz not null default now());
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from public, anon, authenticated;
grant all on public.app_secrets to service_role;

insert into public.app_config (key, value) values ('mercado_pago', '') on conflict do nothing; -- 'si' cuando hay una cuenta conectada
update public.app_config set value = '10000' where key = 'precio_mensual' and value = '';


-- 3. LO QUE CAMBIA EL PLAN. Lo llama solo el servidor (función "suscripcion").

-- Guarda lo que contestó Mercado Pago. Si hay una suscripción andando, la página que estaba en pausa por falta de pago vuelve sola.
create or replace function public.anotar_cobros(p_employee uuid, p_filas jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare anda boolean; ultimo date;
begin
  perform 1 from public.plans where employee_id = p_employee for update;
  update public.subscriptions s set
      status = f.status, preapproval_id = coalesce(f.preapproval_id, s.preapproval_id), card_link = coalesce(f.card_link, s.card_link),
      next_charge = f.next_charge, last_charge = coalesce(f.last_charge, s.last_charge), last_amount = coalesce(f.last_amount, s.last_amount),
      failing = coalesce(f.failing, false), checked_at = now()
    from jsonb_to_recordset(p_filas) as f(id uuid, status text, preapproval_id text, card_link text, next_charge date, last_charge date, last_amount numeric, failing boolean)
    where s.id = f.id and s.employee_id = p_employee;
  select coalesce(bool_or(s.status = 'authorized'), false), max(s.last_charge) into anda, ultimo from public.subscriptions s where s.employee_id = p_employee;
  update public.plans p set
      paid_until = greatest(p.paid_until, (ultimo + interval '1 month')::date),
      status = case when anda and (p.status <> 'suspended' or p.pause_reason = 'unpaid') then 'active' else p.status end,
      pause_reason = case when anda and p.pause_reason = 'unpaid' then null else p.pause_reason end
    where p.employee_id = p_employee and not p.free_forever;
end $$;

-- Pone en pausa a quien se le terminó lo gratis o lo pago hace más de 7 días y no tiene una suscripción andando.
-- p_menos: los que Mercado Pago no contestó cómo están. Ante la duda, no se pausa a nadie.
create or replace function public.pausar_impagos(p_menos uuid[] default '{}') returns int language plpgsql security definer set search_path = '' as $$
declare hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; desde date; n int;
begin
  select s.value::date into desde from public.app_secrets s where s.key = 'mp_desde';
  if desde is null then return 0; end if; -- sin Mercado Pago conectado no hay cómo pagar
  update public.plans p set status = 'suspended', pause_reason = 'unpaid'
    where not p.free_forever and p.status <> 'suspended' and coalesce(p.trial_ends_at, p.paid_until) is not null
      and greatest(p.trial_ends_at, p.paid_until, desde) + 7 < hoy and p.employee_id <> all (p_menos)
      and not exists (select 1 from public.subscriptions s where s.employee_id = p.employee_id and s.status = 'authorized');
  get diagnostics n = row_count;
  return n;
end $$;

-- Lo que hace a mano quien administra Zenka.
create or replace function public.administrar_plan(p_employee uuid, p_que text) returns void language plpgsql security definer set search_path = '' as $$
declare hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if p_que = 'gratis' then update public.plans set free_forever = true, status = 'active', trial_ends_at = null, paid_until = null, pause_reason = null where employee_id = p_employee;
  elsif p_que = 'cobrar' then
    if exists (select 1 from public.employees e where e.id = p_employee and e.created_at < '2026-12-20') then raise exception 'Esa página no paga nunca.'; end if;
    update public.plans set free_forever = false, status = 'trial', trial_ends_at = hoy + 30, paid_until = null, pause_reason = null where employee_id = p_employee;
  elsif p_que = 'pausar' then update public.plans set status = 'suspended', pause_reason = 'manual' where employee_id = p_employee;
  elsif p_que = 'activar' then update public.plans set status = 'active', pause_reason = null, trial_ends_at = case when free_forever then null else greatest(trial_ends_at, hoy) end where employee_id = p_employee;
  elsif p_que = 'pago' then update public.plans set status = 'active', pause_reason = null, paid_until = (greatest(trial_ends_at, paid_until, hoy) + interval '1 month')::date where employee_id = p_employee and not free_forever;
  elsif p_que = 'dias' then update public.plans set status = 'trial', pause_reason = null, trial_ends_at = greatest(trial_ends_at, paid_until, hoy) + 15 where employee_id = p_employee and not free_forever;
  else raise exception 'No se entendió qué hacer con ese plan.';
  end if;
  if not found then raise exception 'No encontramos el plan de ese peluquero.'; end if;
end $$;

-- La revisión de todos los días: le avisa a la función "suscripcion" que mire cómo va cada uno. Hasta que se conecta Mercado Pago no hace nada.
create or replace function public.cobros_del_dia() returns void language plpgsql security definer set search_path = '' as $$
declare a_donde text; clave text;
begin
  select s.value into a_donde from public.app_secrets s where s.key = 'tarea_url';
  select s.value into clave from public.app_secrets s where s.key = 'tarea_clave';
  if a_donde is null or clave is null then return; end if;
  perform net.http_post(url := a_donde, body := '{"accion":"diaria"}'::jsonb, headers := jsonb_build_object('content-type', 'application/json', 'x-zenka-tarea', clave), timeout_milliseconds := 60000);
end $$;

revoke execute on function public.cobro_cuidar(), public.anotar_cobros(uuid, jsonb), public.pausar_impagos(uuid[]), public.administrar_plan(uuid, text), public.cobros_del_dia() from public, anon, authenticated;
grant execute on function public.anotar_cobros(uuid, jsonb), public.pausar_impagos(uuid[]), public.administrar_plan(uuid, text) to service_role;


-- 4. CONTROL FINAL. Si algo no coincide, se deshace todo lo de arriba.

do $$
declare faltan int; distintos int; tocadas int; cobradas int;
begin
  select count(*) into faltan from antes a where not exists (select 1 from public.appointments t where t.id = a.id);
  select count(*) into distintos from antes a join public.appointments t on t.id = a.id
    where a.huella <> md5(row(t.employee_id, t.service_id, t.recurring_id, t.client_name, t.client_phone, t.date, t.start_time, t.end_time, t.status, t.price, t.created_at)::text);
  select count(*) into tocadas from paginas_antes a left join public.employees e on e.id = a.id where e.id is null or a.huella <> md5(row(e.*)::text);
  select count(*) into cobradas from public.employees e left join public.plans p on p.employee_id = e.id where e.created_at < '2026-12-20' and p.free_forever is not true;
  if faltan > 0 or distintos > 0 or tocadas > 0 or cobradas > 0 then
    raise exception 'Se deshizo todo: faltaban % turnos, % cambiaron, se tocaron % páginas y % de las de antes quedaban pagando.', faltan, distintos, tocadas, cobradas;
  end if;
end $$;

commit;

select (select count(*) from public.appointments) as turnos, count(*) as peluqueros, count(*) filter (where p.free_forever) as no_pagan_nunca, count(*) filter (where e.paused) as en_pausa,
  (select value from public.app_config where key = 'precio_mensual') as precio from public.employees e left join public.plans p on p.employee_id = e.id;
