# 589 · OL-562 · Lo que va tras la fecha se lee entero, la ciudad cabe en la cabecera y la cuenta no se repite

**Fecha:** 2026-12-28. **Rama:** `lineas-sin-aplastar` (desde `origin/main` `cc33372c`). **Quién:** el chat que revisó las entregas del 24 al 28 de
diciembre (OL-544 a OL-561), sin agentes. **Sin migración.** **Producción:** solo lectura, sin sesión. **Estado:** rama subida el 2026-12-29 («Sí, súbela») y PR #695
abierto ese día («Sí, abre el PR») y unido a `main` el mismo 29 («Une todo»), con las seis comprobaciones de GitHub en verde. El founder no lo había
visto en su iPhone y los cinco puntos de «Por confirmar con el founder» siguen abiertos.

## El pedido (founder, 28 de diciembre de 2026)

«Sí, corrígelos», a esta pregunta: «¿Corrijo aquí, en una rama, los cuatro defectos de pantalla (lo aplastado tras la fecha, el punto suelto, la ciudad
cortada y la cuenta repetida) junto con la limpieza de código, y te enseño el antes y el después con datos reales?». Los cuatro salieron de revisar lo
que se publicó esos días; el pedido de la revisión: «Pon especial foco en encontrar errores de maquetación, no permitas sobre anidación ni código
basura».

No había chat de gestión de cambios abierto a quien avisar: los números (bitácora 589, OL-562) se tomaron con `scripts/ops/siguiente-bitacora.sh`.

## Qué pasaba

Medido el 28 de diciembre en las pantallas públicas de somosnosotros.org, sin sesión, con el Chrome de la Mac a 390 y a 375 de ancho.

1. **Lo que va tras la fecha quedaba aplastado.** La línea del cuándo (OL-555) protegía la fecha y la hora, y todo lo demás cedía sin mínimo: «Horario
   por confirmar» medía 7 px y solo se veía un punto; «1 va», igual; «Entrada libre» quedaba en «En…».
2. **Un «·» colgando al borde del renglón** cuando la línea partía: «Últimos días ·» y abajo la fecha.
3. **La ciudad cortada en la cabecera:** «San Luis P…» a 375 (75 px de los 89 que mide el nombre). A 390 cabía por 1 px; «San Miguel de Allende» no
   cabe con los tres iconos por debajo de 428.
4. **La cuenta repetida:** con el filtro Exposiciones se leía «Exposiciones ✕», «15 resultados» y «Exposiciones · 15», 85 px antes del primer renglón.

| Pantalla | Líneas del cuándo | Cortadas antes | Puntos colgando antes | Cortadas ahora | Puntos colgando ahora |
| --- | --- | --- | --- | --- | --- |
| Inicio, 390 | 15 | 8 (7 aplastadas) | 1 | 4 | 0 |
| Inicio, 375 | 15 | 7 (6 aplastadas) | 5 | 4 | 0 |
| Lugares, 390 y 375 | 21 | 0 | 10 | 0 | 0 |
| Artistas, 390 | 23 | 2 | 4 | 1 | 0 |
| Artistas, 375 | 23 | 2 | 6 | 1 | 0 |
| Agenda, 390 y 375 | 28 | 9 | 0 | 3 | 0 |

Lo que sigue cortado es siempre un dato más largo que un renglón entero: «Entrada general al CEART $80; miércoles entrada libre» (308 px), «$25;
estudiantes y personas mayores $15» y, en Artistas, «Centro de Difusión Cultural Raúl Gamboa». Ese termina en «…», como antes.

**«Ahora» es la regla nueva puesta encima de la pantalla de producción** (las mismas reglas de estilo y el mismo marcado de la rama, inyectados en la
página): una simulación sobre los datos reales. La app de la rama se probó aparte, con datos de prueba (ver Verificación).

## Qué cambia

1. **Cada dato de la línea del cuándo se lee entero.** La línea es texto corrido hecho de piezas (la fecha, la hora, el precio, cuántos van). Mientras
   quepa es una línea, como la firmada; si no, la pieza que no cabe baja entera a otro renglón, alineada con la fecha. Solo una pieza más larga que el
   renglón entero termina en «…».
2. **Ningún renglón empieza ni termina en un punto.** El «·» entre dos piezas es un espacio con el punto pintado encima; el navegador quita el espacio
   que cae al borde de un renglón, y el punto se va con él.
3. **La ciudad se lee entera.** En un teléfono (hasta 440 de ancho) los chips de la primera fila de la cabecera, Ciudad, Cuándo y Filtros, van sin el
   icono de delante; la flecha de la ciudad se queda. Antes eso pasaba solo a 360 o menos. En Lugares y Artistas, igual: la cabecera no cambia de una
   pestaña a otra. Es la misma cabecera de Administración, así que ahí también: «Todas las ciudades» y «Filtros» van sin icono (captura 12).
4. **Con Exposiciones elegido y solo exposiciones en pantalla, la lista va sin título.** Quedan el chip puesto y «15 resultados». Si arriba hay otra
   cosa («Tu fin de semana», eventos con día), el título se queda, porque ahí sí separa.
5. **«Tu fin de semana» usa la misma línea que las demás listas.** Tenía la suya, de dos días antes.

### Lo que no cambia: «Exposiciones · 14» y el filtro «Exposiciones 15»

En la revisión lo llamé defecto y no lo es. Son dos reglas de producto: la portada cuenta las exposiciones abiertas o que abren en siete días
(`exposicionesVigentes`); el filtro, todas las que no han cerrado (`exposicionesEnAgenda`). La que hace la diferencia hoy es «Expresiones vulnerables,
de Marcelo Serrano Narváez», que abre el 27 de enero. No se tocó.

## Lo que cuesta

Los renglones crecen donde antes se cortaba.

- **Inicio, 390:** 7 de 15 líneas ocupan un renglón más; la página mide 42 px más.
- **Agenda, 390:** 9 de 28 líneas crecen y la página mide 252 px más. Tres exposiciones del CEART pasan de uno a tres renglones: la hora, «hasta el vie
  29 de ene de 2027» y el precio largo.
- **Lugares:** nada crece.
- **Un taller con dos botones** («···» y «Voy»): antes «Sesión 1 de 3 · $300» iba en su propia línea bajo la hora; ahora «Sesión 1 de 3» sigue a la hora
  y «$300» baja solo. A 320, igual que antes, con el título y la sesión enteros (captura 09).

Casi todo lo que crece trae el año escrito. Con OL-557 (el año solo a más de seis meses), que sigue por decidir, la mayoría volvería a una línea.

**Y hay más elementos en la página.** Cada punto entre dos datos es ahora un elemento propio (`<i>`), y cada dato de después, el suyo. Nadie queda
dentro de nadie: la profundidad no cambia en ninguna pantalla. De las 73 pantallas que mide `npm run medir`, a 390 la cuenta sube en 14 (Agenda de 351
a 367, Artistas de 237 a 252, «Nuevos» de 216 a 228, Lugares de 197 a 202) y baja en 17, de uno a tres, por los iconos que ya no van en la cabecera;
sumadas, un 0.9 % más. En los otros anchos (320, 820 y 1280) sube en 19 pantallas, 19 elementos como mucho (Agenda), y no baja en ninguna. Los topes de
`medidas.aceptadas.json` se anotaron de nuevo; OL-555 ya los había subido por lo mismo (cada pieza de la fecha, un elemento).

## Limpieza: qué se quitó

- **La segunda forma de escribir la línea.** `.corrido` y `.bajoElCuando` de `ui/Renglon`, el `span` doble de `RenglonEvento` y su bandera
  `dosAcciones`.
- **El `span` que solo envolvía el chip** en `TuFinDeSemana`.
- **El truco de la cuenta.** `detalle={n === 1 ? "1" : undefined}` estaba en ocho sitios de la app y tres del prototipo; ahora `ui/Grupo` tiene
  `desdeUno`.
- **Un ternario de tres ramas** en las acciones de `RenglonEvento`, que eran dos.
- **Cuatro botones de texto hechos a mano.** `ui/Boton` tiene una variante más, `suelto`: solo su texto, dentro de una línea que ya tiene su alto, y se
  toca de 44. La usan «Ver todo», «Quitar todo» (con `alto="control"`: su línea mide justo 44 y la llena) y «Ver». Se van `.linea > button`
  (Resultados), `.conAccion > button` con su `::before` (Grupo) y
  `.pie > button` con el suyo. El «Deshacer» de la hoja «Ya no salen en tu Inicio» era un `<button>` con sus reglas propias y ahora es el botón de
  texto común: queda 5 px más a la izquierda.
- **En números:** el código de la app pierde 32 líneas netas (+154, −186).

### Lo que no se limpió, y por qué

- **«Quitar todo» de Administración › Showcase** conserva sus reglas: mide lo que los chips de su fila (36), firmado en OL-443 y con prueba propia.
- **«Quitar todo» de Lugares** ya era el botón común con solo su colocación. En la revisión lo conté de más.
- **La línea sigue partiendo un texto ya escrito** (busca « · » y el año). `LineaCuando.test.ts` fija el formato. Para que reciba las piezas ya
  separadas hay que cambiar las funciones que escriben la fecha (`src/lib/fechas.ts` y `cuandoDeTarjeta`): pieza aparte.
- **La hoja de estilos del renglón** tiene las mismas 20 reglas con `:has()`; son 19 líneas menos.

## Por confirmar con el founder

1. **Los iconos de la cabecera.** A 390 se ven distintos: `[San Luis Potosí ⌄] [Cuándo] [Filtros]`, sin pin, calendario ni controles. La alternativa es
   quitarlos solo por debajo de 389: a 390 se quedan, y «Ciudad de México», «San Miguel de Allende» y «Dolores Hidalgo» siguen cortados ahí.
2. **«Cada dato entero» en vez de «cede con …».** Lo firmado (H-09, dos líneas de meta como máximo) era que lo de después cediera. Ceder dejaba 7 px.
   Ahora H-09 vale solo para la pieza más larga que un renglón.
3. **El renglón del taller:** «5:00–7:00 pm · Sesión 1 de 3» y abajo «$300», o los dos juntos abajo como estaba.
4. **OL-557**, el año solo a más de seis meses: es lo que alarga las fechas.
5. **14 y 15:** si conviene que la lista filtrada separe las que aún no abren («Próximamente»).

## Lo que salió de mirar, y no es de esta pieza

- **Los tres puntos de seguridad de riesgo bajo de la revisión** siguen sin hacerse: la ciudad de los avisos se valida en la app y no en la base; la
  lectura del fin de semana guarda en caché columnas que no usa, entre ellas la dirección reservada; y `responderEvento` no comprueba la forma del
  identificador (`esUuid`), como sí hacen las acciones vecinas.
- **El primer bloque de Inicio** queda 10 px más abajo cuando es «Exposiciones» (lleva `aparte`, 32 + 10) que cuando es un carril (32). Artistas ya lo
  resuelve con `aparte="primero"` (OL-528).
- **`capturar-ya-fui.mjs` tenía una comprobación vieja:** exigía los dos botones del taller lado a lado también a 320, y desde OL-548 van uno sobre
  otro a 360 o menos. Corregida aquí.
- **`capturar-ya-fui.mjs` arrastraba lo que guardó la corrida anterior** (la caché de lecturas de `.next`): corrido tras el recorrido de «Tu fin de
  semana», su pantalla del viernes salía con ese bloque encima. Ahora la borra al empezar, como los otros tres guiones; dos corridas seguidas dan
  33 capturas idénticas.
- **Las listas de Administración tienen su propia línea** y esa sigue cortando: «Del 27 de sep al 24 de nov · 6:00 pm–12…» en Administración ›
  Eventos (captura 12). No usan `LineaCuando`.
- **La medición del toque pierde medio píxel.** Una caja de alto impar (15) centrada en una línea de 44 se toca de 44 y `medir.js` cuenta 43: muestrea
  de píxel en píxel. Por eso «Quitar todo» llena su línea en vez de apoyarse en el `::before`.

## Verificación

Todo corrido sobre el código tal como queda guardado, en este árbol (sin `.env`), con el Chrome de la Mac.

- `npm run lint`: sin errores; los dos avisos que ya estaban (`capturar-inicio-vacio.mjs` y `VisorImagen.componentes.test.mjs`).
- `npm run typecheck`: limpio.
- `npm test`: 5557 de 5557, en 348 archivos.
- `npm run inventario`: sin novedades.
- `npm run test:componentes`, la suite entera: 894 de 894, ninguna saltada (una más que en `main`: la ciudad entera en la cabecera).
- `npm run medir`: 73 pantallas a 4 anchos, sin novedades, con los topes anotados de nuevo (ver «Lo que cuesta»). La primera corrida marcó, además
  de los topes, un toque de 43 en «Quitar todo»; corregido (ver «Lo que salió de mirar»).
- `npm run medir -- --letra=2`, con la letra al doble: nueve avisos, en Novedades, Administración y publicar en Instagram, las mismas pantallas y la
  misma cuenta que la bitácora 588 anota para la versión de producción. Ninguno en lo que toca esta pieza. No se corrió sobre `main` para cotejarlos
  uno por uno.
- `capturar-lineas-sin-aplastar.mjs`: 130 comprobaciones a 430, 390, 375, 360 y 320, en Inicio, el filtro Exposiciones, Agenda, Lugares, Artistas y
  la cabecera de tres pantallas de Administración. Ningún dato cortado sin motivo, ningún punto al borde, nada se desborda. Todas bien.
- `capturar-tu-fin-de-semana.mjs <carpeta> inicio` (45 comprobaciones) y `capturar-ya-fui.mjs` (120), los recorridos de OL-548 y OL-543 con toques
  reales: todas bien, con dos expresiones y tres comprobaciones puestas al día (el punto ya no es texto; el renglón del taller).
- **Punto por punto:** 25 capturas de esos recorridos, antes y después de cambiar los botones a `suelto`, son idénticas («Ver todo», «Quitar todo»,
  la lista filtrada a 320, el escritorio).
- **Producción, solo lectura y sin sesión:** las medidas de «Qué pasaba», con la regla de la rama puesta encima de cada página. Es una simulación: la
  app que corre ahí es la de `main`.
- **Safari de verdad** (simulador, iPhone 17 con iOS 27): la app de la rama con datos de prueba y el reloj de hoy, en Inicio, Agenda y el filtro
  Exposiciones (captura 11). Los chips sin icono, la ciudad entera, el punto entre «7:30–9:30 pm» y «1 va», y ningún punto al borde donde la línea
  parte.

**Sin probar:** el iPhone del founder, y la app de la rama con los datos reales. La vista previa de Vercel salió al subir la rama el 2026-12-29
(`https://somosnosotros-git-lineas-sin-aplastar-robscans-projects.vercel.app`, build en verde), pero pide la cuenta de Vercel del founder y el
navegador del chat no tiene esa sesión: el chat no la miró; la mira el founder.

## Capturas

En `docs/rediseno/capturas-589/`. «Producción hoy» es somosnosotros.org sin sesión el 28 de diciembre; «la regla nueva», la misma página con las
reglas de la rama puestas encima; «la rama», la app compilada contra el respaldo local, con datos de prueba y el reloj en el 7 de octubre de 2026.

- `01-inicio-antes-y-ahora-390.png`: Exposiciones de Inicio. Antes «· hasta el jue 31 de dic ·» y nada más; ahora «1 va» y «Horario por confirmar» en
  su renglón, y «Últimos días · hasta el dom 3 de ene de 2027 · Entrada libre» sin punto colgando. Los chips, sin icono.
- `02-inicio-antes-y-ahora-375.png`: lo mismo a 375. Antes «San Luis P…» y cinco líneas terminadas en «·»; ahora la ciudad entera y ningún punto al
  borde.
- `03-agenda-antes-y-ahora-390.png`: Exposiciones para visitar hoy. Antes «hasta el dom 3 de ene …» y «1 …»; ahora enteros. Se ve el costo: las del
  CEART ocupan tres renglones y su precio sigue en «miércoles en…».
- `04-lugares-antes-y-ahora-375.png`: Lugares. Antes «Próximo: dom 3 de ene de 2027 ·» con el punto colgando; ahora sin él. Nada crece.
- `05-artistas-antes-y-ahora-390.png`: Artistas. «Últimos días ·» pierde el punto en cuatro renglones.
- `06-filtro-exposiciones-390.png`: el filtro Exposiciones. En producción, «15 resultados» y debajo «Exposiciones · 15»; en la rama, «2 resultados»
  y la lista.
- `07-la-rama-inicio-y-agenda-375.png`: la app de la rama a 375: Inicio, Agenda y Artistas, con la ciudad entera y las líneas completas.
- `08-la-rama-tu-fin-de-semana.png`: «Tu fin de semana» a 390, tras «Ver todo» y a 320. «Mañana» y abajo «10:00 am–12:00 pm», sin punto; «$150» baja
  entero a 320. «Ver todo» y «7 resultados» salen idénticos, punto por punto, a como estaban.
- `09-la-rama-taller-con-dos-botones.png`: el taller a 390 y a 320, antes (bitácora 578) y en la rama. A 320 antes se cortaban el título y «Sesión 1
  de 3 · …».
- `10-la-rama-ver-y-deshacer-390.png`: el pie «Ya fuiste a 1 · quitaste 1 · Ver» y la hoja con «Deshacer», antes (bitácora 578) y en la rama. De paso,
  «Horario por …» pasa a «Horario por confirmar». «Deshacer» queda 5 px más a la izquierda.
- `11-la-rama-en-safari-de-iphone.png`: la app de la rama en el Safari del simulador (iPhone 17, iOS 27), con el reloj de hoy. «7:30–9:30 pm · 1 va»
  con su punto; «Nueva» y abajo «hasta el vie 15 de ene de 2027», sin punto al borde; «2 resultados» sin título repetido.
- `12-la-rama-administracion-390.png`: la cabecera de Administración a 390 en Lugares, Eventos e Instagram: «Todas las ciudades», «San Luis Potosí»
  y «Filtros» enteros y sin icono de delante. Los renglones de esas listas no son de esta pieza.

## Para quien lo mantenga

- `src/components/ui/LineaCuando.tsx`: `trozosDeCuando` devuelve las piezas y lo que las separa; juntos son el texto tal cual. Cada pieza es una `<b>`
  (el cuándo) o un `<span>` (lo de después), y cada « · » un `<i> </i>`.
- `.cuando` en `src/components/ui/Renglon.module.css`: las piezas son `inline-block`; el `<i>` es un espacio ensanchado con `word-spacing: 0.35em` y
  el punto en su `::before`. Medido con la letra de la app: el espacio 0.202em, el punto 0.145em, « · » 0.549em.
- **El texto de un renglón ya no trae « · »:** el punto lo pinta el estilo. En las pruebas, comparar sin él («8:00 pm $100») o con `\s+`.
- `desdeUno` en `ui/Grupo`: la cuenta se dice también cuando es uno.
- `variante="suelto"` en `ui/Boton`: para un botón de texto dentro de una línea que no debe crecer. No lleva reglas propias en quien lo usa. Si la
  línea mide justo un control, con `alto="control"`.
- `scripts/ops/auditoria-ui/capturar-lineas-sin-aplastar.mjs <carpeta>`: compila la rama contra el respaldo local, mide cinco pantallas a cinco anchos
  y captura a 390 y a 375; con la cuenta de administración del respaldo, la cabecera de tres pantallas de Administración. Se niega si hay un `.env`.

## Para el gestor

- Rama `lineas-sin-aplastar`, subida el 2026-12-29 por pedido del founder («Sí, súbela»); PR #695 abierto ese día («Sí, abre el PR») y unido el mismo 29
  («Une todo»). Sin migración ni cambios en la base.
- Diez archivos de pruebas de pantalla cambian porque leían « · » como texto, o el título «Exposiciones» que ya no sale con el filtro puesto.
- `OPEN_LOOPS.md`: solo la línea de OL-562 y el `Last updated`.
- `scripts/ops/auditoria-ui/medidas.aceptadas.json`: los topes de 31 pantallas, anotados con `npm run medir -- --aceptar` (14 suben, 17 bajan). Si
  otra rama los toca, se anotan de nuevo tras unir; no se resuelven a mano.

## Qué probar en el iPhone

1. Inicio: en Exposiciones, «1 va», «Horario por confirmar» y «Entrada libre» se leen enteros.
2. La cabecera: «San Luis Potosí» entero, y los tres chips sin icono.
3. Agenda › Todos: las exposiciones de hoy con su fecha de cierre completa. Aquí se ve cuánto crecen los renglones.
4. Filtros › Exposiciones: «N resultados» y la lista, sin el título repetido.
5. Lugares y Artistas: ningún renglón termina en un punto suelto.
