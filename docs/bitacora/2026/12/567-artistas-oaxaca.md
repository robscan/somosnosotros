# 567 · OL-535 · Artistas de los eventos de Oaxaca

**Fecha:** 2026-12-13 (domingo). **Rama:** `artistas-oaxaca` (desde `main` `df3e027f`). **Quién:** operador del gestor de cambios
(Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** pieza de datos, sin código ni migración. Nada se escribió
en producción: el archivo queda listo para que el gestor lo simule y lo cargue. Sin llamadas a la API de Anthropic (regla OL-529).

Lo pedido (founder): el 12 de diciembre, «Siempre se revisan artistas y se crean sus fichas»; el 13, «Sí, encarga San Miguel y Oaxaca».
Mismo método que San Luis Potosí (bitácora 565, OL-533). San Miguel lo lleva otro operador en paralelo.

## Método

1. **Lectura en solo lectura con la llave pública** (la anónima de la web): eventos de `ciudad = Oaxaca`, visibles, no borradores, con
   `termina` desde el 13 de diciembre, con sus `eventos_artistas`. **39 eventos próximos, 39 sin artista** (el gestor contó 37 el 12; dos
   más entraron o cambiaron de corte por la hora). Fichas visibles de artista de todas las ciudades: 1 117 (40 de Oaxaca).
2. **Fuentes abiertas por evento:** la agenda de diciembre de la Fundación Alfredo Harp Helú (`fahho.mx/AgendaFAHHODic26.pdf`, leída como
   texto), las páginas de Eskenda de cada evento, la página de exposiciones del Museo Textil de Oaxaca, el comunicado de Banamex (Casa Villa
   de Antequera) y búsquedas para saber de dónde es cada artista (Magali Lara, Sara María Terrazas, Remigio Mestas, Carlomagno Pedro
   Martínez, Alejandro Vera, Yolanda Sánchez).
3. **Cruce con las fichas** (nombre, apellidos, alias, grupo; todas las ciudades): ningún participante tiene ficha. El detector de OL-530
   (`ligadasPorTexto`) sobre título y descripción de los 39 eventos tampoco encuentra ninguna; el cruce de OL-440 de cada nombre propuesto
   contra las fichas de cualquier ciudad, tampoco.
4. **Criterios** (los de la 565): quien se presenta o expone entra; quien organiza, cura o presenta un libro no; un homenaje no liga al
   homenajeado (José José en «Homenaje al Príncipe»; Juan Pascoe va por su taller, que es el que expone); película, proyección,
   transmisión, feria, concurso y muestras infantiles van `sin_artista`. La ciudad de la propuesta es la de la carga (Oaxaca); de dónde es
   cada quien va en el detalle o en `municipio`. Sin imagen: las fichas salen con el símbolo SN.

Archivos fuera de git, en la carpeta privada de la carpeta principal (`privado/propuestas/ol535-oaxaca/`):
`propuestas.json` (26 artistas nuevos, cada uno con `eventos`), `ligas-existentes.json` (vacío: ninguna ficha existente se nombra) y
`sin-artista.json` (22 eventos y su motivo). Ningún correo ni teléfono (grep de arrobas: 0).

## Evento → artistas

| Evento | Artistas | Cómo |
|---|---|---|
| Ladbeej: el textil teñido con cochinilla | — | sin artista: exposición de saberes textiles, maestras y maestros sin nombrar |
| Día y noche: la magia del arte popular de Oaxaca | Remigio Mestas Revilla · Carlomagno Pedro Martínez | propuestas nuevas (Carlomagno con `municipio` San Bartolo Coyotepec) |
| Y eras tú, de Magali Lara | Magali Lara | propuesta nueva (vive en Cuernavaca) |
| 50 años del Taller Martín Pescador: homenaje a Juan Pascoe | Taller Martín Pescador | propuesta nueva (colectivo; la imprenta de Juan Pascoe) |
| Donde se encuentran los diablos… en Juxtlahuaca | Alejandro Vera | propuesta nueva (`municipio` Santiago Juxtlahuaca) |
| Temporada de conciertos de la Orquesta Sinfónica de Oaxaca (festival) | Orquesta Sinfónica de Oaxaca | propuesta nueva (ver «por confirmar») |
| Hilvanando el tiempo, de Sara María Terrazas | Sara María Terrazas | propuesta nueva |
| Saborear el color, obra de Yolanda Sánchez | Yolanda Sánchez | propuesta nueva |
| Cinema Cuervo: «¡Bon appétit!…» (festival) | — | sin artista: ciclo de cine, sus funciones son películas |
| Cinema Cuervo: «Lluvia de hamburguesas», «Chef Jack», «El Grinch», «Más allá de la luna», «La princesa y el sapo», «Mary superchef» | — | sin artista: película (6 eventos) |
| Muestra de resultados del Club Filatélico Infantil | — | sin artista: muestra de niñas y niños, sin nombres |
| Cinema concierto con la Orquesta de Cámara de la Escuela Santa Cecilia | Orquesta de Cámara de la Escuela Santa Cecilia | propuesta nueva (grupo escolar) |
| Proyección «Ladbeej…» | — | sin artista: proyección de un audiovisual del museo |
| «Mariposas de colores»: taller de telar de cintura | — | sin artista: taller sin tallerista nombrado |
| Coro de La Salle | Coro de La Salle | propuesta nueva |
| Guitarra y voz de La Salle | — | sin artista: ensamble escolar sin nombre propio |
| Miércoles es concierto: trío y ensamble de cuerdas y vientos | Omar Martínez · Pablo Reyes · Eliseo Martínez · Lucio Solís · Juan A. Pérez | propuestas nuevas |
| Pierre-Arnaud Le Guérinel, piano | Pierre-Arnaud Le Guérinel | propuesta nueva |
| «Amarillos, verdes y azules»: taller de teñido | Adriana Sabino | propuesta nueva (la tallerista) |
| Observación de Saturno | — | sin artista: divulgación científica, una sociedad de astronomía |
| Orquesta Sinfónica: Villancicos navideños y Haydn | Orquesta Sinfónica de Oaxaca · Daniel Cruz · Cecilia Fernández | la misma propuesta de la orquesta; director y solista, propuestas nuevas |
| Premiación de Inventíferos Peludos | — | sin artista: premiación de un proyecto infantil |
| Concierto navideño del Coro de la Fundación Alfredo Harp Helú Oaxaca | Coro de la Fundación Alfredo Harp Helú Oaxaca · Suriel Llamas | propuestas nuevas (coro infantil y quien lo dirige) |
| Posada en las estrellas | — | sin artista: posada familiar |
| Presentación de «Ña ñàa, ndutyi nuuí / Oscuridad, mis ojos» | Ofelia Pineda | propuesta nueva (la autora; el presentador no) |
| «Homenaje al Príncipe»: Rodrigo Petate y la Camerata Oaxaca | Rodrigo Petate · Camerata Oaxaca · Edgar Gutiérrez | propuestas nuevas (José José es homenaje) |
| Artistas y hortelanos: taller de talla de rábanos | — | sin artista: taller infantil sin tallerista nombrado |
| Recital de invierno del Instituto Pianissimo | Instituto de Iniciación Musical Pianissimo | propuesta nueva (colectivo, como la Academia Meine Musik en San Luis) |
| Noche de Rabanitos en el MIO | — | sin artista: muestra de figuras de niñas y niños |
| Noche de Rábanos 2026 | — | sin artista: concurso de hortelanos y artesanos sin nombrar |
| Concierto navideño, miércoles 23 y miércoles 30 de diciembre | — | sin artista: intérpretes sin anunciar (2 eventos) |
| Conciertos navideños de la Fonoteca Juan León Mariscal (festival) | — | sin artista: festival, sus artistas van en cada acto (ninguno anunciado) |
| The Met en Oaxaca: «La fanciulla del West» | — | sin artista: transmisión del Met de Nueva York, nadie se presenta en Oaxaca |

**En suma: 26 propuestas de artista nuevas que ligan 17 eventos al aceptarse, 0 ligas a fichas existentes y 22 eventos sin artista** con su
motivo (39 en total; ninguno queda sin decidir).

## Comprobación sin base

Como en la 565: `armarPropuestas` y `lineasDeInforme` de `scripts/instituciones/proponer.ts` (el mismo armado, sin escribir) con las 1 117
fichas visibles leídas con la llave pública, más `validarArtista(entradaDeArtista(…), { esAdmin: true })` de cada propuesta (lo que hace
`comprobar` en la bandeja). Con un guion de ensayo fuera de git (`vite-node` con los alias de `vitest.config.mts`), borrado al terminar.

```
# Cargar propuestas · simulación (no se escribió nada)
- Carpeta: privado/propuestas/ol535-oaxaca · ciudad Oaxaca · horas en America/Mexico_City
- Propuestas: 26 (lugar 0 · artista 26 · evento 0)
## Artistas (OL-533: toda carga revisa sus artistas)
- Eventos con artista: 0 de 0
- Fichas existentes ligadas: 0 (escritas en el archivo 0 · por el cruce de nombres 0 · por el detector en título o descripción 0)
- Propuestas de artista nuevas: 26
- Eventos sin artista: 0
validarArtista: 26 de 26 sin errores
detector: 0 fichas existentes en 39 eventos
```

Sin errores ni notas. «0 de 0» porque el archivo no trae eventos nuevos: los 17 eventos van en `eventos` de cada artista.

Para el gestor: `node scripts/instituciones/correr.mjs proponer privado/propuestas/ol535-oaxaca --autor <id del admin> --simular` desde la
carpeta principal (con su `.env`). Comprobará que los ids de `eventos` existan y sean de Oaxaca, y el cruce con las fichas de ese momento.

## Por confirmar

1. **Nombres que no están en la fuente enlazada.** Los músicos de «Miércoles es concierto», el director invitado Daniel Cruz y la solista
   Cecilia Fernández (Sinfónica), Edgar Gutiérrez (Homenaje al Príncipe), Suriel Llamas (coro FAHHO) y Adriana Sabino (taller de teñido)
   salen de la descripción ya publicada. La página de Eskenda y la agenda FAHHO en PDF no los traen: vinieron de otro cartel al cargar.
   Adriana Sabino sí aparece en los créditos de servicios educativos del Museo Textil, como tejedora de San Bartolo Yautepec. Conviene mirar
   el cartel antes de aceptar.
2. **Nombres comunes o incompletos**: Omar Martínez, Pablo Reyes, Daniel Cruz, Cecilia Fernández, Edgar Gutiérrez y «Juan A. Pérez» (con
   inicial). Más adelante, el detector puede ligarlos a eventos de otra persona del mismo nombre. El instrumento de Cecilia Fernández no se
   sabe: el detalle dice «Solista».
3. **Eliseo Martínez** (piano, «Miércoles es concierto») puede ser Eliseo Martínez García, que según el Cervantino fue director titular de la
   Orquesta Sinfónica de Oaxaca. Si es él, conviene ese nombre completo.
4. **La orquesta ligada al festival de su temporada.** En San Luis, Fotovisión (festival) fue `sin_artista`, porque sus artistas van en cada
   acto. Aquí la temporada es de una sola orquesta, así que la liga también al marco. El director titular Faustino Díaz, nombrado en el
   marco, no se propone: no se dice que dirija el único acto visible. Si el gestor prefiere el criterio de la 565, quita el id
   `9a126c0b-…` de `eventos` de la orquesta.
5. **De dónde son.** Magali Lara vive en Cuernavaca. Sara María Terrazas, según una revista de la UAZ, es de Chihuahua y vive en
   Zacatecas (no se confirmó que sea la misma persona). Yolanda Sánchez es pintora y artista textil (bojagi) representada en Nueva York;
   su ciudad no se sabe. Pierre-Arnaud Le Guérinel vive en Oaxaca. El Taller Martín Pescador está en Tacámbaro, Michoacán. Todas las
   propuestas toman Oaxaca como ciudad (la de la carga); el gestor decide en la bandeja.
6. **Grupos escolares.** El Coro de La Salle, la Orquesta de Cámara de la Escuela Santa Cecilia y el Instituto Pianissimo entran como grupo
   o colectivo. «Guitarra y voz de La Salle» queda sin artista: es un ensamble sin nombre propio y no se sabe si es el coro.
7. **Quien presenta, organiza o enseña no entra**: Fernando Ramírez (presenta el poemario), la Sociedad de Astrónomos Científicos y
   Educadores de Oaxaca y el Centro de las Artes de San Agustín (Inventíferos Peludos).
8. **No se descargó ninguna imagen**: las 26 fichas salen con el símbolo SN hasta que se completen.
