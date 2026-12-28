# 588 · OL-555 · Un lugar «Otro» dice qué es, y la hora se lee completa en las listas

**Fecha:** 2026-12-27. **Rama:** `ficha-lugar-retoques` (desde `origin/main` `d68ebba6`; lleva también los registros 85, 86 y 87). **Quién:** el chat que
hace de gestor estos días, sin agentes. **Sin migración.** **Producción:** cinco textos de fichas corregidos el 28 de diciembre con el «Si» del founder; lo
demás, solo lectura. **Estado:** el founder vio el antes y el ahora y el 28 de diciembre dijo «Si» a publicarlo.

## El pedido (founder, 27 de diciembre de 2026)

«Si», a esta pregunta: «¿Arreglo esos dos fallos de la ficha de lugar y te enseño cómo quedan antes de publicar?». Los dos fallos salieron al guardar las
fichas de lugares (bitácora [587](587-fichas-de-lugares.md)).

## Qué pasaba

1. **Un lugar de tipo «Otro» no decía qué es, aunque estuviera escrito.** La ficha no pedía ese dato a la base, y Lugares y Buscar tampoco. De 140 lugares
   visibles de ese tipo, 53 lo tienen: «Mercado público», «Avenida», «Templo».
2. **La hora salía cortada: «8:00–9:30 p».** Parecía cosa de los festivales y de fin de año, y no: con el año en la fecha, el cuándo mide más que el renglón
   de casi cualquier lista. Medido con los datos reales de hoy en 86 pantallas (cuatro anchos de teléfono): 1001 de 2023 líneas del cuándo salían cortadas; en
   618 lo que faltaba era fecha u hora, y en 383, de Artistas, el nombre del sitio, sin «…».

| Lista, a 390 de ancho | Cortadas antes | Ahora |
| --- | --- | --- |
| Lugares, San Luis Potosí | 17 de 21 | 0 |
| Lugares, Ciudad de México | 15 de 21 | 0 |
| Agenda › Nuevos, San Luis Potosí | 4 de 20 (20 de 20 en un teléfono de 320) | 0 |
| Artistas, San Luis Potosí | 26 de 47 (8 la hora, 18 el sitio) | 0 |
| Artistas, Ciudad de México | 82 de 109 (35 la hora, 47 el sitio) | 0 |
| Festival en la ficha de Sala Carlos Chávez | 6 de 6 | 0 |
| Festival en la ficha de Iglesia Anglicana de San Pablo | 8 de 8 | 0 |

## Qué cambia

1. **El lugar «Otro» dice qué es** en su ficha, en la hoja del mapa, en la lista, en Buscar, en el historial, en los destacados y al compartirlo. Con el
   dato puesto, la palabra «Otro» no sale: dice «Mercado público». Sin él sigue diciendo «Otro», que es lo único que se sabe. En Administración y en los
   formularios se queda «Otro · Mercado público», porque ahí importa el tipo.
2. **Un rótulo largo ocupa dos renglones** dentro de un solo recuadro, sin dejar una palabra suelta.
3. **La fecha y la hora no se cortan en la línea que comparten las listas:** Lugares, Agenda y sus Nuevos, Artistas, el historial, «¿Es este?» y las fichas
   con festival. Si caben, la línea es la de siempre. Si no, la hora baja entera, alineada con la fecha y no con el icono. Lo que va detrás (el precio,
   cuántos van, el sitio) cede con «…», como estaba firmado (H-09), y nunca baja solo a un renglón que empiece con «·».
4. **En Artistas, el sitio va en gris detrás de la fecha**, como el precio en un evento. Antes iba en violeta, pegado a la fecha, y se cortaba sin «…».
5. **Los textos propuestos por las rutinas ya no se guardan a media frase.** Al recortar a 60 letras terminan en su última pausa. Así entraron cuatro que
   ahora se verían rotos: «Catedral de Nuestra Señora de la Expectación, sede de la arq».

Lo que ya cabía se ve igual: 1009 líneas miden lo mismo que antes. Solo crece una, y solo a 320: «Últimos días · hasta el dom 3 de ene de 2027» pasa de dos a
tres renglones.

## El «Si» del founder (28 de diciembre)

«Si y dame estatus», a esta pregunta: «¿Corrijo esos cinco textos en la base de producción, subo la rama «ficha-lugar-retoques» a GitHub (lleva también el
registro de hoy) y la publico en somosnosotros.org cuando pasen las comprobaciones?».

**Los cinco textos, corregidos en la base** esa mañana: con respaldo, en una sola transacción que se detiene si algo cambió desde que se preparó, y mirados
después en el sitio real. Catedral Metropolitana («Catedral de Nuestra Señora de la Expectación»), Templo del Carmen («Templo de Nuestra Señora del Carmen»),
Arena Potosí («Recinto de espectáculos y conciertos de gran formato»), Templo del Señor de las Agonías, en San Miguel de Allende («Templo de la colonia
Guadiana») y el nombre de la Casa Fuerte de Emilio "El Indio Fernández", que traía una barra antes de cada comilla. Sus direcciones en el sitio no cambian y
no salió ningún aviso.

## Por confirmar con el founder

1. **87 lugares siguen diciendo «Otro»**: nadie anotó qué son. Son 85 de Ciudad de México y 2 de San Luis. No se inventa: haría falta una lista para revisar.
2. **La Casa Fuerte del Indio Fernández tiene dos fichas** con la misma calle y número: la del nombre corregido (tipo «Otro», con una actividad que ya pasó) y
   otra de tipo «Museo», sin actividades. Se suma a las seis repetidas de la bitácora [587](587-fichas-de-lugares.md). No se tocó.

## Dónde todavía se corta una fecha, y por qué

No son todas. Un detector que busca cualquier fecha u hora cortada en cualquier parte de la pantalla (84 pantallas, a 390, 360 y 320) contaba 635 antes y
cuenta 268 ahora; a 390, de 180 a 82. Ninguna de las que quedan es de Lugares, Nuevos ni Artistas. Las 268 estaban igual antes de esta pieza:

- **195 son el cierre de una exposición** («10:00 am–6:00 pm · hasta el dom 3 de ene …»): en Agenda, en Teatro de la Paz y en la página de Fotovisión 31. Va
  detrás de la hora, en gris, y cede como está firmado.
- **60 son las tarjetas chicas de Inicio en San Luis** (20 tarjetas en tres anchos): «vie 22 de ene de 2027 · …». Son de una línea con «…» por diseño (OL-382).
- **12 son de Buscar** en teléfonos angostos (360 y 320), que tiene su propio renglón.
- **1** es el título de un evento a 320, que lleva la fecha escrita y se corta a tres renglones.

Casi todas se cortan por lo mismo, el año escrito. De ahí sale OL-557.

## Lo que salió de mirar, y no es de esta pieza

- **OL-556 · El «Próximo» de un lugar o de un artista puede ser una fecha que ya pasó.** Comprobado en la base: 5 eventos de Ciudad de México con varias
  funciones enseñan la primera («Próximo: jue 5 de nov») y no la que sigue (30 de diciembre). Salen así 3 lugares y los artistas de cuatro de esas obras.
- **OL-557 · Escribir el año solo cuando la fecha está a más de seis meses.** Es una regla del founder («como el año no se ve, parece un error», 21 de
  diciembre, ante un concierto de octubre de 2027), así que se le propone y no se toca. Probado en una copia aparte, con los mismos datos: a 390, las fechas
  cortadas pasan de 82 a 4; el concierto de octubre lo seguiría diciendo. A 360 y 320 seguiría cediendo el cierre de las exposiciones, que no cabe ni sin año.
- **OL-558 · Dos retoques de las listas:** un lector de pantalla oye pegados el título y la fecha («pianovie 22 de ene»), y Lugares con la letra al doble
  monta «43 lugares» sobre «Próximos primero» y no deja tocar el asa de la hoja. Los dos estaban antes. El primero se intentó aquí: el espacio llega a la
  página, pero Safari lo descarta entre elementos de una cuadrícula y lo sigue leyendo pegado.

## Verificación

- **Sobre el código final:** `lint` (0 errores, los 2 avisos de siempre), tipos, `inventario` sin novedades, 5557 pruebas en 348 archivos y compilación en
  verde.
- **Pruebas de pantalla:** 893 en la CI del PR: 891 pasan, 0 fallan y 2 están saltadas desde antes. **Corregido el 28 de diciembre:** aquí decía que la suite
  completa eran 841, que es lo que corrió esta computadora. Faltaban 52, las de seis archivos en carpetas con corchetes (`[id]`, `[slug]`, `[artista]`): al
  correrla por partes, `node --test` toma los corchetes por comodines y se los salta sin avisar. Corridas aparte, pasan las 52.
- **De esas 841, dos fallaron** (`AvisoAbierto` y `SelectorQuien`), solo con todo a la vez: los dos archivos solos pasan 8 de 8, tres veces seguidas. La
  versión de producción, corrida igual y con la misma carga, falla cuatro de la misma clase, dos de ellas de `SelectorQuien`.
- **`npm run medir`:** en verde, con los presupuestos aceptados de nuevo en 14 pantallas: cada pieza de la fecha es un elemento (Agenda +1, Lugares +7,
  Artistas +16, Nuevos +11). **Con la letra al doble:** nueve avisos, los mismos nueve que da la versión de producción (Administración, Novedades y
  publicar en Instagram); ninguno de esta pieza.
- **Recorrido de 86 pantallas** a 390, 375, 360 y 320, letra al 200 %, escritorio y con el reloj puesto en el 2 de enero: ninguna línea del cuándo cortada.
- **Safari de iPhone** (simulador, iOS 27): Sala Carlos Chávez, Lugares, Artistas y Casa Margarita se ven igual que en las capturas.
- **Sin probar:** el iPhone del founder, y el historial y «¿Es este?» en Safari (sí en Chrome).

## Capturas

En `docs/rediseno/capturas-588/`, con una copia local de la agenda pública y sin sesión; el mapa no carga porque la copia no lleva su llave.

- `01-festival-antes-y-ahora-390.png`: Sala Carlos Chávez. Antes «8:00–9:30 p»; ahora la hora entera en su renglón y el precio detrás.
- `02-lugares-antes-y-ahora-390.png`: Lugares de San Luis. Antes «· 12:0»; ahora «12:00 pm» debajo. Teatro de la Paz conserva en una línea lo que cabía.
- `03-nuevos-antes-y-ahora-390.png`: Agenda › Nuevos. Bajan tres; «vie 22 de ene de 2027 · 4:00 pm», que cabía, no se mueve.
- `04-artistas-antes-y-ahora-390.png`: Artistas. El sitio en gris, detrás de la fecha. Con el año escrito a veces queda en «· C…».
- `05-que-es-antes-y-ahora-390.png`: Mercado Jardín 23 de Abril, de «Otro» a «Mercado público».
- `06-rotulo-largo-390-y-320.png`: Casa Margarita, el rótulo en dos renglones a los dos anchos.
- `07-buscar-y-mapa-390.png`: lo mismo en Buscar y en la hoja del mapa. Utopía Azcapilli sigue diciendo «Otro»: nadie anotó qué es.
- `08-angosto-320-y-letra-al-doble.png`: Lugares y el festival a 320, y el festival con la letra al 200 %.
- `09-lo-que-queda-390-y-320.png`: lo que todavía se corta: el cierre de las exposiciones, las tarjetas de Inicio y Buscar a 320.

## Para quien lo mantenga

- `src/components/ui/LineaCuando.tsx`: la línea del cuándo de todas las listas (evento, lugar, artista, historial, «¿Es este?»). `piezasDeCuando` la parte
  tras cada « · »; la primera fecha suelta además su año si algo la sigue. Una lista nueva la usa en vez de escribir su `<span><b>…`.
- `.cuando` en `src/components/ui/Renglon.module.css`: el espacio entre piezas va delante de cada una y lo descuenta la sangría. Detrás gastaba sitio al
  final del renglón y la línea partía antes de tiempo; con `gap`, lo de después necesitaba un margen negativo para no bajar solo.
- `queEsLugar` en `src/lib/lugares.ts`: qué es un lugar para quien mira. `etiquetaLugar` se queda para Administración y los formularios.
- `enCorto` en `src/lib/propuestas.ts`: el recorte que termina en una pausa.
- En las pruebas, `innerText` de un renglón ahora trae un salto entre piezas; comparar con `textContent`.

## Qué probar en el iPhone

1. Lugares: la hora completa en cada renglón.
2. La ficha de Sala Carlos Chávez, en Ciudad de México: las seis actividades con su hora entera.
3. La ficha de un mercado, por ejemplo Mercado Jardín 23 de Abril: dice «Mercado público» y no «Otro».
4. Artistas: la fecha completa y el sitio en gris detrás.
