# 581 · OL-547 · «Tu fin de semana», los jueves a las 7 pm

**Fecha:** 2026-12-25 (viernes). **Rama:** `tu-fin-de-semana` (desde `registro-gestor-82`, `060a4b74`). **Quién:** un agente operador abierto por el
chat gestor (Claude Opus 5.6; sin council, sin agentes propios, sin API de pago). **Estado:** código, pruebas y una migración **sin aplicar**.
Commits locales; sin subir. Nada está en producción.

**Lo pedido** (founder, 2026-12-24): «Sigo sin recibir notificaciones en los días que te había solicitado […] Me gusta como si me da sugerencias
oportunas y pareciera que se construyen a mi medida.» El 2026-12-25 firmó («Firmo») el prototipo «A tu medida: bienvenida y avisos» (OL-544,
bitácora [579](579-prototipo-bienvenida-y-avisos.md)) con esta como primera pieza. Va dentro OL-532 (2026-12-12): «en el filtro de fechas por fin de
semana se incluya el viernes. Ahora solo se incluye sábado y domingo.»

## Qué quedó

**1. «Fin de semana» es viernes, sábado y domingo (OL-532).** Una sola función (`finDeSemanaDe`, `src/lib/cuando.ts`): la usan el chip Cuándo de Inicio
y de Agenda, los atajos de Buscar, el bloque abierto de Inicio y el aviso. Empezado el fin de semana, el filtro va desde hoy. La semana de Instagram ya
contaba de viernes a domingo: no se tocó. Inicio sigue abriendo sus días de jueves a domingo porque el jueves abre el viernes, que es mañana.

**2. El aviso.** Cada jueves a las 7 pm, hora de la ciudad de la persona, tres planes de viernes a domingo en esa ciudad.

- **Cuáles** (`src/lib/finDeSemana.ts`; el orden vive en una sola lista, `RAZONES`): primero lo de un lugar o artista que sigues; luego lo destacado (lo
  eligió la administración o ya va gente); luego exposiciones nuevas o en últimos días. Lo de un lugar que sigues incluye sus exposiciones abiertas,
  aunque no tengan novedad. A igual razón, se reparten los días; entre exposiciones, primero la que está en sus últimos días, luego la nueva, luego la
  abierta, y a igualdad la que cierra antes. Nunca lo contestado («Voy», «Me interesa», «Ya fui», «No me interesa»).
- **Lo que ya te llegó no vuelve.** Un plan que salió en tu aviso de una semana anterior no entra otra vez mientras siga guardado (30 días). La semana
  que se calcula no cuenta: una prueba el martes no le quita planes al aviso del jueves. Vale igual en la ruta de prueba. Sin tres, no sale nada. Quien publica también lo recibe.
- **Cuándo.** Lo mira la pasada de cada 5 minutos que ya existe, solo jueves de 7 a 9 pm en la zona de la ciudad. Después de las 9 pm ya no sale. Si a
  las 7 no hay tres, se vuelve a mirar hasta las 9.
- **Uno por persona y semana**, lo cuida un índice único en la base. **Con la app del iPhone y la web a la vez**, va solo a la app; sin app, a sus
  navegadores.
- **Los tres planes se guardan**: quien lo toque el sábado ve los mismos.

**3. Al tocarlo**, Inicio abre «Tu fin de semana · 3»: cada plan con su control («Voy», o el «···» de una exposición o taller) y su porqué solo cuando
es verdad («Sigues este lugar», «Sigues a …»). Abajo, por qué estos tres y «Ver todo el fin de semana», que pone el filtro. Lo contestado se queda en su
sitio y lo dice. Lo que ya terminó dice «Ya pasó» y no ofrece «Voy»; si un evento cambió de fecha, sale la de hoy; si dejó de estar publicado, se quita y
el pie lo dice. La pestaña Inicio lleva al Inicio de siempre con un toque; sin sesión, con otra cuenta o pasado el domingo, el enlace abre ese Inicio.

**4. Ajustes › Avisos.** Bajo «En el teléfono»: «Mis planes», «Lo que sigo», «Mi fin de semana» y «Ciudad», que abre la hoja de ciudades de siempre. La
cola las mira al crear el aviso y otra vez antes de mandarlo. Con «En el teléfono» apagado se ven en gris, conservadas, con su nota. «Boletín por correo»
ya no sale; lo que cada quien eligió sigue en la base. «Mis planes» apagada calla el teléfono: el cambio de un evento sigue llegando a Novedades.

**5. La medida.** Los abiertos cuentan con su propio tipo («Tu fin de semana») y el cuadro «Avisos abiertos» de Administración dice, por palanca, cuántas
cuentas con avisos la tienen apagada. Solo conteos, sin la administración.

**6. `/privacidad`** dice que se guardan las palancas, la ciudad y los tres planes por 30 días, y para qué: ver los mismos al tocar el aviso y no repetirlos; fecha al 25 de diciembre.

## Cómo probarlo antes del jueves

Con la migración aplicada y el código publicado (lo corre quien tiene el secreto de los crons; `<id>` es el de una cuenta de administración con la app):

```
curl -X POST https://somosnosotros.org/api/avisos/prueba \
  -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{"usuario_id":"<id>","fin_de_semana":true}'
```

Manda a la app «Tu fin de semana» con tres planes de verdad de esa cuenta (de este fin de semana o, si no junta tres, del siguiente), sin mirar día, hora
ni palanca y sin pasar por la cola: el del jueves le llega igual. Conserva sus dos candados (el secreto y solo administración). Devuelve el texto que
mandó. Si la ciudad no junta tres, contesta 404 `sin_tres_planes`. Solo llega a la app del iPhone, no a la web. No se llamó a producción.

**En el iPhone del founder:** 1) Ajustes › Avisos: encender «Mi fin de semana» y ver que «Ciudad» es la suya. 2) Pedir la prueba. 3) Ver el aviso
bloqueado y tocarlo: deben salir los mismos tres. 4) Decir «Voy» a uno, tocar «Ver todo el fin de semana» y volver con la pestaña Inicio. 5) El jueves a
las 7 pm, esperar el de verdad.

**El texto exacto**, con el ejemplo del prototipo:

| | iPhone | Android y web |
|---|---|---|
| Título | Tu fin de semana | Tu fin de semana |
| Subtítulo | Vie · Cine de barrio: ciclo Fellini | (no hay) |
| Cuerpo | Sáb · Delirium Pollum, clown y circo…<br>Expo nueva · Reflejo atemporal: pintura… | Vie · Cine de barrio: ciclo Fellini<br>Sáb · Delirium Pollum, clown y…<br>Expo nueva · Reflejo atemporal… |

## La migración (sin aplicar) y quién puede qué

`supabase/migrations/20261225180000_tu_fin_de_semana.sql`. Va **antes** de publicar el código: el código viejo sigue igual con ella. Añade:

- `avisos_preferencias` (las tres palancas y la ciudad; vacío es «no ha elegido»). Reglas por fila: cada quien lee, pone y cambia **solo lo suyo**; sin
  sesión, nada.
- `avisos_fin_de_semana` (los tres planes de cada aviso). Cada quien lee **solo los suyos**; escribe solo el servidor. Es también la memoria de «lo que ya
  te llegó no vuelve».
- `avisos_finde_limpiar()`, solo del servidor: borra planes y trabajos de este tipo con más de 30 días. La llama una vez al día
  `/api/purgar-sitios-privados` (la purga diaria que ya existe, 09:00 UTC), haya o no a quién avisar. El plazo está solo ahí: borrar y no repetir son el
  mismo número. Si ese borrado falla, las direcciones reservadas se purgan igual y la ruta contesta 503 para que se note; y al revés.
- En `avisos_jobs`: `usuario_id`, `semana` y el tipo `fin_de_semana`. `evento_id` ahora puede ir vacío, solo en ese tipo (lo exige un `check`).
- Funciones: `avisos_omision()` (los valores por omisión, sin datos de nadie) y `mis_avisos()` (con los permisos de quien llama) para personas con sesión.
  `avisos_quiere`, `avisos_zona_ciudad` y `avisos_finde_*` son solo del servidor; las que leen datos de personas van con `security definer`,
  `search_path` vacío y `grant` solo a `service_role`.
- Vuelve a crear, con las mismas firmas y permisos, `avisos_expandir`, `avisos_autorizar`, `avisos_preparar`, `avisos_contar_abierto` y `panel_avisos`.

**Para el gestor, al revisar:** las cinco funciones recreadas son las de la cola de hoy; conviene compararlas con su versión en producción. Las tablas y las
dos funciones nuevas están en la prueba del «Security Advisor». **Volver atrás solo el código** un jueves de 7 a 9 pm dejaría trabajos de este tipo que
el código viejo no sabe armar: reintentan y caducan a las 9 pm, sin mandar nada.

## Por confirmar

**Los tres valores por omisión:**

1. **«Mi fin de semana» nace apagada**: solo le llega a quien la encienda en Ajustes. A quien hoy tiene avisos se le preguntó por otra cosa («¿Te
   recordamos ese día?», «¿Te avisamos de sus eventos?») y en octubre se firmó el aviso del jueves «con permiso propio» (OL-478). Vale también para
   cuentas nuevas mientras no exista la tarjeta «¿Cuándo te avisamos?» (pieza 6). Abrirla a todos es cambiar un valor en `avisos_omision()`.
2. **«Mis planes» y «Lo que sigo» nacen encendidas**, como hoy.
3. **La ciudad del aviso** es la elegida en la app; se guarda en la cuenta al encender «Mi fin de semana» y se cambia en «Ciudad», que no mueve la que se
   ve en Inicio. Si se abre a todos, quien no haya elegido ciudad recibiría la de San Luis Potosí.

**De la bitácora 579 que tocan aquí:**

4. **El aviso del jueves cambia** frente a octubre: de «Esta semana en {ciudad}», con 3 destacados, a «Tu fin de semana», con lo que sigues primero.
5. **«Boletín por correo» sale de Ajustes.** Mientras tanto no hay dónde apagarlo en la app; no se manda ninguno, y `/privacidad` remite al enlace de baja
   que llevará cada correo.

**Decidido al construir:**

6. Con la app viva, el aviso va solo a la app: quien además usa la web en una computadora no lo recibe ahí.
7. **Una exposición abierta de un lugar que sigues sí entra por eso** (cambió en la revisión del gestor; antes solo si era nueva, estaba en sus últimos
   días o era destacada). Por qué: en la agenda pública, el fin de semana del 1 al 3 de enero en San Luis Potosí tiene 10 exposiciones abiertas, un
   taller y ningún evento de un solo día; con la regla anterior, a quien sigue varios de esos lugares le salían dos planes y no tres, y el primer jueves
   no le llegaba nada. Que no sea la misma cada jueves lo cuida la memoria de lo ya enviado, no un veto. De un festival entra un solo acto; un taller ya empezado, no; ni la exposición junto con su inauguración.
8. «Destacado» es lo elegido por la administración o lo que tiene a alguien que va; no cuentan «Me interesa» ni las veces que se vio.
9. Lo publicado por alguien a quien bloqueaste no sale.
10. La memoria cuenta lo guardado al crear el aviso, también si al final no salió (se apagó el teléfono, se pasaron las 9 pm) y también lo que mandó una
    prueba de una semana anterior.
11. En Inicio desde el aviso no se añadió botón para salir: la salida es la pestaña Inicio, como en la captura firmada.

## Límites conocidos

- **Quien sigue pocos lugares puede quedarse un jueves sin aviso** cuando ya le llegaron sus exposiciones abiertas y no hay nada nuevo: sin tres, no sale.
- **«Destacado» sale de la tira de 12 de la ciudad** (`tira_destacados`), no de lo destacado de ese fin de semana. Si la administración elige más de 12
  eventos por venir, un evento del fin de semana con gente que va puede quedar fuera.

## Verificación

Repetida entera tras la revisión del gestor:


- `npm run lint`: `✖ 2 problems (0 errors, 2 warnings)`; los dos avisos son de archivos que esta pieza no toca.
- `npm run typecheck`: `✓ Types generated successfully`, sin errores.
- `npm test`: `Test Files 342 passed (342) · Tests 5490 passed (5490)`.
- `npm run inventario`: `inventario: sin novedades` (bajó de 328 a 326 medidas en duro; anotado).
- `npm run medir`: `medidas: 65 pantallas × 4 anchos en 177 s, sin novedades`.
- `npm run test:db`: `ok 3343 pruebas: 0 fallaron`. Nuevas: dos jueves seguidos sin repetir, la misma semana se puede rehacer, la prueba no le quita planes a su
  semana, y lo de hace 31 días se borra sin nadie a quien avisar.
- `npm run test:componentes`, entera: `tests 839 · pass 839 · fail 0`.
- `capturar-tu-fin-de-semana.mjs`: `todas las comprobaciones pasaron` (antes de la revisión). La pantalla no cambió y las capturas son las mismas; se miró
  aparte, a 390 y 320, con tres exposiciones de lugares que sigues: la abierta dice «Hasta el dom 8 de nov» y el pie «Tres planes elegidos por lo que
  sigues.»

`medir` pasaba del presupuesto en Ajustes (92 elementos; ahora 109) por las cuatro filas nuevas: se subió 17 en cada ancho. En los componentes, la prueba
del atajo «Fin de semana» esperaba el sábado como primer día: ahora espera el viernes (OL-532).

## Capturas (`docs/rediseno/capturas-581/`)

App real compilada contra el respaldo local, reloj en el jueves 8 de octubre de 2026 a las 7:05 pm, toques reales. Datos inventados. Miradas una por una.

- `01-inicio-desde-el-aviso-390` y `-320`: «Tu fin de semana · 3»; Fellini con «Sigues este lugar» y «vie 9 · 10:00 am–12:00 pm», Delirium Pollum con
  «sáb 10 · 6:00–8:00 pm · $150», los dos con su palomita, y Reflejo atemporal con «Nueva · hasta el dom 15 de nov» y «···». Abajo la frase y el enlace
  violeta. A 320 la hora larga parte renglón y el precio se corta.
- `02-inicio-contestado-390`: tras «Voy» al primero (círculo verde) y «No me interesa» a la exposición: sigue ahí con «No te interesa» y el aviso con
  «Deshacer».
- `03-todo-el-fin-de-semana-390` y `-320`: chip «Fin de semana» en violeta y la lista por días desde «Mañana» (el viernes) hasta el domingo.
- `04-inicio-el-sabado-390`: el sábado a la 1 pm, los mismos tres; Fellini dice «Ya pasó · vie 9», sin «Voy».
- `05-ajustes-de-fabrica-390`: como nace: todo encendido menos «Mi fin de semana».
- `06-ajustes-todo-encendido-390`: las cuatro en violeta y «Ciudad · San Luis Potosí ›».
- `07-ajustes-una-apagada-390`: «Lo que sigo» apagada, igual después de recargar.
- `08-ajustes-ciudad-390`: la hoja de ciudades sobre Ajustes, con San Luis Potosí marcada y Aguascalientes.
- `09-ajustes-telefono-apagado-390` y `-320`: «En el teléfono» apagado; las demás en violeta pálido, «Lo que sigo» en gris, y la nota «Apagados en este
  teléfono: no llega ninguno. Lo que elegiste se conserva para cuando los enciendas.»

**Contra lo firmado** (capturas 22, 28 y 29 de `capturas-579/`): mismas filas, iconos, textos y orden; el bloque de Inicio, igual. Diferencias: faltan
«Sugerencia de hoy» y su nota (pieza 7 y 2) y «Te gusta el teatro» (pieza 4); la frase del pie nombra lo que hoy es cierto («lo que sigues, lo más
destacado de tu ciudad y las exposiciones de estos días»); la letra es la de la app y no la del prototipo, así que algunos textos parten distinto.

## Lo que no se pudo probar

- **El aviso en un teléfono de verdad**: ni cómo parte iOS las líneas, ni tocarlo bloqueado. Se probó el texto, la cola en PostgreSQL local y la pantalla.
- **Safari del iPhone.** Todo se vio en el Chrome de la Mac a tamaño de teléfono; «En el teléfono» encendido usó una suscripción inventada.
- **La base real**: no se leyó ni se escribió. Si cada ciudad junta tres planes depende de la agenda cargada antes del jueves.

## Pendiente

- «Publica» del founder. Al publicar: **primero la migración, luego el código**; después, la prueba de arriba.
