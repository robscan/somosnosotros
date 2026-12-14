# 562 · OL-528 · Prototipo «Artistas vuelve a la barra», con los criterios del Inicio nuevo (para firmar)

**Fecha:** 2026-12-12. **Rama:** `claude/friendly-ritchie-16csfp` (sesión en la nube, desde `origin/main` `01f4ea8`). **Quién:** un chat en la
nube abierto por el founder desde el iPhone, sin agentes. **Números:** 562 y OL-528, tomados con `scripts/ops/siguiente-bitacora.sh` tras `git fetch` y **confirmados por el gestor**:
no había chat gestor abierto (regla 0 de `GESTION_DE_CAMBIOS.md`); el founder pidió el prototipo directamente («Prepáralo») y después le pidió a
este mismo chat que llevara la gestión («Aborda la operación como gestor de cambios por favor», 12 de diciembre). **Sin código de la app ni migración.** **Producción:** solo se leyeron páginas públicas.
**Estado:** espera la firma del founder.

Entrega: `docs/rediseno/prototipos/artistas-seccion.html` (845 KB; se abre con doble clic), capturas en `docs/rediseno/capturas-562/` y tres guiones
en `scripts/ops/auditoria-ui/prototipo/`: `artistas-seccion-pantallas.mjs` (guarda Inicio, Artistas y Lugares de producción como HTML autónomo, con
el serializador de OL-520), `artistas-seccion.py` con `artistas-seccion.plantilla.html` (arma el prototipo) y `capturar-artistas-seccion.mjs`
(capturas). También publicado como página privada del founder en claude.ai, para verlo en el iPhone.

## El pedido (founder, 12 de diciembre de 2026, textual)

- «Quisiera que regresaras la sección de artistas al menú (nav bar) incluyendo los elementos que diseñamos de Artistas destacados y con eventos en
  la semana) pero con los nuevos criterios creados para presentar contenido interesante y oportuno que aplicaste en inicio. Analiza lo que te pido y
  dime si es viable.»
- Tras el análisis (viable; cuatro puntos por decidir): «Prepáralo».

## Qué propone

La barra pasa a cuatro: **Inicio · Lugares · Artistas · Perfil**, con la estrella de antes y Artistas encendido en `/artistas`. La pantalla, de
arriba abajo: la cabecera de siempre (ciudad y Filtros, sin la tira de letras), **«Artistas destacadxs»** con la tarjeta mediana que tenía en Inicio
(`TarjetaArtista`, OL-372 E9), **«Con eventos esta semana · N»** en renglones por fecha, **«Siguen en exposición · N artistas»** plegado y
**«Todos los artistas · 996»** con la tira de letras, que baja con el directorio y se pega bajo la cabecera.

Los criterios del Inicio nuevo (OL-520, OL-521), llevados a Artistas:

1. **Nada se repite**: un artista sale una sola vez arriba; un destacado con fecha esta semana se queda en destacados con su fecha.
2. **Primero lo que pasa pronto**: la lista va por fecha y dice cuándo y dónde («Mañana · 6:00 pm», «Últimos días · hasta el mar 15 de dic»).
3. **Lo que dura se pliega**: a la vista, las exposiciones que cierran en 7 días o menos o abrieron en los últimos 7; las demás, en «Siguen en
   exposición» (como «Siguen abiertas»).
4. **Los destacados caducan**: elegido por la administración hace 7 días o menos (la regla de Inicio en OL-521), novedad de los últimos 7 días o
   3 personas o más que van (las reglas de OL-275 y D1/D2); sin foto no entra; lo quitado no vuelve. Responde a lo que el founder dijo el 7 de
   diciembre: «ese artista que aparece en la imagen […] lleva semanas ahí».
5. **Lo vacío no se ve**: sin destacados vigentes no hay carril; sin fechas esta semana, no hay lista.

Cinco casos en el prototipo: la propuesta, sin destacados vigentes, si cada evento liga a su artista, «Esta semana» en el carril redondo de antes
(con la fecha debajo del nombre) y Artistas como está hoy.

## Cómo se armó

- Las pantallas son las de producción del sábado 12 de diciembre, sin sesión: el CSS servido y el cuerpo de Artistas tal cual (el directorio
  recortado a sus primeros 14 renglones). Las piezas nuevas usan el marcado y las clases de producción de piezas que ya existen: el carril y la
  tarjeta de «Recién anunciado», el renglón de artista con su próxima fecha, `ui/Grupo`, `ui/Plegado` vigente y `NavSecciones` con un destino más.
  El guion falla si una clase no está en el CSS servido. El avatar redondo (`inicio/TarjetaAvatar`) ya no se sirve en ninguna pantalla: su CSS se
  copió de `src/` con nombres propios (`pv-avatar`).
- Datos públicos leídos el 12 de diciembre en `/artistas?n=1000`, `/agenda` y las fichas de evento y de artista; las fotos, por el optimizador de
  imágenes de la app (el almacén de Supabase no se alcanza desde esta sesión).
- **Los tres artistas destacados son un ejemplo** (Hutch, Laura Rucoba, Sayuri Navarro: con foto y sin fechas esta semana): la tira que elige la
  administración no es pública. El prototipo lo dice.
- Prueba del prototipo: capturas a 390×844 de cada caso (miradas una a una), la pantalla entera de cuatro casos y «Siguen en exposición» abierto;
  y una vista en el visor de artefactos de claude.ai, sin errores.

## Lo que se encontró en los datos (San Luis Potosí, 12 de diciembre)

- **996 artistas en el directorio y solo 7 con una próxima fecha.** Con los de otra ciudad que exponen aquí (JoCa, Oscar Formacio), **8 artistas
  ligados a un evento de esta semana**: 4 con fecha (Yanel Villarreal y TRES60 mañana, Cristina Neumann en sus últimos días, Colectivo Cal y Canto
  el jueves) y 4 en exposiciones largas.
- **28 de los 36 eventos que muestra hoy la Agenda no tienen ningún artista ligado.** Tres nombran en el título a un artista que ya tiene ficha
  (Jaime Galán, Franco Méndez Calvillo, Grupo ABBACO); otros nombran a quien no la tiene (Ed Barb, Carlos Cuevas, The Fortunate Sons México,
  Cuenteros del Grupo Guachichila, Jorge Peña, Academia Meine Musik, Juan Genaro Ruiz Castellanos, Mari Carmen Hernández, Azucena Germán). Si cada
  evento ligara a su artista, la lista tendría 11 y la de exposiciones 9.
- En la captura del Inicio viejo (bitácora 554, 7 de diciembre), «Artistas destacadxs» repetía a los de «Artistas de la semana» y un destacado
  llevaba una fecha de octubre: justo lo que los criterios nuevos evitan.

## Lo que necesita la firma del founder

1. La barra de cuatro (deshace «Artistas deja de ser pestaña» de OL-520).
2. El orden: destacados primero o «Con eventos esta semana» primero (como «Hoy» en Inicio).
3. «Esta semana» en renglones con fecha (recomendado) o en el carril redondo.
4. Que cuenten los artistas de otra ciudad cuyo evento es aquí.
5. Quitar «Ver artistas» de Buscar (recomendado: sería una entrada repetida). Se preguntó junto con el prototipo y el founder contestó solo
   «Prepáralo»: queda por confirmar.

Y, como pieza aparte que no cambia el diseño: ligar al artista en el alta y la carga de eventos cuando su nombre ya existe en el directorio, y que
la administración vea los eventos sin artista.

## Para la pieza de código (cuando se firme)

- `DESTINOS` (`lib/armazon.ts`) con Artistas; `NavSecciones` con `IconoEstrella`; pruebas de `armazon`, `Armazon.componentes` y `NavSecciones`
  (rejilla de 4); `medidas.aceptadas.json`.
- `app/artistas/page.tsx`: recuperar `cargarArtistasDestacados` y la lectura de la semana del historial (borrados en `3cd1f09`, OL-521) con las
  reglas nuevas; la función de la base `artistas_destacados_novedades` sigue en producción (migración `20261005090000`), sin migración nueva salvo la
  fecha del destacado (decisión 1 de la bitácora 555: la migración que suma `creado_en` a `tira_destacados` sirve a Inicio y a Artistas).
- La tira de letras fuera de la cabecera, pegada bajo ella al llegar al directorio; los títulos de grupo se pegan bajo la tira.
- Buscar sin el grupo «Artistas».
