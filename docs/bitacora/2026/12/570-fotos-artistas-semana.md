# 570 · OL-537 · Fotos y portadas de los artistas con eventos esta semana

**Fecha:** 2026-12-14 (lunes). **Rama:** `fotos-artistas-semana` (desde `main` `df3e027f`). **Quién:** operador del gestor de cambios
(Claude Opus 5.5, árbol de trabajo aislado, sin agentes, sin council). **Estado:** pieza de **datos**, sin código de la app ni migración.
Nada se escribió en producción: el cargador está listo y solo se corrió con `--simular`. Sin llamadas a la API de Anthropic (regla OL-529).

Lo pedido (founder, 14 de diciembre): «Sí, sigue», a «Fotos y portadas sin la API de pago: encargar a un agente los 65 artistas de esta
semana, San Luis primero, leyendo Instagram desde tu Chrome como en la rutina de redes.» Hoy se lanza la sección Artistas (OL-528), que
abre con «Con eventos esta semana»; de 72 artistas en esa lista solo 7 tenían foto. Regla vigente: toda ficha de artista lleva foto y
portada 3:2.

## Lo que no se pudo: Instagram

El único Chrome conectado a Claude in Chrome **no era el de esta Mac**: en esta Mac Chrome no estaba abierto y una descarga de prueba no
llegó a `~/Downloads`. Cerré mi pestaña en ese navegador sin tocar nada más. Abrí Chrome en esta Mac, pero su extensión no se conectó en
más de un minuto, y nadie estaba frente a la computadora para aprobar que yo mirara la pantalla; lo volví a cerrar. Sin Instagram, la
pieza se hizo con las otras fuentes válidas del encargo: notas de prensa de los recintos, sitios oficiales y Wikimedia Commons. Por eso el
rendimiento es bajo y **ninguna ficha recibe Instagram**. Para la segunda vuelta hace falta que el founder abra Chrome en esta Mac con la
extensión conectada.

## Método

1. Por artista, su fuente: las notas de la Secretaría de Cultura de San Luis (cada nota trae una foto de la exposición o del grupo), las
   páginas de los eventos (San Miguel Live, Eskenda, la Biblioteca Pública), Zeta Tijuana, Discover SMA, Archived Dreams, Suntup Editions y
   Wikimedia Commons (con autor y licencia). Nunca el catálogo CAPO. El buscador web sirvió para encontrar las notas y para las
   descripciones.
2. Identidad confirmada por la propia fuente: la nota nombra al artista y la exposición o el evento de su ficha. Lo que no cuadraba fue a
   `dudosas.json`.
3. Se descartaron los carteles con texto (casi todas las imágenes de los eventos de San Miguel y Oaxaca) y toda imagen de un coro o
   semillero de niñas, niños o jóvenes.
4. Recorte con PIL (`python3 -E`): foto cuadrada centrada en la cara o el grupo (≤ 1080 px), portada 3:2 (≤ 1500 px) con la obra o la
   persona en escena, lo importante arriba o al centro. Cada imagen bajada se miró en una hoja de candidatos antes de elegir; las bajadas
   llevan nombres nuevos y se comprobó que cada archivo fuera imagen (Wikimedia devolvió «429» varias veces y esos archivos se repitieron).
5. Descripciones de 1 o 2 frases, en tercera persona, sin promoción, sacadas de la misma nota o perfil.

Todo vive fuera de git, en `privado/propuestas/ol537-fotos-artistas/`: `fichas.json` (las 65 de prioridad 1, cada una con su nota),
`fotos/` (19 archivos), `hojas/` (una hoja por ciudad), `dudosas.json`, `recortes.json` (cómo se recortó cada una), `cargar.mjs`,
`crudas/` (lo bajado, con la dirección de cada imagen junto a ella) y `herramientas/`.

## Cifras (prioridad 1)

| Ciudad | Artistas | Con foto | Con portada | Con descripción | Con Instagram | Dudosas | Sin nada |
|---|---|---|---|---|---|---|---|
| San Luis Potosí | 26 | 3 | 7 | 13 | 0 | 2 | 12 |
| San Miguel de Allende | 15 | 2 | 2 | 3 | 0 | 1 | 12 |
| Oaxaca | 24 | 2 | 3 | 4 | 0 | 0 | 20 |
| **Total** | **65** | **7** | **12** | **20** | **0** | **3** | **44** |

«Sin nada» cuenta a quien no recibe ni imagen ni descripción. Las **prioridades 2 y 3 (30 artistas: 7 de San Luis, 22 de San Miguel y 1
de Oaxaca) quedaron fuera**: sin Instagram no había por dónde empezar con gente de gira o de concierto (sus páginas son carteles).

**Con imagen.** San Luis: Franco Méndez Calvillo (foto), Grupo Guachichila (foto y portada), Manolo Palomares (foto), y portada de la obra
expuesta para Grupo Abbaco, Mari Carmen Hernández, Gerardo Pontiérr, Juan Genaro Ruiz Castellanos, Azucena Germán y Jaime Galán. San Miguel:
Pedro Friedeberg (foto y portada), Rogelio Riojas-Nolasco (foto) y Operísima México (portada). Oaxaca: Carlomagno Pedro Martínez (foto y
portada), Magali Lara (portada), Remigio Mestas Revilla (portada) y Taller Martín Pescador (foto de Juan Pascoe en su prensa).

**Solo descripción.** Academia Meine Musik, Ana Neumann, Javier Hinojosa, Luis Gabriel Salazar Soto y Semillero Creativo de Soledad.

**Sin nada, y por qué.**
- Los siete de la colectiva LXS COLOCAOS (Arantxa Zoé Hernández Díaz, Flora Moreno, Jesús Orlando Acosta Govea, Marín Jonathan Juárez,
  Paulina Lucciotto, Samantha Méndez Díaz, Sayuri Alvarez Tapia): jóvenes sin rastro en la web; la nota del MUNI dice que hay
  participantes desde los 14 años. Solo se pueden confirmar por Instagram.
- Abner Rivera, Taller Ambulante de Fotografía, Cuarteto Calesero y Jorge Peña: ninguna página con foto que los identifique.
- Cristina Neumann (murió en 2011; ya tenía portada): la nota de su exposición no trae su retrato.
- San Miguel: David Mendoza, Goldstone, IKI Ensamble, Karen Libby y Lorena Patricia Román (solo carteles con texto); Daniela Yareni
  Hernández, Fernando de Rocío, Isaac Nicolás González Delgado y San Miguel Playreaders (la Biblioteca no publica imagen); Jesús Espinosa
  Jazz Quartet (nada); Mario Oliva (un collage con cada pieza a menos de 350 px).
- Oaxaca: Camerata Oaxaca, Orquesta Sinfónica de Oaxaca, Sara María Terrazas, Yolanda Sánchez y Alejandro Vera (solo carteles); los cinco
  del «Miércoles es concierto» (su retrato solo sale dentro del cartel, a menos de 300 px); Daniel Cruz, Edgar Gutiérrez, Cecilia Fernández,
  Suriel Llamas y Adriana Sabino (solo nombrados); Rodrigo Petate, Pierre-Arnaud Le Guérinel y Ofelia Pineda (el buscador no los
  encuentra); Coro de la Fundación Alfredo Harp Helú y Coro de La Salle (coros de niñas, niños o jóvenes: sin imágenes).

**Dudosas** (`dudosas.json`, con candidatos): Javier Hinojosa, foto (dos retratos con su nombre en el FINI 2021 de la UAEH no parecen la
misma persona); Juan Luis Potosí, portada (los bustos de la imagen de su taller pueden ser de alumnos); Ana Neumann, foto (sale en la foto
del grupo que dirige, pero no se sabe cuál es).

## Hojas de contactos (abiertas y revisadas)

- **San Luis Potosí** (9 fichas con imagen). Franco Méndez Calvillo: retrato claro, de frente, frente a su pintura (788 px). Manolo
  Palomares: retrato de cara, nítido pero chico (507 px, **borrosa**). Grupo Guachichila: el grupo de pie en el patio de la Casa Museo
  Othón; la foto cuadrada corta las orillas (519 px, **borrosa**) y la portada lo muestra entero (778 px). Portadas de obra: Gerardo Pontiérr
  (pueblo armado con LEGO), Grupo Abbaco (pintura de rostros en negro y amarillo), Juan Genaro Ruiz Castellanos (locomotora de hierro),
  Mari Carmen Hernández (rostro con labios rojos), Jaime Galán (acuarela de un lobo y una cara; se quitó la orla de cempasúchil) y Azucena
  Germán (pieza vegetal sobre negro, recortada para dejar fuera el poema de Emily Dickinson que traía la imagen; queda a la izquierda). Las
  portadas de San Luis vienen de notas de prensa de 921 px: quedan entre **691 y 778 px**, legibles pero de baja resolución.
- **San Miguel de Allende** (3). Pedro Friedeberg: sentado con sombrero en una inauguración (691 px) y su silla-mano de caoba (1500 px).
  Rogelio Riojas-Nolasco: de pie junto al piano (288 px, **borrosa**). Operísima México: el elenco en traje de gala (432 px, **borrosa**).
- **Oaxaca** (4). Carlomagno Pedro Martínez: trabajando el barro (1075 px; la foto es de hace años) y «Abuelo con diablos» en barro negro
  sobre rojo (1500 px). Magali Lara: dos obras en papel colgadas en el MUAC (1500 px; se dejó fuera la cédula). Remigio Mestas: un huipil
  teñido con hoja de guayaba (1200 px). Taller Martín Pescador: Juan Pascoe en su prensa, en blanco y negro (580 px, **borrosa**).

Ninguna muestra niñas o niños ni lleva texto encima. Créditos: los de Commons llevan autor y licencia; los demás, el medio o recinto. El
crédito de la portada se guarda en `portada_credito` (autor y dirección, máximo 160); la foto no tiene columna de crédito.

## El cargador

`cargar.mjs <carpeta> [--simular]`, sobre el modelo de `fichas-agenda.mjs` (mismo ADMIN, llaves del `.env` de la carpeta principal sin
imprimirlas, bucket `fotos`). Sube `foto` a `artistas/<ADMIN>/importadas/<slug>-foto-2026-12-14.jpg` y `portada` a
`…-portada-2026-12-14.jpg`. **Solo llena lo vacío**: `foto`, `portada` con `portada_credito`, `descripcion`, y añade Instagram a `redes` solo
si no hay ya uno, con la forma que usa la app (`{ red: "instagram", url: "https://www.instagram.com/<usuario>/" }`, `src/lib/enlaces.ts`;
lee también la forma vieja de objeto). Antes de escribir comprueba que cada archivo exista y sea JPEG, y guarda las filas en
`backups/datos/2026-12-14-ol537-artistas.json`. Con `--simular` lee con la llave pública y solo informa.

Simulación (14 de diciembre, llave pública; también queda en `cargar-simulado-*.md` de la carpeta):

```
# OL-537 · fotos y portadas de artistas · SIMULACIÓN con la llave pública (no se escribe nada)
- Fichas en el archivo: 65 · encontradas en la base: 65 (con la llave pública solo se ven las visibles)
+ Academia Meine Musik · descripcion
+ Ana Neumann · descripcion
+ Azucena Germán · portada, descripcion
+ Franco Méndez Calvillo · foto
+ Gerardo Pontiérr · portada, descripcion
+ Grupo Abbaco · portada, descripcion
+ Grupo Guachichila · foto, portada, descripcion
+ Jaime Galán · portada, descripcion
+ Javier Hinojosa · descripcion
+ Juan Genaro Ruiz Castellanos · portada, descripcion
+ Luis Gabriel Salazar Soto · descripcion
+ Manolo Palomares · foto, descripcion
+ Mari Carmen Hernández · portada, descripcion
+ Semillero Creativo de Soledad · descripcion
+ Operísima México · portada, descripcion
+ Pedro Friedeberg · foto, portada, descripcion
+ Rogelio Riojas-Nolasco · foto, descripcion
+ Carlomagno Pedro Martínez · foto, portada, descripcion
+ Magali Lara · portada, descripcion
+ Remigio Mestas Revilla · portada, descripcion
+ Taller Martín Pescador · foto, descripcion
## Resumen: 21 fichas cambiarían · foto 7 · portada 12 · descripción 20 · instagram 0 · sin nada que llenar 44
simulado: nada escrito
```

Para el gestor, con el «sí» del founder, desde la carpeta principal:
`node privado/propuestas/ol537-fotos-artistas/cargar.mjs privado/propuestas/ol537-fotos-artistas` (sin `--simular` escribe con la llave de
servicio).

## Verificación

`node cargar.mjs <carpeta> --simular` sin errores (arriba). `fichas.json` y `dudosas.json` válidos; los 19 archivos que nombra
`fichas.json` existen y son JPEG. Las tres hojas de contactos se abrieron y se describen arriba. Ningún archivo trae correos ni teléfonos.
Sin cambios de código: no aplican lint, typecheck ni pruebas. Sin capturas en el repo (las fotos son de terceros).

## Por confirmar

1. **Segunda vuelta con Instagram** cuando Chrome de esta Mac esté abierto con la extensión: los 44 sin nada, las fotos que faltan a
   quienes solo tienen portada (Abbaco, Mari Carmen Hernández, Pontiérr, Ruiz Castellanos, Germán, Galán, Lara, Mestas) y las prioridades 2
   y 3.
2. **Las borrosas** (Guachichila foto, Palomares, Riojas-Nolasco, Operísima, Taller Martín Pescador): el founder decide si se cargan o se
   esperan a Instagram. El cargador no las distingue: si se prefieren fuera, quitar su `foto` o `portada` de `fichas.json`.
3. **Taller Martín Pescador** lleva de foto el retrato de Juan Pascoe, su impresor. Si la ficha del taller no debe llevar una persona,
   quitarla.
4. **Luis Gabriel Salazar Soto** y la ficha «Gabriel Salazar» (bitácora 565): la descripción vale para el director de Coral del Potosí;
   falta saber si son la misma persona.
5. **Pedro Friedeberg y Magali Lara** son de fuera (Ciudad de México y Cuernavaca); sus descripciones lo dicen. La ciudad de la ficha no se
   tocó.
