# Zenka: turnos para peluquerías

Hay una peluquería usándola todos los días. Leé también el README.

## Lo que no se toca

- **Ningún turno se borra.** Cancelar es cambiar el estado a `cancelado`. La base no deja borrar turnos, servicios, clientes fijos ni peluqueros (`no_borrar()` en `supabase_zenka.sql`): no saques ese freno.
- **Todo lo que guarda un turno se puede repetir sin duplicarlo.** El número del turno se crea en el teléfono (`src/lib/id.ts`), porque la respuesta se puede perder con mala señal.
- **Cada peluquero, solo lo suyo.** Un panel y una página por peluquero. Nunca un panel con varios juntos ni una agenda mezclada. En `/gestion` se ven los planes, no los turnos.
- **La base real es de un negocio que está trabajando.** No hagas pruebas ahí. Los cambios de base, las funciones y publicar van solo con el visto bueno del dueño del proyecto, y con la peluquería cerrada.
- **La primera peluquería no paga nunca.** Tampoco las que tengan `free_forever`. La base no deja armarles un cobro, y no se les muestra nada de pagar.
- **Ante la duda, no se pausa a nadie.** Si Mercado Pago no contesta, o la cuenta que cobra tiene un problema, nadie pierde su página por eso.
- **La clave de Mercado Pago** la pega quien administra en `/gestion` y queda en `app_secrets`, que nadie puede leer desde internet. No va en el código, en un mensaje ni en un registro. Este repositorio es público.
- Los datos de los clientes son privados: ni nombres ni teléfonos en ejemplos, capturas o mensajes de commit.

## Cómo tiene que verse

- **Cada peluquero elige el diseño de su página** en Ajustes, Diseño: Negro, Revista, Clásico, Estudio, Afiche o Sastre (`src/lib/diseno.ts`, `src/pages/publico/Cabecera.tsx` y los bloques `data-diseno` de `src/index.css`). El de siempre es Negro. A nadie se le cambia el diseño solo.
- El panel, la gestión y las páginas de venta van siempre en Negro. Lo que sigue describe ese diseño.
- Nada de colores flúor, brillos, vidrio borroso ni todo redondeado: al dueño del proyecto le parecen feos y hechos con IA. Los colores son de pintura (`tono` en `src/lib/franja.ts`).
- Con `?diseno=revista` en el link de un peluquero se ve una muestra: no guarda nada y no deja reservar.
- Negro, blanco y el poste de barbería. Títulos enormes, en mayúscula y letra angosta (`titulo`), y las fotos siempre en blanco y negro (`Portada`). Es el estilo que eligió el dueño del proyecto entre cuatro.
- El único color es el del poste, y cada peluquero elige el suyo (`src/lib/franja.ts`). Va en el poste, en las franjas y en la mejor barra de los números. En ningún otro lado.
- Lo blanco es lo que está elegido o lo que hay que tocar. Una sola cosa blanca importante por pantalla.
- Que no se parezca a Canchazo. Tampoco papel recortado, ni verde con dorado y letra fina: ya se probaron y no van.
- El día se elige con el calendario del teléfono (`<input type="date">`), no con una grilla propia.
- No escribas colores sueltos: usá los nombres de `src/index.css` (`fondo`, `panel`, `realce`, `campo`, `tinta`, `suave`…).
- La letra es Mona Sans, y los títulos de Revista, Clásico y Afiche usan Gloock, Bevan y Anton. Todas están recortadas a lo que se usa en castellano (`src/letra`). Si hace falta un signo que no está, hay que volver a recortarla.
- Los botones tienen 44 px de alto o más. Se revisa en un iPhone (Safari) de 390 de ancho, y que nada se salga a 320.

## Cómo se escribe

- En castellano de acá, corto y claro. Los errores dicen qué pasó y qué hacer.
- Los nombres del código también van en castellano, como lo que ya hay.
