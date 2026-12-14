# 569 · OL-536 · Artistas de los eventos de la Ciudad de México

**Fecha:** 2026-12-14 (lunes). **Rama:** `artistas-cdmx` (desde `origin/main` `df3e027f`). **Quién:** operador del gestor de cambios
(Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** pieza de datos, sin código ni migración. No se escribió
nada en producción. Los cuatro archivos quedan listos para que el gestor los cargue. No usé la API de Anthropic (regla OL-529) ni Claude
in Chrome: leí con `curl` y con la búsqueda web.

Lo pidió el founder. El 12 de diciembre escribió: «Siempre se revisan artistas y se crean sus fichas». El 14 contestó «Sí, sigue» a esta
propuesta del gestor: «Ciudad de México: encargar la revisión de artistas de los 190 eventos de esta semana (OL-536).» El método es el de la
565 (San Luis), la 566 (San Miguel) y la 567 (Oaxaca), con el mismo formato.

## Método

1. **Entrada.** El gestor leyó hoy de producción `privado/propuestas/ol536-cdmx/eventos.json`: 262 eventos próximos sin artista, 189 de
   ellos de esta semana (`semana: true`). Con la llave pública comprobé que ninguno de los 262 tiene todavía una fila en
   `eventos_artistas`. Revisé los 262: primero los 189 de esta semana, por fecha, y después los 73 restantes.
2. **Fichas existentes.** Con la API REST de Supabase y la llave anónima que publica la web (la saqué de los archivos JavaScript de
   somosnosotros.org, no de un `.env`), leí las 1 180 fichas visibles de todas las ciudades. Ciudad de México tiene 27. Busqué cada nombre
   en todas las ciudades, sin acentos, completo, por partes y contenido en otro.
3. **Fuentes.** Bajé con `curl` las 254 páginas de fuente distintas: Cartelera CDMX, Foro Shakespeare, INBAL, Helénico, Cultura UNAM, Música
   UNAM, Tamayo, Jumex, Anahuacalli y Franz Mayer. Saqué el elenco de cada página. En la Cartelera CDMX la página trae el mismo texto que ya
   está publicado, así que no añade nombres. En el Foro Shakespeare y el Helénico vienen el elenco completo y la compañía. Cuando la fuente
   no nombraba a nadie, o su página ya no existía, busqué en la web. Así encontré los elencos de *Infierno* y *Esquizofrenia* (Fever), de
   *Buena Vista Social Club* y de la ópera (Excélsior), de *Hoy No Me Puedo Levantar* (Publimetro), de *El invencible verano de Liliana*,
   el retrato de Elena Somonte (Gaceta UNAM) y la banda de *Navidad con The Beatles* (Chilango).
4. **Criterios.** Son los de la 565 a la 567: se propone a quien se presenta o expone; no a quien organiza, cura, produce, modera, presenta
   un libro ajeno o guía un recorrido; un homenaje no liga al homenajeado; un grupo con nombre lleva una sola ficha; un festival con actos
   va sin artista porque sus artistas van en cada acto. Para esta ciudad añadí siete criterios:
   - **Teatro: compañía o elenco.** Si la fuente dice que presenta una compañía (MazTeatro, Ámbar Teatro, Cávea Teatro, La Escuela de la
     Noche, Improvisto México, Titiroles, La Mostra, Conejillos de Indias, Las Reinas Chulas), la ficha es de la compañía, como un grupo, y su
     elenco no va aparte. Si solo nombra a un productor («BAM Producciones», «Coturno Producciones», «25 Producción y Bauter & Partners») o
     varias compañías que coproducen, se propone cada persona del elenco. El elenco se propone completo, aunque sean 13, 14 o 15 personas.
   - **Quien dirige la escena o escribe la obra no se propone**, salvo que también actúe. El director de orquesta sí se propone (Felipe
     Tristán, Matt Dunkley), como en la 566. Ver «por confirmar».
   - **Artista que ya murió.** Una exposición de obra de alguien que ya murió (Tamayo, Toledo, Dr. Atl, Kati Horna, Durero, Sonia Delaunay,
     Ángel Zárraga, Aceves Navarro, Gottdiener, Alida Vázquez, Luz Osorio) va sin artista: no se presenta, igual que en un homenaje. El
     dúo Yeguas del Apocalipsis va igual: se disolvió en 1993 y Pedro Lemebel murió en 2015.
   - **Colectivas grandes.** Si en la colectiva exponen más de 10 artistas, o la fuente no da los nombres, va sin artista: «El evento de un
     hilo» (16), la Bienal de São Paulo, la del Barbican, la Bienal de Caricatura (110), el Pompidou y las colectivas de colección. Con
     cinco nombres, como «Un mural desgajado», se propone a cada uno.
   - **Elenco de una temporada sin confirmar.** En los musicales comerciales (*Matilda*, *Qué desastre de función*) la web da el elenco de
     otra temporada. Por eso esos eventos van sin artista, y los nombres quedan en «por confirmar».
   - **Muestras de talleres, clases y pasarelas** (los cierres del FARO Aragón y del FARO Indios Verdes, el taller de DJ) van sin artista,
     aunque se nombre al tallerista, igual que la muestra infantil de Oaxaca. Si quien da el taller lo dice la fuente, sí se propone
     (Selene Reyes en el coro de San Ildefonso, Alejandro Cegarra, El Monstruo de Tinta).
   - **Deporte, carreras, lucha libre, bazares, posadas, conferencias y películas** van sin artista.
5. **Ciudad de origen.** `proponer.ts` pone a todas las propuestas la ciudad de la carga (Ciudad de México). Para los 63 artistas que no
   son de aquí, `ciudades.json` dice su origen real: «Madrid, España» y, en México, sin país («Guadalajara», «Tecalitlán, Jalisco»). El
   gestor la corrige después de aceptar. A quien no sé con seguridad de dónde es no lo puse; está en «por confirmar».
6. **Redes.** Solo en cuatro fichas: los sitios oficiales de Cirque du Soleil, el Ballet Folklórico de México, Deep Purple y Apocalyptica.
   Comprobé que responden y que su título es el del artista. No puse ninguna cuenta de Instagram, porque no las comprobé una por una. La
   `url` de cada propuesta es la página donde la fuente nombra al artista. Ningún archivo tiene correos ni teléfonos: el grep de arrobas y
   de números de teléfono da 0.

## Archivos (fuera de git)

En `privado/propuestas/ol536-cdmx/` de la carpeta principal:

- `propuestas.json`: **249 artistas nuevos** en la forma de `proponer.ts` (`ciudad: ciudad-de-mexico`, fuente «Revisión de artistas de
  eventos publicados (OL-536) · Ciudad de México», sin eventos nuevos). Cada artista trae en `eventos` los ids de los eventos ya publicados
  donde se presenta: son 256 ligas en **135 eventos**.
- `ligas-existentes.json`: **2 ligas** a una ficha que ya existe, Rafael Perrín (`58d67b80-…`, actor y director de la Ciudad de México), en
  *Esquizofrenia* (la dirige y actúa) y en *Infierno* (es del elenco). Ninguno de los dos textos publicados lo nombra, así que el detector
  no lo encuentra. Van con «Ligar» en «Eventos sin artista» o con el guion de OL-530.
- `sin-artista.json`: **126 eventos** con su motivo.
- `ciudades.json`: el origen de **63** artistas que no son de la Ciudad de México.

**Cuenta: 135 + 1 + 126 = 262.** *Infierno* está en dos listas, porque tiene siete propuestas nuevas y la liga a Rafael Perrín; por eso la
cuenta usa 1 y no 2 para las ligas. *Esquizofrenia* solo tiene la liga. Los 126 sin artista no se cruzan con ninguna otra lista. Esta
semana: 82 eventos con propuestas, 1 solo con liga y 106 sin artista, que suman 189.

## Evento → artistas

### Esta semana (189 eventos)

| Evento | Artistas | Cómo |
|---|---|---|
| Elena Somonte | Elena Somonte | propuesta nueva |
| Minia Biabiany: Nuestras escuchas | Minia Biabiany | propuesta nueva |
| River Rouge — Yeni Mao | Yeni Mao | propuesta nueva |
| Richard Prince: Cuéntamelo todo | Richard Prince | propuesta nueva |
| La memoria del agua: Cerro Tetzcotzinco | Silvestre Borgatello | propuesta nueva |
| Raúl Silva: Gateway | Raúl Silva | propuesta nueva |
| Álvaro Urbano: Helen | Álvaro Urbano | propuesta nueva (Helen Fowler O'Gorman es homenaje) |
| Los monólogos de la vagina | M'Balia Marichal · Mariazel · Tiaré Scanda · Luz Aldán · Raquel Garza · Kika Edgar · Andrea Escalona · Michelle Rodríguez · Janett Arceo · Gloria Aura · Pilar Bolíver · Diana Lein · Dalilah Polanco · Eugenia Cauduro · Daniela Luján | propuestas nuevas (las 15 alternan; la dramaturga y el director no) |
| Esquizofrenia | Rafael Perrín | ficha existente (dirige y actúa, según Fever) |
| La Nota | Tiaré Scanda · Enrique Arreola | propuestas nuevas (Tiaré Scanda es la misma de Los monólogos) |
| Infierno | Rafael Perrín · Emmanuel Okaury · Alessandra Goñi · Ernesto Godoy · Miranda Norman · Ricardo Morel · Damián Martínez · César Perrín | Rafael Perrín, ficha existente; los demás, propuestas nuevas (elenco según Fever) |
| Coro del Colegio de San Ildefonso | Selene Reyes | propuesta nueva (imparte el taller de coro) |
| El Circo del Tío Sam | Las Reinas Chulas | propuesta nueva (la compañía; en escena, dos de sus integrantes, que no van aparte, ni la música en vivo) |
| Santiago Yahuarcani. El principio del conocimiento | Santiago Yahuarcani | propuesta nueva |
| Alicia en el país de las maravillas | Michelle Alcalá | propuesta nueva |
| Cupido no me ames | Michelle Alcalá · Habib Alí · Gabriela Macías · Karla Paola · Paola McDonald · Gerardo D'Sales · Fernanda Armonía | propuestas nuevas (Michelle Alcalá es la misma de Alicia) |
| El fantasma de la ópera | Mauricio Roldán · Yeya de la Paz · Mario Santa Ana · Natalia Perrín | propuestas nuevas (elenco; Fred Roldán dirige) |
| El hombre elefante | Tzaitel Santini · Christopher Martínez · César Jonathan · Ana María-Viko Tapia | propuestas nuevas (elenco; Lupita Sandoval dirige) |
| Leonela Falconi. Te amo princesa | Leonela Falconi | propuesta nueva |
| Olivier Marboeuf en el MUAC | Olivier Marboeuf | propuesta nueva (Alejandra R. Bolaños acompañó la investigación; no expone) |
| Cirque Du Soleil ECHO | Cirque du Soleil | propuesta nueva |
| Buena Vista Social Club, El Musical | Mariana Dávila · Analy · Héctor Sandarti · Coco Campo · Guillermo Zamora | propuestas nuevas (elenco principal según Excélsior; 28 artistas en escena, según Uno TV) |
| Jerónimo Reyes Retana: Violencia sónica transfronteriza | Jerónimo Reyes Retana | propuesta nueva |
| Julien Creuzet: Chyen fè, mi cuerpo, piel de perro bajo la tormenta | Julien Creuzet | propuesta nueva |
| Nina Hoechtl: Federn lassen, bajo la niebla | Nina Hoechtl | propuesta nueva |
| Flores sónicas: línea y vibración. Arturo Fuentes | Arturo Fuentes | propuesta nueva |
| Iván Krassoievitch. Medusario | Iván Krassoievitch | propuesta nueva |
| Se vende una mula | Pintando Arcoíris | propuesta nueva (ver «por confirmar») |
| Algodón de azúcar | Conejillos de Indias | propuesta nueva (Gabriela Ochoa escribe y dirige) |
| Labio de Liebre | Roberto Sosa · Gabriela Núñez · Amanecer Aldama · Bodnar Sierra · Jhovardy Vences · Maya Yrigoyen | propuestas nuevas (elenco; BAM Producciones produce) |
| Ojo de res | MazTeatro | propuesta nueva (la compañía; su elenco no va aparte) |
| Estúpida historia de amor de Winnipeg | Arturo Arellano · Mauricio Zamora · Gabriela Romero | propuestas nuevas (elenco del Foro Shakespeare) |
| Un mural desgajado | Miriam Urbano · Rolando Jacob · Cristóbal Gracia · María José Benítez · Blanca Alonso | propuestas nuevas |
| En la otra habitación | Ámbar Teatro | propuesta nueva (la compañía; Karla Gordillo dirige) |
| Ballet Folklórico de México de Amalia Hernández: diciembre 2026 | Ballet Folklórico de México de Amalia Hernández | propuesta nueva (Amalia Hernández, la fundadora, no) |
| AGOSTO. Condado de Osage | Enrique Arreola · María Rojo · Arcelia Ramírez · Angélica Bauter · Ana Guzmán Quintero · Pilar Flores del Valle · Kaveh Parmas · Héctor Kotsifakis · Fede Di Lorenzo · Romanni Villicaña · Sebastián Silveti · Mariana Castañeda · Lu del Río · Juan Carlos Colombo | propuestas nuevas (elenco del Helénico; producen 25 Producción y Bauter & Partners) |
| El invencible verano de Liliana | Cecilia Suárez | propuesta nueva (protagonista; ver «por confirmar») |
| Monólogo para dos actrices y un cerdo con gastritis | Andrea Ruiz · Nadia Ulloa | propuestas nuevas (las actrices; dos compañías coproducen) |
| Ópera: La señora en su balcón / Cavalleria rusticana | Felipe Tristán · Enivia Muré · Tatiana Burgos de Santiago · Jacinta Barbachano · Eduardo Niave · Jorge Lagunes | propuestas nuevas (director concertador y solistas; ver «por confirmar») |
| Lucrecia en: Noche de Passs… Espectáculo de cabaret | La Escuela de la Noche | propuesta nueva (la compañía; Viridiana Monteagudo es Lucrecia) |
| Hoy No Me Puedo Levantar, 20 años después | Alan Estrada · Fernanda Castillo · Luis Gerardo Méndez · Rogelio Suárez · José Daniel Figueroa · Jannette Chao · Valeria Vera · Gerardo González | propuestas nuevas (elenco original, según Publimetro del 19 de noviembre) |
| La Cápsula | Ignacio Riva Palacio | propuesta nueva (monólogo) |
| Cuento de Navidad | Mario Rendón Tapia · Xavier Franccesconi · Claudia Olivia · Jose Luis Anaya · Jenny Diosdado · Fernando BaCe · Raúl Josephe Meléndez · Daniela Bahena · Natalia Noemí Mardoniz · Ana Carém · Regina Nina · Emma Primmo · Bruno Boludo | propuestas nuevas (elenco; Coturno Producciones produce) |
| Amor, amor o el suelo bajo los pies | MazTeatro | la misma propuesta de Ojo de res |
| El tercer testamento | Uriel Sardaneta · Esteban Ayala · Jesús Silva · Paolina Orta · Edwin Torres | propuestas nuevas (elenco del Foro Shakespeare) |
| Seguidores de Dios | La Escuela de la Noche | la misma propuesta (la compañía) |
| Gala de alto folklor internacional | Compañía Internacional de Danza Fiestas de México | propuesta nueva |
| Cabaret: Ricardo III Conejo | La Mostra | propuesta nueva (la compañía; Pedro Kóminik escribe y dirige) |
| Edgar Oceransky | Edgar Oceransky | propuesta nueva (el pianista acompañante no va aparte) |
| Clubz | Clubz | propuesta nueva |
| La Gran Feria de Impresión: 40 años del Museo Casa Estudio Diego Rivera y Frida Kahlo | El Monstruo de Tinta | propuesta nueva (el colectivo que da los talleres) |
| Presentación de libro Contemporal | César Sánchez | propuesta nueva (el autor presenta su libro) |
| Camila | Camila | propuesta nueva |
| Maná | Maná | propuesta nueva |
| Paulina Goto | Paulina Goto | propuesta nueva |
| Improvisto | Improvisto México | propuesta nueva (la compañía; su elenco no va aparte) |
| Pastorela danza: Todos a Belén | Compañía Nacional de Danza Folklórica de Nieves Paniagua | propuesta nueva |
| Antes de ti, el musical | Cávea Teatro | propuesta nueva (la compañía; Mario Bugarini escribe y dirige) |
| Maelo Ruíz y Willie González | Maelo Ruiz · Willie González | propuestas nuevas |
| Grupo Chicalote: música tradicional mexicana | Grupo Chicalote | propuesta nueva |
| Navidad sinfónica: del danzón al Cascanueces | Orquesta Escuela Carlos Chávez · Coro Sinfónico Comunitario | propuestas nuevas |
| Dúo Anima Libera: presentación del disco | Dúo Anima Libera | propuesta nueva (el dúo; sus integrantes no van aparte) |
| El Cascanueces | Compañía Nacional de Danza · Orquesta del Teatro de Bellas Artes | propuestas nuevas (la fuente dice «Orquesta del Palacio de Bellas Artes») |
| Ficcionando | Ficcionando | propuesta nueva (pódcast en vivo; ver «por confirmar») |
| Ballet Folklórico de México de Amalia Hernández en el Zócalo | Ballet Folklórico de México de Amalia Hernández | la misma propuesta (acto del festival) |
| Banda Ms | Banda MS | propuesta nueva |
| División Minúscula | División Minúscula | propuesta nueva |
| Fernando Delgadillo | Fernando Delgadillo | propuesta nueva |
| Contar historias con fotografías: taller con Alejandro Cegarra | Alejandro Cegarra | propuesta nueva |
| Pies pa qué los quiero, si tengo alas pa volar | Lizbeth Spínola · Lorena Vázquez | propuestas nuevas (actriz y chelista en escena) |
| Un Cuento de Navidad. El Musical | Adal Ramones | propuesta nueva (más de 30 artistas en escena, sin nombrar) |
| Omar Pérez Gaydos, viola, y Abraham Sáenz, flauta | Omar Pérez Gaydos · Abraham Sáenz · Emmanuel Padilla Holguín | propuestas nuevas (con la arpista) |
| Deep Purple | Deep Purple | propuesta nueva |
| La Castañeda en el Zócalo | La Castañeda | propuesta nueva (acto del festival) |
| Frente Cumbiero y Sonido Gallo Negro | Frente Cumbiero · Sonido Gallo Negro | propuestas nuevas |
| T3R Elemento | T3R Elemento | propuesta nueva |
| Ricardo Arjona | Ricardo Arjona | propuesta nueva |
| Fernando Delgadillo y Alejandro Filio | Fernando Delgadillo · Alejandro Filio | Fernando Delgadillo, la misma propuesta; Alejandro Filio, nueva |
| XXIX Festival Una tradición, tres generaciones | Sembrando Son · Regional Tierra Caliente · Conjunto Punga | propuestas nuevas («entre otros» sin nombrar) |
| Navidad con The Beatles | Morsa | propuesta nueva (ver «por confirmar») |
| Navidad Sinfónica | Orquesta Sinfónica de Minería | propuesta nueva |
| Olga Chkourak y Luis Esteban Cruzaley, pianos | Olga Chkourak · Luis Esteban Cruzaley | propuestas nuevas |
| Javiera Mena | Javiera Mena | propuesta nueva |

### Después de esta semana (73 eventos)

| Evento | Artistas | Cómo |
|---|---|---|
| Mariachi Vargas de Tecatitlán en el Zócalo | Mariachi Vargas de Tecalitlán | propuesta nueva (acto del festival; el título dice «Tecatitlán») |
| Raymix en el Zócalo | Raymix | propuesta nueva (acto del festival) |
| Orquesta Failde en el Zócalo | Orquesta Failde | propuesta nueva (acto del festival) |
| Ely Guerra en el Zócalo | Ely Guerra | propuesta nueva (acto del festival) |
| Panteón Rococó | Panteón Rococó | propuesta nueva |
| First Khaotung | First Khaotung | propuesta nueva |
| Canticuénticos | Canticuénticos | propuesta nueva |
| Que nos veamos en fiestas | Leslie Martínez · Ariann Murad · Ilan Tiktin · Fernando Villa Proal | propuestas nuevas (elenco del Foro Shakespeare) |
| La Adictiva | La Adictiva | propuesta nueva |
| A*Teens | A*Teens | propuesta nueva |
| Apocalyptica | Apocalyptica | propuesta nueva |
| El Haragán y Cía | El Haragán y Cía | propuesta nueva |
| Cinema Concert Festival - Interstellar Live | Cinema Concert Orchestra · Matt Dunkley | propuestas nuevas (orquesta y director) |
| Freya Skye | Freya Skye | propuesta nueva |
| Víctor Hidalgo, piano | Víctor Hidalgo | propuesta nueva (acto del festival) |
| Milk Love | Milk Love | propuesta nueva |
| Sonata de otoño | Marina de Tavira · Verónica Langer · Alejandro Morales · Sandra Jiménez Loza · Andrés Penella | propuestas nuevas (elenco del Helénico; Diego del Río dirige) |
| Fangoria | Fangoria | propuesta nueva |
| Belinda Carlisle & Joan Osborne | Belinda Carlisle · Joan Osborne | propuestas nuevas |
| Wilson Liu, piano | Wilson Liu | propuesta nueva (acto del festival) |
| Gloria Trevi | Gloria Trevi | propuesta nueva |
| Tonalli, la travesía de Xomá y Beto | Compañía Titiroles | propuesta nueva (la compañía) |
| Santiago Piñeirúa, piano | Santiago Piñeirúa | propuesta nueva (acto del festival) |
| La Última Caravana del Rock and Roll | Enrique Guzmán · Angélica María · Roberto Jordan | propuestas nuevas («y más» sin nombrar) |
| Transmetal | Transmetal | propuesta nueva |
| NSQK | NSQK | propuesta nueva |
| Argentina Durán y Eduardo Florencia, pianos | Argentina Durán · Eduardo Florencia | propuestas nuevas (acto del festival) |
| El Mundo de Fede Vigevani | Fede Vigevani | propuesta nueva |
| Guadalupe Pineda, Eugenia León y Tania Libertad | Guadalupe Pineda · Eugenia León · Tania Libertad | propuestas nuevas |
| Strangehuman | Strangehuman | propuesta nueva |
| Alexander Vivero, piano | Alexander Vivero | propuesta nueva (acto del festival) |
| Kaia Lana | Kaia Lana | propuesta nueva |
| Rey Ruiz | Rey Ruiz | propuesta nueva |
| Leonardo Miranda, piano | Leonardo Miranda | propuesta nueva (acto del festival) |
| Mono Blanco 50 Años | Mono Blanco | propuesta nueva |
| SOMBR | SOMBR | propuesta nueva |
| Los Amigos Invisibles | Los Amigos Invisibles | propuesta nueva |
| María Teresa Frenk, piano | María Teresa Frenk | propuesta nueva (acto del festival) |
| Brujería | Brujería | propuesta nueva |
| Paté de Fuá | Paté de Fuá | propuesta nueva |
| Chucho Rivas | Chucho Rivas | propuesta nueva |
| Junior H | Junior H | propuesta nueva |
| Mónica Naranjo | Mónica Naranjo | propuesta nueva |
| Joyas Romanticas | Los Yonic's · Los Freddy's | propuestas nuevas |
| Hellripper | Hellripper | propuesta nueva |
| Bendita Vida | Hermanos Carrión · Acerina y su Danzonera | propuestas nuevas (Benditos produce) |
| Saint Levant | Saint Levant | propuesta nueva |
| Valentina Lisitsa, piano | Valentina Lisitsa | propuesta nueva (acto del festival) |
| Melendi | Melendi | propuesta nueva |
| Santiago Cruz | Santiago Cruz | propuesta nueva |
| Grandiosas | Lucía Méndez · Laura León · Filippa Giordano · Ángela Carrasco · Ana Cirré | propuestas nuevas |
| Paula Mattheus | Paula Mattheus | propuesta nueva |
| The Warning | The Warning | propuesta nueva |

### Sin artista (126 eventos, por motivo; «(después)» = fuera de esta semana)

| Eventos | Artistas | Motivo |
|---|---|---|
| Pero sigo siendo el Rey… José Alfredo Jiménez a cien años | — | exposición documental en homenaje a José Alfredo Jiménez |
| Biodiseño MX. Territorios vivos | — | colectiva de biodiseño: la fuente no nombra a los artistas |
| Museo Tamayo. Arquitectura y cosmotécnica | — | exposición sobre el edificio del museo (arquitectura) |
| Tamayo, Nieto, Toledo. Los años en París | — | artistas fallecidos (Tamayo, Nieto y Toledo) |
| El evento de un hilo. Narrativas globales en los textiles | — | colectiva de 16 artistas (no se proponen uno por uno) |
| Yeguas del Apocalipsis. Desbocadas. Retrospectiva | — | retrospectiva de un dúo disuelto en 1993 (Pedro Lemebel murió en 2015) |
| La colección del MUAC · La colección. Redes y trayectorias del arte mexicano, 1910-1950 | — | colección del museo (2 eventos) |
| Universidad de México 475 + de concebir futuros | — | exposición histórica de la universidad |
| Cielo concreto | — | mural colectivo de 16 mujeres sin nombrar |
| IA: Más que humano | — | colectiva internacional del Barbican, sin nombres en la fuente |
| Cartografías efímeras. Prácticas contemporáneas mallorquinas | — | colectiva de siete artistas: la fuente no los nombra |
| Mockups before fuckups. Maquetas, prototipos y el oficio del diseño | — | exposición de diseño, colectiva sin nombres |
| Danzas de la vida y la muerte. Obra sonora de Alida Vázquez | — | artista fallecida (Alida Vázquez, 1923-2015) |
| Inauguración: Es la sombra del agua | — | homenaje a Jaime Sabines, sin artistas nombrados |
| Activación física y zumba | — | clase de activación física |
| Clases de música para principiantes · Taller para adultos: Historias vivas · Taller: Expresión escénica y canto · Taller para niños y niñas: Historias vivas · Taller: Procesos Constructivos. Niñas y niños a partir de 6 años · Impresión de grabados · Impresión de stickers · Taller: Teatro para todos (A partir de 16 años) · Tunnel book · Taller: Teatro para todos (Niñas y niños a partir de 6 años) · Taller: Jugar para transformar. Niñas y niños a partir de 6 años · Taller de intervención de prendas · Clases de modelado de barro · Historias de mi barrio · Recuperación de la memoria histórica · Clases de bateria · Crochet básico · Dibujo al aire libre · Taller: Expresión escénica y canto · Taller: Jugando a crear historias. Niñas y niños a partir de 6 años · Taller para niñas y niños: Soma: Un territorio corporal · Polirritmia y Exploración Sonora Corporal · Taller de baile “Corazón chintololo” · Taller de creación de cómics · Taller: Jugando a crear historias. A partir de los 16 años · Taller de foto y video para redes sociales · Taller para jovenes y adultos. Soma: Un territorio corporal · Historias de mi barrio · Recuperación de le memoria histórica · Taller de creación de cómics · Clases de danza recreativa · Polirritmia y Exploración Sonora Corporal · Clase de pintura y dibujo | — | taller sin tallerista nombrado (33 eventos) |
| Exposición–Altar de Muertos | — | altar de muertos (ofrenda) |
| Bienal Internacional de Caricatura Tlatelolco | — | colectiva de 110 caricaturas de una convocatoria |
| Luz Osorio. Memoria y afectos | — | artista fallecida (Luz Osorio, siglos XIX y XX) |
| Tenis de Mesa | — | actividad deportiva (tenis de mesa) |
| Club de lectura y bebida | — | club de lectura |
| En el taller del filósofo. Georges Didi-Huberman | — | exposición sobre el trabajo de un filósofo e historiador del arte |
| Matilda. El Musical · Qué desastre de función | — | elenco de esta temporada sin confirmar (2 eventos) |
| Ludicalles | — | tardes de juego comunitarias |
| Las Meninas Novohispanas Serie 1: Desde El Cielo Una Hermosa Mañana · Las dos Cassandras · La socia · Fauno · Muerte al Escritor (después) · Las crónicas del Diablo (después) | — | elenco sin nombrar en la fuente (6 eventos) |
| Dr. Atl. Energía cósmica de la materia | — | artista fallecido (Dr. Atl) |
| Sinfonía y composición: el legado de Carlos Chávez en el INBAL | — | exposición documental (Carlos Chávez murió en 1978) |
| Ballet of Lights: La Bella Durmiente | — | compañía y bailarines sin nombrar |
| El Thyssen te visita: Sonia Delaunay en el MAM | — | artistas fallecidas (Sonia Delaunay y Lola Cueto) |
| Volverse una línea. Los Aceves de Aceves | — | artista fallecido (Gilberto Aceves Navarro) |
| Las formas de la energía. Obras emblemáticas del Centre Pompidou | — | colección del Centre Pompidou (colectiva histórica) |
| 36ª Bienal de São Paulo: No todo viajero recorre caminos | — | colectiva de la Bienal de São Paulo |
| Candlelight: Tributo a Michael Jackson · Candlelight: Tributo a Joan Manuel Serrat · Candlelight: Tributo a Pink Floyd · Candlelight: Lo Mejor de Hans Zimmer (después) · Candlelight: Tributo a Taylor Swift (después) | — | homenaje con intérpretes sin anunciar (5 eventos) |
| Enrique Gottdiener (1909-1986). Expresión y sentimiento | — | artista fallecido (Enrique Gottdiener) |
| Techumbre | — | compañía sin nombrar en la fuente |
| 40 años de pensamiento gráfico. Museo Nacional de la Estampa | — | exposición institucional del museo |
| Palacio de Bellas Artes y la memoria de la conservación | — | muestra fotográfica institucional |
| Bazar Navideño | — | bazar navideño |
| De ida y vuelta. Viajes artísticos entre México y España, 1845-1955 | — | colectiva histórica (1845-1955) |
| Alvar Carrillo Gil. Habitar el Arte | — | colección de Alvar Carrillo Gil (coleccionista) |
| Amor eterno por siempre: Juan Gabriel | — | objetos personales de Juan Gabriel (homenaje) |
| Durero: El primer artista viral | — | artista fallecido (Durero) |
| Kati Horna. Lo insólito es lo cotidiano | — | artista fallecida (Kati Horna) |
| La vida de las cosas. Naturaleza muerta y cultura material | — | colectiva de la colección |
| México: ruta y destino | — | colectiva histórica |
| Ángel Zárraga. Los ideales del arte | — | artista fallecido (Ángel Zárraga) |
| Lo que recuerda un Banco: 35 años del Archivo Histórico de Banamex | — | archivo histórico de un banco |
| Visita teatralizada La Condesa en su Palacio | — | visita guiada teatralizada, sin elenco nombrado |
| Festival Luces de Invierno 2026 · IX Festival Internacional de Piano (después) | — | festival: sus artistas van en cada acto (2 eventos) |
| Memphis Hustle vs Capitanes CDMX · Valley Suns vs Capitanes CDMX (después) · Coachella Valley Lakers vs Capitanes CDMX (después) · Rip City Remix vs Capitanes CDMX (después) · Stockton Kings vs Capitanes CDMX (después) · Oklahoma City Blue vs Capitanes CDMX (después) | — | partido de básquetbol (6 eventos) |
| La Novicia soñadora · LIBROTECA LA ÚLTIMA PELÍCULA DEL AÑO: EL ORIGEN DE LOS GUARDIANES EN FARO ARAGÓN | — | película (2 eventos) |
| LIBROTECA LA ÚLTIMA DEL AÑO EN FARO ARAGÓN | — | karaoke y piñata |
| Dos miradas en torno al Lago de Texcoco | — | conferencia |
| CIERRE DE ÓPTICAS Y PROYECTOS 2026 - AUDIOVISUALES EN FARO ARAGÓN | — | muestra de resultados de talleres |
| Navidad Espectacular | — | orquesta sin nombrar |
| Candlelight: Clásicos de Navidad | — | intérpretes sin anunciar |
| Intercambio de postales | — | actividad familiar |
| CIERRE DE ÓPTICAS Y PROYECTOS 2026 - DANZA Y PASARELA EN FARO ARAGÓN | — | muestra de cierre de talleres |
| Cultura sin barreras: Señas y muros que transforman | — | presentación de una antología colectiva sin nombres |
| DJ y Operador Sound System, 9º Aniversario | — | muestra del taller de DJ |
| Pasarela "Desarrollo de identidad de marca" | — | pasarela del taller de joyería |
| Los elementos | — | propuesta escénica sin nombres |
| Posada FIV Radio | — | posada comunitaria |
| Rave Run By Carrera Nocturna · Carrera San Silvestre (después) | — | carrera (2 eventos) |
| REVOLUCIÓN PASARELA EN FARO ARAGÓN | — | pasarela de diseño |
| CONCIERTO CIERRE DE ACTIVIDADES 2026 EN FARO ARAGÓN · Gala Sinfónica Coral (después) | — | intérpretes sin nombrar (2 eventos) |
| Libro Club Tlahtokan Presenta en el marco de la FILIJ 2026: Las Pulgas no vuelan, ¿O sí? (después) | — | lectura en voz alta de un libro ajeno |
| Esto sí es Despecho ¡Fin de año! (después) | — | cantantes nombradas solo por su nombre de pila |
| Teatro: Vuelo 908 (después) | — | teatro comunitario sin elenco nombrado |
| ABB FIA Formula E (después) | — | carrera de autos |
| AAA Lucha Libre World Wide (después) | — | función de lucha libre |
| La La Land in Concert (después) | — | película con orquesta sin nombrar |
| Candlelight: Mozart vs Beethoven (después) | — | cuarteto sin nombrar |
| Love The 90´s (después) | — | cartel sin anunciar |

## Cifras

| | Esta semana | Después | Total |
|---|---|---|---|
| Eventos revisados | 189 | 73 | 262 |
| Con propuestas nuevas | 82 | 53 | 135 |
| Solo con ficha existente | 1 | 0 | 1 |
| Sin artista | 106 | 20 | 126 |

En total hay 249 propuestas nuevas: 189 solistas, 59 grupos y 1 colectivo. Por disciplina: 116 de teatro, 102 de música, 21 de artes
visuales, 4 de danza, 2 de cine, 2 de otro, 1 de letras y 1 de circo. Ninguna propuesta lleva `obra`, así que las fichas salen con el
símbolo SN.

## Simulación

Corrí la simulación que pidió el gestor, de solo lectura y con la llave pública. Puse en el entorno de esa corrida la URL del proyecto y la
llave anónima; este árbol no tiene `.env`:

```
NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_ANON_KEY=<llave pública> \
  node scripts/instituciones/correr.mjs proponer privado/propuestas/ol536-cdmx --autor 9690e3b6-f389-4e89-a876-cdc9d29221b3 --simular --llave-publica
```

```
# Cargar propuestas · simulación (no se escribió nada) · 2026-12-14T16:08
- Propuestas: 249 (lugar 0 · artista 249 · evento 0)
## Artistas (OL-533: toda carga revisa sus artistas)
- Eventos con artista: 0 de 0
- Fichas existentes ligadas: 0 (escritas en el archivo 0 · por el cruce de nombres 0 · por el detector en título o descripción 0)
- Propuestas de artista nuevas: 249
- Eventos sin artista: 0
## Artistas
- Elena Somonte · artes_visuales · Escultora y ceramista · ok
  … (249 líneas «ok»)
- The Warning · musica · Banda de rock · ok
## Notas
- Con la llave pública: no se comprobó que --autor sea admin ni si esta fuente ya se cargó en la ciudad (lo comprueba la carga de verdad).
```

La simulación no dio errores. La única nota es la de la llave pública. Con esa llave también se leen los eventos publicados: la simulación
comprobó que los 135 ids de `eventos` existen, son visibles y son de la Ciudad de México. Si uno faltara o fuera de otra ciudad, habría
dado un error o una nota. La validación de la bandeja (`validarArtista`) aceptó las 249 propuestas. Sale «0 de 0» porque el archivo no trae
eventos nuevos: los 135 eventos van en los `eventos` de cada artista.

**Ningún nombre propuesto tiene ya ficha.** El cruce de `proponer.ts` (OL-440) compara solo con las fichas de la ciudad. Yo además comparé
con las 1 180 fichas de todas las ciudades y aparecieron cuatro parecidos, que son otras personas:

- «Damián Martínez», actor de *Infierno*, con «Pedro Damián Martínez», pianista de San Luis.
- «Gerardo González», de *Hoy No Me Puedo Levantar*, con «José Gerardo Méndez González Foster», de San Luis.
- «Camila», la banda, con «Camila Suárez», actriz.
- «Tania Libertad», la cantante, con «Tania Libertad Zapata Ramírez», de letras en San Luis.

También corrí el detector de OL-530 (`ligadasPorTexto`), compilado con esbuild en `node_modules/.cache/ol536/` (fuera de git), sobre los 262
eventos. Con las fichas de hoy encuentra **0**. Después lo corrí otra vez sumando las 249 propuestas como si ya fueran fichas. Encuentra 170
de mis 256 ligas, no contradice ninguna y añade una sola: Valentina Lisitsa en el marco del IX Festival Internacional de Piano. Esa liga
**no** debe hacerse, porque el marco solo anuncia que ella cierra el festival y su recital es un acto aparte.

Para el gestor, desde la carpeta principal con su `.env`: `node scripts/instituciones/correr.mjs proponer privado/propuestas/ol536-cdmx
--autor <id del admin> --simular` comprueba además que la fuente no se haya cargado antes.

## Verificación

Es una pieza de datos: no cambia código ni pantallas. Solo se suma esta bitácora, así que no corrí lint, tipos, pruebas ni capturas (por
costo, un cambio que solo toca documentos se revisa con su diff). La evidencia es la simulación de arriba, la cuenta 135 + 1 + 126 = 262 y
el cruce con todas las fichas.

## Por confirmar

1. **Directores de escena.** No propuse a quien dirige o escribe sin actuar: Jaime Matarredona, Cristian Magaloni, Diego del Río, Gabriela
   Ochoa, Pedro Kóminik, Juan Carlos Fisher, Nicola Beller Carbone, Mario Bugarini, Rina Rajlevsky, entre otros. Si el founder los quiere,
   son unas 20 fichas más.
2. **Compañía en lugar de elenco.** En MazTeatro, Ámbar Teatro, Cávea Teatro, Improvisto México, La Escuela de la Noche y Titiroles, el
   Foro Shakespeare y el Helénico nombran el elenco (de 3 a 6 personas cada una), pero propuse solo la compañía. Si se prefiere el elenco,
   esos nombres están en sus páginas.
3. **Elencos de otra temporada.** *Matilda*: la web da a Jaime Camil, Verónica Jaspeado, Ricardo Margaleff, María Elisa Gallegos, Gloria
   Aura y Gicela Sehedi, de la temporada de marzo de 2026. *Qué desastre de función*: Roberto Duarte, de 2025. *Las dos Cassandras*: Vicky
   Araico y Majo Pérez, de 2025 en otra sala. *Las crónicas del Diablo*: Elías Toscano hacía al Diablo en 2025. Los cuatro van sin artista
   hasta que alguien confirme el elenco.
4. **Lo que dice la web, no la fuente.** El elenco de *Infierno* y la liga de Rafael Perrín con *Esquizofrenia* salen de Fever, que vende
   los boletos de esta temporada. El de *Buena Vista Social Club* sale de Excélsior (13 de noviembre). *Hoy No Me Puedo Levantar* sale de
   Publimetro (19 de noviembre): nombra a los ocho del elenco original, pero no dice quién está en cada función. *El invencible verano de
   Liliana*: Cecilia Suárez es la protagonista; si hay más elenco, no apareció. *Navidad con The Beatles*: Morsa tocó en la edición de 2025
   en el mismo teatro, y para 2026 no hay confirmación oficial.
5. **La ópera.** Propuse al director concertador y a cinco solistas. No propuse a Belén Marín, que canta a Clara de 8 años, porque
   probablemente es menor de edad. Tampoco a la orquesta ni al coro, que la nota no nombra.
6. **Nombres de una palabra o poco comunes:** Camila, Analy, Mariazel, Morsa, Maná, Raymix, Clubz, Karla Paola, Regina Nina, Claudia
   Olivia, «Ana María-Viko Tapia», «Fernando BaCe» y «Gerardo D'Sales». Los escribí como los da la fuente. A «M'Balia» le puse su nombre
   artístico completo, «M'Balia Marichal». Cuando sean fichas, el detector podría ligar los nombres de una palabra a eventos de otra
   persona.
7. **Nombres comunes:** César Sánchez (autor de *Contemporal*), Gerardo González, Damián Martínez, Jesús Silva, Andrea Ruiz, Roberto Sosa,
   Christopher Martínez y Alejandro Morales. Pueden repetirse con otras personas.
8. **Origen sin verificar.** No puse ciudad de origen a Yeni Mao, Raymix, NSQK, Strangehuman, Kaia Lana, Paula Mattheus, Wilson Liu, Ana
   Cirré, Roberto Jordan ni a la mayoría de las actrices y actores. Tampoco a Ely Guerra, que creo nació en San Luis Potosí, aunque no lo
   confirmé. Varias ciudades son solo el país o la región: «Austria» (Nina Hoechtl), «Guatemala» (Ricardo Arjona), «Perú» (Tania Libertad),
   «Colombia» (Santiago Cruz), «Puerto Rico» (Maelo Ruiz y Willie González), «Reino Unido» (Freya Skye y Matt Dunkley), «Escocia, Reino
   Unido» (Hellripper) y «Estado de México» (Fiestas de México). Improvisto nació en Venezuela, pero la compañía que se presenta es
   Improvisto México y la dejé en la Ciudad de México.
9. **Grupos dudosos.** «Pintando Arcoíris» aparece en el texto de *Se vende una mula* junto al título, y lo leí como el nombre del grupo de
   teatro comunitario. Si no lo es, se rechaza y el evento queda sin artista. «Cinema Concert Orchestra» puede ser una orquesta formada solo
   para la gira. «Ficcionando» es un pódcast de cine en vivo y va como grupo de disciplina «otro». «Milk Love» es un dúo de actrices
   tailandesas y va como una sola ficha. «Orquesta del Teatro de Bellas Artes» es el nombre oficial; la fuente dice «Orquesta del Palacio de
   Bellas Artes».
10. **Sin artista, pero discutibles.** *En el taller del filósofo* (Georges Didi-Huberman es filósofo, aunque la muestra enseña sus montajes);
    *Fauno* (la fuente dice «teatro del cuerpo de Carlos Corres», que puede ser el autor o el intérprete); *Esto sí es Despecho* (Myriam,
    Natalia, Aranza y Sheyla: probablemente cantantes de La Academia, pero solo con nombre de pila); los cierres de taller del FARO Aragón,
    que nombran a talleristas y a una intérprete (Ruth Lara Mejía).
11. **Valentina Lisitsa en el marco del festival de piano.** Si el guion de OL-530 corre sobre la Ciudad de México, la ligará al marco (el
    detector la encuentra en la descripción). Hay que quitar esa liga: su recital es otro evento.
