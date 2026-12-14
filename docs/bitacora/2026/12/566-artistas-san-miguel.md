# 566 · OL-534 · Artistas de los eventos de San Miguel de Allende

**Fecha:** 2026-12-13 (domingo). **Rama:** `artistas-san-miguel` (desde `origin/main` `df3e027f`). **Quién:** operador del gestor de cambios
(Claude Opus 5.5, árbol de trabajo aislado, sin agentes ni council). **Estado:** pieza de datos, sin código ni migración. Nada se escribió
en producción. Los tres archivos quedan listos para que el gestor los simule y los cargue. No hubo llamadas a la API de Anthropic (regla
OL-529): todo se decidió leyendo.

Lo pedido (founder): el 12 de diciembre, «Siempre se revisan artistas y se crean sus fichas»; el 13, «Sí, encarga San Miguel y Oaxaca».
Es lo mismo que la 565 hizo con San Luis Potosí y en el mismo formato.

## Método

1. **Lectura, solo con la llave pública.** Leí la API REST de Supabase con la llave anónima que publica la web, la misma de cualquier
   visitante: los eventos visibles de San Miguel de Allende sin borrador ni cancelados y con `termina` desde hoy, con su lugar y sus
   `eventos_artistas`, y las 1 117 fichas de artista visibles de todas las ciudades. **Hay 53 eventos próximos y 48 no tienen artista.** El
   gestor contó 41 de 45 el 12 de diciembre; la diferencia viene de contar también los marcos de festival y sus actos (cada función de Pro
   Musica, Playreaders, Operísima y la serie de Jeffry Steele es un acto con su marco). Ya tenían artista los dos actos de Evren Ozel y el
   Mesías (el marco y sus dos funciones, con Chorale San Miguel).
2. **Cada evento:** leí su título, descripción, lugar y enlace. Cuando el texto no alcanzaba, abrí la página de la fuente (San Miguel Live,
   Visit San Miguel, Chorale San Miguel, Mexico News Daily, Arema) y busqué en la web.
3. **Fichas existentes:** busqué cada nombre, sin acentos y por partes, en las fichas de todas las ciudades. San Miguel tiene 4 fichas
   (Evren Ozel, Chorale San Miguel, Filippo Giusti y Mar Vilaseca). Ninguno de los nombres nuevos tiene ficha en otra ciudad ni se parece a
   una.
4. **Criterios** (los de la 565, más tres de esta ciudad):
   - Se propone a quien se presenta: solistas, grupos, directores de orquesta, solistas invitados y talleristas. No se propone a quien
     organiza, cura, modera o recibe: la curaduría de Friedeberg (Michel Blancsubé), la moderadora del cineclub (Amy Cotler), Pro Musica,
     San Miguel Live ni Chorale San Miguel cuando solo recibe a otro coro.
   - Un grupo con nombre lleva una sola ficha. No se proponen sus integrantes, que vienen nombrados en la descripción: The Mid-Century
     Moderns, IKI Ensamble y The Father and Son Project.
   - Un homenaje no liga a la ficha homenajeada: Linda Ronstadt, Pablo Milanés y Silvio Rodríguez no se proponen.
   - **Marcos de varias funciones de los mismos artistas:** Pro Musica, Playreaders, Operísima y la «Ofrenda musical» son `festival` con
     actos. El artista se liga al marco y a cada acto, como ya estaba el Mesías con Chorale San Miguel. Solo el FOSMA, un festival de
     varios organistas, va sin artista porque sus artistas van en cada acto.
   - Sin imagen: ninguna propuesta lleva `obra` y las fichas salen con el símbolo SN. La ciudad de cada propuesta es la de la carga (San
     Miguel de Allende), porque `proponer.ts` no lleva ciudad por artista; si se sabe de dónde viene, lo dice el detalle. La `url` es la
     ficha de la persona en San Miguel Live cuando existe; si no, la página del evento. No hay redes: no encontré cuentas propias seguras.
     Los archivos no tienen correos ni teléfonos.

## Archivos (fuera de git)

En la carpeta privada de la carpeta principal, `privado/propuestas/ol534-san-miguel/`:

- `propuestas.json`: **37 artistas nuevos** en la forma de `proponer.ts` (`ciudad: san-miguel-de-allende`, sin `eventos[]` nuevos). Cada
  artista trae `eventos: [ids]` de los eventos ya publicados donde se presenta: 60 ligas que cubren **44 eventos**.
- `ligas-existentes.json`: **1 liga** a una ficha que ya existe, Evren Ozel con el marco «Pro Musica: Evren Ozel, piano», cuyos dos actos ya
  estaban ligados.
- `sin-artista.json`: **3 eventos** con su motivo.

44 + 1 + 3 = 48: cada evento sin artista queda en una de las tres listas, y ninguno de más.

## Evento → artistas

| Evento | Artistas | Cómo |
|---|---|---|
| Líneas de fuga / Privacidad y elegancia / Hilaridad y melancolía (3 sedes) | Pedro Friedeberg | propuesta nueva (3 eventos); el curador no se presenta |
| Armisticio Violeta, de Mario Oliva | Mario Oliva | propuesta nueva |
| Festival de Órgano 2026 (FOSMA), marco | — | sin artista: festival, sus artistas van en cada acto |
| Concierto de órgano: David Soteno (acto del FOSMA) | David Soteno | propuesta nueva |
| The Mid-Century Moderns | The Mid-Century Moderns | propuesta nueva (los 5 integrantes, no) |
| Quinto aniversario de San Miguel Live, con Goldstone | Goldstone | propuesta nueva (San Miguel Live organiza) |
| David Mendoza: Christmas Concert | David Mendoza | propuesta nueva (acompañantes, ver «por confirmar») |
| El Cascanueces: una Navidad mágica | Lorena Patricia Román | propuesta nueva (dirige; ver «por confirmar») |
| Análisis de cine: Punch-Drunk Love | — | sin artista: película (análisis de cine) |
| Recital de piano de Daniela Yareni Hernández | Daniela Yareni Hernández | propuesta nueva |
| San Miguel Playreaders: lectura de diciembre (marco y 3 funciones) | San Miguel Playreaders | propuesta nueva (4 eventos) |
| The Heatwave Continues: una noche de Linda Ronstadt | Karen Libby | propuesta nueva (Linda Ronstadt es homenaje; la banda, no) |
| Christmas Concert de Operísima México (marco y 2 funciones) | Operísima México · Rogelio Riojas-Nolasco | propuestas nuevas (3 eventos cada una) |
| IKI Ensamble: concierto de Navidad | IKI Ensamble | propuesta nueva (las 4 integrantes, no) |
| Recital de guitarra de Fernando de Rocío | Fernando de Rocío | propuesta nueva |
| Posada tradicional navideña de la Biblioteca | Isaac Nicolás González Delgado («Sharky») | propuesta nueva (los alumnos de guitarra, no) |
| Expo Arte: clases de pintura, cerámica e ilustración | — | sin artista: exposición de alumnos de las clases, sin nombres |
| Concierto navideño: Jesús Espinosa Jazz Quartet | Jesús Espinosa Jazz Quartet | propuesta nueva |
| Taller de escultura con Juan Luis Potosí | Juan Luis Potosí | propuesta nueva (tallerista) |
| Concierto navideño del coro de la Biblioteca | Coro de la Biblioteca Pública de San Miguel de Allende | propuesta nueva |
| Nuestras Raíces, con León de Marco | León de Marco | propuesta nueva |
| Tributo a Pablo Milanés y Silvio Rodríguez | The Father and Son Project | propuesta nueva (homenaje) |
| Pilaseca Sinfónico: concierto a beneficio | Pilaseca Sinfónico | propuesta nueva (ver «por confirmar») |
| Pro Musica: Evren Ozel, piano (marco) | Evren Ozel | ficha existente (detector, título) |
| Taller de máscara con Christopher Shaw | Christopher Shaw | propuesta nueva (tallerista) |
| Ofrenda musical por la paz, con Jeffry Steele (marco y 3 recitales) | Jeffry Steele | propuesta nueva (4 eventos) |
| Pro Musica: Thomas Mesa e Ilya Yakushev (marco y 2 conciertos) | Thomas Mesa · Ilya Yakushev | propuestas nuevas (3 eventos cada una) |
| Pro Musica: Stefan Milenkovich y Marta Aznavoorian (marco y 2 conciertos) | Stefan Milenkovich · Marta Aznavoorian | propuestas nuevas (3 eventos cada una) |
| Broadway Runs in the Family | Alan Jacobson · Melissa Jacobson · Elli Jacobson · Karen Libby | propuestas nuevas (Karen Libby al piano, la misma propuesta del Heatwave) |
| Pro Musica: Cuarteto Callisto (marco y 2 conciertos) | Cuarteto Callisto | propuesta nueva (3 eventos) |
| Orquesta Sinfónica de San Miguel de Allende: temporada 2027 | Orquesta Sinfónica de San Miguel de Allende · Francisco Balboa Luna · Emanuel Quistián · Angélica Díaz · Víctor Hugo Ramos Fonseca | propuestas nuevas (la orquesta, el director invitado y los tres solistas) |
| The Vanderbilt Melodores | The Vanderbilt Melodores | propuesta nueva (Chorale San Miguel solo los recibe; ver «por confirmar») |

En suma: **37 propuestas de artista nuevas** que ligan **44 eventos** al aceptarse (60 ligas), **1 liga a una ficha existente** y **3
eventos sin artista** con su motivo.

## Comprobación sin base

La llave de servicio no está en este árbol y no toqué ningún `.env`. Armé con esbuild, en `node_modules/.cache/ol534/` (fuera de git), un
guion que llama a `armarPropuestas` de `proponer.ts` (el mismo armado, sin base) con las 1 117 fichas visibles de hoy. Después pasa cada
propuesta por `validarArtista(entradaDeArtista(…))`, como hace `comprobar`, y corre el detector de OL-530 (`ligadasPorTexto`) sobre los 48
eventos:

```
filas: 37 · tipos: artista
errores: ninguno
notas: ninguna
## Artistas (OL-533: toda carga revisa sus artistas)
- Eventos con artista: 0 de 0
- Fichas existentes ligadas: 0 (escritas en el archivo 0 · por el cruce de nombres 0 · por el detector en título o descripción 0)
- Propuestas de artista nuevas: 37
- Eventos sin artista: 0
validarArtista:  todas válidas
ligas a eventos publicados en las propuestas: 60
detector: 9c9a6310-… Pro Musica: Evren Ozel, piano => Evren Ozel (nombrado, titulo)
detector: 1c713257-… The Vanderbilt Melodores => Chorale San Miguel (nombrado, descripcion)
```

Sale «0 de 0» porque el archivo no trae eventos nuevos: los 44 van en `eventos` de cada artista. Ningún nombre cruza con una ficha existente
ni se parece a dos. El detector encuentra la liga de `ligas-existentes.json` y una más que **no** debe hacerse: Chorale San Miguel en The
Vanderbilt Melodores, porque solo los recibe (lo confirma su página de eventos).

Para el gestor, desde la carpeta principal con su `.env`: `node scripts/instituciones/correr.mjs proponer
privado/propuestas/ol534-san-miguel --autor <id del admin> --simular`. Esa corrida comprueba los 44 ids de `eventos` contra la base y la
ciudad. La liga de Evren Ozel no tiene propuesta en la bandeja: va con el guion de OL-530 o con «Ligar» en «Eventos sin artista».

## Verificación

Pieza de datos: no cambia código ni pantallas. Solo se suma esta bitácora, así que no corrí lint, tipos, pruebas ni capturas (regla de
pruebas por costo: un cambio solo de documentos se revisa con su diff). La evidencia es la comprobación de arriba.

## Por confirmar

1. **Ciudad de quien viene de gira.** Pedro Friedeberg (Ciudad de México), Evren Ozel ya estaba en San Miguel, Thomas Mesa, Ilya Yakushev,
   Stefan Milenkovich, Marta Aznavoorian, el Cuarteto Callisto (Cleveland) y The Vanderbilt Melodores (Nashville) quedan como de San Miguel
   de Allende, porque así las arma `proponer.ts`. El detalle dice de dónde son cuando se sabe. Lo decide el gestor en la bandeja.
2. **Chorale San Miguel en The Vanderbilt Melodores.** El detector la liga por la descripción, pero solo recibe al grupo. Si el guion de
   OL-530 corre sobre San Miguel, hay que quitar esa liga.
3. **Lorena Patricia Román** dirige «El Cascanueces». No se nombra compañía ni bailarines, así que la propuse como directora de danza.
   Si no se presenta, se rechaza y el evento queda sin artista («compañía sin nombrar»).
4. **Pilaseca Sinfónico.** La descripción dice que da el concierto, pero no encontré qué es: género, origen e integrantes. Va con un detalle
   genérico («Agrupación musical»). Puede ser una banda llamada Pilaseca en formato sinfónico, y entonces el nombre de la ficha sería «Pilaseca».
5. **Acompañantes sin ficha.** No se proponen, conforme al criterio de proponer a quien encabeza:
   - con David Mendoza: Arturo Mendoza, Patricia Mendoza, Carlos Vargas, Sergio Carrillo y la invitada Monzerrat (Carlos Vargas y Sergio
     Carrillo Silva tienen perfil en San Miguel Live);
   - con Karen Libby en el Heatwave: Tim Burns, Paul Segal, Vance McLean, Bill Belasco y Nick Schafer.

   Si el founder quiere también a los acompañantes, son unas 10 fichas más.
6. **Elli o Eli Jacobson.** San Miguel Live escribe «Elli»; nuestra descripción dice «Eli». La propuesta va como «Elli Jacobson». Habría que
   corregir la descripción del evento si se confirma.
7. **Juan Luis Potosí.** En San Miguel hay obra a la venta de un «Luis Potosí» (pintura y cerámica). Puede ser la misma persona; la
   propuesta va con el nombre del evento.
8. **Coro de la Biblioteca Pública.** Es el coro infantil y juvenil de la institución, sin nombre propio. Entra como grupo, como el «Coro de
   la EEIM Julián Carrillo» de San Luis. Si se prefiere, se rechaza y va sin artista.
9. **Marcos de festival ligados.** A diferencia de Fotovisión en la 565, aquí los marcos de varias funciones de los mismos artistas se ligan
   a ellos, siguiendo el precedente del Mesías en producción. Si el gestor prefiere el marco sin artista, basta con quitar esos ids de
   `eventos`: 6 marcos (Playreaders, Operísima, Ofrenda, Mesa y Yakushev, Milenkovich y Aznavoorian, Callisto) y la liga de Evren Ozel.
