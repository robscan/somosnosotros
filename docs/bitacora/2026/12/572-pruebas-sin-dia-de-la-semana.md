# 572 · OL-538 · Pruebas que no dependan del día de la semana

**Fecha:** 2026-12-14 (lunes). **Rama:** `pruebas-sin-dia-de-la-semana` (desde `origin/main` `dbdddbf7`). **Quién:** operador del gestor de
cambios (Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** **solo pruebas**, sin código de la app, sin migración y
sin tocar funciones de la base. Rama subida sin PR. Nada se tocó en producción ni en la base real.

**El problema:** el domingo 13 de diciembre de 2026 el trabajo `contratos` de la CI falló en el PR #672, que no tocaba la base:
`supabase/tests/pg/instagram-sin-material-rapida.test.mjs`, comprobación «+14 h: el lunes a las 00:00 de su zona entra y el domingo 23:59 no».
La corrida empezó a las 14:37 UTC (08:37 de México). El reintento pasó, pero fue el lunes 14 a las 15:30 UTC, no el mismo domingo.

**Lo pedido** (founder, 2026-12-14): «No entiendo la regla de no publicar el domingo, por su puesto que si hay que publicar es fin de semana,
nuestros días dias mas fuertes son esos.» y, a la propuesta del gestor de corregir la prueba para que dé lo mismo cualquier día: «Sí, encárgalo».

## La causa

**El fallo es de la prueba, no de la función.** `instagram_falta_material(p_ciudad, p_desde)` mira los eventos desde el lunes `p_desde` a las
00:00 de la zona de cada evento **o desde ahora, si eso ya pasó** (`greatest(p_desde::timestamp at time zone z.zona, now())`). Eso es lo
correcto: lo que ya pasó no es «la próxima fecha».

La prueba siembra los bordes de la ventana en «el lunes que viene» (`siguiente = lunes de esta semana + 7`) y da por hecho que todos quedan en el
futuro. No es así en Kiritimati (+14 h): el lunes a las 00:00 de allá es **el domingo a las 10:00 UTC, las 04:00 de México**. Desde ese momento
y hasta que en México termina el domingo, el evento «lunes 00:00» de Kiritimati ya pasó y `now()` lo recorta (con razón). El artista de
Kiritimati se queda solo con su fecha del día 29, cae detrás de los 105 de «la masa» y el tope de 100 lo deja fuera: la comprobación recibe
`undefined` (por eso la CI no imprimió detalle).

**Ventana exacta del fallo:** todos los domingos de México **de las 04:00:01 a las 23:59:59** (de domingo 10:00:01 UTC a lunes 05:59:59 UTC).
No falla todo el domingo: de las 00:00 a las 04:00 de México pasa. El caso de −11 h (Pago Pago) nunca falla: su lunes 00:00 es el lunes a las
05:00 de México, cuando la prueba ya calcula la semana siguiente.

## Cómo se reprodujo (sin tocar la función)

En el repo no hay un mecanismo para fijar el reloj en las pruebas pg, y `now()` dentro de la función (con `search_path = ''`) no se puede
sustituir sin cambiarla. Se armó un banco **fuera del repo** (carpeta temporal de la sesión, no se sube):

1. Una copia de `scripts/test-db.mjs` crea la base de prueba local de siempre, aplica las 136 migraciones y luego, **solo en esa base
   desechable**, crea `public.reloj_ahora()` (un ahora que se puede mover) y redefine con `pg_get_functiondef` la función con `now()` → ese reloj.
2. Una copia de la prueba con `now()` → el mismo reloj (también en la «de antes» que la prueba crea desde la migración 20261029240000).
3. Corre la prueba una vez por instante, todos en la misma base (la prueba deshace todo al final).

Con la prueba de `main` esto reproduce el fallo de la CI exactamente (mismo mensaje, mismo instante 2026-12-13 14:38:40 UTC).

## El arreglo (solo en la prueba)

`supabase/tests/pg/instagram-sin-material-rapida.test.mjs`:

1. **Los bordes se siembran dos semanas adelante** (`siguiente = lunes + 14`). El borde más temprano (domingo 23:59 de Kiritimati de la víspera)
   queda al menos seis días en el futuro, corra el día y la hora que corra. Se siguen probando los cuatro bordes en +14 h y −11 h (lunes 00:00
   entra, domingo 23:59 no, día 29 23:59 entra, día 30 00:00 no) y el pedido de la semana (`semana = p_desde`).
2. **La comparación fila por fila con la de antes** recorre ahora cuatro semanas: la anterior, esta, la que viene (la que se usaba antes) y la
   de dentro de dos.
3. **«Lo que ya pasó no es la próxima fecha»** usaba «ayer a las 20:00» y se leía desde el lunes de esta semana: en lunes, «ayer» caía antes de
   la ventana y `now()` no llegaba a probarse (pasaba por la fecha, no por el reloj). Ahora el evento es de **hace una hora**, el siguiente
   **mañana a esta hora**, y se lee desde el lunes anterior (esa ventana empezó hace siete días o más): lo de hace una hora siempre está dentro y
   solo lo saca `now()`.

**Que sigue mordiendo:** con el mismo banco se rompió la función a propósito (solo en la base desechable) y la prueba arreglada lo detecta en
miércoles, en el domingo de la CI y en lunes 00:30 de México:

| Rotura simulada | Lo que falla en la prueba arreglada |
|---|---|
| El lunes en UTC en vez de en la zona del evento | +14 h, −11 h y la comparación con la de antes |
| La ventana de 31 días en vez de 30 | «el día 30 a las 00:00 ya no» (y la de antes) |
| Sin `now()` (no recorta lo que ya pasó) | «lo que ya pasó no es la próxima fecha» y la comparación |

## Simulación: días y horas

98 instantes: cada 2 horas de una semana entera (del lunes 7 de diciembre a las 00:00 de México al lunes 14 a las 00:00) más los críticos
(lunes 00:00 de Kiritimati ±1 min y ±1 s, la hora exacta de la CI, cambio de día en México y en UTC, lunes 00:00 de Pago Pago) y cinco domingos
más (27 dic, 3 ene con cambio de año en la ventana, 28 feb fin de mes, 14 mar y 7 nov, domingos de cambio de horario en EE. UU.; México y las dos
islas no cambian de horario).

Por día (hora de México):

| Día | Instantes | Prueba de `main` | Prueba arreglada |
|---|---|---|---|
| lun 7 dic | 12 | 12 de 12 | 12 de 12 |
| mar 8 | 12 | 12 de 12 | 12 de 12 |
| mié 9 | 12 | 12 de 12 | 12 de 12 |
| jue 10 | 12 | 12 de 12 | 12 de 12 |
| vie 11 | 12 | 12 de 12 | 12 de 12 |
| sáb 12 | 13 | 13 de 13 | 13 de 13 |
| **dom 13** | 18 | **5 de 18** | 18 de 18 |
| lun 14 | 2 | 2 de 2 | 2 de 2 |
| dom 27 dic, 3 ene, 28 feb, 14 mar, 7 nov (08:00 o 09:00) | 5 | **0 de 5** | 5 de 5 |

El domingo 13, en detalle:

| UTC | México | Kiritimati | `main` | Arreglada |
|---|---|---|---|---|
| dom 06:00 | dom 00:00 | dom 20:00 | pasa | pasa |
| dom 08:00 | dom 02:00 | dom 22:00 | pasa | pasa |
| dom 09:58 | dom 03:58 | dom 23:58 | pasa | pasa |
| dom 09:59:30 | dom 03:59 | dom 23:59 | pasa | pasa |
| dom 10:00:00 | dom 04:00 | lun 00:00 | pasa | pasa |
| dom 10:00:01 | dom 04:00:01 | lun 00:00:01 | **falla** | pasa |
| dom 12:00 | dom 06:00 | lun 02:00 | **falla** | pasa |
| dom 14:00 | dom 08:00 | lun 04:00 | **falla** | pasa |
| dom 14:38:40 (la CI) | dom 08:38 | lun 04:38 | **falla** | pasa |
| dom 16:00 a 22:00 (cada 2 h) | dom 10:00 a 16:00 | lun 06:00 a 12:00 | **falla** (4 de 4) | pasa |
| dom 23:59:59 / lun 00:00 (cambio de día UTC) | dom 17:59 / 18:00 | lun 13:59 / 14:00 | **falla** | pasa |
| lun 02:00, 04:00 | dom 20:00, 22:00 | lun 16:00, 18:00 | **falla** | pasa |
| lun 05:59:59 | dom 23:59:59 | lun 19:59 | **falla** | pasa |
| lun 06:00 | lun 00:00 | lun 20:00 | pasa | pasa |
| lun 11:00 | lun 05:00 | mar 01:00 | pasa | pasa |

Totales: `main` 80 de 98 pasan (los 18 que fallan, todos domingo después de las 04:00 de México, y todos en «+14 h»); arreglada **98 de 98**.

## Otras pruebas con el mismo defecto

Se buscaron en `supabase/tests/`, `src/**/*.test.*` y `scripts/**` las que usan el reloj real con semana, lunes, domingo o fin de mes, y se
corrieron **todas** con el reloj movido:

- **Vitest** (`npm test`, 5 376 pruebas): una configuración aparte (fuera del repo) que fija `Date` con `vi.setSystemTime` en 15 instantes
  (incluidos los domingos críticos, fin de año y fin de mes). En todos fallan las mismas 8, también en el instante de hoy: son pruebas que usan
  sus propios temporizadores falsos y chocan con el reloj del banco (`sondeo`, `pushCliente`, `respaldoSW`, `api/documento`,
  `lugares/[id]/page`), no dependen del día. Con la lista de fallos de hoy y la del domingo 20 a las 08:38 de México comparadas: idénticas.
  **Ninguna prueba de Vitest depende del día.**
- **Banco pg completo** (las 94 pruebas, 3 244 comprobaciones), con todo `now()`/`clock_timestamp()` de funciones, valores por omisión y la
  política que lo usa, incluidos los valores por omisión de los parámetros, movidos al instante simulado. 12 instantes, todos posteriores a hoy:
  hoy +5 min; mar 15 dic 03:00; mié 16 12:00; vie 18 23:30; sáb 19 18:00 (cambio de día UTC); dom 20 03:59, 08:38, 18:30 y 23:59; lun 21
  00:00 (todo hora de México); jue 31 dic 20:00 (año nuevo en UTC); dom 28 feb 2027 12:00 (fin de mes). **0 fallos en los 12** (unas 2 919
  comprobaciones cada vez; `security-advisor` se saca de este banco porque reprueba, con razón, las dos funciones del reloj simulado). Una
  primera vuelta sin mover los valores por omisión de los parámetros dio fallos en `ciudades-agregadas`, `ciudades-centro-eventos` y una vez
  en `instagram-semana` («Publicar ahora»): eran del banco (la función seguía con el `now()` real en su parámetro por omisión), y
  desaparecieron al corregirlo. **Ninguna otra prueba pg depende del día.**

**Por confirmar** (revisadas a mano, sin fallo en la simulación; quedan anotadas por si un día muerden):

- `supabase/tests/pg/instagram-material.test.mjs:124-174`: depende del día (ramas «si hoy es domingo»), pero las ramas cubren el domingo; sana.
- `supabase/tests/pg/instagram-semana.test.mjs:36` y `rutina-fichas.test.mjs:69`: siembran en el lunes de la semana que viene, sin bordes de
  zona: no las alcanza `now()`.
- `supabase/tests/pg/campana-tu-anio.test.mjs:126` y `tu-anio-en-redes.test.mjs:136`: `date_trunc('week', now())` en México; la campaña tiene
  fechas fijas (11 al 31 de diciembre); dejarán de probar lo mismo después del 31 de diciembre de 2026, por fecha, no por día de la semana.
- `supabase/tests/pg/semana-miercoles.test.mjs:31`: miércoles de la semana que viene (+9 días): siempre futuro.

**Fuera de esta pieza:** la regla «el domingo descansa» que el founder no entiende existe en la base (`instagram_semana`; la prueban
`instagram-semana.test.mjs:109` y `instagram-material.test.mjs:137,174`). Cambiarla es producto y migración: otra pieza.

## Verificación

- `npm run lint`: 0 errores (2 avisos que ya estaban). `npm run typecheck`: verde. `npm test`: 338 archivos, **5 376 pruebas, 0 fallaron**.
- `TEST_DATABASE_URL=postgres://127.0.0.1:5432/sn_control npm run test:db` (banco local real, reloj real, con el arreglo): 136
  migraciones, **3 244 pruebas, 0 fallaron**, dos veces (lunes 14 dic, hacia las 13:00 y las 13:50 de México).

## Lo que no se pudo probar

- El reloj se simuló sustituyendo `now()` en una base desechable, no moviendo el reloj del servidor (no hay `faketime` instalado y no se instaló
  nada). Es fiel para esta función, que solo usa `now()`; en el banco completo es una aproximación (las fechas fijas escritas en otras pruebas no
  se mueven, por eso en el banco completo solo se simularon instantes posteriores a hoy; la prueba de esta pieza siembra todo relativo al ahora y sí se simuló también la semana pasada).
- No se corrió en la CI de GitHub un domingo: la prueba real será el próximo domingo, 20 de diciembre, después de las 04:00 de México.
