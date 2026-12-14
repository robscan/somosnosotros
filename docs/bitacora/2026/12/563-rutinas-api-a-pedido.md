# 563 · OL-529 · Las rutinas que gastan créditos de la API corren solo a pedido

**Fecha:** 2026-12-12. **Rama:** `gestor-rutinas-a-pedido`. **Quién:** el chat gestor. **Sin código ni migración.** **Producción:** una fila de `configuracion` cambiada, con respaldo.

## El pedido (founder, 12 de diciembre de 2026, textual)

«Nota de optimización de recursos: Detén cualquier tarea automática que use créditos de la API, me refiero a las que buscan artistas o lugares, solo se detonarán bajo solicitud de usuario. Formala en la cola de trabajo, seguimos con objetivo de artistas como te dije.»

## Qué se revisó

- **Cron de Vercel** (`vercel.json`): `/api/recordatorios`, `/api/purgar-sitios-privados` y `/api/rutinas/correr` (12:00 UTC). Solo el tercero usa la API de Anthropic: da pasos de las corridas vivas y, antes, `programarSemanales` (`src/lib/rutinas/semanales.ts`) deja la corrida semanal «Completar fichas» de cada ciudad abierta o en investigación si `configuracion.rutina_fichas_semanal.activa` es verdadero.
- **pg_cron en Supabase:** `avisos-pendientes`, `rutinas-latido` (solo despierta al motor si hay corridas vivas) y `redes-latido` (publicaciones de Instagram ya programadas). Ninguno crea corridas.
- **Corridas de los últimos 30 días:** 20 «fichas» automáticas (`creado_por` vacío, `parametros.semanal = true`) el 14, 22 y 29 de noviembre y el 7 de diciembre, en las 5 ciudades; 17 «agendas» lanzadas por una persona. Gasto registrado: 0,00 USD (el crédito venció el 11 de noviembre).
- **Tareas programadas de la Mac:** las invitaciones diarias al CAPO (correo, sin API) y la revisión semanal legal de Casalo (otro proyecto). Tareas en la nube: ninguna.

## Qué se hizo

- Respaldo de la fila en `privado/respaldos/configuracion-rutina_fichas_semanal-2026-12-12.json` (fuera de git).
- En una transacción: `rutina_fichas_semanal.valor.activa = false` y `cambiado_en` al momento. Lectura posterior: `{"activa": false, "tope_usd": 0.5, …}`. Con el interruptor apagado `programarSemanales` devuelve 0 y no deja corridas; la del 14 de diciembre ya no sale.
- Regla en `OPEN_LOOPS.md` (Decidido): las búsquedas con la API se detonan solo desde Administración por una persona.

## Pendiente (no urgente)

- Si se quiere que ni siquiera exista la opción, una pieza de código puede quitar el interruptor semanal de Administración › Rutinas y `programarSemanales`. Hoy basta con dejarlo apagado.
