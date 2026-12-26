# 579 · OL-544 · Prototipo «A tu medida: bienvenida y avisos»: tres preguntas dentro de Inicio y avisos por calendario (firmado el 25 de diciembre)

**Fecha:** 2026-12-24. **Rama:** `claude/happy-hopper-m5kbam` (desde `origin/main` `319bd52`). **Quién:** un chat de Claude Code en la nube, abierto
por el founder fuera del chat gestor. **Sin código de la app ni migración.** **Producción:** no se tocó ni se leyó (esta sesión no la alcanza).
**Estado:** **firmado por el founder el 2026-12-25: «Firmo»** (a la pregunta «¿Firmas el prototipo "A tu medida: bienvenida y avisos" con "Tu fin
de semana" como primera pieza?», en el chat local que retomó el plan ese día).

**Números sin reservar.** Este chat no alcanza el chat de gestión ni el buzón; trabajó por orden directa del founder. La bitácora 579 y los OL-544 y
OL-545 salieron de `scripts/ops/siguiente-bitacora.sh` sobre `319bd52`, sin pasar por el gestor: si chocan con una reserva, el gestor los cambia al
unir (aparecen en este archivo, en `OPEN_LOOPS.md`, en el nombre de `docs/rediseno/capturas-579/`, en la cabecera del prototipo y en un comentario
de `maqueta-pantalla.mjs`).

Entrega: `docs/rediseno/prototipos/bienvenida-y-avisos.html` (se abre con doble clic; 0,7 MB, lleva dentro las pantallas, sus imágenes y la letra),
39 capturas en `docs/rediseno/capturas-579/` con `medidas.json`, y los guiones en `scripts/ops/auditoria-ui/`:
`prototipo/bienvenida-y-avisos.mjs` con `prototipo/bienvenida-y-avisos.plantilla.html` (arman el prototipo), `capturar-bienvenida-y-avisos.mjs`
(capturas con toques reales y las medidas), `respaldo-local/carteles-dibujados.mjs` (carteles dibujados para cuando no se alcanzan las fotos) y 14
pantallas `bv-…` añadidas a `maqueta-pantalla.mjs`. El founder lo tiene además como página privada en su cuenta de Claude, para abrirlo en el iPhone.

## El pedido (founder, 24 de diciembre de 2026, textual)

- «Sigo sin recibir notificaciones en los días que te había solicitado, adicional a eso considera la posibilidad de hacer un onboarding para
  identificar preferencias de usuario y recoger algunos datos […] Me gusta como si me da sugerencias oportunas y pareciera que se construyen a mi
  medida.»
- Después de leer el análisis: «Tomo todas tus recomendaciones, haz el prototipo».

Viene de dos pendientes del 12 de diciembre que seguían sin empezar: **OL-531** («revisar cómo se generan las notificaciones push hoy. Presentar un
plan […] Podríamos enviar solo eventos muy importantes entre semana y reservar la mayoría para el fin de semana (de viernes a domingo)») y
**OL-532** («en el filtro de fechas por fin de semana se incluya el viernes»). Este prototipo es el plan para firmar que pedía OL-531; le falta una
parte, el diagnóstico con cifras reales, que desde aquí no se pudo hacer (ver «Lo que no se pudo hacer»).

El análisis previo se entregó al founder en privado y no está en el repo (regla 10 de `GESTION_DE_CAMBIOS.md`). Aquí quedan solo las decisiones.

## Las cuatro decisiones del founder (al tomar las recomendaciones)

1. **El ritmo de los avisos.** De lunes a jueves, solo lo importante. El jueves a las 7 pm, un resumen del fin de semana con 3 planes. Viernes,
   sábado y domingo a las 10 am, una sugerencia para hoy con su porqué; si no hay nada que valga, no sale. Siempre silencio de 9 pm a 9 am y un
   aviso al día como máximo, sin contar los de tus planes.
2. **Qué es «muy importante».** Lo nuevo de lo que sigues, lo destacado (lo marca el admin o ya va gente), los últimos días de una exposición, y
   los cambios, cancelaciones y recordatorios de tus planes («Voy» y «Me interesa»).
3. **Las preguntas de bienvenida son tarjetas dentro de Inicio**, una a la vez, con el contenido siempre debajo. No son pantallas antes de entrar.
4. **Quien publica también recibe.** Quien creó un evento deja de recibir solo el «evento nuevo» del suyo; sus recordatorios, su fin de semana y
   sus sugerencias sí le llegan.

## Por qué hoy no llegan «en los días pedidos»

No hay nada en la app que mande por día de la semana. El plan de avisos de octubre (prototipo de OL-478, bitácora 510; la firma «Tomo todas tus
recomendaciones» está en OL-480) tenía cinco piezas y solo se construyó la primera, la forma y la medición. Siguen sin construir la hora (silencio
de 9 pm a 9 am, recordatorio el día a las 9 am), el resumen diario, el «sin duplicados» y el aviso de los jueves a las 7 pm. Lo pedido el 12 de
diciembre (OL-531) quedó anotado y tampoco se empezó. Lo que sí sale hoy, leído del código:

- **El «evento nuevo» sale al publicarse**, a la hora que sea (no hay horas de silencio), y solo si alguien lo publicó a mano: lo que cargan las
  agendas no avisa.
- **El recordatorio de un «Voy» sale unas 24 horas antes** del evento y dice «Mañana a las…». La tarea `avisos-pendientes` corre cada 5 minutos y
  crea el recordatorio en cuanto el evento entra en sus próximas 24 horas (`avisos_recordatorios`, migración `20260918140000_avisos_fiables.sql`).
  Lo firmado en octubre era el día del evento a las 9 am.
- **«Me interesa» no recuerda nada**: solo avisa si el evento cambia o se cancela.
- **No existe el resumen del fin de semana** ni ninguna sugerencia.

En la semana de ejemplo del prototipo, a la persona le llegan hoy 2 o 3 avisos y ninguno habla del fin de semana.

## Qué propone (las reglas, como van escritas en el prototipo)

1. **Nada antes de entrar.** Las preguntas son tarjetas dentro de Inicio, una a la vez, con el contenido debajo. Lo que no se contesta no bloquea
   nada.
2. **Tres preguntas, cada una cuando sirve.** «¿Dónde estás?», solo si no hay última ubicación conocida. «¿Qué te mueve?», en la primera visita,
   ya con ciudad. «¿Cuándo te avisamos?», después del primer «Voy», «Me interesa» o «Seguir»; nunca en frío.
3. **Se guarda poco y a la vista.** La ciudad (nunca el punto exacto), hasta tres gustos, lo que sigues y tus avisos. Todo se ve y se cambia en
   Perfil. Sin cuenta vive en el teléfono; al entrar pasa a la cuenta. No se mira qué abres.
4. **Cada sugerencia dice por qué.** Una sola razón, la más fuerte: sigues el lugar o al artista › va alguien que va a lo mismo que tú › te gusta
   la disciplina › está cerca (solo si diste ubicación) › destacado o últimos días. Lo que no tiene razón se queda en su orden de siempre. En un
   renglón, tu respuesta («Vas», «Te interesa») gana al porqué.
5. **Avisos por calendario.** De lunes a jueves, solo lo importante, a las 9 am: lo nuevo de lo que sigues, lo destacado (lo marca el admin o ya
   va gente) y los últimos días de una exposición. Si ese día hay varias novedades de lo que sigues, salen juntas en un solo aviso (el resumen
   firmado en octubre). El jueves a las 7 pm, «Tu fin de semana» con 3 planes de viernes a domingo. Viernes, sábado y domingo a las 10 am, una
   sugerencia para hoy.
6. **Tus planes siempre llegan.** «Voy» y «Me interesa»: recordatorio el día a las 9 am (la víspera a las 7 pm si empieza antes de las 11 am).
   Cambios y cancelaciones, al momento.
7. **Topes.** Silencio de 9 pm a 9 am. Máximo un aviso al día, sin contar los de tus planes; si dos compiten, sale el más urgente y el otro espera
   o se queda en Novedades. Con plan ese día no hay sugerencia. Sin 3 planes que valgan, el jueves no sale nada.
8. **Lo contestado no vuelve.** Lo que dijiste que vas, que te interesa, que ya fuiste o que no te interesa no sale en ninguna sugerencia. La
   sugerencia de hoy prefiere algo que no te haya llegado; un plan del jueves que no contestaste puede volver una vez, ese día.
9. **Quien publica también recibe** (la decisión 4).
10. **El permiso del teléfono, solo tras un sí.** La ventana del sistema sale después de tocar «Activar avisos». En Safari del iPhone se ofrece
    primero la app del App Store.
11. **Se mide.** Cuántos avisos de cada tipo se abren (ya se mide al abrir) y cuánta gente apaga cada tipo. Si un tipo se apaga más de lo que se
    abre, baja su ritmo.

## Las 25 pantallas, cada una en «Hoy» y en «Propuesta»

| Parte | Pantallas |
| --- | --- |
| 1 · Bienvenida (8) | ¿Dónde estás? · ¿Qué te mueve? · Inicio a tu medida · Entrar · ¿Cuándo te avisamos? · El permiso · Listo · En Safari, sin la app |
| 2 · Avisos (8) | La semana de Ana · Lunes a jueves · Jueves 7 pm · Con la ciudad (se corta) · Al tocarlo · Vie a dom, 10 am · Tus planes · «Me interesa» recuerda |
| 3 · Ajustes (2) | La lista de avisos · Apagados en el teléfono |
| 4 · Perfil (2) | Lo que sabemos de ti · Cambiar gustos |
| 5 · Retoques (5) | Filtros con disciplina · Buscar con atajos · Entrar dice qué ganas · «Voy» con su palabra · Distancia |

Dos personas: **Ana, el primer día** (abre la app por primera vez, sin cuenta) y **Ana, una semana después** (le gustan el teatro y la música, sigue
un lugar y a un artista, dijo «Voy» a dos eventos y «Me interesa» a un taller). Son supuestos; no salen de datos de uso.

Se toca dentro del teléfono: «Usar mi ubicación» abre la ventana del sistema, los chips se eligen, el primer «Voy» lleva a Entrar y después a
«¿Cuándo te avisamos?», «Activar avisos» abre el permiso, el aviso del jueves abre Inicio filtrado y de ahí la ficha, las palancas de Ajustes se
mueven y «Deshacer» deshace.

## Cómo se escriben los avisos (iPhone; en Android y en la web, sin subtítulo: la razón abre el cuerpo, como se firmó en octubre)

| Aviso | Cuándo | Título | Subtítulo | Cuerpo |
| --- | --- | --- | --- | --- |
| Lo nuevo de un lugar que sigues | lun a jue, 9 am | el evento | Nuevo en {lugar} | jue 8 · 7:30 pm |
| Lo nuevo de un artista que sigues | lun a jue, 9 am | el evento | De {artista}, a quien sigues | Hoy a las 6 pm · {lugar} |
| Últimos días de una exposición | lun a jue, 9 am | la exposición | Últimos días: cierra el domingo | {lugar} |
| Tu fin de semana | jueves, 7 pm | Tu fin de semana | Vie · {plan 1} | Sáb · {plan 2} y, en otra línea, Expo nueva · {plan 3} |
| Sugerencia de hoy | vie a dom, 10 am | el evento | Porque te gusta el teatro | Hoy a las 6 pm · {lugar} · $150 |
| Recordatorio de «Voy» | el día, 9 am | el evento | Hoy a las 7 pm | {lugar} |
| Recordatorio de «Me interesa» | el día, 9 am | el evento | Te interesa · es hoy a las 5 pm | {lugar} · Sesión 1 de 3 · $300 |

Los títulos y cuerpos pasan por las mismas reglas de `src/lib/avisos.ts` (40 y 110 letras, corte por palabra entera) y las horas por
`cuandoCorto` de `src/lib/fechas.ts`.

## Medidas (dentro del marco de 390 × 844)

| Pantalla | Alto | La tarjeta | Agenda que queda a la vista debajo | Toque más chico | Porqués |
| --- | --- | --- | --- | --- | --- |
| Inicio de hoy | 2 033 px (2,4 pantallas) | no hay | — | — | 0 |
| ¿Dónde estás? | 844 px | 229 px | 431 px | 44 px | 0 |
| ¿Dónde estás?, sin permiso | 865 px | 276 px | 384 px | 44 px | 0 |
| ¿Qué te mueve? | 2 339 px | 290 px | 370 px | 44 px | 0 |
| Inicio a tu medida | 2 113 px (2,5 pantallas) | no hay | — | 44 px | 3 |
| ¿Cuándo te avisamos? | 2 438 px | 309 px | 351 px | 44 px | 3 |
| En Safari, sin la app | 2 371 px | 242 px | 418 px | 44 px | 3 |
| Ajustes con los avisos | 1 606 px (hoy 1 287) | — | — | 59 px | — |
| Perfil con «Lo que sabemos de ti» | 1 247 px (hoy 866) | — | — | 59 px | — |

Ninguna pantalla se sale de 390 y ningún control de la propuesta baja de 44 px. Con la tarjeta más alta («¿Cuándo te avisamos?», 309 px) quedan
351 px de agenda a la vista en la primera pantalla: el contenido nunca desaparece. En los avisos dibujados se corta lo esperado: los títulos largos
(el servidor corta a 40 letras, pero junto a la hora caben unas 30) y el subtítulo «Nuevo en {lugar}» con nombres largos. «Tu fin de semana» cabe
entero; con «en San Luis Potosí» se corta (está en su propia pantalla). Todo en `docs/rediseno/capturas-579/medidas.json`.

## Cómo se hizo

Sobre la pantalla real (regla de OL-409). Esta sesión no alcanza producción ni las fotos de Storage, así que las pantallas salen de la app de hoy
servida aquí contra el respaldo local, con sus datos de prueba y su reloj fijo (miércoles 7 de octubre de 2026, 10:00): Inicio sin sesión y con
ella, la hoja de ciudades, Filtros, Entrar, las fichas de evento y de lugar, Buscar, Perfil, Ajustes, Novedades y Agenda, guardadas como HTML
autónomo a 390 × 844 con `maqueta-pantalla.mjs` (14 pantallas `bv-…`). Los carteles son **dibujos** (`carteles-dibujados.mjs`: formas y colores
fijos por dirección, sin texto); el prototipo lo dice en su cabecera.

La propuesta se arma en el navegador **moviendo piezas reales**: la tarjeta de «Comparte la app» (las tres preguntas), `ui/Chip`, la ceja de la
tarjeta de evento y la etiqueta del renglón (el porqué), los renglones con palanca de Ajustes, `ui/Hoja`, el campo de Buscar y el aviso `Hecho`
con «Deshacer». Las clases son las compiladas de la app. Lo propio dentro del teléfono son reglas de colocar y ocultar con prefijo `p-`. Lo que
no es de la app (la pantalla de bloqueo, las ventanas de permiso del iPhone y el diagrama de la semana) se dibuja con prefijo `s-` y el prototipo
avisa de que es un dibujo aproximado.

La disciplina de cada evento se puso a mano en 12 de los 17 eventos de prueba. El guion que arma el prototipo se niega a escribirlo si entra algo
con forma de llave o un correo real.

## Lo que encontré al armarlo

- **Falta la disciplina del evento.** Es la pieza 3 de «Inicio que responde» (OL-520), sin construir. Sin ese dato no hay «porque te gusta el
  teatro» ni orden por gustos: lo que nadie clasifique se queda sin porqué.
- **El título de un aviso se corta dos veces.** El servidor lo deja en 40 letras, pero a 390 de ancho, junto a la hora, caben unas 30: el teléfono
  lo vuelve a cortar. Pasa hoy. Conviene bajar el tope o medirlo.
- **«Nuevo en {lugar}» no cabe con nombres largos** («Casa de Cultura del Barrio de San Miguelito»): en negrita caben unas 36 letras.
- **La frase firmada para la pantalla sin ciudad ocupa tres líneas a 390** («Mientras tanto, lo más destacado en Somos Nosotrxs», doc 57). En el
  prototipo va «Mientras tanto, lo más destacado», en dos.
- **«Sugerencia de hoy» y «Tu fin de semana» pueden pisarse**: el sábado puede tocar sugerir algo que ya salió el jueves. La regla 8 lo resuelve
  y queda por confirmar.

## Por confirmar con el founder

Al firmar (25 de diciembre) no cambió ninguno de estos puntos: quedan como están escritos (se le dijo: «Si firmas sin tocarlos, quedan como los
propone la bitácora»). Cada uno se le recuerda al entregar la pieza que lo toca.

- **La sugerencia de viernes a domingo viene apagada**; la enciende quien la quiere. Es la decisión que más mueve cuántos avisos salen.
- **¿Puede repetir un plan del jueves?** Propuesta: sí, una vez y solo si no lo contestaste. La alternativa es no repetir nunca y aceptar sábados
  sin sugerencia.
- **Tope por semana.** Con uno al día el máximo son 7 fuera de tus planes. Propuesta: no pasar de 5 a la semana.
- **El aviso del jueves cambia** frente a lo firmado en octubre («Esta semana en {ciudad}», con los 3 destacados de la semana): ahora es «Tu fin
  de semana», 3 planes de viernes a domingo, primero por lo que sigues y te gusta. Va sin la ciudad en el título: con ella se corta a 390.
- **La primera tarjeta no lleva ✕**: sin ciudad no hay agenda que enseñar (doc 57). Las otras dos sí se cierran y no vuelven en 30 días.
- **«Me interesa» ahora recuerda el día.** En octubre quedó en «solo cambios y cancelación»; esto lo cambia.
- **«Voy» con su palabra ocupa el doble** (88 px en vez de 44) y acorta el título. En octubre el founder dijo que la palomita ya saturaba
  (OL-367); por eso solo sale hasta el tercer «Voy».
- **El interruptor «Boletín por correo» sale de Ajustes** hasta que el boletín exista.
- **Hace falta la disciplina de cada evento** antes de construir los gustos.

## Lo que el prototipo no hace

- No manda avisos, no pide permisos de verdad y no guarda nada fuera de la página.
- La pantalla de bloqueo y las ventanas de permiso son dibujos aproximados del iPhone; lo demás son pantallas reales.
- No enseña «cerca de ti» (pide distancias reales) ni la forma de los avisos en Android y en la web.
- Los datos son los de prueba y los carteles son dibujos: nada es de producción.
- No se probó en el iPhone del founder: es un prototipo.

## Lo que no se pudo hacer desde esta sesión

- **El diagnóstico con cifras reales que pide OL-531** (cuántos avisos salieron, a cuánta gente, cuántos se abrieron): no hay acceso a producción.
  Queda para quien sí lo tenga, antes de fijar el tope por semana.
  **Hecho el 2026-12-25** por el chat local, leyendo producción en solo lectura (un intento de escribir falló; no se cambió nada). Versión
  pública; el completo está en `~/Proyectos/somosnosotros/privado/investigaciones/avisos-cifras-2026-12-25/` (regla 10). Estado operativo: la
  cola y su tarea de cada 5 minutos funcionan; lo que falta no es la hora, sino avisos que salgan (el «evento nuevo» depende de que alguien
  publique a mano y el recordatorio, de un «Voy» vigente). Con eso se le recomendó al founder empezar por «Tu fin de semana», y así lo firmó.
  El tope por semana queda en el propuesto; se recomendó revisarlo con el primer mes de medición.
- **Las pantallas de producción con sus fotos**: por eso los carteles dibujados.
- **Avisar al chat de gestión** (regla 0): este chat no lo alcanza. El founder lo lleva.

## Capturas (`docs/rediseno/capturas-579/`, todas abiertas y miradas; comprimidas con `comprimir.mjs`)

Teléfono de 390 × 844 a 2×; la «entera» estira el marco al alto del contenido.

1. `01-hoy-inicio.png` — Inicio de hoy, sin tarjetas.
2. `02-donde-estas.png` — tarjeta «¿Dónde estás?» sin ✕, «Usar mi ubicación», el campo «Escribe tu ciudad» y debajo lo más destacado.
3. `03-donde-permiso-del-telefono.png` — la ventana de ubicación del iPhone, solo después de tocar el botón.
4. `04-donde-sin-permiso.png` — «No pudimos leer tu ubicación. Escribe tu ciudad.»
5. `05-donde-ciudades.png` — la hoja de ciudades de la app.
6. `06-que-te-mueve.png` — «¿Qué te mueve?» con siete chips y «Listo»; Inicio debajo.
7. `07-gustos-elegidos.png` — música y teatro elegidos.
8. `08-inicio-a-tu-medida.png` — «Listo: primero verás música y teatro»; las tarjetas dicen «Te gusta la música» y «Te gusta el teatro».
9. `09-inicio-a-tu-medida-entera.png` — Inicio entero: la línea «Primero lo que te gusta… · Cambiar» y los días con «1 para ti».
10. `10-un-dia-con-su-porque.png` — el sábado abierto: el renglón lleva la etiqueta «Te gusta el teatro».
11. `11-entrar-dice-que-ganas.png` — Entrar tras el primer «Voy»: tres líneas de lo que ganas y «Sin contraseña ni rastreo».
12. `12-cuando-te-avisamos.png` — tarjeta «¿Cuándo te avisamos?» con tres chips y «Activar avisos».
13. `13-permiso-de-avisos.png` — la ventana de notificaciones del iPhone, solo tras «Activar avisos».
14. `14-listo.png` — «Listo: el jueves a las 7 pm llega tu fin de semana»; Inicio queda limpio.
15. `15-en-safari-sin-la-app.png` — en Safari: «Para avisarte hace falta la app», «Abrir en el App Store» y la vía de instalarla.
16. `16-hoy-la-semana.png` — la semana de Ana hoy: 2 o 3 avisos, ninguno sobre el fin de semana.
17. `17-la-semana-de-ana.png` — la semana con la propuesta: 7 avisos, 3 de sus planes y 4 elegidos para ella.
18. `18-hoy-entre-semana.png` — hoy: el «evento nuevo» del martes a las 11:40 pm y el recordatorio un día antes.
19. `19-entre-semana.png` — propuesta: tres avisos, todos a las 9 am.
20. `20-jueves-con-la-ciudad-se-corta.png` — el título con la ciudad se corta.
21. `21-jueves-tu-fin-de-semana.png` — «Tu fin de semana» con tres planes, uno por línea.
22. `22-jueves-al-tocarlo.png` — al tocarlo: Inicio con sus tres planes, cada uno con su porqué y su «Voy».
23. `23-me-interesa-recuerda.png` — la ficha: «Te interesa: te lo recordamos el sábado a las 9 am · Deshacer».
24. `24-sabado-sugerencia.png` — sábado 10 am: «Porque te gusta el teatro».
25. `25-hoy-recordatorio.png` — hoy: el recordatorio llega la noche anterior y dice «Mañana».
26. `26-tus-planes.png` — propuesta: recordatorio de «Voy» el día a las 9 am y el de «Me interesa» del viernes.
27. `27-hoy-ajustes.png` — Ajustes de hoy: «Boletín por correo» y «En el teléfono».
28. `28-ajustes-avisos.png` — Ajustes con Mis planes, Lo que sigo, Mi fin de semana, Sugerencia de hoy y Ciudad.
29. `29-ajustes-apagados.png` — apagados en el teléfono: lo elegido se conserva, en gris.
30. `30-hoy-perfil.png` — Perfil de hoy.
31. `31-lo-que-sabemos-de-ti.png` — «Lo que sabemos de ti»: Ciudad, Te gusta, Sigues y Avisos, con su nota.
32. `32-cambiar-gustos.png` — la hoja para cambiar gustos.
33. `33-filtros-disciplina.png` — Filtros con el grupo «Disciplina»; el botón cuenta lo que queda.
34. `34-buscar-atajos.png` — Buscar con «Cerca de mí», «Lo que te gusta», «Lo que sigues» y «Buscaste hace poco».
35. `35-voy-con-su-palabra.png` — «Voy» con su palabra en el renglón.
36. `36-distancia.png` — el recuadro de distancia dice «Calcular».
37. `37-armazon.png` — el prototipo en escritorio, con sus notas, medidas y reglas al lado.
38. `38-armazon-en-el-telefono.png` y 39. `39-armazon-en-el-telefono-bajando.png` — el prototipo abierto en un teléfono.

## Cómo regenerarlo

```
MAQUETA_CARTELES=dibujados node scripts/ops/auditoria-ui/maqueta-pantalla.mjs <carpeta> --solo=bv-
node scripts/ops/auditoria-ui/prototipo/bienvenida-y-avisos.mjs <carpeta>
node scripts/ops/auditoria-ui/capturar-bienvenida-y-avisos.mjs <carpeta-de-capturas>
node scripts/ops/auditoria-ui/comprimir.mjs docs/rediseno/capturas-579 <carpeta-de-capturas>/*.png
```

El primero se corre en un árbol sin `.env` (con él, la app cargaría llaves reales) y sin `MAQUETA_CARTELES` usa las fotos de verdad si las
alcanza. `CHROME_EXECUTABLE` dice dónde está Chrome si no es el de la Mac.

## Verificación

- `node --check` y `eslint` en los cuatro guiones: sin errores. `npm run lint` del repo: 0 errores. No hay código de la app, así que no corren
  tipos, pruebas ni build.
- Las 25 pantallas en sus dos versiones abren sin errores de página; ninguna se sale de 390.
- Las 39 capturas se hicieron con toques reales y sin errores; las abrí y las miré una por una.
- Busqué llaves y correos dentro del prototipo: ninguno (queda `nombre@correo.com`, el ejemplo del campo de Entrar; la dirección del mapa traía
  la llave inventada del respaldo local y el guion la quita).
- La página privada del founder abre bien en el visor de Claude (comprobado).

## Las piezas de código (una a la vez; orden fijado al firmar)

El founder fijó la primera al firmar; las demás conservan el orden que tenían.

1. **OL-547 · «Tu fin de semana», los jueves a las 7 pm**, con Inicio filtrado al abrirlo. Va con OL-532 (el fin de semana empieza el viernes)
   y con las palancas de Ajustes (Mis planes, Lo que sigo, Mi fin de semana). Va primero porque es lo que hace que llegue un aviso: sale de toda
   la agenda y no depende de que alguien publique a mano ni de tener un «Voy».
2. **Los avisos de hoy, a su hora** (era la primera). Silencio de 9 pm a 9 am, un aviso al día como máximo y el recordatorio el día a las 9 am.
   No pide datos nuevos ni pantallas. Quien publica vuelve a recibir sus recordatorios.
3. **La disciplina del evento** en el alta y en la carga de agendas (la pieza 3 de OL-520).
4. **«¿Qué te mueve?» y el porqué** en tarjetas y renglones (va con la pieza 4 de OL-520).
5. **«¿Dónde estás?»** en vez de dar por hecha una ciudad (doc 57).
6. **«¿Cuándo te avisamos?»** tras el primer «Voy», el permiso después del sí y la tarjeta de Safari.
7. **La sugerencia de viernes a domingo** y el recordatorio de «Me interesa».
8. **«Lo que sabemos de ti»** en Perfil.
9. **Los cinco retoques**, cada uno por separado: Filtros con disciplina, Buscar con atajos, Entrar dice qué ganas, «Voy» con su palabra y
   Distancia.

Con cada pieza de avisos, su medida: cuántos se abren y cuántos se apagan, por tipo.

### Lo que la firma no cubre (por decidir con el founder)

- **A quien ya tiene los avisos encendidos, ¿le llega «Tu fin de semana» sin volver a preguntarle?** La tarjeta «¿Cuándo te avisamos?» lo trae
  encendido, pero es la pieza 6 y llega después; lo que esa gente aceptó fue otra cosa («¿Te recordamos ese día?», «¿Te avisamos de sus
  eventos?») y en octubre se firmó «con permiso propio» (OL-478). Mientras el founder no diga otra cosa vale lo de octubre: le llega a quien
  lo encienda (la palanca «Mi fin de semana» nace apagada en las cuentas que ya existen). Se decide antes de publicar OL-547.
- **De qué ciudad es el aviso de cada cuenta.** Hoy la cuenta no guarda ciudad. Propuesta: la que la persona tiene elegida en la app, guardada
  en su cuenta al encender «Mi fin de semana» y a la vista en el renglón «Ciudad» de Ajustes (en octubre se aceptó «guardar la ciudad»,
  OL-478). Se decide antes de publicar OL-547.
- **«Lo nuevo de lo que sigues» tiene que contar lo que cargan las agendas** (recomendación del 25 de diciembre; hoy solo avisa lo publicado a
  mano). Toca la pieza 2.
- **«Nunca en frío» sigue como está** (regla 2): la pregunta de avisos sale tras el primer «Voy», «Me interesa» o «Seguir». El founder tuvo
  delante lo que el diagnóstico dice de esa regla (privado) y al firmar no la cambió.
- **El aviso del jueves necesita la agenda cargada antes del jueves**; las cargas son a pedido desde el 12 de diciembre (OL-529).

## Anotado aparte

**OL-545**, en «Después»: revisar y retocar los carteles y gráficos que genera la app. Founder, 24 de diciembre: «Me encantan tus portadas
dibujadas. Aprovechas para anotarte revisar todos los carteles y gráficos que generas. Para carteles y para compartir por ejemplos retoca […]
anota en backlog sin interrumpir lo que haces». No se empezó.
