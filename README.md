# Zenka

Turnos para peluquerías y barberías. Cada peluquero tiene su página, donde sus clientes sacan turno, y su propio panel. Nadie ve lo de otro.

| Dirección | Qué es |
| --- | --- |
| `/nombre` | La página de un peluquero: elegir servicio, día y hora |
| `/nombre/mis-turnos` | El cliente ve y cancela los suyos con su celular |
| `/panel` | El panel de cada peluquero: agenda, clientes, números y ajustes |
| `/peluqueros` | La página de venta |
| `/registro` | Un peluquero se crea su página solo |
| `/gestion` | Quien administra Zenka: qué peluqueros hay y cómo va el plan de cada uno |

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
2. **La función** `supabase/functions/cuentas`, que crea cuentas y cambia contraseñas. Va sin verificación de JWT: los permisos se controlan adentro.
3. **La página.** Al subir a `main`, Cloudflare la publica sola. Conviene hacerlo con la peluquería cerrada.

Los demás archivos `supabase_*.sql` son la historia de la base: ya se corrieron y no hay que repetirlos.

## Cómo está armado

- `src/pages/publico`: lo que ve el cliente. Habla con la base sin la biblioteca de Supabase, para abrir rápido con mala señal.
- `src/pages/panel`: el panel del peluquero.
- `src/pages/venta`, `src/pages/gestion`: la venta, el alta y la administración.
- `src/lib/turnos.ts`: qué horarios se ofrecen. `src/lib/fijos.ts`: los clientes de todas las semanas.
- `functions/`: corre en Cloudflare. Arma la vista previa del link en WhatsApp y el archivo para el calendario.
