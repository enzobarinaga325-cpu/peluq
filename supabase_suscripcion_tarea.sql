-- La revisión de todos los días a las 9 de la mañana: le pregunta a Mercado Pago cómo va cada suscripción.
-- Solo para el proyecto en Supabase, porque usa pg_cron y pg_net. Va después de supabase_suscripcion.sql y de publicar la función "suscripcion".
-- Se puede correr de nuevo: con el mismo nombre, la tarea se reemplaza.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule('zenka-cobros', '0 12 * * *', $$ select public.cobros_del_dia(); $$); -- 12 en hora universal son las 9 en Argentina

select jobname, schedule, active from cron.job where jobname = 'zenka-cobros';
