# 568 · OL-528 · Artistas vuelve a la barra

**Fecha:** 2026-12-13 (domingo). **Rama:** `artistas-en-la-barra` (desde `main` `df3e027f`). **Quién:** operador del gestor de cambios
(Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** código **sin migración**, rama subida sin PR. Nada se tocó
en producción ni en la base.

Lo pedido (founder, 12 de diciembre): «Quisiera que regresaras la sección de artistas al menú (nav bar) incluyendo los elementos que
diseñamos de Artistas destacados y con eventos en la semana) pero con los nuevos criterios creados para presentar contenido interesante y
oportuno que aplicaste en inicio.» Prototipo aprobado (bitácora 562); «Si» el 13 de diciembre.

## Qué cambia

1. **La barra, de cuatro:** Inicio · Lugares · Artistas · Perfil (`lib/armazon.ts`, `NavSecciones`, `app/template.tsx`). Artistas lleva la
   estrella (`IconoEstrella`) y se enciende en `/artistas` y en cada ficha (`/artistas/…`). En el teléfono, cuatro columnas iguales; en
   escritorio, tres arriba y Perfil abajo.
2. **`/artistas` como en el prototipo:** la cabecera con ciudad y Filtros (la tira de letras ya no va en ella), y debajo:
   - **Artistas destacadxs**: el carril con la tarjeta mediana de artista (`Destacados` forma `artista`), en el orden de la tira.
   - **Con eventos esta semana · N**: un renglón por artista con cuándo (violeta, con calendario) y dónde (título del evento y lugar).
   - **Siguen en exposición · N**: plegado tras la semana.
   - **Todos los artistas · N** (o el nombre del filtro · N): la tira de letras abre el directorio y se pega bajo la cabecera al llegar a él.
3. **Orden de los bloques:** con 3 artistas o más en la semana, la semana (y su plegado) va primero; con menos, los destacados.
4. **Los criterios de Inicio** (`lib/portadaArtistas.ts`, puro y probado; reusa `destacadoVigente`, `exposicionesDeLaPortada` y
   `cuandoDeExposicion` de `portadaInicio.ts`):
   - *Nada se repite:* un destacado con fecha esta semana se queda en destacados con su fecha en violeta en la tarjeta («Hoy · 6:00 pm»)
     y no sale en la semana ni en el plegado. Sin fecha, la tarjeta lleva su género.
   - *Lo más pronto primero:* cada artista sale una vez, con su cita más próxima; la lista va por fecha.
   - *Lo que dura se pliega:* a la vista, las exposiciones que cierran en 7 días o menos («Últimos días · hasta el mar 15 de dic») o que
     abrieron en los últimos 7 («Nueva · hasta …»); las demás, en «Siguen en exposición» («Hasta el vie 8 de ene de 2027»), la que cierra
     antes primero. Un artista con una fecha esta semana y además una exposición larga sale con la fecha y no se repite en el plegado.
   - *Los destacados caducan:* elegido por la administración hace 7 días o menos, novedad de los últimos 7 días, o 3 personas o más van; sin
     foto no entra; lo quitado no vuelve (la regla de la base, `artistas_destacados_novedades`).
   - *Lo vacío no se ve:* sin destacados vigentes no hay carril; sin semana no hay grupo; sin plegadas no hay plegado.
5. **Quién cuenta en la semana:** los eventos de la ciudad elegida, aunque el artista sea de otra ciudad; los artistas sin foto también (el
   símbolo SN). No los ocultos, ni lo de un lugar privado, ni lo que ya terminó.
6. **Buscar** ya no trae «Ver artistas» (Artistas está en la barra).
7. **Las correcciones pedidas:**
   - (a) *Un solo título fijo a la vez.* El plegado es hermano del grupo de la semana, no su hijo: al abrirlo, el título de la semana se va con
     su grupo. Los títulos de letra del directorio ya no se pegan (`ui/Grupo` con `fijo={false}`) ni el título del directorio: arriba nunca
     hay más que la cabecera y una franja (un título de grupo o la tira). Comprobado midiendo las franjas pegadas en las capturas 03, 04 y 05.
   - (b) *La cuenta, igual en todos:* «Título · N» en `ui/Grupo` y en `ui/Plegado` (nueva prop `numero`, que va dentro del título en vez del
     «N exposiciones» de abajo).
   - (c) *En el renglón, el lugar entero y el título recortado:* tras la revisión del gestor (abajo), primero el lugar y luego el título, con
     un solo «…» al final de la línea. El cuándo no se corta: si es largo («Nueva · hasta el vie 15 de ene de 2027») parte renglón (nueva
     clase `corrido` de `ui/Renglon`, la misma regla que ya usa la letra grande).
   - (d) *Una sola cifra en el directorio:* la del título. Se quitó el «N artistas» suelto y «Ver más» ya no repite cuántos quedan.
   - (e) *Los filtros valen para los grupos:* disciplina y detalle filtran destacados, semana y plegado como el directorio; el grupo que
     queda vacío desaparece (captura 07: con Artes visuales no hay carril de destacados).
   - (f) *Memoria de pantalla:* al volver de una ficha se reponen el scroll (MemoriaScroll, como siempre) y «Siguen en exposición» abierto
     (`useMemoriaPantalla("artistas", …)`); el filtro y la ciudad viven en la URL; la letra elegida se repone con el scroll (la tira ilumina la
     letra a la vista). Tocar una letra no suma pasos a Atrás.
8. **Un arreglo de paso en la tira de letras:** mantenía la letra iluminada a la vista con `scrollIntoView({ block: "nearest" })`. En la
   cabecera no movía nada; abajo, al abrir Artistas bajaba la página hasta la tira. Ahora desliza solo la tira, de lado.

**Cómo se lee** (`lib/cargarPortadaArtistas.ts`, junto con el directorio, mismo filtro): `eventos_artistas` de la semana con el artista y el
evento embebidos (filtrados por la ciudad del **evento**); la tira `artistas_destacados_novedades` y sus fichas con foto; la fecha de cada
elegido con la llave de servicio (como Inicio, decisión 1 de la bitácora 555), por eso **no hizo falta migración**. Cada parte falla sola
(aviso en el registro, la pantalla sigue con lo demás).

## Archivos

Nuevos: `src/lib/portadaArtistas.ts` (+ `.test.ts`), `src/lib/cargarPortadaArtistas.ts`, `src/components/PortadaArtistas.tsx`,
`src/components/RenglonArtista.module.css`, `scripts/ops/auditoria-ui/capturar-artistas-en-la-barra.mjs`, `docs/rediseno/capturas-568/`.
Cambiados: `armazon.ts` (+ prueba), `NavSecciones`, `template.tsx`, `Armazon.componentes.test.mjs`, `ListaArtistas` (+ css),
`app/artistas/page.tsx`, `RenglonArtista.tsx`, `TiraLetras` (+ css), `ui/Grupo`, `ui/Plegado`, `ui/Renglon.module.css`, `BuscarPantalla`
(+ prueba de componentes), el respaldo local (`fixture.mjs`, `server.mjs`) y `medidas.aceptadas.json`.

**Respaldo local.** `fixture.mjs`: con `RESPALDO_ARTISTAS_SEMANA=1` (no lo pone `npm run medir`) cinco artistas inventados con exposiciones
(una en sus últimos días, dos nuevas, dos largas), Inés Toral (demo) de Querétaro que expone en San Luis, y Pimpolina elegida hace 2 días.
`server.mjs`: ordenaba solo por lo proyectado, así `artistas?select=nombre&order=nombre_orden` salía en el orden del fixture (el directorio
del respaldo nunca estuvo en orden alfabético); ahora ordena por la fila entera, como PostgREST.

## Pruebas nuevas

- `src/lib/portadaArtistas.test.ts` (14): ventana de la semana; otra ciudad y sin foto; una vez por artista y por fecha, con el texto del
  cuándo; el plegado de exposiciones; caducidad del elegido (6 y 8 días, sin fecha, `hasta` vencido), de la novedad (6.9 y 7 días) y por
  asistentes (3 y 2); sin foto y orden de la tira; nada se repite; orden con 3 o más y con menos (y que las plegadas no cuentan); lo vacío;
  los filtros sobre los tres grupos; el detalle sin mayúsculas.
- `src/lib/armazon.test.ts`: los cuatro destinos; `/artistas` y sus fichas encienden Artistas, `/artistasX` no.
- `Armazon.componentes.test.mjs`: cuatro destinos en fila y de igual ancho en el teléfono; en escritorio, tres arriba y Perfil abajo.
- `BuscarPantalla.componentes.test.mjs`: sin «Ver artistas» ni grupo «Artistas».
- `capturar-artistas-en-la-barra.mjs`: la app compilada contra el respaldo, con reloj fijo (sábado 12 de diciembre, 12:00) y toques por
  coordenadas; 20 comprobaciones, todas bien (barra, orden, cuentas, nada se repite, franjas pegadas, memoria al volver, Atrás sin pasos de
  más, filtros, Buscar, ficha con la barra de cuatro).

## Capturas (390×844, 2×, `docs/rediseno/capturas-568/`)

Comparadas con las del prototipo (562): mismo orden de piezas, misma tarjeta, mismas dos líneas del renglón.

- `01-barra-artistas-semana-primero.png`: arriba, ciudad y Filtros; «Con eventos esta semana · 6» primero (6 artistas): 0Backside0 «Hoy ·
  7:00 pm», Colectivo Grafito e Inés Toral «Nueva · hasta el vie 15 de ene de 2027» (parte renglón), Abril Merlot «Mañana», Mara Ibarra
  «Últimos días · hasta el mar 15 de dic», Aaron Cadena «jue 17 de dic · 6:00 pm». Primero el lugar y luego el título («ACHE Galería · Inauguración de
  Uno…»; con un lugar largo, «Teatro del Centro de Difusión Cultu…» y del título nada). El título, al cuerpo del primer carril de Inicio. Abajo,
  la barra de cuatro con Artistas encendido.
- `02-artistas-entera.png`: la pantalla entera (la barra de abajo sale a media foto: así pinta Playwright lo fijo en una foto de página
  entera). Semana, plegado cerrado, destacados, «Todos los artistas · 10» con la tira y los grupos de letra.
- `03-destacado-con-fecha.png`: el carril: Pimpolina (elegida hace 2 días) con «mar 15 de dic · 6:00 pm» y Clown; la Orquesta (novedad) con
  «Hoy · 6:00 pm» y «Nuevo audio»; Feleal (su fecha es dentro de 7 días) con su género. Ninguno de los tres sale en la semana.
- `04-siguen-en-exposicion-abierto.png`: el plegado abierto arriba, bajo la cabecera: Lía Montes «Hasta el vie 8 de ene de 2027» y Taller
  Barro Vivo «Hasta el mié 10 de feb de 2027». Ningún título de la semana pegado encima.
- `05-directorio-tira-pegada.png`: en el directorio, la cabecera recogida y la tira pegada bajo ella con «A» iluminada; los títulos de letra
  (C, F, L, M, O) pasan sin pegarse. Las exposiciones ya abiertas dicen «Hasta el vie 15 de ene de 2027 · MUNI…», «Hasta el mar 15 de dic»;
  «Próximo:» solo lo que no ha empezado (Feleal, «Próximo: sáb 19 de dic · 7:00 pm»).
- `06-destacados-primero.png`: con Música (2 en la semana, menos de 3): los destacados primero (Orquesta y Feleal), después «Con eventos esta
  semana · 2»; sin plegado (ninguna exposición de música).
- `07-filtro-artes-visuales.png`: con Artes visuales: sin carril de destacados (ninguno de esa disciplina), la semana con 4, el plegado con 2 y
  «Artes visuales · 5».
- `08-buscar-sin-ver-artistas.png`: Buscar con la ciudad y «Esta semana» (Hoy, Fin de semana, Gratis); ya no hay grupo «Artistas».

## Verificación

`npm run lint` (0 errores; 2 avisos que ya estaban), `npm run typecheck`, `npm test` (338 archivos, 5363 pruebas), `npm run inventario`
(sin novedades), `npm run medir` (sin novedades tras anotar presupuestos, abajo), `next build` (el del guion de capturas, en verde), pruebas
de componentes de Armazon (19), BuscarPantalla (12), Destacados (26), ArtistasNovedades (2) y VistaLugares (10), y el guion de capturas
(`RESPALDO_ARTISTAS_SEMANA=1 node scripts/ops/auditoria-ui/capturar-artistas-en-la-barra.mjs <carpeta>`: «todo bien»).

**Presupuestos nuevos en `medidas.aceptadas.json`** (`npm run medir -- --aceptar`, que anota la cifra de hoy de todas las pantallas):
toda pantalla con la barra sube 4 nodos (un destino más: enlace, icono, etiqueta), y sin ese margen fallaban las de administración a 820 y
1280 px (s43 a s51). `05-artistas` pasa de 138 a 221 nodos y de profundidad 10 a 11: es lo nuevo de la pantalla (semana con sus renglones,
el carril de destacados, el plegado). `s10-buscar` baja (29 → 23 en el teléfono): sin el grupo «Artistas». Después, `npm run medir` sin
novedades.

## Por confirmar

1. (Resuelto por el gestor: el cuándo, solo la hora de inicio.)
2. **«Siguen en exposición» va justo tras la semana**, antes de los destacados cuando la semana va primero (el plegado es parte de la semana).
3. **El carril de destacados no lleva cifra** (como «Hoy» en Inicio); los grupos de renglones sí.
4. **Sin el respaldo de «seguidores»** que tenía la tira vieja: si no hay destacados vigentes, no hay carril (lo vacío no se ve).
5. **Lo quitado no vuelve** salvo con una novedad posterior: es la regla de la base desde OL-285 y se dejó así.
6. **Las novedades** («Nuevo audio») de los renglones de la semana solo para artistas de la ciudad (la función de la base va por ciudad).
7. **Un lugar más largo que la línea** se corta con «…» (y del título no se ve nada).
8. **Un evento que ya empezó** (sigue hoy) dice en el directorio su día y su hora sin «Próximo» («Hoy · 11:00 am · Casa»); una exposición o un
   festival ya abiertos, «Hasta el …». La regla vale también en «Tus artistas» del perfil (misma función, `personas/consultas.ts`).

## Revisión del gestor (13 de diciembre, mismo día)

Cuatro correcciones tras ver las capturas, en un commit encima del primero:

1. **La línea de dónde, al revés:** primero el lugar, entero, y después el título del evento con lo que sobre, con un solo «…» al final
   («ACHE Galería · Inauguración de Uno…»). Antes el título conservaba cinco letras («Macar… · Teatro del Centro de Difus…») y solo hacía
   ruido. `RenglonArtista` (la semana y el plegado, los únicos renglones de esta pieza con cuándo y dónde en dos líneas); el CSS solo corta con
   «…» un lugar más largo que la línea.
2. **El cuándo, solo la hora de inicio**, como el prototipo firmado: «Hoy · 7:00 pm», «Mañana · 7:30 pm», «jue 17 de dic · 6:00 pm»; también
   en la tarjeta del destacado («mar 15 de dic · 6:00 pm»). Las exposiciones siguen con «Nueva · hasta …», «Últimos días · hasta …»,
   «Hasta …».
3. **«Próximo:» con fecha pasada en el directorio:** `textoProximaFecha` (`lib/artistas.ts`) dice «Próximo:» solo de lo que no ha empezado; una
   exposición o un festival ya abiertos dicen «Hasta el <cierre>» con la misma regla que la semana (`cuandoDePeriodo`). El directorio y «Tus
   artistas» del perfil leen ahora `fin` y `clase` de cada fecha. Prueba nueva en `artistas.test.ts`.
4. **El aire sobre el primer grupo:** la semana, cuando va primero, lleva `aparte="primero"` (`ui/Grupo`): su texto queda 30px bajo la
   cabecera, como el título del primer carril de Inicio (medido: Inicio 138, antes Artistas 149, ahora 138, con la cabecera en 108).

Capturas rehechas (las 8, para que todas digan lo mismo); el guion de capturas, «todo bien».

## Lo que no se pudo probar

El iPhone del founder (Safari y la app de la tienda): la tira pegada bajo la cabecera recogida, el plegado y el Atrás con el gesto. Todo lo
demás, en Chrome de la Mac a 390×844 contra el respaldo local.
