# 552 · OL-518 · La semana de Instagram publica los eventos sin cartel con el cartel de la app

**Fecha:** 2026-11-28. **Rama:** `semana-sin-cartel` (desde `origin/main` afe2442e). **Quién:** operador del Gestor de cambios X (árbol aislado, sin
otros agentes). **Migración:** una, `20261128100000_semana_sin_cartel.sql` (por confirmar: el encargo decía «sin migración», ver §4). **Diseño:** ninguno
nuevo: el diseño 0 de «Crear cartel» (`tipo-franja`, `armarImagen`) y la portada «Repisa» firmada en OL-505.

## Qué pidió el founder (2026-11-28, textual)

«Si los eventos no tienen cartel publicamos con el nuestro.» La semana de San Luis del 30 de noviembre al 5 de diciembre dejó en descanso el martes 1,
el jueves 3 y el sábado 5 con «Ningún evento de ese día tiene cartel» y «Ningún evento del fin de semana tiene cartel» (la regla «solo con material» de
OL-488, bitácora 520).

## 1. Qué cambió

- **La regla de la semana** (`armarSemana`, `src/lib/instagram/semana.ts`): los eventos sin cartel vuelven a ser candidatos para el día del evento y para
  «Esta semana». Pesan menos: `porSenal` ya desempataba por cartel, y ahora la señal usa el mismo criterio de material que la base (`conCartel`, que es
  `cartelPublicable`: un cartel que la app no puede bajar cuenta como sin cartel; antes la señal miraba solo que hubiera dirección). La señal manda
  (destacado, «Voy», «Me interesa»); a igual señal gana el que tiene cartel. El motivo lo dice en llano: «El evento de ese día con más señal: 3 van.
  No tiene cartel: sale con el cartel de la app.» y, en «Esta semana», «… Uno no tiene cartel: sale con el cartel de la app.» (`motivoDeEvento`,
  `motivoDeSemana`, la frase en `CON_CARTEL_DE_LA_APP`). `SIN_CARTEL_DIA` y `SIN_CARTEL_FIN` dejan de existir: un día de evento solo descansa si no hay
  eventos («No hay eventos ese día.», «No hay eventos el fin de semana.», los motivos de siempre).
- **El trabajador** (`src/lib/redes/herramientas.ts`): `dibujar` ya no depende de `pedido_por`. Si el cartel no se puede bajar, carga lo del evento con
  `datosDelEvento` (a nombre de quien lo pidió o, en un día de la semana que nadie pidió, de nadie: solo dibuja) y sale el diseño 0 de Crear cartel,
  en 4:5 o en 9:16. Antes, un trabajo de la semana sin cartel lanzaba «sin datos para el diseño» y fallaba.
- **«Esta semana»** (`imagenesDeSemana`, `src/lib/instagram/ficha.ts`): un evento sin cartel aporta su cartel de la app a 4:5 (antes se saltaba). La
  herramienta recibe la base para cargarlo (`imagenesSemana(db, s, ahora)` en `trabajar.ts`). La portada no cambia: en su repisa el evento sin cartel
  lleva el símbolo SN, como se firmó en OL-505.
- **La pestaña Semana de Administración** (`src/app/admin/instagram/semana.ts`): el renglón de un día de evento o de «Esta semana» con algún evento sin
  cartel dice «Programado · con el cartel de la app» (también «Sale hoy…», «Publicando…» y la sugerencia «Sin programar: prográmalo · con el cartel de la
  app»); se mira el cartel de ahora, no el motivo guardado (si alguien sube el cartel después de armar la semana, el renglón deja de decirlo). La
  miniatura de un evento sin cartel es su cartel de la app (`/api/instagram/<evento>?mini=1`, la vista previa de siempre) en vez del símbolo SN. La hoja
  del día enseña el motivo («No tiene cartel: sale con el cartel de la app.»). Sin componentes nuevos.
- **«Cambiar»** el evento de un día (`candidatosDia`, `accionesSemana.ts`): ya lista también los eventos sin cartel (con «Sin cartel» en su línea, como la
  lista de eventos, y su miniatura de la app), primero los de más señal. La nota: «Los que no tienen cartel salen con el cartel de la app.» La hoja de
  «Esta semana» cuenta una imagen por evento.
- **El texto de la publicación y las etiquetas no cambian.**

## 2. Qué diseño usa cada tipo de evento

| Evento sin cartel | Lo que sale |
| --- | --- |
| Puntual, el día del evento (4:5 y su historia 9:16) | El diseño 0 de Crear cartel (`tipo-franja`), el mismo de la vista previa y de «Publicar» de un evento sin cartel |
| Exposición o taller, el día del evento | El mismo diseño 0 (ver «por confirmar») |
| En «Esta semana» | Su imagen del carrusel: el diseño 0 a 4:5; en la portada, su barra con el símbolo SN (Repisa, OL-505) |
| Festival | No entra al día del evento ni a «Esta semana» (como antes) |

## 3. Verificación

- `npm run lint`: 0 errores (2 avisos viejos, en archivos que no toqué). `npm run typecheck`: verde. `npm run build`: verde (la primera vez falló al
  bajar la letra de Google Fonts por la red del sandbox; la segunda, verde).
- `npm test`: **5 255 de 5 256**. La que falla es `src/app/nuevo/evento/alEditar.test.ts` («un sitio reservado de un evento que terminó hace más de
  siete días»): depende de la fecha de hoy (su evento es del 14 de noviembre y ya pasaron más de siete días); no la toca esta pieza.
- Nuevas o cambiadas: `src/lib/instagram/semana.test.ts` (día de evento y «Esta semana» con eventos sin cartel; a igual señal gana el de cartel; el
  cartel ajeno cuenta como sin cartel y no se descarta; los motivos), `src/lib/redes/herramientas.test.ts` (nuevo: las herramientas reales con el dibujo
  de mentira: sin cartel y sin `pedido_por` dibuja el diseño 0 a nombre de nadie en 4:5 y 9:16; con quien lo pidió, a su nombre; con cartel no carga
  nada; «Esta semana» no se salta al sin cartel; y un trabajo de la semana con `imagen = null` y `pedido_por = null` de punta a punta: dibuja, publica,
  anota con `publicado_por` null y cierra su día).
- `npm run test:db` contra un PostgreSQL local (en el scratchpad, sin red): **134 migraciones, 3 153 pruebas, 0 fallaron**. En
  `supabase/tests/pg/instagram-material.test.mjs`, «un evento sin cartel, tampoco» pasa a «un evento sin cartel se programa» y «“Esta semana” con un
  evento sin cartel, también»; uno que ya no se ve sigue sin programarse.
- El respaldo local (`fixture.mjs`) ya no pide cartel propio a un evento al programar o cambiar.

## 4. Decisiones por confirmar

1. **Migración.** El encargo decía «sin migración», pero la base rechazaba el evento sin cartel en `instagram_semana_programar` («Programar» y
   «Publicar ahora» de la sugerencia de un día) y en `instagram_semana_cambiar`. Sin ella, justo los días del founder (martes 1, jueves 3 y sábado 5,
   ya guardados como descanso) mostrarían la sugerencia y al tocar «Programar» dirían «Le falta material». La migración solo afloja esa comprobación
   (`create or replace`, misma firma, ninguna fila cambia) y se puede aplicar antes o después de desplegar. Va en su propio commit: si el gestor no la
   quiere, se quita ese commit y lo demás funciona para las semanas que se arman solas (`instagram_semana_guardar` nunca miró el material).
2. **Exposición y taller** salen con el diseño 0 de Crear cartel, no con la portada del sistema de OL-374/375: esa portada se dibuja en el navegador (se
   mide la letra del teléfono) y no hay versión para el servidor; hacerla sería diseñar algo nuevo.
3. **La señal manda sobre el cartel:** un evento destacado sin cartel gana a uno con cartel sin destacar; el cartel solo desempata. Es el orden de
   `porSenal` que ya usaba la lista de eventos.
4. **La repisa de «Esta semana»** deja el símbolo SN en la barra del evento sin cartel (firmado en OL-505), aunque su imagen del carrusel sí lleva el
   cartel de la app.
5. Para la semana del 30 de noviembre: sus tres días ya están guardados como descanso. Al abrir la pestaña, esos días traen la sugerencia (con «con el
   cartel de la app»); hay que tocar «Programar» en cada uno (con la migración aplicada). No los reprogramé yo: no toco producción.

## 5. Capturas (`docs/rediseno/capturas-552/`, cada una abierta y mirada)

Las imágenes, con el código de la app (`node scripts/ops/auditoria-ui/instagram-sin-cartel.mjs`; datos reales de «Esta semana» del prototipo de OL-490
y los carteles reales de Cultura Mística y Los Auténticos Decadentes, bajados del Storage público; a Merk Local se le quitó el cartel):

- `01-evento-sin-cartel-4x5.jpg` (1080×1350): «Merk Local edición Catrinas», concurso al mejor disfraz de catrina y catrín, Museo Francisco Cossío,
  franja roja con «SÁB 31 OCT · 5:00 pm», el símbolo SN y somosnosotrxs.org. Es también su imagen del carrusel de «Esta semana».
- `01-evento-sin-cartel-9x16.jpg` (1080×1920): la misma, de historia.
- `02-semana-portada-con-uno-sin-cartel-4x5.jpg` (1080×1350): la repisa con el cartel de Cultura Mística (vie 30), el símbolo SN en la barra del sáb 31 y
  el de Los Auténticos Decadentes (dom 1); «Esta semana en San Luis Potosí», el título y los tres eventos con su día, hora y lugar.

La pantalla, 390×844 a 2× (`node scripts/ops/auditoria-ui/capturar-semana-sin-cartel.mjs . docs/rediseno/capturas-552`: la app compilada contra el
respaldo local, reloj fijo el jueves 8 de octubre a las 10:30; los carteles del respaldo no se pueden bajar, así que sus eventos son «sin cartel»;
`recorrido.txt`, todo «ok», sin errores de página ni de consola):

- `03-semana-viene-390.png`: «La que viene», armada al abrirla: «Inauguración de Uno de Uno · Custom Art Toy 2026 · Mar 13 · 9:00 am · Evento del día ·
  Programado · con el cartel de la app» con su miniatura del cartel de la app, y «Del viernes 16 al domingo 18 · Esta semana · carrusel de 4 · Programado
  · con el cartel de la app». Ningún día descansa por falta de cartel (antes: «Ningún evento de ese día tiene cartel.»).
- `04-semana-viene-dia-con-cartel-de-la-app-390.png`: el mismo renglón, centrado.
- `05-hoja-dia-con-cartel-de-la-app-390.png`: la hoja del martes 13: el cartel de la app (azul, «MAR 13 OCT · 6:00 pm», ACHE Galería) y «El evento de ese
  día con más señal. No tiene cartel: sale con el cartel de la app. Cambiar»; la etiqueta, la ubicación y el texto como siempre.
- `06-semana-esta-390.png`: «Esta semana»: hoy, la sugerencia «Sin programar: publícalo ahora · con el cartel de la app»; lo ya publicado, igual.

## 6. Archivos

`src/lib/instagram/semana.ts`, `src/lib/instagram/semana.test.ts`, `src/lib/instagram/ficha.ts`, `src/lib/redes/herramientas.ts`,
`src/lib/redes/herramientas.test.ts` (nuevo), `src/lib/redes/trabajar.ts`, `src/app/admin/instagram/semana.ts`, `src/app/admin/instagram/accionesSemana.ts`,
`supabase/migrations/20261128100000_semana_sin_cartel.sql` (nueva), `supabase/tests/pg/instagram-material.test.mjs`,
`scripts/ops/auditoria-ui/respaldo-local/fixture.mjs`, `scripts/ops/auditoria-ui/instagram-sin-cartel.mjs` (nuevo),
`scripts/ops/auditoria-ui/capturar-semana-sin-cartel.mjs` (nuevo), `docs/rediseno/capturas-552/`.
