# 557 · OL-523 · Actualizar Next.js por un aviso de seguridad

**Fecha:** 2026-12-07. **Rama:** `actualizar-next-seguridad` (desde `origin/main` `e4cedf3f`). **Quién:** operador del gestor de cambios (Claude Fable 5.2, árbol de trabajo aislado, sin agentes). Sin migración ni variables de entorno.

## Qué pasaba

Al compilar, el propio Next decía «Your version of Next.js is affected by a known security vulnerability. We strongly recommend you upgrade Next.js». Cuando quien compila es un agente, además corta la compilación la primera vez (`SecurityFatalError`, salida 1) y propone `next upgrade --agent=security`; al reintentar, compila. El aviso sale del código de Next (`node_modules/next/dist/lib/upgrade/nudge.js` y `prepare-upgrade.js`), que pregunta a los avisos de seguridad de npm (`https://registry.npmjs.org/-/npm/v1/security/advisories/bulk`) por la versión instalada. Reproducido en este árbol antes de tocar nada: `npm run build` con la 16.4.3 terminó con salida 1 y ese texto.

## El aviso: son siete, todos de gravedad media, todos corregidos en la 16.4.5

Lo que contesta npm para `next@16.4.3` (y lo mismo para la 16.4.4); el detalle, de la base de avisos de GitHub. Publicados entre el 16 y el 19 de noviembre de 2026.

| Aviso | CVE | Gravedad (CVSS 4.0) | Versiones afectadas | Qué parte de Next toca |
|---|---|---|---|---|
| [GHSA-mfr8-8qww-v76h](https://github.com/advisories/GHSA-mfr8-8qww-v76h) | CVE-2026-119790 | media (6,3) | 16.3.0 a 16.4.4 | Caché: una función `'use cache'` llamada también a través de `unstable_cache()` puede servir a una ruta los datos de otra |
| [GHSA-vc7v-qv4w-wrv8](https://github.com/advisories/GHSA-vc7v-qv4w-wrv8) | CVE-2026-119351 | media (6,3) | 16.2.0 a 16.4.4 | Caché: funciones `'use cache'` anidadas con Cache Components encendido mezclan entradas entre rutas |
| [GHSA-rhh4-g77r-r9qj](https://github.com/advisories/GHSA-rhh4-g77r-r9qj) | CVE-2026-119349 | media (6,3) | 16.0.0 a 16.4.4 | Caché: `'use cache'` con argumentos binarios (`Uint8Array`, `Blob`) da la misma clave a datos distintos |
| [GHSA-vvgp-ww4w-46vf](https://github.com/advisories/GHSA-vvgp-ww4w-46vf) | CVE-2026-119350 | media (6,3) | 16.4.0 a 16.4.4 | Caché: con `cacheComponents: true` y alojamiento propio (`next start`), una petición puede envenenar la página de respaldo que comparten varias rutas |
| [GHSA-7qx7-33qx-rqx2](https://github.com/advisories/GHSA-7qx7-33qx-rqx2) | CVE-2026-119347 | media (6,9) | 15.0.0 a 15.5.28 y 16.0.0 a 16.4.4 | Optimización de imágenes (`/_next/image`): en alojamiento propio se le puede hacer procesar un SVG aunque `dangerouslyAllowSVG` esté apagado |
| [GHSA-f3mh-rxg3-f5g2](https://github.com/advisories/GHSA-f3mh-rxg3-f5g2) | CVE-2026-119346 | media (6,0) | 15.0.0 a 15.5.28 y 16.0.0 a 16.4.4 | Rutas de API en el runtime Edge: al poner una cookie con `NextResponse`, su valor sale también en una cabecera interna (`x-middleware-set-cookie`) que el JavaScript de la página puede leer |
| [GHSA-pc58-hwjq-p385](https://github.com/advisories/GHSA-pc58-hwjq-p385) | CVE-2026-119348 | media (6,3) | hasta 15.5.28 y 16.0.0 a 16.4.4 | Rutas de API y caché de `fetch` en alojamiento propio: devolver tal cual una respuesta traída con `fetch`, detrás de un proxy HTTP/1.1, puede cruzar respuestas entre visitantes |

## ¿Afecta a esta app?

**En una frase: ninguno de los siete afecta a la app tal como está publicada hoy, porque no usa las piezas que fallan (`'use cache'`, Cache Components, rutas Edge) y porque vive en Vercel, no en un servidor propio.** Se actualiza igual: el aviso deja de cortar las compilaciones de los operadores, y la app queda cubierta si mañana se usa alguna de esas piezas.

Comprobado en el código, pieza por pieza:

- **Los cuatro de caché** piden `'use cache'` o `cacheComponents`. En `src` y en `next.config.ts` no hay ningún `'use cache'`, ni `cacheComponents`, ni `next/root-params`. Lo único parecido es `unstable_cache` a secas en `src/lib/grafo.ts` (el grafo de Administración), que no es el caso del aviso (hace falta la misma función con `'use cache'` y con `unstable_cache()` a la vez).
- **El de las cookies** pide rutas en el runtime Edge. No hay ninguna: las siete rutas que declaran runtime dicen `nodejs`, las demás usan el de fábrica (Node) y `src/proxy.ts`, que sí pone las cookies de la sesión de Supabase, corre en Node desde Next 16. Comprobado además con la app compilada: `/perfil` con sesión responde sin la cabecera `x-middleware-set-cookie`.
- **El del optimizador de imágenes** solo pasa en alojamiento propio. En producción las imágenes las optimiza Vercel con su propio servicio, no este código. En local (`next start`, las pruebas de `medir`) sí corría el código afectado; ya no. `CONFIG_IMAGENES` sigue igual: `dangerouslyAllowSVG: false`, un solo host y una sola carpeta del Storage.
- **El de las respuestas reenviadas** solo pasa en alojamiento propio detrás de un proxy HTTP/1.1. La única ruta que devuelve un cuerpo traído con `fetch` es la descarga del cartel (`src/app/api/cartel/[id]/route.ts`): trae la imagen de nuestro propio Storage y arma cabeceras nuevas. En Vercel no aplica; aun así es la ruta que conviene probar en la vista previa (ver «Lo que no se pudo probar»).
- **Acciones de servidor** (29 archivos con `"use server"`) y **App Router**: ningún aviso de esta tanda los toca.

Por confirmar: que «alojamiento propio» deja fuera a Vercel es lo que dicen los avisos (cuatro de ellos lo escriben así: «self-hosted»); no hay forma de comprobarlo desde aquí.

## Versiones

| Paquete | Antes | Después |
|---|---|---|
| `next` | 16.4.3 | **16.4.5** |
| `eslint-config-next` | 16.4.3 | **16.4.5** |
| `@next/env`, `@next/eslint-plugin-next` y los nueve `@next/swc-*` (los arrastra `next`) | 16.4.3 | **16.4.5** |

**Por qué la 16.4.5.** Es la versión corregida más baja dentro de la 16: la 16.4.4 sigue afectada por los siete (npm lo confirma) y la 16.4.5 es justo la publicación de seguridad. Más arriba hay 16.4.6 (trae un cambio de comportamiento que no hace falta ahora: comprime sola las respuestas de las rutas de API) y 16.5.0 y 16.5.1 (otra versión menor). La herramienta oficial (`next upgrade --agent=security`) no se usó: preguntándole a su propio código (`getUpgradeAssessment("16.4.3", "security")`) contesta que llevaría a la **16.5.1**, un salto de versión menor que nadie pidió. Se hizo con `npm install next@16.4.5 eslint-config-next@16.4.5`, sobre un `npm ci` previo (el `node_modules` de este árbol venía de octubre y le faltaba `@vercel/speed-insights`).

## Qué cambió

- `package.json`: dos renglones (`next` y `eslint-config-next`, de `^16.4.3` a `^16.4.5`).
- `package-lock.json`: 13 entradas de 606, comparadas una por una contra el archivo de antes: la raíz, `next`, `eslint-config-next`, `@next/env`, `@next/eslint-plugin-next` y los nueve `@next/swc-*`. En cada una solo cambian la versión, la dirección del paquete (todas en `registry.npmjs.org`) y su huella. Ningún otro paquete se movió.
- `next.config.ts`: solo el comentario del patrón `BOTS_SIN_STREAMING`, que pide revisarlo cada vez que se sube Next. `html-bots.js` de la 16.4.5 es idéntico al de la 16.4.3 (`diff` vacío) y `htmlLimitedBots` sigue en el esquema de configuración; el comentario ahora dice 16.4.5 y OL-523.
- Código de la app (`src/`): nada.

## Notas de versión leídas

En GitHub (`vercel/next.js`, publicaciones v16.4.4, v16.4.5 y v16.4.6, enteras: 16, 12 y 13 líneas).

- **v16.4.4** (2 de noviembre; arreglos portados, sin nada de seguridad):
  - «Reload on missed Turbopack startup CSS updates»: solo `next dev`.
  - «Revert "Optimize strict module factory chunks"»: deshace una optimización de cómo Turbopack parte el JavaScript al compilar. No cambia nada que la app lea; la compilación sale igual (mismas rutas) y `medir` no ve novedades.
  - «Emit the Turbopack shared-runtime bootstrap in the PPR resume so it gets the CSP nonce»: no usamos PPR ni una CSP con nonce (la nuestra es solo `frame-ancestors 'none'`).
  - «Use fast-jwt instead of jsonwebtoken»: interno de Next; la app no usa ninguno de los dos.
  - «fix(analyze): use route summaries as the analyzer route index»: el analizador de paquetes, que no usamos.
  - Dos renglones de sus pruebas internas (CI de Next).
- **v16.4.5** (3 de noviembre): solo las siete correcciones de arriba. Lo que tocan y nos roza:
  - **Caché**: `unstable_cache`, `updateTag` y `revalidatePath` siguen con la misma firma; las pruebas del grafo y de las acciones pasan igual.
  - **Imágenes**: el optimizador rechaza mejor un SVG disfrazado. Nuestras imágenes son JPEG, PNG, WebP y AVIF de un solo host; con la app compilada las de Inicio y la ficha salen del optimizador en `image/webp` con 200, y un host ajeno recibe 400.
  - **Proxy y cabeceras**: la cabecera interna `x-middleware-set-cookie` deja de salir en rutas Edge. El proxy sigue igual: la compilación lista «ƒ Proxy (Middleware)», los 308 de `/e/<slug>` y `/nuevo` llegan a su destino, las cabeceras de `next.config.ts` (CSP, `X-Frame-Options`, `X-Robots-Tag`, `Cache-Control` del `sw.js`) siguen puestas y a Googlebot el título y el canonical le llegan dentro de `<head>`.
- **El código, además de las notas.** Las notas de la 16.4.5 solo enlazan los avisos, así que se bajó el paquete `next@16.4.3` aparte (`npm pack`, sin ejecutarlo) y se comparó su `dist` con el de la 16.4.5: 128 archivos distintos, casi todos por el número de versión. Los que cambian de verdad y nos rozan:
  - `server/send-response.js`: **las rutas de API (route handlers) ya no reenvían las cabeceras `content-length`, `content-encoding` ni `transfer-encoding` que traiga su respuesta.** Es el único cambio de comportamiento que toca a la app. No le afecta: ninguna de las 29 rutas pone esas cabeceras (búsqueda en `src`; los tres archivos que nombran `content-length` leen la de una petición o la de una imagen ajena) y `new Response(bytes)` no las añade sola (comprobado en Node 22). `/api/cartel/[id]` arma sus propias cabeceras (tipo, descarga y caché), así que tampoco pasaba la longitud del Storage.
  - `server/web/adapter.js`: quita `x-middleware-set-cookie` de las respuestas que no son del proxy (rutas Edge). No tenemos rutas Edge.
  - `server/image-optimizer/detect-content-type.js`: reconoce AVIF y HEIC mirando la caja `ftyp` entera, para que un SVG que empieza con `<!--ftypavif-->` no pase por AVIF. Nuestras fotos siguen saliendo en WebP.
  - `server/lib/router-utils/resolve-routes.js` (lo que hace con la `Location` de un 308 del proxy): **idéntico**. La app compilada entrega esa `Location` relativa (`/eventos/<slug>`) aunque `src/proxy.ts` la arme absoluta, igual que antes: Next la acorta cuando el destino es el mismo sitio.
- **v16.4.6** (9 de noviembre; leída, no instalada): fija Tailwind en `create-next-app`, **comprime sola las respuestas de las rutas de API que no vengan comprimidas** y arregla la memoria de Turbopack en `next dev`. Lo de la compresión tocaría a `/api/cartel/[id]` y a las rutas que dibujan imágenes: si algún día se sube, hay que mirarlo.

## Comprobación

Todo sobre el árbol final (con el comentario de `next.config.ts` ya cambiado), en esta Mac, Node 22.23.3.

| Comprobación | Resultado |
|---|---|
| `npm run build` con la 16.4.3, antes de tocar nada | salida 1: el aviso («⨯ Your version of Next.js is affected by a known security vulnerability») corta la compilación |
| `npm run lint` | 0 errores; 2 avisos de variables sin usar en dos archivos de pruebas, que ya estaban en `main` |
| `npm run typecheck` | «Types generated successfully» y `tsc --noEmit` sin errores |
| `npm test` | 335 archivos, 5271 pruebas en verde |
| `npm run inventario` | «inventario: sin novedades» |
| `npm run medir` | «medidas: 64 pantallas × 4 anchos, sin novedades» |
| `npm run build` (desde cero, sin `.next`) | «▲ Next.js 16.4.5 (Turbopack)», compila a la primera, salida 0, **sin el aviso** ni ningún otro; lista «ƒ Proxy (Middleware)» |
| `npm run test:componentes` | 824 pruebas en verde |
| El propio código de Next, preguntado a mano (`getUpgradeAssessment`) | 16.4.5: «No security update is needed for Next.js 16.4.5»; 16.4.3: afectada |
| `npm audit --omit=dev` | de 3 moderados a 2 (se va `next`) |

**La app compilada contra el respaldo local** (`next build` y `next start` con la URL de Supabase, la llave y el token de Mapbox inventados, el reloj de `medir` y el Chrome de la Mac a 390×844, 2×; guion de un solo uso, mismo armado que `capturar-inicio-vacio-codigo.mjs`). 21 comprobaciones, todas bien, y el servidor sin un solo error en su registro:

- Inicio y la ficha del concierto de la Orquesta Sinfónica responden 200, sin errores de página, con las cabeceras de seguridad de `next.config.ts`.
- Las imágenes salen del optimizador (`/_next/image`) con 200 y `image/webp`; un host que no es el del Storage recibe 400.
- El proxy: `/e/<slug>` y `/nuevo?tipo=lugar` responden 308 hacia la ficha y hacia `/nuevo/lugar`; `/perfil` con la sesión del respaldo responde 200 y sin `x-middleware-set-cookie`.
- `next.config.ts`: `/inicio` → `/` con 308, `/ajustes` con `X-Robots-Tag: noindex, nofollow`, `/sw.js` con `Cache-Control: no-store`; a Googlebot el título y el canonical le llegan dentro de `<head>`.
- Rutas de API: el calendario del evento (`…/calendario`) entrega el `.ics` como descarga y `/api/estado` responde JSON.

**Capturas** (390×844 a 2×, comprimidas con `comprimir.mjs`, las dos abiertas y miradas, sin franjas), en `docs/rediseno/capturas-557/`:

- `01-inicio.png`: el logotipo, los tres botones (San Luis Potosí, Cuándo, Filtros), la fila «Ahora» con dos círculos (6:00 pm y 7:00 pm) y «Destacados» con el cartel de «LXS COLOCAOS», su sello «oct 11» y «2 van»; la barra de abajo con Inicio marcado. Los carteles son los reales, pasados por el optimizador de la app local.
- `02-ficha-evento.png`: la cabecera con el cartel y el título, las tres cajas (6:00 pm · mié 7 oct, Gratis, Van 0), Compartir, A mi calendario y Cómo llegar, la tarjeta «Dónde» con el Templo de San Francisco y los botones «Me interesa» y «Voy». El mapa es un rectángulo liso y el retrato del artista un círculo liso: lo que el navegador pediría fuera de la app local (Mapbox, con un token inventado, y una foto directa del Storage) se contesta con un relleno, igual que hace `medir`.

## Con main al día

Mientras se revisaba la pieza, `main` avanzó dos veces: OL-522 (fechas de varios días y precios en rango, `040b1058`) y OL-521, el Inicio nuevo por tiempo con la barra de tres (`ceb359dc`), que cambió mucho la portada (`src/components/inicio/PortadaPorTiempo.tsx`, `src/lib/portadaInicio.ts`, `src/lib/armazon.ts`). A pedido del gestor se trajo `main` a la rama y se repitió lo que importa: que el Inicio nuevo compile y pase con Next 16.4.5. Todo lo de arriba (incluida `01-inicio.png`, que es el Inicio de antes de OL-521) corrió sobre la base `e4cedf3f`; lo de esta sección, sobre la unión.

- **La unión** (`git merge origin/main`, commit `0b97ae7f`): un solo choque, `docs/ops/OPEN_LOOPS.md`, resuelto con `python3 scripts/ops/resolver_ol.py` («trozos rama: 1 | a Ahora: 1 a Decidido: 0 | faltan main: 0 rama: 0 | marcas: 0»). Quedan una vez cada una las entradas OL-520, OL-521, OL-522 y OL-523, y contra `main` el archivo solo suma la línea de OL-523 y su trozo de «Last updated». Ningún choque de código. Fuera de los siete archivos de esta pieza, la rama es idéntica a `main`.
- **`npm ci`**: instala 16.4.5 y no cambia nada; `package.json`, `package-lock.json` y `next.config.ts` siguen idénticos a los del commit `0d70de9e` (`main` no los tocó).

| Comprobación (sobre la unión) | Resultado |
|---|---|
| `npm run lint` | 0 errores; los mismos 2 avisos de `main` |
| `npm run typecheck` | «Types generated successfully» y `tsc --noEmit` sin errores |
| `npm test` | 332 archivos, 5246 pruebas en verde (el número es el de `main` con OL-521 y OL-522: la rama no toca `src`) |
| `npm run build` (desde cero, sin `.next`) | «▲ Next.js 16.4.5 (Turbopack)», salida 0, sin el aviso; 88 rutas y «ƒ Proxy (Middleware)» |
| La app compilada contra el respaldo local (el mismo guion, con el Inicio nuevo) | 22 comprobaciones, todas bien; el servidor sin errores en su registro |

Del Inicio nuevo, con la app compilada: responde 200 sin errores de página y con las cabeceras de seguridad; pinta los títulos «Hoy», «Exposiciones · 2», «Siguen abiertas», «Recién anunciado», «Mañana · 1» y los días siguientes; la barra de abajo es de tres (Inicio · Lugares · Perfil); sus 13 imágenes salen del optimizador con 200 y `image/webp`. Lo demás del guion (la ficha, los 308 del proxy, `redirects()`, las cabeceras, Googlebot, el calendario, `/api/estado`, el optimizador) dio lo mismo que antes de la unión.

**Captura** `docs/rediseno/capturas-557/03-inicio-nuevo.png` (390×844 a 2×, comprimida, abierta y mirada, sin franjas): «Hoy» con dos tarjetas (el concierto de la Orquesta Sinfónica con su cartel y «Macario, Xantolo camino al Mictlán» con la portada amarilla del sistema, las dos con su sello «oct 7» y su palomita), el banner «¿Te gusta Somos Nosotrxs?» con «Compartir», el arranque de «Exposiciones · 2» y la barra de tres con Inicio marcado. Coincide con la de la pieza del Inicio (`capturas-555/01-inicio-arriba.png`).

No se repitieron sobre la unión `npm run inventario`, `npm run medir` ni `npm run test:componentes`: el gestor pidió lint, typecheck, pruebas y build, y esas tres ya pasaron en `main` con OL-521 y aquí con Next 16.4.5 por separado. La CI del PR las corre juntas.

## Lo que no se pudo probar

- **El iPhone del founder (Safari)** y la app instalada: no hay forma desde aquí.
- **Vercel**: la compilación allá (Linux, con `@next/swc-linux-x64-gnu` 16.4.5), la vista previa del PR y producción. En particular, en la vista previa conviene abrir Inicio, una ficha de evento con cartel y **descargar un cartel** (`/api/cartel/<slug>`, la única ruta que reenvía una respuesta traída con `fetch`): aquí solo la cubren sus pruebas unitarias, porque el respaldo local no tiene Storage.
- **Entrar con sesión real** (correo, Apple, Google) y el refresco de la sesión en el proxy: con el respaldo la cookie ya es válida y el proxy no llega a renovarla.
- **Avisos push, tareas programadas de Vercel (`crons`) e Instagram**: no se ejercitan en local.

## Para el gestor (fuera de esta pieza)

- `npm audit` después de esta pieza: en producción (`--omit=dev`) quedan **2 moderados** (antes 3): `satori` → `fflate` 0.7.x (GHSA-px8p-9vwx-vf98), el mismo que quedó anotado en la bitácora [515](../10/515-seguridad-next-zod.md). Completo quedan 14 (antes 15), todos de herramientas de desarrollo que no llegan a Vercel: `vitest` con `vite` (alto), `tinypool` y `cross-spawn` (críticos), `@vitest/mocker`, `minimatch` y la familia `typescript-eslint` (moderados). Cada uno es otra pieza.
- El mensaje de Next propone `next upgrade --agent=security`. Hoy esa herramienta llevaría a la 16.5.1; si se quiere dar ese salto, es una pieza aparte con sus notas de versión (la 16.4.6 ya trae la compresión automática de las rutas de API).
- El `node_modules` de un árbol de trabajo viejo puede no corresponder al `package-lock.json` de `main`: aquí faltaba `@vercel/speed-insights` y la compilación fallaba por eso además del aviso. `npm ci` lo arregla.
