# 571 · OL-528 · Tope de «Con eventos esta semana» en Artistas

**Fecha:** 2026-12-14 (lunes). **Rama:** `artistas-semana-tope` (desde `origin/artistas-en-la-barra` `b063115f`, la rama del PR #672, sin
publicar). **Quién:** operador del gestor de cambios (Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** código
**sin migración**, rama subida sin PR. Nada se tocó en producción ni en la base.

**El problema** (medido por el gestor en producción el 14 de diciembre): «Con eventos esta semana» pintaba un renglón por artista sin tope. La
pieza (bitácora 568) se probó con 6 artistas; con datos reales, Ciudad de México tiene 177 artistas en la semana (2 con foto) y San Luis Potosí 32
(9 con foto). Con 3 o más la semana va primero, así que Artistas abría con 177 renglones casi todos con el símbolo SN y los destacados y el
directorio quedaban enterrados.

**Lo pedido** (founder, 14 de diciembre): «Sí, retira las imágenes y encarga el tope», sobre la propuesta del gestor: la semana muestra 8
artistas, con foto primero, y «Ver N más», igual que hace Inicio, con una prueba a escala real (177 artistas) y captura.

## Qué cambia

1. **Como mucho 8 a la vista** (`TOPE_SEMANA = 8` en `lib/portadaArtistas.ts`). La decisión es una función pura y probada, `topeDeSemana`: con 8
   o menos, todos; con más, se eligen 8, primero los que tienen foto y, entre iguales, los que pasan antes (el orden de fecha que ya existía); los
   elegidos se pintan en orden de fecha. El resto espera, también en orden de fecha. `portadaDeArtistas` no recorta nada: la cuenta del título
   sigue siendo el total («Con eventos esta semana · 177») y la regla de «3 o más, la semana primero» sigue contando a todos.
2. **«Ver N más»** debajo del grupo, con la pieza que ya existe (`ui/CargarMas` sin esqueleto, la misma que usa un día de Inicio en
   `PortadaPorTiempo`): N son los que faltan. Al tocarlo se despliega **todo** el resto en la misma pantalla, en orden de fecha (los que esperaban
   se intercalan entre los que ya se veían), y el control desaparece. No navega ni apila Atrás (filtrar y «Ver más» no son navegar).
3. **La memoria de pantalla** de Artistas recuerda lo desplegado, como «Siguen en exposición»: `EstadoArtistas` pasa a `{ siguen, semana }`
   (`ListaArtistas`, `useMemoriaPantalla("artistas", …)`). Volver de una ficha repone la semana entera y el scroll. Como la memoria va por URL,
   cambiar de filtro o de ciudad empieza plegado.
4. `PortadaArtistas` solo pinta: `vista`/`resto` salen de `topeDeSemana` (o la semana entera si está desplegada). Plano: el control es hermano del
   grupo, como en Inicio, sin envoltorios nuevos. Sin texto de ayuda nuevo.

**Por qué todo de una vez y no por tandas:** así lo hace Inicio («Ver N más» abre el día entero) y con 177 no traba: medido en el Chrome de la Mac,
del toque a tener el renglón 177 en la página, 45 ms (32 artistas: 25 ms). Las fotos de los renglones ya se piden al llegar a ellas (`perezosa`).

## Archivos

Nuevos: `scripts/ops/auditoria-ui/capturar-artistas-semana-tope.mjs`, `docs/rediseno/capturas-571/`.
Cambiados: `src/lib/portadaArtistas.ts` (+ `.test.ts`), `src/components/PortadaArtistas.tsx`, `src/components/ListaArtistas.tsx`,
`scripts/ops/auditoria-ui/respaldo-local/fixture.mjs`.

**Respaldo local.** `fixture.mjs`, con `RESPALDO_ARTISTAS_ESCALA=<N>` y `RESPALDO_ARTISTAS_FOTOS=<K>` (no lo pone `npm run medir`): N artistas
inventados («Alba Arriaga 001 (demo)»…) con un evento cada uno en San Luis del día 0 al 6, de 1:00 pm a 9:00 pm, por orden de número, y uno de cada
tres con otro más tarde (unas 1,4 ligas por artista: 177 artistas dan 236 ligas, cerca de las unas 250 de Ciudad de México). K con foto (carteles
públicos de `imagenes.json`, como el resto del respaldo), repartidos y nunca entre los 8 primeros por fecha, para que se vea que «con foto
primero» los sube. En ese modo se quitan las ligas de siempre para que la semana cuente justo N.

## Pruebas nuevas

`src/lib/portadaArtistas.test.ts` (7 nuevas, 21 en total): el tope es 8; 177 apariciones con 2 fotos (se ven los 2 con foto y los 6 primeros por
fecha, en orden de fecha; 169 esperan, sin repetirse ni perderse); 32 con 9 fotos (se ven 8, todos con foto, los 8 primeros con foto por fecha; el
noveno espera en su lugar); 8 exactos (todos, sin control); 9 (queda 1: «Ver 1 más»); con foto primero aunque sea el último por fecha (entra y se
pinta al final); la cuenta del título es el total (`portadaDeArtistas` no recorta y la semana sigue primero).

`capturar-artistas-semana-tope.mjs`: la app compilada contra el respaldo, reloj fijo (sábado 12 de diciembre, 12:00), toques por coordenadas, dos
escalas. 13 comprobaciones por escala, todas bien: la cuenta del título es el total, 8 a la vista, con foto primero, los elegidos en orden de fecha,
«Ver 169 más» / «Ver 24 más», la semana primero y el directorio debajo, desplegada entera, en orden de fecha, sin control, sin navegar ni apilar
Atrás, Atrás desde una ficha de lo desplegado repone lo desplegado y el scroll (1678 contra 1678 en las dos), sin errores en la página.

## Capturas (390×844, 2×, `docs/rediseno/capturas-571/`)

- `01-cdmx-177-plegada.png`: la pantalla al abrir, con 177 artistas y 2 con foto. Cabecera (San Luis Potosí, Filtros), «Con eventos esta semana ·
  177» primero, y los renglones de Alba Arriaga 001 a Fausto Arriaga 006 («Hoy · 1:00 pm» … «Hoy · 2:30 pm», con el símbolo SN) y, asomando,
  Karla Cervantes 051 con su foto («Mañana · 8:40 pm»). La barra de cuatro con Artistas encendido.
- `01-cdmx-177-ver-mas.png`: bajando: Fausto 006, Karla Cervantes 051 y Olga Guerrero 135 («jue 17 de dic · 3:20 pm»), los dos con foto, y debajo
  la píldora «Ver 169 más»; a continuación «Artistas destacadxs» (la Orquesta con «Nuevo audio» y Feleal con «Nuevo video») ya a la vista, que es lo
  que se buscaba: los destacados dejan de estar enterrados.
- `01-cdmx-177-desplegada.png`: tras tocar «Ver 169 más», misma posición de la página: Fausto 006 sigue donde estaba y debajo entran Gala 007,
  Héctor 008, Irene 009, Julián 010, Karla 011, León 012, Mónica 013 (en orden de fecha); sin control. El título de la semana sigue pegado arriba.
- `02-slp-32-plegada.png`: 32 artistas y 9 con foto: los 8 a la vista tienen foto (Julián 010 «Mañana · 8:40 pm», Mónica 013 «lun 14 de dic»,
  Olga 015, Rita 018, Alba Benítez 021, Carmen Benítez 023, Fausto Benítez 026…), en orden de fecha; «· 32» en el título.
- `02-slp-32-ver-mas.png`: Carmen 023, Fausto 026 e Irene 029 (con foto) y «Ver 24 más»; debajo, «Artistas destacadxs».
- `02-slp-32-desplegada.png`: tras tocar, los renglones de Tania Arriaga 020 a Gala Benítez 027 intercalados por fecha (con foto los que la tienen,
  el símbolo SN los demás); la página bajó lo que entró encima del renglón que se veía (abajo, «Por confirmar» 2).

## Verificación

`npm run lint` (0 errores; los 2 avisos de siempre), `npm run typecheck`, `npm test` (338 archivos, 5371 pruebas), `npm run inventario` (sin
novedades), `npm run medir` (65 pantallas × 4 anchos, sin novedades), `next build` (el del guion de capturas, en verde a la primera) y el guion de capturas («todo bien»).
El árbol de trabajo no traía `node_modules`: se instaló con `npm ci` (solo en el árbol, sin cambiar `package-lock.json`).

## Lo que se revisó sin cambiar

1. **«Siguen en exposición»** tiene el mismo riesgo a escala, pero menor: va plegado (cerrado al abrir la pantalla) y solo trae artistas cuya única
   cita es una exposición larga; abierto, pinta todos sin tope. Con datos reales no se midió cuántos son en Ciudad de México. No se cambió: no es
   trivial decidir si un plegado abierto también lleva tope (sería un «Ver más» dentro de un plegado). Por confirmar (3).
2. **El carril de destacados** no tiene el riesgo: la base devuelve como mucho 12 (`artistas_destacados_novedades`, `limit 12`, migración
   20261005140000), solo los que tienen foto y siguen vigentes, y es un carril horizontal.
3. **`PRESUPUESTO_SEMANAL`** (1 000 filas, 2 lecturas, 750 ms) con las cifras de Ciudad de México (unas 250 ligas): `leerSemanaDeArtistas` lee en
   lotes de 500; con 250 la primera lectura trae menos de 500 y el bucle termina ahí: 1 lectura, 250 filas, muy por debajo del tope de filas y de
   lecturas. Lo que puede dejar a Ciudad de México sin grupo no son las filas sino **los 750 ms**: si esa única lectura (con el artista, el evento y
   el lugar embebidos) tarda más, se aborta y no hay grupo (aviso «semana no disponible» en el registro). No se pudo medir el tiempo real sin tocar
   producción. Dos notas al margen: (a) la ventana de la consulta es más ancha que la semana (empieza antes de hoy + 9 días y sigue vigente, con las
   exposiciones largas), así que las ligas leídas son algo más que las de la semana; (b) con exactamente 500 + 500 filas el bucle pediría una tercera
   lectura y devolvería `null` aunque no hubiera más (caso de borde, lejos de las cifras de hoy). Las novedades de quienes salen en la semana se
   piden con una RPC por POST (sin límite de largo de URL con 177 ids).

## Por confirmar

1. **«Ver N más» despliega todo** (no por tandas), como un día de Inicio. Con 177 no traba (45 ms), pero la página se vuelve larga: el directorio
   queda a 169 renglones más abajo. La tira de letras sigue llevando a él.
2. **Al desplegar, lo que entra se intercala por fecha** entre lo que ya se veía (no se añade al final): Chrome deja quieto el renglón que se
   tenía delante (anclaje del navegador), y si entran renglones encima de él la página baja con ellos (32 artistas: de 516 a 1844 px). No se probó
   en Safari del iPhone, que puede no anclar igual.
3. **«Siguen en exposición» sin tope** (ver arriba).
4. **Lo desplegado se olvida al cambiar de filtro o de ciudad** (la memoria de pantalla va por URL, igual que «Siguen en exposición»).

## Lo que no se pudo probar

El iPhone del founder (Safari y la app de la tienda): el toque en «Ver N más», el anclaje al desplegar y el Atrás con el gesto. El tiempo real de
la lectura de la semana de Ciudad de México contra los 750 ms (no se tocó producción). Todo lo demás, en el Chrome de la Mac a 390×844 contra el
respaldo local.

## Correcciones del gestor con datos reales (14 de diciembre, mismo día)

Al ver la rama con los datos de producción, Ciudad de México decía «Con eventos esta semana · 162» y los 8 a la vista eran seis del elenco de «Los
monólogos de la vagina» y uno de «Esquizofrenia», todos con «jue 22 de oct · 8:00 pm», más Grayson Perry. Son temporadas de teatro: `clase`
«puntual», empezaron el 22 de octubre y siguen hasta el 17 de diciembre. Dos fallos que los datos de prueba no enseñaban; arreglados encima del
commit anterior, sin deshacerlo:

1. **Una temporada en curso dice hasta cuándo sigue, no su arranque.** En `citasDe`, un evento que no es exposición, empezó **antes de hoy** (en
   su zona) y sigue vigente tiene la cita nueva `motivo: "temporada"` y dice `cuandoDePeriodo(e)`, la regla que la app ya usa para todo periodo en
   curso (exposiciones, festivales, el «Hasta el …» del directorio): **«Hasta el jue 17 de dic»** (con el reloj de las pruebas, «Hasta el mar 15 de
   dic»). Se descartó el texto de los renglones de Inicio para estos eventos (`cuandoVariosDias`: «Del 22 de oct al 17 de dic · 8:00–9:30 pm»)
   porque sigue diciendo la fecha de arranque. Lo que empezó hoy mismo y sigue esta noche conserva «Hoy · 1:00 pm». Vale también para la tarjeta
   de un destacado con temporada (lleva la misma cita).
2. **El orden: lo que tiene fecha propia esta semana va antes que una temporada que solo sigue en cartelera.** Lo más simple que lo cumple: la
   temporada cuenta como del **último día de la semana** (hoy + 6) y, ese día, después de lo que tiene hora (`hora: Infinity`, como las
   exposiciones). Entre temporadas, por título y nombre. Quien tiene una temporada y además una fecha esta semana sale con la fecha (`mejorCita`).
3. **Los 8 a la vista no son el elenco de una sola obra.** `topeDeSemana` elige primero los que tienen foto, como antes; después, **un artista por
   evento antes de repetir evento** (pasadas: el primero de cada evento por fecha, luego el segundo…; la pasada se cuenta por evento entre los que
   tienen foto o no la tienen igual); entre iguales, por fecha. Los elegidos se siguen pintando en orden de fecha y el resto tras «Ver N más».

**Pruebas nuevas** (`portadaArtistas.test.ts`, 5 más, 26 en total): temporada que empezó hace 53 días y termina en 3 → «Hasta el mar 15 de dic»,
sin «oct»; lo que empezó hoy y sigue → «Hoy · 1:00 pm»; el orden entre una función de hoy a las 7:30 pm, una de dentro de 5 días, una temporada y
quien tiene temporada y fecha (sale con la fecha); 15 artistas de un evento y 6 eventos de un artista → a la vista 7 eventos distintos (los 6 propios
y dos del elenco), pintados por fecha; con 3 fotos en el elenco, las 3 entran primero y los otros 5 son de eventos distintos.

**Respaldo:** `RESPALDO_ARTISTAS_ELENCO=<E>` (máximo 15) convierte a los últimos E artistas de la escala en el elenco de una «Temporada en curso
(demo)» en el Teatro de la Paz (empezó hace 53 días a las 8:00 pm, termina en 3 a las 9:30 pm), sin fecha propia: la semana sigue contando N. El
guion lo pone en 15 para los 177 y en 0 para los 32 (las capturas de 32 no cambian). Comprobaciones nuevas en el guion: entre los 8 sin foto, como
mucho uno de la temporada; desplegada, los 15 del elenco dicen «Hasta el mar 15 de dic» y ninguno un mes pasado. «Todo bien».

**Capturas rehechas** (todas; las de 32, iguales a las de arriba):

- `01-cdmx-177-plegada.png`: igual que antes: «· 177», Alba Arriaga 001 a Fausto Arriaga 006 («Hoy · 1:00 pm» … «Hoy · 2:30 pm») y asomando
  Karla Cervantes 051 con foto. Ningún renglón del elenco de la temporada: los 15 van al final por fecha y, sin foto, ninguno gana un hueco a los
  eventos propios (con 6 + 2 fotos los 8 están llenos con 8 eventos distintos).
- `01-cdmx-177-temporada.png` (nueva): el final de lo desplegado: Tania Huerta 160, Alba Ibarra 161 y Bruno Ibarra 162 con «vie 18 de dic · 3:10
  pm»… y después «Elenco de la temporada 163 (demo)» a 166, cada uno con **«Hasta el mar 15 de dic»** en violeta y «Teatro de la Paz · Temporada en
  cur…»; la temporada va después del último día con fecha propia aunque cierre antes.
- `01-cdmx-177-ver-mas.png`, `01-cdmx-177-desplegada.png`, `02-slp-32-*`: como arriba.

**Verificación:** `npm run lint` (0 errores, los 2 avisos de siempre), `npm run typecheck`, `npm test` (338 archivos, 5376 pruebas) y el guion de
capturas («todo bien»).

**Por confirmar:**
5. Una temporada que cierra **dentro** de la semana (la de los monólogos cierra el 17) va igualmente al final, tras todo lo que tiene fecha propia;
   no se le puso «Últimos días» (eso es de las exposiciones).
6. Una temporada no dice su hora («Hasta el jue 17 de dic», sin «· 8:00 pm»): es la regla de todo periodo en curso.

**Lo que no se pudo probar:** los datos reales de Ciudad de México con este cambio (no se tocó producción): la cuenta de 162 y quiénes quedan a la
vista los tiene que mirar el gestor en la vista previa.
