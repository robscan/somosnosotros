# 564 · OL-530 · Ligar cada evento a sus artistas

**Fecha:** 2026-12-12 (sábado). **Rama:** `ligar-artistas-eventos` (desde `main` `01f4ea8f`). **Quién:** operador del gestor de cambios
(Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** código **sin migración**, rama subida sin PR. Nada se tocó en
producción: el guion de relleno no se corrió con `--aplicar` (eso lo hace el gestor con la palabra del founder). Sin llamadas a la API de
Anthropic ni procesos que gasten créditos (regla OL-529): todo es texto contra texto.

Lo pedido (founder, 12 de diciembre): «si y liga primero». Antes de que Artistas vuelva a la barra (OL-528), cada evento queda ligado a su
artista cuando la ficha ya existe. Hoy 28 de los 36 eventos de la Agenda de San Luis no tienen artista; tres nombran en el título una ficha que
ya existe: Jaime Galán, Franco Méndez Calvillo y Grupo ABBACO.

## Qué hace

1. **Un detector sin API** (`src/lib/artistasEnTexto.ts`, función pura, sin importaciones para que también la usen los guiones de Node). Busca
   en el texto los nombres de las fichas visibles sin acentos ni mayúsculas y por palabras enteras («Galanes» no es «Galán»). Solo usa nombres
   de dos palabras o más, o de una palabra de 6 letras o más, y deja fuera los nombres que solo tienen palabras de cartel («Coro», «Orquesta
   Sinfónica», «Mariachi»…): así «Luz» o «Mar» no salen en «Encendido de la luz navideña». Si dos nombres se pisan, gana el más largo («Franco
   Méndez Calvillo» y no «Franco Méndez»). Pone primero los de la ciudad del evento, sin dejar fuera los de otras. Si dos fichas se llaman igual,
   elige la de la ciudad del evento; si ninguna es de esa ciudad, la única que haya; si hay varias, ninguna. **Un nombre de una sola palabra**
   (las de relleno no cuentan: «La Retrospectiva» es de una) **solo se liga si la ficha es de la ciudad del evento**; si el evento no tiene
   ciudad (al editar), no se propone. Los de dos palabras o más siguen contando de cualquier ciudad. Lee también un nombre que aún no tiene
   ficha («Noche de blues con Ed Barb» → «Ed Barb»), solo para mostrarlo en Administración.
2. **Al crear o editar un evento**, en «¿Quieres agregar algo?» (y en cada actividad de un festival), «Quién» propone las fichas que nombran el
   título o la descripción y que aún no están elegidas: un renglón por artista con su foto, «Se nombra en el título · Canción · Solista» (y la
   ciudad si es otra). Un toque la agrega, con su ✕ como las demás, y la propuesta se va. Nada se liga si la persona no la toca. Sin hojas ni
   preguntas nuevas. Las propuestas se ocultan mientras la persona escribe en el campo y vuelven si lo borra. La consulta (`artistasNombrados`)
   espera 400 ms tras el último cambio y lee un índice de las fichas guardado 10 minutos (`unstable_cache`), no la base en cada tecla.
3. **Al cargar la agenda** (`publicarEvento`, la rutina que publica lo que trae una agenda), además de `datos.artistas` se ligan las fichas
   visibles que nombra el **título**, sin repetir. Una lectura de fichas por cliente. Si esa lectura falla, el evento se publica igual, sin esas
   ligas. Nada más cambia.
4. **Administración › Herramientas › «Eventos sin artista»** (`/admin/sin-artista`, solo administración): los eventos próximos (los que
   empiezan en los próximos 30 días) y las exposiciones abiertas que no tienen ninguna ficha ligada, por ciudad o en todas, con buscador
   («Buscar evento o artista») y los filtros «Todos · Nombran una ficha · Sin sugerencia». Usa `CabeceraLista`, `Grupo` y `Renglon` de `ui/`.
   Un renglón por sugerencia, con «Ligar» a la derecha: un toque liga, la línea dice «Ligado a Jaime Galán» y el botón se va. Sin sugerencia, el
   nombre que se lee en el título («Ed Barb · sin ficha») o nada. Cada renglón abre la edición del evento. Las exposiciones muestran solo sus
   días, sin la hora 12:00 am. La acción `ligarArtistaAEvento` comprueba que quien liga es de administración y que la ficha se ve, no repite
   una liga ya hecha y revalida Inicio, Artistas, la ficha del evento, su lugar y la del artista.
5. **El guion de relleno** `scripts/ops/ligar-artistas-eventos.mjs [--ciudad "<nombre>"] [--aplicar]`: recorre los eventos futuros sin
   artista, pasa el detector por el título y dice qué ligaría. Por defecto es un ensayo y no escribe nada; con `--aplicar` hace todas las ligas
   en una sola escritura (`upsert` que ignora las que ya existen, así que correrlo dos veces no duplica nada). El ensayo funciona con la llave
   anónima; `--aplicar` necesita la de servicio.

## Corrección tras el ensayo en producción (gestor, 12 de diciembre)

El gestor corrió el guion en ensayo contra producción, solo lectura: **455 eventos futuros · 439 sin artista · 7 ligas**. Seis estaban bien
(Franco Méndez Calvillo, Grupo Abbaco, Jaime Galán, Grayson Perry y Evren Ozel dos veces) y una era un falso positivo: «Yeguas del Apocalipsis.
Desbocadas. Retrospectiva» (Ciudad de México) → la ficha «Retrospectiva» (San Luis Potosí). En un segundo commit sobre el primero:

1. **Una sola palabra, solo en la ciudad del evento** (arriba, punto 1). Vale para el alta, la agenda, Administración y el guion, que usan
   todos `artistasEnTexto`.
2. **Más palabras de cartel**: retrospectiva, encuentro, estreno, velada y tertulia, y los plurales de las que ya estaban (exposición,
   colectiva, muestra, concierto, recital, taller, festival, homenaje, tributo, temporada, función, posada, ensamble, compañía, colectivo).
   También certamen, concurso, coloquio, conversatorio, seminario, jornada, gala, inauguración, instalación, exhibición, proyección,
   lanzamiento, performance, sesión, presentaciones y antología. Un nombre con una palabra propia se sigue buscando («Colectivo Cal y Canto»,
   «Ensamble Tlalli»); uno hecho solo de estas no («Muestra Colectiva», «La Retrospectiva»).
3. **Pruebas nuevas** (7, en `artistasEnTexto.test.ts`): el caso real, con «Retrospectiva» y «Desbocadas» como fichas de San Luis; una palabra
   sola de otra ciudad, sin ciudad del evento y con la ficha sin ciudad; «Los Pimpolinos» cuenta como una palabra; homónimos de una palabra;
   los de dos palabras, de cualquier ciudad y sin ciudad del evento; `nombradasEnEvento` sin ciudad no los propone; y las palabras comunes,
   que solas no se buscan.
4. **El respaldo local** (`RESPALDO_SIN_ARTISTA=1`) suma ese evento en la Ciudad de México y las dos fichas de San Luis («Retrospectiva»,
   «Desbocadas»). El ensayo de abajo ya lo incluye: el evento cuenta entre los «sin artista» y no se liga. Las capturas son de antes de sumarlo
   (la pantalla no cambia; la lista de Administración diría 16 en lugar de 15).

## Para el gestor

- **Sin migración.** Se usan las tablas de siempre: `eventos_artistas` ya deja insertar a quien gestiona el evento (autor o administración), no
  tiene disparadores y no manda avisos.
- **Presupuestos de `npm run medir` anotados con `--aceptar`** (por confirmar del gestor): `s45-admin-portada` y `s45a-admin-numeros`
  suben de 143 a 150 y de 242 a 249 nodos (el renglón nuevo de Herramientas, 7 nodos). Pantalla nueva medida: `s51-admin-sin-artista`
  (`/admin/sin-artista?ciudad=san-luis-potosi`, 93 nodos a 390, profundidad 10). Su buscador pasa la prueba del teclado.
- **El relleno de producción** (cuando el founder diga): desde la carpeta principal (la del `.env`), primero
  `node scripts/ops/ligar-artistas-eventos.mjs` y revisar la lista; si está bien, lo mismo con `--aplicar`.

## Ensayo del guion (respaldo local, `RESPALDO_SIN_ARTISTA=1`)

```
ligaría · dom 13 de dic, 07:00 p.m. · San Luis Potosí · «Concierto navideño con Jaime Galán» → Jaime Galán
ligaría · lun 14 de dic, 08:00 p.m. · San Luis Potosí · «Franco Méndez Calvillo: recital de piano» → Franco Méndez Calvillo
ligaría · mar 15 de dic, 06:00 p.m. · San Luis Potosí · «Posada musical con Grupo ABBACO» → Grupo ABBACO
22 eventos futuros · 16 sin artista · 3 nombran una ficha en su título · 3 ligas
ensayo: no se escribió nada (con --aplicar se ligan)
```

«Encendido de la luz navideña» no liga a la ficha «Luz», «Noche de blues con Ed Barb» no liga a nada (no hay ficha) y «Yeguas del
Apocalipsis. Desbocadas. Retrospectiva» (Ciudad de México) no liga a «Retrospectiva» ni a «Desbocadas», que son de San Luis. Con la primera
versión daba «21 eventos futuros · 15 sin artista · 3 ligas», y con `--ciudad "Aguascalientes"` «0 ligas». Guardado en
`docs/rediseno/capturas-564/ensayo-ligar-artistas.txt`.

## Capturas (390×844, Chrome real, toques reales; abiertas y revisadas)

`scripts/ops/auditoria-ui/capturar-ligar-artistas.mjs`: la app compilada contra el respaldo local con las fichas de Jaime Galán, Franco Méndez
Calvillo, Grupo ABBACO y «Luz» y cinco eventos próximos sin artista (`RESPALDO_SIN_ARTISTA=1`), sesión de administración, reloj del miércoles
9 de diciembre. Sin errores de página ni de consola; nada se sale de los 390 px. En `docs/rediseno/capturas-564/`:

- `01-alta-quien-propone.png`: alta de «Concierto navideño con Jaime Galán», paso «¿Quieres agregar algo?». Bajo el campo «Nombre de artista o
  grupo», el renglón de Jaime Galán con su miniatura (símbolo SN, la ficha no tiene foto) y «Se nombra en el título · Canción · Solista».
  Descripción y Enlace debajo; «Listo» abajo.
- `02-alta-quien-agregado.png`: tras el toque, «Jaime Galán ✕» elegido arriba, el campo pasa a «Otra persona o grupo» y la propuesta ya no está.
- `03-alta-revisa-quien.png`: «Revisa» con el renglón de personas «Jaime Galán · Cambiar», entre «Gratis» y «Parte de un festival».
- `04-admin-sin-artista.png`: «Eventos sin artista», «Todas las ciudades» y Filtros, el buscador, «15 eventos sin artista». Las dos
  exposiciones solo con sus días («Del 3 de dic al 15 de ene de 2027 · MUNI…»); Jaime Galán, Franco Méndez Calvillo y Grupo ABBACO con
  «Jaime Galán · en el título» y «Ligar» a la derecha de su renglón; los demás sin botón.
- `05-admin-ligado.png`: tras «Ligar» en el concierto, «✓ Ligado a Jaime Galán» en verde y el botón se fue; los otros dos siguen con «Ligar».
- `06-admin-portada-herramientas.png`: la portada de Administración, Herramientas: Ciudades, Rutinas, **Eventos sin artista** («Ligar cada evento
  a sus artistas»), Grafo cultural, Obras colectivas.

Arreglado al mirar las capturas: en la primera tanda «Ligar» caía en una fila nueva bajo el renglón (el `grid-area: accion` de la píldora del
panel, lo mismo que pasó con «Quitar» en la bitácora 479). Se corrige igual que allí (`sinArtista.module.css`) y la prueba de componentes ahora
comprueba que la píldora queda en la misma fila. Además, las exposiciones decían «12:00 am»: ahora solo sus días.

## Pruebas

- Tras la corrección: `npm run lint` (0 errores), `npm run typecheck` y `npm test` (336 archivos, **5333** pruebas, todo verde).
- Primera versión: `npm run lint` (0 errores; 2 avisos de archivos ajenos), `npm run typecheck`, `npm test` (336 archivos, 5326 pruebas, todo verde),
  `npm run inventario` (sin novedades), `npm run medir` (65 pantallas × 4 anchos, verde con los presupuestos anotados),
  `npm run test:componentes` (819 pruebas, todo verde). La compilación salió a la primera, sin el aviso de seguridad de Next.
- La primera vuelta de `test:componentes` falló en las 38 pruebas de las altas de artista y de lugar: su paquete de prueba llega a «Quién» por
  `../evento/Revisa` → `PasosClase` → `SelectorQuien`, y la acción nueva `./nombrados` arrastraba `next/cache` (que no se empaqueta para el
  navegador). En la app real Next convierte esa importación en una llamada al servidor; en las pruebas se simula, como ya se hacía con `./Atras`
  y `./Navegacion`: una línea en `AltaArtista.componentes.test.mjs` y `AltaLugar.componentes.test.mjs`.
- Nuevas: `artistasEnTexto.test.ts` (33, 7 de ellas de la corrección: los tres casos reales, falsos positivos como Luz, Mar, «La Luz», «Coro Infantil», «Orquesta Sinfónica»,
  mariachi, «Galanes», el orden de las palabras, el nombre contenido en otro, ciudad primero, homónimos, el nombre sin ficha);
  `sinArtista.test.ts` (5); `publicarEvento.test.ts` (5 nuevas: liga lo del título, después de `datos.artistas` y sin repetir, la descripción no
  liga, si falla la lectura publica igual, una lectura por cliente); `SelectorQuien.componentes.test.mjs` (4: propone, nada sin toque, el toque
  agrega y la propuesta se va; descripción y otra ciudad; escribir oculta y borrar devuelve; título vacío no pregunta);
  `ListaSinArtista.componentes.test.mjs` (4: renglones y enlaces, «Ligar» en la misma fila, en camino → ligado, error y vuelta del botón).

## Por confirmar (decidí para no detenerme)

1. **La propuesta sale en «¿Quieres agregar algo?»**, no en «Revisa»: quien no abre «Agregar artistas, descripción o enlace» no la ve (la
   agenda y Administración la cubren después).
2. **Al editar no hay ciudad de contexto** (la página de editar pasa `ciudadContexto={null}`): los nombres de dos palabras o más se proponen
   igual, pero sin poner primero los de su ciudad, y con dos fichas del mismo nombre en ciudades distintas no se propone ninguna. Los de una sola
   palabra no se proponen (corrección del gestor). En el alta, la ciudad es la del contexto de quien publica, no la del sitio elegido.
3. **«Eventos sin artista» mira 30 días** y deja fuera los festivales (su gente va en cada actividad).
4. **Qué texto se lee:** el alta y Administración leen título y descripción (en Administración tocar es decidir); la carga de agenda y el
   guion, solo el título (ligan sin que nadie mire).
5. **Homónimos:** la ficha de la ciudad del evento; si ninguna es de esa ciudad, la única; si hay varias, ninguna.
6. **El renglón de la portada** va en Herramientas tras Rutinas, con el texto fijo «Ligar cada evento a sus artistas» (sin cuenta, para no
   añadir una consulta a la portada).
7. **Ligar no avisa a nadie** (ni a quien sigue al artista ni al autor del evento): `eventos_artistas` no tiene avisos y no se añadieron.
8. **El nombre sin ficha** se lee solo tras «con», «feat.», «ft.», «presenta(n)» o «invitado(s)» y en mayúsculas iniciales; es una pista, no se
   crea ninguna ficha.
9. **Los nombres de los filtros:** «Todos · Nombran una ficha · Sin sugerencia».
10. **«La misma ciudad» para una palabra sola** se compara con la ciudad del evento tal cual. La carga de agenda le suma los otros nombres de la
    ciudad (sus alias), pero Administración y el guion no: un evento de «Soledad de Graciano Sánchez» no liga una ficha de una palabra de «San
    Luis Potosí» (la puede ligar a mano).
11. **La lista de palabras de cartel** va más allá de la del gestor (plurales y otras palabras de programa como certamen, conversatorio o gala).
    Una ficha que se llame solo así no se liga sola, ni de su ciudad: se liga a mano.

## Archivos

Nuevos: `src/lib/artistasEnTexto.ts` y su prueba; `src/lib/fichasNombrables.ts` (índice de fichas en caché); `src/app/eventos/nombrados.ts`
(acción que consulta el alta); `src/lib/sinArtista.ts` y su prueba; `src/app/admin/sin-artista/` (`page.tsx`, `consultas.ts`, `acciones.ts`,
`ListaSinArtista.tsx`, `sinArtista.module.css` y su prueba de componentes); `src/app/eventos/SelectorQuien.componentes.test.mjs`;
`scripts/ops/ligar-artistas-eventos.mjs`; `scripts/ops/auditoria-ui/capturar-ligar-artistas.mjs`; `docs/rediseno/capturas-564/`.
Cambian: `src/app/eventos/SelectorQuien.tsx`, `src/app/nuevo/evento/PasosEvento.tsx` y `PasosClase.tsx`, `src/lib/rutinas/publicarEvento.ts`
y su prueba, `src/lib/panel.ts` (filtros), `src/app/admin/CabeceraLista.tsx` (palabras), `src/app/admin/PortadaAdmin.tsx` (renglón),
`scripts/ops/auditoria-ui/respaldo-local/fixture.mjs` (`RESPALDO_SIN_ARTISTA`), `pantallas-sesion.json` y `medidas.aceptadas.json`, y la
simulación de `./nombrados` en `src/app/nuevo/artista/AltaArtista.componentes.test.mjs` y `src/app/nuevo/lugar/AltaLugar.componentes.test.mjs`.
