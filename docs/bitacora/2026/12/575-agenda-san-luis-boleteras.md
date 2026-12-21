# 575 · OL-540 · Salud del proyecto y agenda de San Luis Potosí con boleteras y agregadores

**Fecha:** 2026-12-21 (lunes). **Rama:** `registro-gestor-79` (solo documentos). **Quién:** gestor de cambios (Claude Fable 5.2, sin agentes, sin
council). **Estado:** pieza de **datos** y de registro, sin código de la app ni migración. Sin API de pago (regla OL-529).

Lo pedido (founder, 21 de diciembre): «Revisa estado de salud del proyecto, revisa si hay nuevos eventos y agrpegalos (recuerda mi petición
de agregar mas fuentes como bands in town y otras que sean accesibles) Actualiza San Luis Potosí solamente.»

## Salud del proyecto

- **Repositorio:** `main` igual a `origin/main` (`9826b7a0`), sin PR abiertos, las últimas 6 corridas de CI de `main` en verde.
- **Producción:** Inicio, Agenda, Lugares y Artistas responden 200.
- **En local:** `npm run lint` sin errores (2 avisos), `npm run typecheck` bien, `npm test` 338 archivos y 5 379 pruebas pasan. No se
  corrieron `inventario` ni `medir`.
- **Dependencias:** `npm audit --omit=dev` da 3 avisos moderados (semver, por satori y sharp); tienen `npm audit fix`. Sin tocar.
- **Sin unir desde hace semanas:** las ramas `instagram-solo-san-luis` y `actualizar-next-seguridad`, con sus árboles de trabajo.
- **Base:** 0 propuestas pendientes; sin reportes; 0 perfiles nuevos en 7 días; la última carga de eventos era del 7 de diciembre.
- **Instagram:** publica. El 18 de diciembre falló por «permiso» la tarjeta de artista de Yanel Villarreal (el mismo error del 17 y 18 de
  noviembre). El latido armó del 21 al 27 de diciembre 18 casillas de otras ciudades (Ciudad de México 7, Oaxaca 6, San Miguel de Allende 5),
  contra «solo San Luis»: se quitaron las 18 con la función de la app (`instagram_semana_quitar`), con respaldo previo en
  `backups/datos/2026-12-21-instagram-otras-ciudades-21-27-antes.json`; después, 0 casillas programadas de otras ciudades y San Luis conserva
  sus 4. El miércoles 23 el latido armará la semana del 28 de diciembre al 3 de enero para todas las ciudades: habrá que repetirlo, porque
  la pieza `instagram-solo-san-luis` sigue sin unir. Dentro de la semana
  de San Luis, el miércoles 23 a las 7:00 pm está programado un lugar de San Miguel de Allende (Foro El Obraje): posible defecto del
  selector, sin tocar.
- **Destacados de artistas de San Luis:** los 8 vencían el lunes 21 a las 10:21. Falta la lista nueva.

## La agenda de San Luis

Antes de la carga: 22 eventos próximos visibles (19 con cartel), solo 2 eventos sueltos en lo que quedaba de diciembre y nada hasta el 24
de enero fuera de exposiciones.

**Fuentes de siempre, sin novedad:** la Agenda Cultural de la Secretaría no tiene aún PDF de enero de 2027; UASLP, Alianza Francesa, El
Rinoceronte Enamorado, Museo Francisco Cossío e IMSS, sin nada nuevo. De las fichas de evento de la Secretaría salieron 4 actividades del
Museo del Ferrocarril.

**Fuentes nuevas** (quedan descritas en `docs/ops/AGENDAS_CULTURALES.md`, sección «Boleteras y agregadores de conciertos»): Ticketmania,
Arema, Superboletos, Fever, Eventbrite, Bandsintown, Songkick, The Hype SLP y boletohub. Sin nada útil: Ticketmaster, Wegow, eticket,
Boletia y Passline.

**Cargado** (`proponer` y `aceptar-corrida`, simulados antes; corrida `6df6fe2d`): 31 eventos y 20 fichas de artista, 51 de 51 aceptadas.

- 26 eventos con cartel; 5 sin cartel (los que solo anuncia el artista en Bandsintown o Songkick), con costo «Por confirmar».
- 21 eventos con artista (2 fichas que ya existían, Carlos Cuevas y NSQK); 10 sin artista: 6 conciertos Candlelight (cuarteto sin nombrar),
  2 talleres sin tallerista nombrado, la bienal Tipos Latinos (colectiva de 12 países) y una reinauguración de exposición histórica.
- De enero a octubre de 2027: 12 en enero, 9 en febrero, 6 en marzo, 4 en abril, 1 en mayo, 2 en junio y 1 en octubre (contando lo que ya
  estaba).
- Después de la carga: 54 eventos próximos visibles (46 con cartel); 1 448 fichas de artista (eran 1 428).

**Tres arreglos a mano tras cargar**, con respaldo en `backups/datos/`:

1. La ciudad de 19 artistas de gira (el cargador les puso San Luis Potosí): corregida en las propuestas antes de aceptarlas.
2. La exposición «Expresiones vulnerables» nació sin cartel, sin texto y sin artista: se le copió el cartel de su inauguración, se ligó a
   Marcelo Serrano Narváez, se le puso texto y el boleto del museo ($40).
3. Su inauguración se tituló «Inauguración: Expresiones vulnerables, de Marcelo Serrano Narváez», como las que crea la app.

**Dos cruces de nombre que el cargador resolvió mal y se corrigieron en la simulación:** «Manuel Medrano» (el cantautor colombiano) lo
ligaba a la ficha del trío potosino Bolero Soul; «NSQK» no lo encontraba por estar en otra ciudad (se ligó por `id`).

## Evidencia

- Simulación y carga: informes en `privado/investigaciones/agenda-2026-12-21/san-luis-potosi/` (fuera de git).
- 9 capturas a 390×844 de producción, abiertas y revisadas, en la misma carpeta (`capturas/`): la Agenda de San Luis muestra los eventos
  nuevos con su cartel, hora, costo y sitio; la ficha de Cuarteto de Nos, con cartel, costo, mapa del Teatro de la Ciudad y su artista; la
  ficha de la exposición, con su cartel, «Hasta mar 27 abr» y «$40»; Candlelight de Disney con sus dos funciones; Ed Maverick sin cartel con
  el símbolo SN y «Por confirmar»; la ficha de artista de Cuarteto de Nos con «Montevideo, Uruguay» y su próxima fecha.
- No se guardaron capturas en el repo: es una carga de datos, no una pieza de interfaz.

## Lo que quedó fuera y por qué

- **Recinto sin ficha o con dirección en duda:** Container Park 7B (Serbia, Los Rumberos, Midnight Generation, Odisseo; las fuentes dan dos
  direcciones), Alboa The Park (Juan Solo), Terrazas 806 (Rachel Therrien), Teatro de la Ciudad del Tangamanga II (Víctor Mendivil).
- **Datos que chocan o una sola fuente:** Brujería (28 de enero; dos recintos distintos según la fuente), Lng/SHT con 13 Anclas y Perroflecha
  (dos horas), The Iron Maidens y Siempre No (solo Songkick), tres noches de DJ en recintos sin ficha.
- **Sin fecha confirmada:** «Las Nueve de Beethoven» de la Orquesta Sinfónica (la boletera solo vende el abono) y los talleres de invierno
  del CEART (fechas solo en imágenes).
- **No cubierto:** Instagram de los foros locales (pide la sesión del Chrome del founder) y el listado por ciudad de Superboletos.

## Pendientes

- Fotos y portadas de las 20 fichas de artista nuevas (solo de su cuenta o con licencia).
- La ficha «Carlos Cuevas», anterior a esta carga, dice San Luis Potosí; es de la Ciudad de México.
- Tres defectos pequeños del cargador, sin encargar: no lee la ciudad del artista, deja la exposición sin cartel ni artista, y el cruce de
  nombres liga por un integrante homónimo.
