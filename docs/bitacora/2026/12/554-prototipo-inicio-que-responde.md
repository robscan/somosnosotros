# 554 · OL-520 · Prototipo «Inicio que responde»: una sola pantalla por tiempo, que se puede contestar (firmado el 7 de diciembre)

**Fecha:** 2026-12-07. **Rama:** `prototipo-inicio-respuesta` (desde `origin/main` `e4cedf3f`). **Quién:** el chat gestor de cambios abierto el 7 de
diciembre (el que sigue al Gestor X; Fable 5.2), sin agentes. **Sin código de la app ni migración.** **Producción:** solo se leyó. **Estado:**
**firmado por el founder el 2026-12-07: «Sí, lo firmo»** (a la pregunta «¿Firmas el prototipo para empezar con el código, o quieres cambios antes?»).

Entrega: `docs/rediseno/prototipos/inicio-respuesta.html` (se abre con doble clic; 2,3 MB porque lleva dentro las pantallas reales, sus fotos y la
letra), capturas en `docs/rediseno/capturas-554/` y tres guiones en `scripts/ops/auditoria-ui/`: `prototipo/inicio-respuesta-pantallas.mjs` (guarda
las pantallas de producción), `prototipo/inicio-respuesta.mjs` con `prototipo/inicio-respuesta.plantilla.html` (arma el prototipo) y
`capturar-inicio-respuesta.mjs` (capturas con toques reales y las medidas).

## El pedido (founder, 7 de diciembre de 2026, textual)

- «Me parece que la pantalla de inicio […] es redundante porque presenta varias veces el mismo contenido. No es tan eficiente porque no promueve las
  acciones para que los usuarios tengan misiones al entrar. Tampoco vincula claramente el resto de las secciones. Las secciones que están, además de
  inicio, pues tienden a ser inútiles o desaparecer.» Y: «Necesitamos crear una más inteligente, más intuitiva, más de UX invisible.»
- «[…] ese artista que aparece en la imagen […] lleva semanas ahí […]. Adicional, las galerías activas que me podrían interesar siempre aparecen ahí,
  aunque no tenga interés o aunque ya las haya visitado. No puedo declarar que ya las visité o quitarlas de ahí. Ocupan demasiado espacio y me hacen
  repetitiva la portada. Me parece que nada cambia.»
- «lleva a prototipo de inicio tus propuestas».

## Qué propone (las reglas, como van escritas en el prototipo)

1. **Una sola pantalla ordenada por tiempo**: hoy, las exposiciones, lo recién anunciado, mañana y el resto de la semana (un renglón por día; desde el
   jueves, el fin de semana abierto). Agenda deja de ser otra pestaña; la barra queda en Inicio · Lugares · Perfil.
2. **Cada cosa sale una vez.** Los lugares viven en su pestaña; los artistas, en Buscar y en las fichas. Ninguna dirección se borra.
3. **Lo que dura se encoge**: una exposición se ve entera cuando abre, en sus últimos días o si la marcaste; las demás, en un renglón plegado
   («Siguen abiertas · 14 exposiciones»).
4. **Se le puede contestar**: la palomita «Voy» en la tarjeta y en el renglón; «···» en lo que dura, con «Ya fui» y «No me interesa». Lo que se quita
   se va de tu Inicio, no de la app. Botones a la vista, sin deslizar (OL-104).
5. **Una misión arriba, según quién entra**; si no hay ninguna, no se pinta nada.
6. **Gustos dichos por la persona** (hasta tres), a la vista y editables; ordenan cada día. Sin agente y sin gastar en modelos.
7. **Un festival con varios actos el mismo día es un renglón** que se abre ahí mismo; con un solo acto, sale el acto.
8. **Si no hay nada nuevo, se dice**, y lo ya visto se encoge.
9. **Cada bloque se llama por lo que contiene** (añadida tras la firma, ver abajo): «Exposiciones», no «Para visitar».

Sobre el agente que cure el Inicio (la pregunta del founder, con lo aprendido en Cásalo): el prototipo enseña que el Inicio cambia de una persona a
otra con tres cosas que no cuestan nada por visita: lo que la persona dijo que le gusta, lo que contestó («Voy», «Ya fui», «No me interesa») y la
fecha de su última visita. Un agente con modelo se deja para después, cuando haya respuestas guardadas que leer; hoy no las hay.

## Corrección tras la firma (7 de diciembre de 2026)

Founder, ya firmado el prototipo: «Dices para visitar. Me gustaría que aclararas que son galerías, talleres, lo que sea que sean los elementos
listados en la parte de abajo para visitar. Creo que quedaría más claro que son de esa manera, porque para un usuario es común ver una galería
abierta durante un periodo de tiempo determinado.»

El bloque pasa de «Para visitar · 16» a **«Exposiciones · 16»** (las 16 son exposiciones; los talleres salen en su día, con su sesión). Queda como
regla 9 del prototipo: **cada bloque se llama por lo que contiene**, no por lo que se hace con ello. Se usa «Exposiciones» y no «Galerías» porque
así las llama ya la app (el filtro «Qué», el rótulo «EXPO» de las tarjetas); por confirmar si el founder prefiere «Galerías». El prototipo, las
capturas y la página privada se regeneraron con el título nuevo (mismas medidas). A la pieza OL-521 se le pidió el mismo nombre en la portada, en la
lista por día («Exposiciones para visitar hoy») y en las fichas de lugar, para que la app no use dos nombres.

## Las cinco personas del prototipo

| Persona | Lo que cambia arriba | Lo que cambia abajo |
| --- | --- | --- |
| 1 · Primera visita | «¿Qué te mueve?» con siete disciplinas y «Listo» | «Recién anunciado»; cada día con su rango de horas |
| 2 · Vuelve, sin plan (música y danza; última visita el jueves) | Sin banner: el título es la misión, «Hoy, ¿cuál te late?» | «Nuevo desde el jueves»; «Primero lo que te gusta: música y danza · Cambiar»; cada día dice cuánto hay de lo suyo |
| 3 · Con plan hoy | «Hoy vas a Ricardo Arjona · 9:00 pm · Arena Potosí» con «Invitar a alguien»; lo demás es «También hoy» | Igual que la 2 |
| 4 · Tiene un foro | «Tu foro no tiene próximas fechas» con «Publicar un evento» | Igual que la 1 |
| 5 · Ya lo vio todo (entró esta mañana) | Una línea: «Nada nuevo desde esta mañana.» | Hoy en renglones, sin carril de novedades; «Ya fuiste a 1 · quitaste 2 · Ver» |

## Medidas (dentro del marco de 390 × 844)

| | Pestañas | Carriles de lado | Piezas a la vista | Alto |
| --- | --- | --- | --- | --- |
| Inicio de hoy (producción) | 5 | 8 | 85 | 2 887 px (3,4 pantallas) |
| Propuesta · primera visita | 3 | 2 | 20 | 2 493 px |
| Propuesta · vuelve, sin plan | 3 | 2 | 20 | 2 273 px (2,7 pantallas) |
| Propuesta · con plan hoy | 3 | 1 | 19 | 2 197 px |
| Propuesta · tiene un foro | 3 | 2 | 20 | 2 420 px |
| Propuesta · ya lo vio todo | 3 | 0 | 9 | 1 872 px |

«Piezas»: fichas distintas (eventos, lugares, artistas) que se ven sin abrir nada. La propuesta trae la semana entera (hoy y los seis días
que siguen, a un toque) en menos alto, y nada de lo que enseña se repite en otra pestaña. Las medidas de cada captura están en
`docs/rediseno/capturas-554/medidas.json`.

## Cómo se hizo

Sobre la pantalla real (regla de OL-409), esta vez con las pantallas **públicas de producción** del lunes 7 de diciembre a las 4:20 pm (San Luis
Potosí, sin sesión): Inicio, Agenda, Agenda con `que=exposiciones`, Lugares y Perfil, guardadas como HTML autónomo con un teléfono de 390 × 844 (la
letra y las fotos van dentro; el mapa de Lugares, que es un lienzo, se guarda como imagen). El prototipo las lleva enteras y arma la propuesta en el
navegador **moviendo piezas reales**: las tarjetas de «Esta semana», los renglones y los bloques de festival de Agenda, el banner de «Comparte la
app», `ui/Plegado`, `ui/Hoja`, los renglones de menú, el aviso `Hecho` con «Deshacer», `ui/Chip` y el botón «Ver más». Las clases son las de
producción (el guion busca el nombre compilado de cada módulo comparándolo con su CSS de `src/`). Lo propio dentro del teléfono son reglas de
colocar, plegar y ocultar con prefijo `p-`.

Las fechas, la clase y la disciplina de los 88 eventos próximos de San Luis salieron de una consulta de solo lectura a la base (el archivo con las
filas quedó fuera del repo). No se escribió nada en producción.

## Lo que encontré al armarlo

- **Falta un dato para ordenar por gusto.** Solo 13 de los 88 eventos próximos tienen disciplina, y la heredan de sus artistas. En el prototipo la
  deduje del título en 67 (reglas simples: «recital», «danza», «teatro», «exposición»…). En la app habría que guardarla en el alta y en la carga de
  agendas; sin ese dato, «primero lo que te gusta» no se puede cumplir.
- **Nada caduca.** DESIERTO es el único destacado, lo es desde el 7 de octubre y no tiene fecha de fin: por eso «lleva semanas ahí».
- **`ui/Plegado` apaga lo que guarda** (fotos y títulos en gris, pensado para lo pasado). Para «Siguen abiertas» y para los días de la semana hace
  falta una variante que no apague: lo de dentro sigue vigente. En el prototipo son tres reglas `p-plegado`.
- **Plegar los días es lo que da la medida.** Con la semana abierta (cuatro renglones por día) la propuesta medía 4 803 px, más que el Inicio de hoy.
  Con mañana abierta y el resto en un renglón por día baja a 2 273.

## Por confirmar con el founder

Al firmar no cambió ninguno de estos puntos: quedan como están escritos (se le presentaron con «queda así si no dices otra cosa»; los puntos 4, 5 y 6
iban en las notas del prototipo, no en el mensaje, y se le recuerdan al entregar la pieza que los toca).

1. Se va la fila de círculos «Ahora»: sus piezas son las tarjetas de «Hoy».
2. «Destacados» deja de ser un carril: lo destacado sube dentro de su día y caduca a los 7 días si nadie lo renueva.
3. «Lugares de la semana» y los dos carriles de artistas salen de Inicio. Artistas deja de ser pestaña (se llega por Buscar y por las fichas).
4. La disciplina del evento se guarda en el alta y en la carga de agendas (pieza previa a los gustos).
5. «Ya fui» y «No me interesa» piden guardar dos respuestas nuevas: en el teléfono si no hay cuenta, en la cuenta si la hay.
6. Cuándo y Filtros filtrarían esta misma pantalla (hoy mandan a Agenda). En el prototipo no se tocan.
7. Textos: «Hoy, ¿cuál te late?», «¿Qué te mueve?», «Siguen abiertas», «Nuevo desde el jueves», «Recién anunciado», «Nada nuevo desde esta mañana.».
8. «···» solo en lo que dura (exposiciones); en lo que tiene hora, solo la palomita «Voy».

## Lo que el prototipo no hace

- «Cuándo», «Filtros», la ciudad, «Ver más días», «Ver» del historial y las fichas no navegan: enseñan el aviso «En la app, esto lleva a…».
- La versión «Hoy (producción)» es la pantalla guardada, quieta; sirve para comparar.
- No se probó en el iPhone: es un prototipo, se mira en la Mac o en el visor. Nada de esto es código de la app.
- Las personas son supuestos (gustos, última visita, «Voy», «Ya fui»); no salen de datos de uso.

## Capturas (`docs/rediseno/capturas-554/`, todas abiertas y miradas; comprimidas con `comprimir.mjs`)

Teléfono de 390 × 844 a 2×; las «enteras» estiran el marco al alto del contenido.

1. `01-hoy-inicio.png` — producción hoy: dos círculos «Ahora», «Destacados» con DESIERTO a toda la pantalla, barra de cinco pestañas.
2. `02-hoy-inicio-entera.png` — producción entera: ocho carriles (Destacados, banner, Esta semana, Festivales y expos, Nuevos eventos, Lugares de la
   semana, Artistas destacadxs, Artistas de la semana).
3. `03-primera-visita.png` — banner «¿Qué te mueve?» con siete chips y «Listo»; debajo «Hoy» con dos tarjetas grandes y su palomita; barra de tres.
4. `04-primera-visita-entera.png` — la pantalla completa: Hoy, Exposiciones · 16 (dos a la vista y «Siguen abiertas · 14 exposiciones»), «Recién
   anunciado», Mañana · 7 abierta con el festival del CEART en un renglón, cinco días plegados con su rango de horas, «Ver más días».
5. `05-gustos-elegidos.png` — «Música» y «Teatro» marcados (morado); los chips van antes de «Listo».
6. `06-gustos-puestos.png` — tras «Listo»: la línea «Primero lo que te gusta: música y teatro · Cambiar» y mañana con la música primero.
7. `07-sin-plan.png` — sin banner; título «Hoy, ¿cuál te late?»; «Exposiciones» con «Últimos días · hasta el mié 9 de dic» y «Nueva · hasta el jue 31
   de dic», cada una con «···».
8. `08-sin-plan-entera.png` — completa: «Nuevo desde el jueves», la línea de gustos, mañana abierta y los días con «9 eventos · 8 de música y danza».
9. `09-voy-en-la-tarjeta.png` — tras tocar la palomita de Ricardo Arjona: palomita verde, banner «Hoy vas a Ricardo Arjona» con «Invitar a
   alguien», el título pasa a «Hoy» y el aviso «Vas a «Ricardo Arjona» · Deshacer».
10. `10-menu-de-una-exposicion.png` — la hoja de «···»: «Ya fui · Sale de tu Inicio y queda en tu historial.» y «No me interesa · Sale de tu Inicio.
    Sigue en Buscar y en el mapa.».
11. `11-ya-fui.png` — tras «Ya fui»: la exposición sale, «Exposiciones · 15», pie «Ya fuiste a 1 · Ver» y el aviso con «Deshacer».
12. `12-siguen-abiertas.png` — «Siguen abiertas» abierto: las exposiciones a color (no apagadas), cada una con su «···».
13. `13-un-dia-abierto.png` — el jueves 10 abierto: renglones con hora y disciplina, la música primero, el festival del CEART en un renglón.
14. `14-festival-abierto.png` — el renglón del festival abierto ahí mismo, con sus actos.
15. `15-con-plan.png` — con plan hoy: banner «Hoy vas a…», «También hoy · 1» en renglón, «Exposiciones» debajo.
16. `16-tiene-un-foro.png` — «Tu foro no tiene próximas fechas» con «Publicar un evento»; debajo, Hoy.
17. `17-ya-lo-vio-todo-entera.png` — «Nada nuevo desde esta mañana.»; hoy en renglones; «Exposiciones · 13»; «Ya fuiste a 1 · quitaste 2 · Ver»;
    1 872 px.
18. `18-lugares-tres-destinos.png` — la pantalla real de Lugares con la barra de tres (Inicio · Lugares · Perfil).
19. `19-armazon.png` — el prototipo completo en escritorio: selectores de versión y de persona, el teléfono y las notas con las medidas.

Las originales sin comprimir quedaron fuera del repo; al compararlas con las comprimidas no hay franjas ni bordes de más.

## Cómo regenerarlo

```
node scripts/ops/auditoria-ui/prototipo/inicio-respuesta-pantallas.mjs <carpeta> [--solo=lugares,perfil]
node scripts/ops/auditoria-ui/prototipo/inicio-respuesta.mjs <carpeta> <eventos.json>
node scripts/ops/auditoria-ui/capturar-inicio-respuesta.mjs <carpeta-de-capturas>
node scripts/ops/auditoria-ui/comprimir.mjs docs/rediseno/capturas-554 <carpeta-de-capturas>/*.png
```

`<eventos.json>` es la lista de eventos próximos de la ciudad (slug, título, clase, inicio, fin, cierre, alta, festival al que pertenece, lugar y
disciplina de sus artistas); `HOY=AAAA-MM-DD` fija el día. El primer guion borra del HTML la llave pública del mapa que Mapbox pone en su enlace
«Improve this map»; el segundo la vuelve a borrar al leer.

## Verificación

- `node --check` y `eslint` en los tres guiones: sin errores. No hay código de la app, así que no corren tipos, pruebas ni build.
- Las 19 capturas se hicieron con toques reales (el ratón sobre el centro de cada control) y sin errores de página; las abrí y las miré una por una.
- Busqué llaves y correos dentro del prototipo: ninguno (la llave pública del mapa venía en un enlace de Mapbox y se quitó).

## Las piezas de código (una a la vez; orden fijado al firmar)

1. **OL-521 · Inicio por tiempo con la barra de tres**: Hoy, Exposiciones con «Siguen abiertas», «Recién anunciado», mañana y la semana plegada;
   la variante de `ui/Plegado` que no apaga. Es lo que quita la repetición y no depende de ningún dato nuevo, por eso va primero.
2. Las respuestas «Ya fui» y «No me interesa» con su historial, y la caducidad de los destacados.
3. La disciplina del evento en el alta y en la carga de agendas (el dato que falta para los gustos).
4. La misión de arriba y los gustos.
