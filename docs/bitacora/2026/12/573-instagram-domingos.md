# 573 · OL-539 · Instagram también publica los domingos

**Fecha:** 2026-12-14 (lunes). **Rama:** `instagram-domingos` (desde `origin/main` `262d9ca2`). **Quién:** operador del gestor de cambios
(Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** código, pruebas y **una migración sin aplicar**
(`20261214100000_instagram_domingos.sql`; la aplica el gestor). Rama subida sin PR. Nada se tocó en producción ni en la base real; nada se publicó
en Instagram.

**Lo pedido** (founder, 2026-12-14): «No entiendo la regla de no publicar el domingo, por su puesto que si hay que publicar es fin de semana,
nuestros días dias mas fuertes son esos.» El gestor le explicó que la semana de Instagram descansa los domingos y le preguntó si quería que
publicara también ese día: «si publica los domingos».

## La regla de antes (OL-479, bitácora 511)

| Día | Qué sale | Hora (de la ciudad) |
|---|---|---|
| Lunes | Artista (ficha completa) | 7:00 pm |
| Martes | Evento del día | 9:00 am |
| Miércoles | Lugar | 7:00 pm |
| Jueves | «Esta semana» (carrusel con los 3 del fin) | 9:00 am |
| Viernes | Artista con fecha el fin | 7:00 pm |
| Sábado | Evento del día | 9:00 am |
| Domingo | **Descanso** (o un lugar, si se pedía a mano) | — |

Quién la genera: la app (`armarSemana` en `src/lib/instagram/semana.ts`), al abrir Administración › Instagram › Semana o los miércoles a las
9:00 con el latido de redes (OL-487). La base solo guarda lo que manda la app (`instagram_semana_guardar`, que nunca miró el día) y comprueba al
«Programar» o «Publicar ahora» un día sin publicación (`instagram_semana_programar`).

Dónde se trataba el domingo como descanso (todos revisados):
- `REGLA[7]` = descanso y `sugerirDia` devolvía null el domingo (`src/lib/instagram/semana.ts`); el resumen añadía «el domingo descansa».
- `cargarSemana` no sugería nada el domingo y `sinArmar` decía «La cuenta descansa» (`src/app/admin/instagram/semana.ts`).
- La hoja del día: «Los domingos la cuenta descansa: así la semana lleva seis publicaciones y ninguna se pisa con otra.» (`HojaDia.tsx`).
- La base: `instagram_semana_programar` lanzaba «Los domingos la cuenta descansa.» (última definición: migración 20261128100000; antes
  20261029240000 y 20261029320000). Ninguna otra función mira el domingo (`_guardar`, `_cambiar`, `_quitar`, `instagram_candidatos`,
  `instagram_semana_por_armar` no).
- El respaldo local (`fixture.mjs`) imitaba el rechazo de la base. Las pruebas pg y de componentes lo afirmaban. Documentos de producto
  (`DEFINICION.md`, `PLAN.md`): no lo mencionan. Los prototipos viejos de `scripts/ops/auditoria-ui/prototipo/` y la captura de OL-479 lo dicen;
  son historia y no se tocaron.

## Lo que cambió

**Qué sale el domingo: el evento del día, a las 9:00 am en la hora de la ciudad**, igual que el martes y el sábado: el de más señal de ese
domingo (destacado, «Voy», «Me interesa»; a igual señal, el que tiene cartel; sin cartel sale con el cartel de la app, OL-518), que no haya
salido ya ni sea un festival. **Sin eventos ese domingo, descansa y lo dice** («No hay eventos ese día.»), que es el respaldo que la regla ya
usa para los días de evento. La semana pasa de seis a siete publicaciones.

Por qué el evento del día: el founder dijo que el fin de semana es lo más fuerte, y lo más fuerte del fin es lo que pasa ese día; el domingo
ya tenía la forma de los días de evento (9:00 am, la hora en que la gente decide su día). No se inventó ningún tipo nuevo.

Consecuencia: el evento del domingo se elige **antes** que «Esta semana» (como el del sábado), así que el carrusel del jueves lleva otros tres
del fin (`orden = [5, 1, 3, 2, 6, 7, 4]`). Nada se repite en la semana.

Archivos:
- `src/lib/instagram/semana.ts`: `REGLA[7]` = evento del día 9:00; fuera la rama de descanso por regla; `sugerirDia` ya no devuelve null el
  domingo; `resumenSemana` ya no dice «el domingo descansa».
- `src/app/admin/instagram/semana.ts`: el domingo entra en las sugerencias; un descanso **sin motivo** (el domingo guardado antes de OL-539)
  cuenta como día sin publicación, así la semana en curso ofrece «Programar» ese domingo; `sinArmar` ya no dice «La cuenta descansa».
- `src/app/admin/instagram/SemanaInstagram.tsx`: un día de evento sin eventos (el domingo incluido) abre su hoja al tocarlo, que conserva
  «Poner un lugar este día» (antes el domingo lo ofrecía; no se quita una salida que existía).
- `src/components/instagram/HojaDia.tsx`: sin el texto de los domingos; un descanso sin motivo dice «Este día no lleva publicación.» (sin
  texto de ayuda nuevo).
- `src/app/admin/instagram/accionesSemana.ts`: solo el comentario de «Poner un lugar este día».
- `scripts/ops/auditoria-ui/respaldo-local/fixture.mjs`: el respaldo ya no rechaza el domingo (como la base nueva).
- `supabase/migrations/20261214100000_instagram_domingos.sql`: `instagram_semana_programar` sin la comprobación del domingo (misma firma;
  todo lo demás, copia exacta de 20261128100000).

**Se conserva el tipo `descanso`** en la tabla, su estado y la restricción `instagram_semana_descanso`: hay filas históricas con él y es lo que
guarda un día sin nadie (sin artistas con material, sin eventos). Solo deja de generarse por ser domingo. **Sin `update` de datos.**

## Topes

Ningún tope propio cuenta publicaciones por día o por semana: el único es el de la API de Instagram (`content_publishing_limit`, 100 en 24 h;
`cupo()` en `src/lib/instagram/api.ts`, que el trabajador consulta antes de publicar). Un día más suma una publicación por semana y ciudad. La
campaña «Tu año» (OL-527) sale a las 12:00 y 4:00 pm hasta el 31 de diciembre: el domingo a las 9:00 am no se le encima.

## Migración: **aplicar antes del despliegue** (sirve en cualquier orden)

Solo afloja una comprobación (quita el rechazo del domingo en `instagram_semana_programar`); no quita nada que el código viejo use. Con la
migración y el código viejo, la pantalla sigue igual (el código viejo nunca manda un domingo a «Programar»). Con el código nuevo y la base vieja,
la semana se arma bien (`instagram_semana_guardar` acepta el domingo), pero «Programar» un domingo daría «Los domingos la cuenta descansa.».
Por eso: **aplicar antes**, para que «Programar» el domingo funcione en cuanto llegue la pantalla.

## La semana en curso (14 al 20 de diciembre)

La armó el código viejo (el latido del miércoles 9): el domingo 20 está guardado como descanso, sin motivo. La migración no lo toca. Con el
código nuevo desplegado:
- En Administración › Instagram › Semana, el renglón «Dom 20» deja de decir «Descanso» y trae la sugerencia de la regla («Dom 20 · 9:00 am ·
  Evento del día», «Sin programar: prográmalo»). Tocarlo abre su hoja; «Programar» lo pone en la cola a las 9:00 am (la base lo toma: un día
  que descansa se puede programar). Si ese domingo no hay eventos, el renglón dice «No hay eventos ese día.» y su hoja ofrece «Poner un lugar
  este día» (7:00 pm).
- **Si nadie lo programa, el domingo 20 no sale nada** (como cualquier día sin publicación).
- La semana del 21 al 27 la arma el latido el miércoles 16 a las 9:00: si el código ya está desplegado, el domingo 27 sale solo con su evento;
  si no, queda como descanso y se programa igual desde la pantalla.

## Por confirmar (decidido por el operador)

- **Qué sale el domingo:** el evento del día a las 9:00 am, y sin eventos, descansa. Alternativas: (a) sin eventos ese domingo, un lugar a las
  7:00 pm en vez de descansar (ya se puede a mano con «Poner un lugar este día»); (b) el domingo un artista o un lugar a las 7:00 pm siempre,
  dejando los eventos del domingo a «Esta semana».
- **«Esta semana» del jueves** ya no lleva el evento más fuerte del domingo (sale solo ese día). Si se prefiere que el carrusel lleve los más
  fuertes del fin aunque se repitan el domingo, es un cambio de una línea en el orden.

## Pruebas

- `src/lib/instagram/semana.test.ts`: siete días con la regla (ningún descanso con candidatos); el domingo, el evento del día a las 9:00 am
  (`salePara` en San Luis y en Madrid: el domingo de la zona de la ciudad); el domingo sin eventos (o solo con uno ya publicado o un festival)
  descansa y lo dice; `sugerirDia` el domingo; el resumen sin «el domingo descansa» y «7 programadas»; «Esta semana» sin el evento del domingo.
- `supabase/tests/pg/instagram-domingos.test.mjs` (nueva): la semana entera de siete días guardada con su cola, cada uno a su hora; el domingo
  a las 9:00 am de México; «Programar» un domingo que descansaba (fila de antes) en la misma fila y a su hora; no se pisa; solo la
  administración; el domingo sin candidato descansa con su motivo y «Poner un lugar»; el domingo de una ciudad en Madrid a las 9:00 de Madrid.
  Todo cae dos semanas o más adelante: no depende del día en que corre (OL-538).
- `instagram-material.test.mjs`: «el domingo sigue descansando» pasa a «el domingo se programa a su hora» (dentro de dos semanas); fuera los
  saltos de domingo y la rama `hoyEsDomingo` (hoy se publica ahora, sea el día que sea).
- `instagram-semana.test.mjs`: el descanso guardado sigue valiendo (rótulos nuevos; el tipo se conserva).
- `HojaDia.componentes.test.mjs`: el descanso sin motivo dice «Este día no lleva publicación.» y no habla del domingo.

## Verificación

- `npm run lint` (0 errores; 2 avisos que ya estaban), `npm run typecheck`, `npm test` (338 archivos, 5 379 pruebas).
- `TEST_DATABASE_URL=postgres://127.0.0.1:5432/sn_control npm run test:db`: 137 migraciones (con la nueva), 3 260 comprobaciones, 0 fallaron.
- `HojaDia.componentes.test.mjs`: 13 de 13.
- Capturas: `node scripts/ops/auditoria-ui/capturar-instagram-domingos.mjs . docs/rediseno/capturas-573` (app compilada contra el respaldo
  local, reloj fijo el jueves 8 de octubre de 2026 a las 10:30 de San Luis, Chrome real 390×844 a 2×, toques por coordenadas). Antes de abrir
  guarda el domingo 11 como lo guardaba el código viejo (descanso sin motivo). Recorrido en `docs/rediseno/capturas-573/recorrido.txt`, todo ok.

## Capturas (`docs/rediseno/capturas-573/`)

- `01-la-que-viene-390.png`: «La que viene» (12 al 18 de octubre) recién armada: «6 programadas · 2 por avisar», sin «el domingo descansa».
- `02-la-que-viene-domingo-390.png`: abajo, «OCA · Dom 18 · 9:00 am · Evento del día · Programado · con el cartel de la app», después
  «Leonora in the morning light» del sábado; el carrusel del jueves se llama «Del viernes 16 al sábado 17» (el del domingo sale solo).
- `03-esta-semana-domingo-sugerido-390.png`: «Esta semana»: el domingo 11, que el código viejo dejó en descanso, dice «Íñigo Montalvo:
  guitarra sola · Dom 11 · 9:00 am · Evento del día · Sin programar: prográmalo».
- `04-hoja-domingo-programar-390.png`: su hoja: «Dom 11 · 9:00 am · Evento del día», el cartel, el porqué («El evento de ese día con más
  señal.»), «con «Programar» sale sola el dom 11 a las 9:00 am en @smsnstrsapp» y el botón «Programar».
- `05-esta-semana-domingo-programado-390.png`: tras tocar «Programar»: «Dom 11 · 9:00 am · Evento del día · Programado».

## Lo que no se pudo probar

- La base real y la cuenta real de Instagram (prohibido en esta pieza): la publicación de un domingo de verdad se verá el primer domingo tras
  aplicar y desplegar.
- El latido del miércoles con el código nuevo se probó por la misma función que usa la pestaña (`armarSemana`), no con el latido corriendo.
- La captura usa el respaldo local, no el iPhone del founder.
