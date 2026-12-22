# 576 · OL-541 · La ficha de evento dice el año cuando no es el actual

**Fecha:** 2026-12-21 (lunes, tarde). **Rama:** `ficha-fecha-con-anio` (desde `origin/main` `af21cdd1`). **Quién:** gestor de cambios (Claude
Fable 5.2, sin agentes, sin council). **Estado:** código y pruebas, sin migración. Commit local; sin subir. Nada del código está en producción.

**Lo pedido** (founder, 2026-12-21). Tras la carga de San Luis de la mañana (OL-540): «Publicaste eventos del vie 29 de octubre...» y, al saber
que era un concierto del 29 de octubre de **2027**: «Wow, falta demasiado y como el año no se ve, parece un error.» A la propuesta del gestor de
que la ficha diga «vie 29 oct 2027» cuando el evento no es de este año: «despúes de las 2:20 preparas».

## Qué pasaba

Los números de la ficha de evento (el día de un evento suelto; «Hasta», «Abre» y «Abrió» de una exposición) se escribían con `fechaCortaChip`,
el formato del chip Cuándo, firmado «sin año» (docs/rediseno/45, OL-174). El resto de la app ya dice el año cuando no es el actual (`conAnio` en
`src/lib/fechas.ts`: la Agenda, el renglón bajo cada tarjeta, la línea bajo el título de la ficha, la ficha de artista). En diciembre, con
eventos de 2027 cargados, la ficha decía «vie 29 oct» y se leía como una fecha ya pasada.

## Lo que cambió

- `src/lib/fechas.ts`: función nueva `fechaCortaDeFicha(iso, ahora, zona)`. Este año devuelve lo mismo que el chip («mié 23 dic»); otro año
  añade el año al final («vie 29 oct 2027»), con la regla de `conAnio` (el año se mira en la zona del evento). `fechaCortaChip` no cambia.
- `src/lib/ficha.ts` (`kpiCuando`), `src/lib/claseEvento.ts` (`kpisDeExposicion`: «Hasta» y «Abre») y `src/app/eventos/[id]/page.tsx`
  («Abrió» de una exposición pasada) usan la función nueva. La ficha pasa ahora su `ahora` a `kpiCuando` y `kpiCuandoPorDia` (antes cada una
  tomaba su propio reloj).
- **El corte de línea.** Con año el texto no cabe en una línea del número (un tercio del ancho): en la primera prueba se partía «lun 29» /
  «mar 2027». El día va unido con espacios que no parten y solo baja el año: «lun 29 mar» / «2027». Por esos espacios es un texto de pantalla;
  lo que viaja a compartir, avisos y correos sale de otras funciones y no cambia.

## Lo que no se tocó

- El chip Cuándo de Agenda y Lugares (`etiquetaCuando`): ahí la fecha la eligió quien mira.
- El sello de las tarjetas de Inicio (`selloDeFecha`, «oct» / «29»): lleva el año en el renglón de debajo. Si el founder lo quiere también en el
  sello, va primero en maqueta.
- Los rangos («Del 30 de ene de 2027 al 20 de feb de 2027») ya decían el año.

## Efecto que el founder debe ver

En una ficha de otro año el número de la fecha ocupa dos líneas, así que la fila de los tres números crece una línea (unos 20 px) en esa
ficha. Las fichas de este año quedan idénticas.

## Pruebas

- Nuevas: `fechaCortaDeFicha` (este año sin año, otro año con año, hacia atrás, y el año mirado en la zona del evento en la medianoche del 31 de
  diciembre); `kpiCuando` con un evento de 2027 visto en diciembre de 2026; `kpisDeExposicion` con una exposición que abre y cierra en 2027.
- Corregidas: las pruebas de `kpiCuando` no pasaban su `ahora`; con fechas de 2026 habrían empezado a fallar el 1 de enero de 2027. Ahora
  todas lo pasan. La prueba de la ficha del festival de una noche (año 2098) esperaba «mié 31 dic» junto a una línea que ya decía «de 2098»:
  ahora espera el año.

## Verificación

- `npm run lint`: 0 errores (2 avisos que ya estaban). `npm run typecheck`: bien. `npm test`: 338 archivos, 5 384 pruebas pasan.
- `npm run inventario`: sin novedades.
- `npm run medir`: 65 pantallas × 4 anchos, **con 2 fallos que ya están en `main`** y no son de esta pieza: `s09-novedades` (a 1280 px, 73 nodos
  con presupuesto de 69) y `s15-alta-evento-pasos` (a los cuatro anchos, 24 nodos con presupuesto de 21). Comprobado midiendo esas dos pantallas
  sin los cambios de esta rama: dan los mismos números. Ninguna pantalla de ficha de evento falla; el teclado y los botones de abajo, bien.

**Corrección del gestor (2026-12-22):** esos «2 fallos que ya están en `main`» no existen. Salían solo porque la medición se corrió en la carpeta
principal, que tiene el archivo `.env` con las llaves reales: la app se compila con esas variables y `s09-novedades` y `s15-alta-evento-pasos`
pintan unos nodos más. En una copia sin `.env`, como corre la CI, la medición da «sin novedades», y la CI de `main` sí la corre y la pasa en cada
unión (la nota de abajo que dice lo contrario también está mal). La medición se corre siempre en una copia sin `.env`.

## Capturas (`docs/rediseno/capturas-576/`)

Tomadas con el Chrome de la Mac (playwright-core), teléfono a 390×844 y a 320×693, hora de la Ciudad de México. «Antes» es producción; «después»
es esta rama en local (`next dev`) leyendo los mismos datos. Cada una abierta y revisada.

- `01-antes-produccion-cuarteto-390.png`: la ficha de Cuarteto de Nos en producción dice «9:00 pm · lun 29 mar», sin año.
- `02-despues-cuarteto-390.png`: la misma ficha dice «lun 29 mar» y debajo «2027»; costo y «Van» a su lado, sin cortes ni desborde.
- `03-despues-cuarteto-320.png`: a 320 de ancho, «lun 29 mar» / «2027»; el costo «$1185 a $1778» también va en dos líneas, como antes. Abajo se
  ve el círculo «N» de `next dev`, que no existe en producción.
- `04-despues-exposicion-390.png`: «Expresiones vulnerables»: «Hasta mar 27 abr» / «2027», «Costo $40», «Abre mié 27 ene» / «2027».
- `05-despues-exposicion-320.png`: lo mismo a 320, sin cortes.
- `06-despues-evento-de-este-anio-390.png`: «La posada sonidera» (23 de diciembre de 2026) sigue diciendo «mié 23 dic», en una línea.

## Datos de producción tocados antes de esta pieza (mismo día, OL-540)

Solo datos, con respaldo en `backups/datos/2026-12-21-san-luis-potosi-orden-recien-antes.json`:

- «José Madero: Querido José Tour» (29 de octubre de 2027) quedó **oculto**, a nombre de la administración. Volver a mostrarlo cuando se acerque.
- Las horas de publicación de los 31 eventos cargados se repartieron para que lo más cercano sea lo más reciente: «Recién anunciado» de Inicio
  y la pestaña «Nuevos» ordenan por lo último publicado, y la carga en orden de fecha había dejado lo más lejano primero. Comprobado en el
  Inicio de San Luis en producción: abre con los talleres del 3 y 9 de enero.

## Lo que no se pudo probar

- En el iPhone del founder (Safari). Las capturas son de Chrome con tamaño de teléfono.
- Una exposición pasada de otro año («Abrió vie 6 nov 2026») en pantalla: solo en pruebas.

## Pendiente

- Revisión del founder y su «publica». Sin migración.
- Decidir si el sello de las tarjetas lleva el año.
- ~~`npm run medir` falla en `main`~~: falso, ver la corrección en «Verificación». No hay nada que decidir ahí.
- Decidir un tope para cargar eventos lejanos (siguen visibles dos de junio de 2027).
