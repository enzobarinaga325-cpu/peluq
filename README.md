# Zenka

Turnos para peluquerías y barberías. Cada peluquero tiene su página, donde sus clientes sacan turno, y su propio panel. Nadie ve lo de otro.

| Dirección | Qué es |
| --- | --- |
| `/nombre` | La página de un peluquero: elegir servicio, día y hora |
| `/nombre/mis-turnos` | El cliente ve y cancela los suyos con su celular |
| `/panel` | El panel de cada peluquero: agenda, clientes, números y ajustes |
| `/peluqueros` | La página de venta |
| `/registro` | Un peluquero se crea su página solo |
| `/gestion` | Quien administra Zenka: qué peluqueros hay, quién paga y la cuenta de Mercado Pago |

En la dirección original (`zenka.pages.dev`), el inicio lleva a la página del primer peluquero, como siempre.

## Para trabajar

```
npm install
npm run dev
npm run build
```

Hacen falta dos datos en `.env.local`: `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. En Cloudflare ya están cargados.

## Cómo se publica

1. **La base.** Primero va `supabase_zenka_urgente.sql` (la copia de los turnos y la puerta de `busy_slots` cerrada; no cambia nada más) y después `supabase_zenka.sql`. Si cambió, se corre entero en el editor SQL de Supabase. Se puede correr las veces que haga falta. Primero guarda una copia de los turnos y, si al final falta o cambió alguno, deshace todo.
2. **La suscripción.** `supabase_suscripcion.sql`, igual de cuidadosa: si falta un turno, deshace todo. Después de publicar las funciones va `supabase_suscripcion_tarea.sql`, que programa la revisión de las 9 de la mañana.
3. **Los diseños.** `supabase_diseno.sql` agrega la columna donde cada peluquero guarda su diseño. Mientras no esté, la página anda igual y el panel no ofrece diseños.
4. **Las funciones**, en `supabase/functions`: `cuentas` crea cuentas y cambia contraseñas, y `suscripcion` habla con Mercado Pago. Van sin verificación de JWT: los permisos se controlan adentro.
5. **La página.** Al subir a `main`, Cloudflare la publica sola. Conviene hacerlo con la peluquería cerrada.

Los demás archivos `supabase_*.sql` son la historia de la base: ya se corrieron y no hay que repetirlos.

## La suscripción

Un peluquero nuevo tiene un mes gratis, sin tarjeta. Después paga por mes con una suscripción de Mercado Pago, que cobra directo la cuenta de quien administra Zenka. El precio y la cuenta se cargan en `/gestion`.

- Se suscribe desde su panel, en Ajustes, Mi cuenta. Si lo hace antes de que se le termine el mes gratis, el primer cobro cae cuando se le termina.
- Si no se suscribe, su página sigue abierta 7 días más y después queda en pausa: los clientes no pueden sacar turno, pero su agenda y sus turnos siguen ahí. Al pagar se abre sola.
- Cada peluquero tiene su propio link de pago (un plan de Mercado Pago). Lo que se guarda en `subscriptions` sale siempre de preguntarle a Mercado Pago, nunca de lo que diga la página: al abrir Mi cuenta, al abrir `/gestion` y todas las mañanas.
- Los que ya estaban antes de esta versión no pagan nunca (`plans.free_forever`).

## Cómo está armado

- `src/pages/publico`: lo que ve el cliente. Habla con la base sin la biblioteca de Supabase, para abrir rápido con mala señal.
- `src/pages/panel`: el panel del peluquero.
- `src/pages/venta`, `src/pages/gestion`: la venta, el alta y la administración.
- `src/lib/turnos.ts`: qué horarios se ofrecen. `src/lib/fijos.ts`: los clientes de todas las semanas.
- `src/lib/plan.ts`: cómo está cada uno con su pago.
- `functions/`: corre en Cloudflare. Arma la vista previa del link en WhatsApp y el archivo para el calendario.
