# 585 · OL-550 · Filtros: un toque pone y un toque quita, igual en todas las secciones

**Fecha:** 2026-12-26. **Rama:** `filtros-un-toque`, encima de `finde-en-inicio` (OL-548, bitácora [584](584-finde-en-inicio.md)): se une después de
ella. **Quién:** el chat que hace de gestor estos días, sin agentes. **Sin migración.** **Producción:** no se tocó. **Estado:** construido y comprobado
en esta Mac; en su PR, sin unir: falta que el founder lo pruebe en su iPhone y diga «publica».

Es la segunda de las dos piezas del prototipo firmado (bitácora [583](583-prototipo-inicio-filtros.md)). Ahí solo existía Inicio; aquí la misma regla va
también en Agenda, Lugares, Artistas, las listas de Administración y el Showcase.

## El pedido (founder, 26 de diciembre de 2026, textual)

- «También anota como reto el para mejorar la exploración, aplicación y desactivación de filtros. Creo que limpiar filtro es poco claro y podemos
  ahorrar taps.»
- «Firmo», al prototipo «Tu fin de semana y los filtros».
- «Si», a empezar los filtros mientras prueba «Tu fin de semana».
- «Si», a subir la rama y abrir su PR, sin unirlo.

## Qué cambia

1. **Un toque pone.** Elegir una opción la aplica y cierra la hoja: ya no hay «Ver N eventos» que confirmar. Un día del calendario se aplica al tocarlo y
   la hoja sigue abierta, por si son varios.
2. **Un toque quita.** Todo lo puesto va en una segunda fila, cada cosa con su ✕, y es lo único que queda fijo al bajar; al subir un poco vuelven la
   ciudad, «Cuándo» y «Filtros». «Limpiar» desaparece. Con dos cosas o más, «Quitar todo», que deja «Deshacer».
3. **Cada opción dice cuántos resultados da** antes de tocarla, y la que no da ninguno sale apagada. El número de la opción, el de la lista y el del
   botón salen de la misma cuenta.
4. **Opciones blancas junto a lo puesto** («Gratis 9»), solo mientras se filtra y solo las que acortan la lista.
5. **Si nada cumple, la pantalla dice qué quitar** y cuánto aparece: «Quitar Talleres · 17 resultados».
6. **«Gratis» enseña solo lo que se sabe que es gratis.** Antes contaba también las exposiciones sin costo anotado.
7. **Con filtros, primero lo que tiene día** y al final tres exposiciones, con «Ver más».

## Los toques

| Para… | Antes | Ahora |
| --- | --- | --- |
| Poner «Fin de semana» | 3 | 2 |
| Quitarlo | 3 | 1 |
| Poner tres filtros | 7 | 4 |
| Quitar los tres | 5 | 1 |
| Ver un solo día | 4 | 3 |

Contados con toques reales en la app compilada: son los de la tabla firmada.

## Lo propio de cada sección

- **Agenda:** sus pestañas «Todos» y «Nuevos» van encima de lo puesto y se van con la barra al bajar. Cambiar de pestaña conserva los filtros.
- **Lugares:** los tres filtros (tipo, con eventos, lo que sigo) viven en la dirección, así que la pestaña Lugares los quita. «Quitar todo» va junto a
  «3 lugares».
- **Artistas:** el filtro se ve puesto al momento y la lista se atenúa hasta que llega la nueva. Quitar la disciplina se lleva su detalle.
- **Listas de Administración:** la misma hoja y la misma fila. «Todos» y «Próximos» ya no son una opción que elegir: es lo que hay sin filtro.
- **Showcase:** las disciplinas salen de la cabecera fija y van con la lista. Los grupos guardados, el orden y la tabla siguen en la hoja.

## Contra lo firmado

Las mismas ocho escenas de Inicio (la portada, tras «Ver todo», con tres filtros, las dos hojas, sin resultados, al bajar y a 320), con la misma agenda,
lado a lado y midiendo cada chip: el sitio, el tamaño y las palabras son los mismos. Cambian solo tres números:

- **«Gratis», de 20 a 9.** Es el arreglo que se le dijo al firmar: las 11 que salen son exposiciones sin costo anotado. Con los tres filtros quedan 2
  resultados y no 13.
- **«Con costo», de 12 a 11.** La misma regla: el costo de esa dice, escrito, «Por confirmar».
- **«Festivales», de 7 a 8.** Ahora cuenta también la exposición que es parte de uno.

Las demás secciones no tenían prototipo: siguen la regla firmada y se miraron una por una.

## Por confirmar con el founder

Quedan como están escritos si no dice otra cosa.

1. **Con uno o varios días puestos, no sale la exposición que se sabe cerrada todos esos días.** Con un solo día, cada una dice su horario de ese día y
   van primero las que se sabe que abren. Sin fecha puesta, la lista de exposiciones ya no dice «Abre hoy 10:00 am–6:00 pm», como en la captura firmada
   05.
2. **Lo que no tiene costo anotado no sale en «Gratis», ni en «Cooperación», ni en «Con costo».** Sigue saliendo sin ese filtro y diciendo «Por
   confirmar» en su ficha. Un evento suelto sin precio sí cuenta como gratis, como hasta ahora: ahí el costo es obligatorio.
3. **En Administración, con algo escrito en el buscador, las opciones van sin número:** el servidor cuenta la ciudad entera, no lo buscado.
4. **En Artistas y en las listas de Administración no hay «Quitar todo»**: ahí se pone una sola cosa a la vez (en Artistas, una disciplina con su
   detalle, y su ✕ quita las dos).
5. **Agenda dice «· 1» en los días con un solo evento**, como Inicio.

## Lo que encontré en la app de hoy

- **Al recargar Inicio con «Solo lo que sigo», se abre Agenda.** Un desvío de septiembre manda a Agenda cualquier dirección de Inicio con ese filtro
  (`next.config.ts`; comprobado en producción, solo leyendo). Aquí se quitó, y como los navegadores no lo guardan (`max-age=0`), deja de pasar en cuanto se
  publique.
- **Con «Reducir movimiento» encendido en el teléfono, Lugares abre sin mapa y sin la barra de abajo:** la lista ocupa toda la pantalla (visto en
  producción con Safari, solo leyendo). Con ese ajuste, cada cambio llegaba un instante tarde y la hoja se colocaba donde no era. Aquí abre como a los
  demás.
- **En Administración, los números de los filtros no hacen caso a la búsqueda:** dicen los de la ciudad entera.
- **En Showcase, con dos filtros, lo fijo bajo la barra mide 252 de los 844 px** de la pantalla. Aquí son 100 y, al bajar, 56.
- **En la lista de Lugares, las fechas de enero salen cortadas** («Próximo: jue 21 de ene de 2027 · 10:0»): con el año no caben en su línea. No se tocó:
  desde el 1 de enero el año deja de escribirse, y vuelve a pasar cada diciembre.

## Límites conocidos

- La ✕ tarda un tercio de segundo en quitar el filtro, por la animación de salida del chip (OL-245); con «Reducir movimiento», nada.
- Artistas y Administración filtran en el servidor: con mala señal, la lista de antes sigue ahí, atenuada, hasta que llega la nueva.
- Los números de «Cuánto» cuentan cada opción por separado, y se pueden poner dos a la vez: «Gratis» y «Cooperación» juntas suman.
- «Disciplina», firmada en OL-544, todavía no es un filtro: entra cuando cada evento la tenga (pieza 3 de OL-544). La ciudad que sigue a la persona es
  OL-551.

## Para quien lo mantenga

- **La lógica común, sin pantalla:** `src/lib/filtros.ts` (qué hay puesto, qué se puede poner y cuánto da). Cada sección dice lo suyo en
  `filtrosAgenda.ts` (Inicio y Agenda), `lugares.ts`, `filtrosArtistas.ts`, `panel.ts` (Administración) y `showcaseFiltros.ts`.
- **Las piezas:** la fila de lo puesto y las opciones blancas las pinta `ui/Cabecera` (`filtros`, `opciones`); la hoja, `ui/HojaFiltros`; cada opción,
  `ChipOpcion`, de `ui/Chip`; «N resultados», «Quitar todo» y la lista vacía, `Resultados.tsx`.
- **Los filtros viven solo en la dirección** (`useFiltrosEnUrl.ts`): cambiarlos la reemplaza, sin apilar historial. Donde filtra el servidor,
  `useFiltrosDelServidor` los enseña puestos desde el toque.
- **Una sección nueva con filtros** no necesita estilos propios: sus opciones, sus puestos y esas piezas.
- **Al unir después de OL-549** (`avisos-a-su-hora`) chocan solo `OPEN_LOOPS.md` y `medidas.aceptadas.json`; el segundo se vuelve a anotar con
  `npm run medir -- --aceptar`.
- **Con «Reducir movimiento», una transición dura cero** (`globals.css`), no los 0,01 ms de antes. Esa regla vale para todo y para cualquier propiedad:
  con un instante, todo lo que cambia llega un cuadro tarde, y quien mide en ese momento lee el sitio de antes.
- **La hoja de Lugares se vuelve a medir cuando llega la lista que esperaba** (`porLlegar`). Con uno o ningún lugar su caja no cambia de tamaño y nadie
  avisa: se quedaba a la altura de los renglones grises.

## Qué probar en el iPhone

1. En Inicio: «Cuándo» y «Fin de semana»; tocar «Gratis» en la fila de abajo; bajar, subir un poco y quitarlos con «Quitar todo» y «Deshacer».
2. En Lugares: «Filtros» y «Museo»; quitarlo con su ✕; mover la hoja.
3. En Artistas: «Filtros» y «Música»; elegir un género en la fila; quitar «Música».
4. En Administración, en Lugares: «Filtros» y «Sin foto»; y en Showcase, dos filtros y «Guardar como grupo».

## Capturas (`docs/rediseno/capturas-585/`, todas abiertas y miradas; comprimidas con `comprimir.mjs`)

La app real contra el respaldo local (datos inventados), a 2×, de 390 × 844 salvo que se diga otra cosa. Reloj: jueves 8 de octubre de 2026, 7:05 pm. El
mapa sale vacío porque el respaldo no lleva llave de Mapbox.

1. `01-inicio-hoja-cuando-390.png` — la hoja «Cuándo»: los atajos con su número, el calendario y «Ver 83 resultados».
2. `02-inicio-fin-de-semana-390.png` — «Fin de semana ✕», las opciones blancas, «41 resultados», los tres planes y «Mañana».
3. `03-inicio-hoja-filtros-390.png` — la hoja «Filtros» con «Fin de semana» puesto: «Festivales 0» y «Cooperación 0», apagadas.
4. `04-inicio-tres-filtros-390.png` — tres filtros con su ✕, «36 resultados» y «Quitar todo».
5. `05-inicio-quitar-todo-390.png` — tras «Quitar todo»: la portada de siempre y «Quitaste 3 filtros · Deshacer».
6. `06-inicio-al-bajar-390.png` — al bajar: solo lo puesto y el día quedan fijos.
7. `07-inicio-sin-resultados-390.png` — «Nada con todo esto a la vez» y «Quitar mar 1 dic · 3 resultados».
8. `08-agenda-dos-filtros-390.png` — Agenda con dos filtros, bajo sus pestañas.
9. `09-agenda-al-bajar-390.png` — Agenda al bajar: las pestañas se van con la barra.
10. `10-lugares-hoja-filtros-390.png` — Lugares: la hoja con Tipo, Con eventos y Siguiendo.
11. `11-lugares-un-filtro-390.png` — Lugares con «Museo ✕» y «Con eventos hoy 3» en blanco.
12. `12-lugares-dos-filtros-390.png` — Lugares con dos: «3 lugares», «Quitar todo» y el orden.
13. `13-lugares-sin-ninguno-390.png` — «Ningún lugar», con lo que aparece al quitar cada filtro.
14. `14-artistas-dos-filtros-390.png` — Artistas con «Música ✕» y «Rock ✕».
15. `15-admin-hoja-filtros-390.png` — Administración › Lugares: la hoja, con lo que no da nada apagado.
16. `16-admin-lugares-390.png` — la misma lista con «Sin foto ✕»: 3 lugares.
17. `17-showcase-dos-filtros-390.png` — Showcase con dos filtros, «Quitar todo» y «Guardar como grupo».
18. `18-showcase-al-bajar-390.png` — Showcase al bajar: bajo la barra, solo lo puesto.
19. `19-angosto-inicio-320x568.png`, `20-angosto-agenda-320x568.png` y `21-angosto-lugares-320x568.png` — a 320 × 568, con dos filtros.
20. `22-escritorio-inicio-1440x900.png`, `23-escritorio-lugares-1440x900.png` y `24-escritorio-showcase-1440x900.png` — a 1440 × 900.
21. `25-firmado-y-construido.png` — lo firmado junto a lo construido, con la agenda del prototipo: tres filtros y la hoja «Filtros».

## Cómo regenerarlas

```
node scripts/ops/auditoria-ui/capturar-filtros.mjs <capturas>
node scripts/ops/auditoria-ui/comprimir.mjs docs/rediseno/capturas-585 <capturas>/*.png
```

La última se armó aparte, con el prototipo y sus datos.

## Verificación

Con el código final:

- `npm run lint`: 0 errores (2 avisos de antes, en archivos que esta rama no toca). `npm run typecheck`: bien. `npm test`: 347 archivos, 5 546 pruebas,
  en verde. `npm run inventario`: sin novedades (las medidas escritas a mano bajan de 326 a 323).
- `npm run test:componentes`: 885 de 885.
- `npm run medir`: 73 pantallas a 4 anchos, sin novedades. Seis son nuevas (`s54` a `s59`: una sección con filtros puestos cada una, y la lista vacía).
- `npm run medir -- --letra=2`, con la letra al doble: las seis nuevas, bien. En otras pantallas salen 9 detalles, todos de los 11 que ya hay en `main`;
  los otros dos eran del Showcase, donde lo fijo tapaba la lista.
- `capturar-filtros.mjs`: 80 comprobaciones con toques en el centro de cada control, en las seis secciones y a 320 y 1440. Todas bien.
- `capturar-tu-fin-de-semana.mjs`, el recorrido de OL-548: 54 comprobaciones, todas bien con los filtros nuevos encima.
- En Safari de verdad (simulador, iPhone 17 con iOS 27), con toques: poner dos filtros en Inicio, bajar, quitar uno desde la fila que queda fija, «Quitar
  todo» y «Deshacer»; un filtro en Agenda y al bajar; una disciplina en Artistas; y en Lugares, filtrar con la hoja asomando y con la lista a pantalla
  completa y bajada, recargar con el filtro puesto y no dar con ninguno. Lugares, también con «Reducir movimiento». Todo queda en su sitio.
- `npm run test:db` no hace falta: no hay migración ni cambia ninguna función de la base.

**Sin probar:** en el iPhone del founder; y el mapa de Lugares de verdad, porque en esta Mac no hay llave de Mapbox (se verá en la vista previa).
