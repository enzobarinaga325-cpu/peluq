-- El diseño que cada peluquero elige para su página (src/lib/diseno.ts). Vacío: el negro de siempre.
-- Solo agrega una columna: no cambia ninguna página, ningún turno ni ningún permiso. Se puede correr las veces que haga falta.
alter table public.employees add column if not exists diseno text;
alter table public.employees drop constraint if exists employees_diseno;
alter table public.employees add constraint employees_diseno check (diseno is null or diseno ~ '^[a-z]{2,20}$');
notify pgrst, 'reload schema';
