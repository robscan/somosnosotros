# 574 · OL-537 · Segunda vuelta: fotos y portadas de artistas de San Luis Potosí desde Instagram

**Fecha:** 2026-12-14 (lunes, tarde). **Rama:** `fotos-artistas-vuelta2` (desde `origin/main` `262d9ca2`). **Quién:** operador del gestor
de cambios (Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** pieza de **datos**, sin código de la app ni
migración. Nada se escribió en producción: el cargador solo se corrió con `--simular`. Sin API de pago (regla OL-529).

Lo pedido (founder, 14 de diciembre): «Dale segunda vuelta», a la propuesta del gestor de sacar las fotos de artistas de la cuenta de
Instagram de cada artista, San Luis primero, desde el Chrome de esta Mac. Entrada: 26 artistas con evento en San Luis en los próximos 14
días a los que les falta foto o portada (`lista-vuelta2-san-luis-potosi.json`, fuera de git).

## El navegador

Claude in Chrome con el navegador `187c0d03…` («Browser 1»). Antes de entrar a Instagram se comprobó que era el de esta Mac: Chrome corría
aquí (`pgrep`) y una pestaña mía con una marca al azar en la dirección apareció en la lista de pestañas de Chrome de esta Mac
(`osascript`). Todo se hizo en una sola pestaña mía, cerrada al terminar; no se tocaron las pestañas del founder. En Instagram solo se
miró: nada de seguir, «me gusta», mensajes ni cambios de cuenta. Instagram no mostró avisos de actividad inusual ni captchas.

Dos tropiezos, sin efecto: (1) el permiso automático negó usar el buscador interno de Instagram por `fetch` (pide la cookie de sesión);
se buscó con el cuadro de búsqueda de la página, como lo haría una persona. (2) Un primer clic en la barra lateral abrió el panel de
notificaciones de la cuenta en vez del buscador; se cerró con Escape sin leer ni copiar nada.

## Método

1. Por artista, su cuenta: el buscador de Instagram por nombre, y si no, la cuenta del lugar o del organizador del evento (Fotovisión,
   Casa Canera y el MUNI, CEART y Museo Leonora Carrington, Museo Federico Silva). Una cuenta vale con **dos señales independientes**
   (nombre y disciplina en la bio, San Luis, el cartel o la sede del evento de la lista en sus publicaciones, que la cuenta del evento la
   siga o la etiquete). Cada ficha de `fichas.json` dice en `notas` qué señales la confirmaron.
2. Imágenes solo de la cuenta propia (o de la agrupación). En la cuadrícula del perfil algunas publicaciones son de otra cuenta
   (colaboraciones de galerías, de LEGO, de la Sociedad de Científicos Anónimos): se miró el dueño de cada publicación y esas se
   descartaron. Se bajó la imagen a tamaño completo desde la página (la de la cuadrícula ya es la grande: 1080 a 2160 px); para el retrato
   de Abner Rivera, que solo existe como reel, se tomó el primer cuadro del video a 1920×1080.
3. Descartadas: carteles e imágenes con texto, fotos con niñas, niños o jóvenes, fotos donde no se sabe cuál persona es el artista, y una
   con marca de agua de un estudio externo.
4. Recorte con PIL (`recortar.py` de la primera vuelta): foto cuadrada (≤ 1080), portada 3:2 (≤ 1500). Cada candidato se miró en una hoja
   por artista antes de elegir, y la hoja final se revisó (se rehicieron dos portadas para quitar una franja negra y un borde de película,
   y se quitó una foto porque el título de la exposición quedaba dentro del recorte).
5. Descripción solo donde faltaba (2 fichas), escrita a partir de la bio y de los eventos: hechos comprobables, sin adjetivos de venta.

## Cifras (26 artistas)

| Con foto | Con portada | Con Instagram nuevo | Con descripción | Dudosas | Sin nada |
|---|---|---|---|---|---|
| 3 | 4 | 11 | 2 | 2 | 13 |

Simulación del cargador (14 de diciembre, llave pública): **11 fichas cambiarían** · foto 3 · portada 4 · descripción 2 · instagram 11.

- **Con imagen:** Abner Rivera (foto y portada), Cuarteto Calesero (foto y portada), Gerardo Pontiérr (foto; ya tenía portada), Javier
  Hinojosa (portada), Taller Ambulante de Fotografía (portada).
- **Solo Instagram:** Semillero Creativo de Soledad, Grupo Abbaco, Jaime Galán, Azucena Germán, Ana Neumann y Academia Meine Musik.
  Razones: el semillero y la academia publican fotos de menores; Abbaco es una agencia que publica carteles y retratos de los artistas que
  representa; en Galán no se sabe cuál de las personas es él; en Germán el título de la exposición cae dentro de cualquier recorte válido
  y sus otros retratos son de cuentas de terceros; Ana Neumann solo aparece en un reel de la Secretaría con una niña.
- **Dudosas (2):** Sayuri Alvarez Tapia y Flora Moreno, de la colectiva LXS COLOCAOS: hay cuentas con su nombre (seguidas por el catálogo
  CAPO y por Casa Canera), pero ninguna publicación las liga a la exposición, y la colectiva reúne a jóvenes desde 14 años. No se proponen
  ni Instagram ni imágenes.
- **Sin nada (13):** los otros cinco de LXS COLOCAOS (sin cuenta que los identifique); Franco Méndez Calvillo (su cuenta es de obra, sin
  retrato propio; ya tenía Instagram y portada); Cristina Neumann (murió en 2011); Juan Genaro Ruiz Castellanos, Jorge Peña y Tamara (sin
  cuenta: homónimos o nombre insuficiente; el cartel de Tamara aún no se publica); Mari Carmen Hernández (el CEART la llama «Meta Mari
  Carmen Hernández» sin etiquetar cuenta; pista para otra vuelta); Luis Gabriel Salazar Soto (solo aparece «Luis Gabriel Salazar Coral»,
  de Colombia); Manolo Palomares (la cuenta con su nombre es de amaneceres en Mazatlán).

## La hoja de contactos (abierta y revisada)

`hojas/san-luis-vuelta2.jpg`, 5 fichas con imagen. Abner Rivera: retrato en blanco y negro, camiseta blanca, de tres cuartos (864 px), y
tres personas en un mirador sobre una barranca, fotografía suya (1371×914). Javier Hinojosa: el Popocatépetl con fumarola al atardecer,
fotografía suya (1233×822). Taller Ambulante: participantes con cámaras en un recorrido fotográfico (1146×764; queda un borde claro de
película a la izquierda). Gerardo Pontiérr: él sonriendo frente a su obra de LEGO (1080; al fondo, una cédula de museo ilegible). Cuarteto
Calesero: las cuatro integrantes de pie entre velas (1080) y el cuarteto tocando en el salón de La Lonja bajo el candil (1440×960).
Ninguna lleva texto legible ni muestra menores.

## Lo entregado (fuera de git)

En `privado/propuestas/ol537-fotos-artistas/vuelta2/`: `fichas.json` (las 26, formato de la primera vuelta; cada imagen con la URL de la
publicación, la cuenta, la fecha y qué muestra), `dudosas.json`, `sin-nada.json`, `fotos/` (7 JPEG), `hojas/san-luis-vuelta2.jpg`,
`crudas/` (lo bajado y una hoja de candidatos por artista), `recortes.json`, `registro.jsonl` (notas de trabajo), `herramientas/`
(`mover.sh`, `candidatos.py`, `recortar.py`, `armar.py`, `hoja.py`) y `cargar.mjs`, copia del de la primera vuelta con la carpeta por
omisión `vuelta2/` y archivos `<slug>-foto-2026-12-14b.jpg` / `<slug>-portada-2026-12-14b.jpg` (respaldo en
`backups/datos/2026-12-14b-ol537-artistas.json`). Igual que el primero, **solo llena lo vacío**. Su simulación quedó en
`cargar-simulado-*.md`.

Para el gestor, con el «sí» del founder, desde la carpeta principal:
`node privado/propuestas/ol537-fotos-artistas/vuelta2/cargar.mjs` (sin `--simular` escribe con la llave de servicio).

## Verificación

`node cargar.mjs --simular` sin errores (26 de 26 encontradas). Los JSON son válidos; los 7 archivos que nombra `fichas.json` existen y
son JPEG (el cargador lo comprueba). Ningún archivo trae correos ni teléfonos (los «@» son usuarios de Instagram). Sin cambios de
código: no aplican lint, typecheck ni pruebas. Sin capturas en el repo (las imágenes son de terceros).

## Por confirmar

1. **Javier Hinojosa:** la cuenta `@hinojosa1573` es de un fotógrafo de paisaje que expone en CDMX y Oaxaca; la siguen Fotovisión y
   publicó un reel en la Galería 2 del IPBA. Si la ficha (ciudad San Luis Potosí) es de otra persona, quitarla de `fichas.json`.
2. **Academia Meine Musik:** el Museo Federico Silva anuncia su recital sin etiquetar cuenta; `@meinemusikclasesdemusica` coincide en
   nombre y ciudad.
3. **Cuarteto Calesero** es de Aguascalientes y toca en San Luis; la ciudad de la ficha no se tocó.
4. Fechas: la portada de Abner Rivera viene de una publicación de 2025 sin fecha visible en la cuadrícula.
