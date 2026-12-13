# 565 · OL-533 · Toda carga de eventos revisa sus artistas y propone las fichas que faltan

**Fecha:** 2026-12-12 (sábado). **Rama:** `artistas-en-toda-carga` (desde `main` `334faabf`). **Quién:** operador del gestor de cambios
(Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** código **sin migración**, rama subida sin PR. Nada se
escribió en producción: el archivo de San Luis queda listo para que el gestor lo simule y lo cargue. Sin llamadas a la API de Anthropic
(regla OL-529): el paso de artistas es texto contra texto.

Lo pedido (founder, 12 de diciembre): «Llamado de atención acerca de eventos: Siempre se revisan artistas y se crean sus fichas.» Y «Si» a
(1) que el cargador y la rutina de agendas nunca terminen una carga sin el paso de artistas, con un informe que lo cuente, y (2) revisar los
eventos de San Luis sin artista, proponer las fichas que faltan y ligarlas por la bandeja (nada se publica sin revisión); después, las demás
ciudades.

## Por qué dejaron de proponerse artistas el 28 de noviembre

Datos del gestor (producción, 12 de diciembre): 429 eventos próximos, 407 sin artista (Ciudad de México 301 de 305, San Miguel 41 de 45,
Oaxaca 37 de 37, San Luis 28 de 42). Las propuestas de evento siguieron hasta el 7 de diciembre; las de artista pararon el 28 de noviembre.

1. **Desde el 11 de noviembre (crédito de la API vencido) las agendas se cargan con JSON y `proponer`.** Las propuestas de artista venían de
   caminos con la API (OL-470 «releer artistas», «Buscar artistas») o de `artistas[]` en el JSON de la carga.
2. **En la carga desde JSON, un nombre escrito en `artistas` de un evento sin ficha solo dejaba una nota («no se ligará») y se perdía al
   publicar.** Nadie tenía que proponerlo. Conteo en los JSON de carga (`privado/investigaciones`): 4 de noviembre, Ciudad de México 6
   propuestas de artista y San Miguel 1; 11 de noviembre, San Miguel 1; 28 de noviembre, San Miguel 1 (la última) y San Luis 0 con 13 eventos
   que nombraban gente; 7 de diciembre, 0 en todas las ciudades, y en San Luis 39 de 52 eventos nombraban unas 45 personas (alumnos de
   recitales, solistas, grupos, cuenteros) que se perdieron. Los JSON del 7 de diciembre de la Ciudad de México, Oaxaca y San Miguel no
   traían nombres.
3. **La rutina «Buscar agendas y eventos» (`agendas.ts`) nunca propuso ni ligó artistas**: su herramienta no tiene campo de artistas.

## Qué cambia

1. **`scripts/instituciones/proponer.ts` (la carga desde JSON).** Cada evento lleva `artistas` (fichas existentes por su nombre o
   `{ "id": … }`, o artistas propuestos en el mismo archivo) o `sin_artista` con un motivo corto. Si falta, la simulación lo marca como error
   y no se escribe nada. Antes de exigirlo, el detector de OL-530 (título y descripción) y el cruce de nombres de OL-440 ligan solos las fichas
   existentes. Un nombre escrito sin ficha ni propuesta ahora es error, no nota. Dos fichas parecidas no se adivinan: se pide el `id`. Un
   artista del archivo que ya tiene ficha (mismo nombre, apellidos de más, alias) no se propone y sus eventos se ligan a la ficha. Si se
   parece a dos fichas, error salvo `nueva: true`. Un festival con actos va exento («sus artistas van en cada acto»). El informe trae la
   sección «Artistas»: eventos con artista de cuántos, fichas existentes ligadas (escritas, por el cruce, por el detector), propuestas nuevas
   y eventos sin artista por motivo. El resumen de la corrida guarda `paso_artistas`. Opción `--simular --llave-publica` (solo lectura, la
   llave pública) para ensayar sin la llave de servicio. Con la llave pública, las propuestas y corridas no se leen (RLS solo admin), así
   que no se comprueba si ya se cargó.
2. **Artistas de eventos ya publicados.** Un artista del JSON puede traer `eventos: [ids]`. La función `aceptar_propuesta` (OL-440,
   migración `20261021190000`) ya liga esos eventos al aceptar, sin avisos. El cargador comprueba que los ids existan y avisa si son de
   otra ciudad.
3. **Aceptar un artista después de sus eventos** (`src/lib/rutinas/aceptarPropuesta.ts`). Si en la bandeja se acepta primero un evento que
   nombraba a un artista propuesto (`{ propuesta: id }`), `publicarEvento` lo publicaba sin él. Ahora, al aceptar el artista, se ligan los
   eventos ya aceptados que lo nombraban, detrás de los artistas que ya tenían, sin repetir y sin avisos. La línea de lo hecho dice «se ligó
   a N eventos donde se presenta».
4. **La rutina de agendas** (`src/lib/rutinas/agendas.ts`). Lee una vez por paso las fichas visibles. A cada evento que propone le pone en
   `datos.artistas` las fichas que nombran el título o la descripción. Si no encuentra ninguna, pone la pista «con …» del título por su nombre.
   El resumen guarda `paso_artistas` (eventos, con artista, fichas ligadas, sin artista, con pista). Corridas dice «N eventos sin artista»
   (`ciudadesAdmin.ts`). Si no se pueden leer las fichas, propone igual y lo avisa. Ningún camino del paso de artistas depende de la API.
5. **Compartido** (`src/lib/artistasDeEvento.ts`, nuevo, puro): `fichasParaLigar`, `ligadasPorTexto` (detector en título y descripción,
   tramo del título de OL-440, pista «con …» cruzada), `cruzarEscrito`, `pistaSinFicha` y `esHomenaje`. Un homenaje o tributo nombra a quien
   no se presenta («Tributo a Creedence Clearwater Revival con The Fortunate Sons», «Concierto Homenaje Soda Stereo»): esa ficha no se liga.
6. **Base falsa de pruebas**: `contains` (`@>` de jsonb).

## Pruebas nuevas

- `scripts/instituciones/proponer.test.ts`: describe «el paso de artistas, obligatorio (OL-533)» (7 casos: falta `artistas`/`sin_artista`;
  nombre sin ficha; detector y cruce, también de otra ciudad y con apellidos; `{id}`, ambiguas y ficha oculta; artista con `eventos`,
  cruce con ficha existente, `nueva: true`, ids inválidos; festival exento, informe y `paso_artistas`) y uno de aceptación: eventos aceptados
  antes que sus artistas, ligados al aceptar el artista, sin repetir ni avisos. Las pruebas de antes llevan `sin_artista` o sus artistas.
- `src/lib/rutinas/agendasLibres.test.ts`: la rutina liga sin la API (Enjambre por el título, «Rock Alternativo» de otra ciudad por la
  descripción, Soda Stereo no por ser homenaje, la ficha oculta no). `paso_artistas` y «3 eventos sin artista» en Corridas. Sin fichas
  legibles, propone igual con aviso.
- `src/lib/artistasDeEvento.test.ts`: 6 casos del detector, el tramo, la pista, el homenaje, el alias de ciudad y el cruce.

## San Luis: revisión de los eventos próximos sin artista

Leído el 12 de diciembre desde la web pública (agenda de San Luis del 12 de diciembre al 30 de junio y cada página de evento; nada con la
base). 44 eventos próximos, **30 sin artista**. Fichas existentes contra la instantánea del 7 de diciembre (1 095 fichas visibles) y el
mapa del sitio. Archivos fuera de git (`git check-ignore`: `.git/info/exclude`, `privado/`):
`privado/propuestas/ol533-san-luis/propuestas.json` (22 artistas nuevos, cada uno con `eventos`), `ligas-existentes.json` (8 ligas a
fichas existentes en 3 eventos) y `sin-artista.json` (11 eventos y su motivo).

| Evento | Artistas | Cómo |
|---|---|---|
| Avatar: Don't Go in the Forest | Avatar | propuesta nueva |
| Belenes del mundo | — | sin artista: exposición de una colección |
| Candlelight: Clásicos de Navidad | Cuarteto Calesero | propuesta nueva |
| Candlelight: Tributo a Queen | Cuarteto Calesero | la misma propuesta |
| Carlos Cuevas | Carlos Cuevas | propuesta nueva (no es la ficha «Mario Luis Cuevas») |
| Crea Ando, exposición de Mari Carmen Hernández | Mari Carmen Hernández | propuesta nueva (la curadora no se presenta) |
| Cuento con títeres «El reno que no sabía volar» | — | sin artista: cuentacuentos sin compañía nombrada |
| Daisies, Emilies and Lilies de Azucena Germán | Azucena Germán | propuesta nueva (no es la ficha «Azucena Isabel») |
| Danza folclórica en la explanada (domingos 13, 20 y 27) | — | sin artista: grupos de danza sin nombrar (3 eventos) |
| Domingos folclóricos mexicanos sobre rieles | — | sin artista: grupos de danza sin nombrar |
| Ed Barb en concierto «Hotel Fantasía» | Ed Barb | propuesta nueva |
| Expressio, solacium et memoria: LIBER | — | sin artista: exposición de acervo |
| Expreso a la Música Electrónica 3 | — | sin artista: DJ sin nombrar (lo organizan tres productoras) |
| Fotovisión 31: cinco exposiciones | Abner Rivera · Javier Hinojosa · Taller Ambulante de Fotografía · Semillero Creativo de Soledad | Abner, ficha existente (detector, descripción); los otros tres, propuestas nuevas |
| Fotovisión 31 (festival) | — | sin artista: festival, sus artistas van en cada acto |
| Hierro entre cenizas | Juan Genaro Ruiz Castellanos | propuesta nueva |
| LXS COLOCAOS (colectiva) | Paulina Lucciotto · Marín Jonathan Juárez · Arantxa Zoé Hernández Díaz · Jesús Orlando Acosta Govea · Sayuri Alvarez Tapia · Flora Moreno · Samantha Méndez Díaz | seis fichas existentes (detector, descripción); Samantha, propuesta nueva |
| Palique «Narraciones decembrinas» | Grupo Guachichila · Ana Neumann | propuestas nuevas |
| Piezas navideñas… Academia Meine Musik | Academia Meine Musik | propuesta nueva (colectivo) |
| ¿Por qué los hombres aman a las cabronas? | Consuelo Duval · Cecilia Galliano · Marcus Ornellas | propuestas nuevas (el productor no se presenta) |
| Presentación de «Morirás en despoblado» | Manolo Palomares | propuesta nueva |
| Presentación del libro «Elodia» | Jorge Peña | propuesta nueva |
| Proyección navideña «El expreso polar» | — | sin artista: película |
| Ramón Alberto «La Sombra» de Juan Gabriel | Ramón Alberto | propuesta nueva (Juan Gabriel es homenaje) |
| Tributo a Creedence con The Fortunate Sons México | The Fortunate Sons México | propuesta nueva |
| Tributo a Slipknot por Delirium Messiah | Delirium Messiah | propuesta nueva |
| Viernes corales: concierto navideño | Luis Gabriel Salazar Soto | ficha existente (dirige; ver «por confirmar») |
| Villa Navideña del CEART | — | sin artista: feria navideña sin artistas nombrados |

En suma: **22 propuestas de artista nuevas** que ligan 19 eventos al aceptarse, **8 ligas a fichas existentes** en 3 eventos y **11 eventos
sin artista** con su motivo. Ninguna lleva `obra`: sin descargar imágenes, la portada sale con el símbolo SN hasta que se complete.

**Simulación.** La llave de producción no está al alcance de este árbol (no hay `.env` y no se tocó el de la carpeta principal), así que no
pude correr `correr.mjs proponer … --simular` contra producción. Corrí `armarPropuestas` (el mismo armado, sin base) con las fichas de la
instantánea del 7 de diciembre. Sin errores ni notas: ningún nombre cruza con una ficha existente ni se parece a dos.

```
# Cargar propuestas · simulación (no se escribió nada)
- Carpeta: privado/propuestas/ol533-san-luis · ciudad San Luis Potosí · horas en America/Mexico_City
- Propuestas: 22 (lugar 0 · artista 22 · evento 0)
## Artistas (OL-533: toda carga revisa sus artistas)
- Eventos con artista: 0 de 0
- Fichas existentes ligadas: 0 (escritas en el archivo 0 · por el cruce de nombres 0 · por el detector en título o descripción 0)
- Propuestas de artista nuevas: 22
- Eventos sin artista: 0
```

(«0 de 0» porque el archivo no trae eventos nuevos: los 19 eventos van en `eventos` de cada artista.) El detector, corrido sobre los 30
eventos con las mismas fichas, encuentra justo las ligas de `ligas-existentes.json`, salvo en Viernes corales (ver abajo).

Para el gestor: `node scripts/instituciones/correr.mjs proponer privado/propuestas/ol533-san-luis --autor <id del admin> --simular`
desde la carpeta principal (con su `.env`). Comprobará los ids de `eventos` y el cruce con las fichas de hoy. Las 8 ligas a fichas
existentes no tienen propuesta en la bandeja: van con el guion de OL-530 o con «Ligar» de «Eventos sin artista».

## Verificación

`npm run lint` (0 errores, 2 avisos de antes), `npm run typecheck`, `npm test` (337 archivos, 5 349 pruebas), `npm run inventario` (sin
novedades) y `npm run medir` (65 pantallas × 4 anchos, sin novedades). Sin pantalla nueva: la única línea visible es «N eventos sin artista» en Corridas, dentro del
renglón que ya existía. Sin captura.

## Por confirmar

1. **Ciudad de las fichas de quien viene de gira** (Avatar, Consuelo Duval, Cecilia Galliano, Marcus Ornellas, Delirium Messiah, Azucena
   Germán). La propuesta toma la ciudad de la carga (San Luis Potosí); el detalle dice de dónde son. Decide el gestor al revisar en la
   bandeja.
2. **Viernes corales.** El texto dice «Luis Gabriel Salazar» y hay dos fichas: «Luis Gabriel Salazar Soto» y «Gabriel Salazar» (las dos de
   música en San Luis, quizá la misma persona). El detector elige la corta, porque el nombre está dentro del texto. En el archivo puse la
   larga. Revisar si son duplicadas.
3. **Las 8 ligas a fichas existentes** (6 de LXS COLOCAOS, Abner Rivera y Luis Gabriel Salazar Soto) seguían sin hacerse en la web el 12 de
   diciembre, después del relleno de OL-530 (6 ligas). El detector las encuentra en la descripción: si el guion de OL-530 solo mira el
   título, por eso no las hizo.
4. **Productoras y escuelas.** «Expreso a la Música Electrónica 3» queda sin artista: lo organizan Warehouse Destruction, Abstract
   Productions y The Unseen's Collective, y los DJ no se nombran. La Academia Meine Musik sí entra, como colectivo.
5. **La curadora, el productor y la coleccionista no se proponen** (Laura Elena González, Rubén Lara, Magdalena Regil de Ramos): no se
   presentan.
6. **El detector también liga lo que nombra la descripción** en la carga desde JSON y en la rutina. Se revisa igual en la bandeja.
7. **Las demás ciudades** (Ciudad de México 301, San Miguel 41, Oaxaca 37 sin artista) quedan para la siguiente pieza, con el mismo
   formato.
