# 577 · OL-542 · Inicio: el banner para compartir baja al final y Exposiciones siempre enseña algo

**Fecha:** 2026-12-22 (martes). **Rama:** `inicio-banner-abajo` (desde `origin/main` `af21cdd1`). **Quién:** gestor de cambios (Claude Fable 5.2,
sin agentes, sin council). **Estado:** código y pruebas, sin migración. Commit local; sin subir. Nada está en producción.

**Lo pedido** (founder, 2026-12-22, sobre el Inicio de San Luis Potosí en un día sin eventos): «si abres san luis, entonces verás que no hay nada
hoy, luego hay exposiciones abiertas pero aparece plegado y además lo primero que se ve es el banner de compartir. Hay que bajar ese banner hasta
abajo, se ve como spam. Entonces el usuario no ve nada util hasta recien publicados». Y, a la propuesta del gestor de enseñar las tres
exposiciones que cierran antes cuando ninguna cumpla la regla: «para las exposiciones no tiene sentido que aparezca plegado, debemos mostrar aun
que sea un poco de contenido, entiendo que es criterio de antiguedad, pero no es util de cara al usuario poner un elemento plegado».

## Qué pasaba

La portada de Inicio (OL-521) ponía el banner «¿Te gusta Somos Nosotrxs? Comparte con tus amigxs» justo después de «Hoy» (lugar firmado en
OL-387, «tras Destacados»). En un día sin eventos no hay «Hoy», así que el banner era lo primero de la pantalla, antes de cualquier evento.

## Lo que cambió

- `src/components/inicio/PortadaPorTiempo.tsx`: el banner va al final de la portada, después de todos los días y de «Ver más días». El llamado a
  publicar de una ciudad sin eventos (OL-454) sigue arriba: ahí es lo único que hay.
- `src/components/inicio/BannerCompartir.module.css`: el banner deja debajo el alto del botón de volver arriba (48). Ese botón es fijo, abajo a la
  izquierda; al llegar al final de una página larga quedaba encima de «Compartir». Lo vi en la captura de Ciudad de México y se corrigió antes de
  cerrar: ahora el botón queda debajo del banner, a 8 de distancia.
- Cuándo sale el banner, la × y lo que comparte no cambian (`lib/visitasInicio`, OL-407).

## Exposiciones: nunca solo un plegado

La regla firmada (OL-521) enseña a la vista solo las exposiciones en sus últimos 7 días, las nuevas, las marcadas y las destacadas; el resto queda
en «Siguen abiertas». El 22 de diciembre ninguna de las 14 de San Luis cumplía (la que cierra antes lo hace el 30, a 8 días), ni ninguna de las 54
de Ciudad de México: el bloque era un título y un renglón plegado.

- `src/lib/portadaInicio.ts`: `exposicionesDeLaPortada` recibe `siNinguna`. Si ninguna cumple la regla, suben a la vista las primeras de las que
  siguen abiertas (las que cierran antes), con el motivo nuevo «cierraAntes» y sin nota: su renglón dice «Hasta el …», como dentro del plegado. El
  resto sigue en «Siguen abiertas». Inicio pide tres (`EXPOSICIONES_SI_NINGUNA`).
- Si alguna cumple, la regla de siempre, sin cambios: no sube ninguna más. (Consecuencia: un día pueden verse tres y al siguiente una sola, la que
  entra en sus últimos días. Si el founder prefiere un mínimo fijo de tres, es cambiar una condición.)
- Con tres exposiciones o menos se ven todas y no hay plegado.
- La pantalla de Artistas usa la misma función sin pedirlo: ahí no cambia nada.

## Lo que no se tocó

- El orden de los demás bloques.
- «Siguen en exposición» de la pantalla de Artistas.

## Pruebas

- `Inicio.componentes.test.mjs`, «el orden de la portada»: ahora exige que el banner vaya después de todos los títulos y de «Ver más días».
  Comprobado que falla sin el cambio y pasa con él.
- `portadaInicio.test.ts`: cinco pruebas nuevas de la regla (suben las tres que cierran antes; con tres o menos, todas; si alguna cumple, nada
  cambia; sin pedirlo, todo plegado; sin exposiciones, sin bloque).
- `Inicio.componentes.test.mjs`: una prueba nueva sobre la pantalla real con cinco exposiciones lejanas: se ven tres, en orden de cierre, con su
  «Hasta el …» y sin nota, y «Siguen abiertas» dice «2 exposiciones».

## Verificación

- `npm run lint`: 0 errores (2 avisos que ya estaban). `npm run typecheck`: bien. `npm test`: 338 archivos, 5 384 pruebas pasan.
- Pruebas de componente de Inicio, del banner y de Artistas: 18 de 18.
- `npm run inventario`: sin novedades.
- `npm run medir`: 65 pantallas × 4 anchos; los mismos 2 fallos que ya están en `main` (`s09-novedades` y `s15-alta-evento-pasos`, presupuesto
  de nodos; ver bitácora 576). La pantalla del banner (`s28-inicio-banner-compartir`) pasa.
- Con toque real en Ciudad de México, al fondo de la página, a 390 y 320: el centro de «Compartir» responde al botón y no al de volver arriba.

## Capturas (`docs/rediseno/capturas-577/`)

Chrome de la Mac (playwright-core), teléfono a 390×844 y 320×693. «Antes» es producción; «después» es esta rama en local con los mismos datos.
Cada una abierta y revisada.

- `01-antes-produccion-arriba-390.png`: San Luis en producción. Lo primero es el banner; debajo «Exposiciones · 14» plegado y «Recién anunciado».
- `02-despues-arriba-390.png`: lo primero es «Exposiciones · 14» con tres a la vista, cada una con su foto, «Hasta el mié 30 de dic» o «Hasta el jue
  31 de dic» y su lugar; debajo «Siguen abiertas · 11 exposiciones» y «Recién anunciado».
- `02-despues-abajo-390.png`: el final de la página: «dom 27 de dic», «Ver más días» y, debajo, el banner entero sobre la barra de navegación.
- `03-despues-arriba-320.png` y `03-despues-abajo-320.png`: lo mismo a 320; el banner parte su título en dos líneas, sin cortes.
- `04-despues-cdmx-arriba-390.png`: Ciudad de México: «Hoy» con su carril y «Exposiciones · 54» con tres a la vista (antes, las 54 plegadas).
- `04-despues-cdmx-abajo-390.png`: Ciudad de México al fondo con la barra a la vista: el botón de volver arriba queda debajo del banner, sin tocarlo.
- `05-despues-cdmx-abajo-barra-recogida-390.png` y `06-…-320.png`: lo mismo con la barra recogida (tras desplazar con el dedo): el botón baja y
  queda lejos del banner.

## Lo que no se pudo probar

- En el iPhone del founder (Safari).

## Pendiente

- Revisión del founder y su «publica». Sin migración.
- Al unir: esta rama y `ficha-fecha-con-anio` (OL-541, sin subir) tocan la misma zona de `OPEN_LOOPS.md`; se conservan las dos líneas.
