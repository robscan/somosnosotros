# 556 · OL-522 · Lo que se aprueba es lo que se publica: fechas de varios días y precios en rango

**Fecha:** 2026-12-07. **Rama:** `aceptar-fechas-y-precios` (desde `origin/main` e4cedf3f). **Quién:** operador del Gestor de cambios (árbol aislado,
sin otros agentes). **Migración:** ninguna (no hace falta: ver §6). **Modelo:** ninguno; las pruebas no llaman a ningún servicio.

## Qué pasó y qué pidió el founder

El 7 de diciembre cuatro chats cargaron las agendas de diciembre de cuatro ciudades con `proponer` (escribe propuestas en la bandeja) y
`aceptar-corrida` (las publica), después de que el founder aprobara la lista. Dos chats avisaron que **lo publicado no era lo aprobado**:

- **Lo que dura varios días perdía su fin.** Obras con temporada, ciclos y exposiciones quedaron como un evento de un solo día (la primera función),
  sin fin. Pasó también en la carga del 28 de noviembre.
- **El precio en rango se recortaba.** Aprobado «$300 a $700», publicado «$300». Aprobado «Donativo de $400 a $800», publicado «Cooperación solidaria».

El founder: «Sí, encárgalo». La regla que queda: **lo que el founder aprueba en la bandeja es lo que se publica; nada se recorta en silencio.** Si la
app no puede guardar algo tal como viene, lo dice antes de aceptar (en el informe de `proponer --simular` y en el «No se publicó: …» de la bandeja).

## 1. Por qué pasaba (confirmado en el código)

- `proponer` solo entendía `fecha`, `hora`, `hora_fin`, `fecha_fin` y `clase`: no había manera de escribir las funciones de una temporada ni el
  periodo de una exposición, y `fecha_fin` sin `hora_fin` se ignoraba sin avisar.
- Al publicar (`prepararEvento`), un fin a más de un día del inicio se tiraba («más de un día, no se adivina») y el evento salía sin fin. Una
  exposición sin `termina` salía como evento de un día.
- `leerFormaEvento` cortaba las sesiones a 31 sin decirlo.
- El costo (`costoDeAgenda`, OL-441) se quedaba con la primera cifra; un donativo iba a la casilla de cooperación sin cifras. El texto completo solo
  sobrevivía como «Costo: …» al final de la descripción, no donde se lee el costo.

## 2. Qué cambió

**Precios** (`src/lib/costoDeAgenda.ts`, `precioDeAgenda` en `src/lib/cargaEventos.ts`, `src/lib/eventos.ts`):

- Un rango de cifras se guarda entero y normalizado en `precio`: «$300 a $700». Sigue contando como «con costo» en los filtros. Si dice algo más
  («$300 a $700, preventa hasta el 20», «Boletos de $300 a $700 en taquilla»), se guarda el rango y el texto entero queda además al final de la
  descripción («Costo: …»); la propuesta conserva el texto entero y volver a leerla da lo mismo.
- La forma más frecuente de los precios que se recortaban es la de la cartelera de la Ciudad de México: «Desde $2,818, Hasta $10,000» (coma de
  miles, coma tras la primera cifra, «Hasta» con mayúscula; `precioDeCartelera` la arma así juntando sus dos costos). Se reconoce como rango
  entero y se guarda «$2818 a $10000», sin coma de miles, como ya se guarda un precio suelto de mil o más («$1500»).
- Una cooperación o donativo con cifras sigue siendo cooperación en los filtros y sus cifras se ven donde se lee el costo: se guarda «Cooperación:
  $400 a $800» (o «Cooperación sugerida: $50», «Cooperación mínima: $100»). Empieza por «Cooperación», así que `claseDeCosto` la cuenta como
  cooperación; `textoCosto` y `costoEnLista` la dicen tal cual; cabe en 60 caracteres. Si la agenda dice algo más («incluye café»), eso va además a la
  descripción como antes.
- La propuesta ya guarda el costo como se publicará (`precioDeAgenda`): lo que el founder ve en la bandeja es lo que sale.
- `validarEvento` acepta un costo escrito (`precioEscrito`) solo si dice lo mismo que lo elegido (cooperación con cooperación; un precio con su misma
  primera cifra). Lo usan la publicación de una agenda y **la edición**: al editar, el formulario manda el costo guardado (`precio_texto`) y el
  servidor lo vuelve a guardar solo si es igual a lo que ya estaba y no se cambió el costo. Así, abrir el evento y guardarlo sin tocar el costo no
  pierde las cifras ni cambia su clase; «Revisa» dice el costo guardado («$120 a $250»). Duplicar un evento no copia ese texto (el nuevo guarda lo que
  se elija).
- Lo demás de OL-441 no cambia: la lista de precios distintos («$150 general, $100 niños») sigue siendo el primero con su nota; «Entrada libre»,
  «Por confirmar», el texto que no es cifra y el costo vacío, igual que antes.

**Fechas al publicar** (`src/lib/rutinas/publicarEvento.ts`, `src/lib/rutinas/formaEvento.ts`):

- Un fin en otro día sin sesiones (que no sea una noche que acaba de madrugada) se publica como la app guarda un evento de varios días con el mismo
  horario (OL-310, «Mismo horario todos los días»): inicio del primer día, fin del último, sin filas en `eventos_sesiones`. Uno que ya empezó y no ha
  terminado se publica desde su próximo día, a su hora (antes se rechazaba como «ya pasó»): hoy si la función de hoy no ha terminado, mañana si
  ya terminó (su hora de fin, o 3 horas después de empezar si no la tiene: el mismo criterio con el que la agenda deja de enseñar el día de hoy,
  `ocurrenciasVigentes`). Si era su último día y ya terminó, pasó. Un evento corrido («viernes 18:00 a lunes 11:00», el fin antes de la hora de
  inicio) no es un horario de cada día: conserva su inicio, de corrido hasta su fin.
- Un **taller** así no se publica: «No se publicó: el taller va del … al … y la propuesta no dice sus sesiones (el día y la hora de cada una).»
- Una **exposición** sin `termina` con un fin en otro día toma ese fin como su cierre: con hora, inauguración ligada a la exposición; sin hora
  (00:00), exposición abierta del primer al último día.
- **Sesiones**: ya no se cortan a 31. Si hacen falta filas (días sueltos u horarios distintos) y son más de 31: «No se publicó: tiene N funciones y un
  evento guarda hasta 31. Pártela en dos propuestas (por ejemplo, una por mes).» Dos funciones el mismo día: «No se publicó: tiene dos funciones el
  … y un evento guarda una por día. Deja una o propón la otra aparte.» (la base guarda una por día). Días seguidos con el mismo horario no llevan
  filas, así que caben aunque sean más de 31.
- `prepararEvento` devuelve además lo que se publica (`cuando`, `costo`) y `avisos`: en qué difiere de lo escrito.

**Fechas al proponer** (`scripts/instituciones/proponer.ts`): la forma nueva del JSON en §4.

**Informe de `--simular`**: cada evento dice su cuándo real y su costo como quedará guardado (no lo que trae el archivo), y una sección «Avisos: lo
que se publica no es exactamente lo escrito»: un costo que se recorta, días seguidos que se publican como diarios, un evento suelto sin precio que
saldrá «Gratis» (la regla no cambia: solo se avisa), uno que ya empezó, funciones que ya pasaron.

**Bandeja** (`etiquetaDeForma`, OL-434): una propuesta de días seguidos sin sesiones dice «Evento de 3 días» con su periodo («Del 23 al 25 de oct»),
con el texto que la app ya usa; una exposición con su periodo en `fin` dice «Exposición · hasta el …». Solo texto.

## 3. Antes → ahora

| Caso (lo aprobado) | Antes (lo publicado) | Ahora |
|---|---|---|
| «$300 a $700», «$300 - $700», «$300–$700», «de $300 a $700», «entre 300 y 700 pesos» | `$300` + «Costo: …» en la descripción | `$300 a $700`, con costo |
| «Desde $2,818, Hasta $10,000» (la cartelera de la Ciudad de México: la forma más frecuente de los precios recortados) | `$2818` + nota | `$2818 a $10000`, sin nota (sin coma de miles, como ya se guarda un precio suelto de mil o más) |
| «$300 a $700, preventa hasta el 20», «Boletos de $300 a $700 en taquilla» | `$300` + nota | `$300 a $700` + el texto entero como «Costo: …» al final de la descripción (y el informe lo avisa) |
| «Donativo de $400 a $800» | `Cooperación solidaria` + «Costo: …» en la descripción | `Cooperación: $400 a $800`, cooperación |
| «Cooperación voluntaria, sugerida $50» | `Cooperación solidaria` + nota | `Cooperación sugerida: $50` |
| «$150 general, $100 niños» | `$150` + nota | igual (y el informe lo avisa) |
| Sin precio, evento suelto | Gratis | igual (y el informe lo avisa) |
| Evento del 12 al 14, 19:00 a 21:00, sin sesiones | un día, 12 a las 19:00, sin fin | del 12 al 14, 19:00 a 21:00 cada día (y el informe avisa «todos los días») |
| `fecha_fin` sin `hora_fin` en el JSON | se ignoraba: un día | hasta el final de su último día (23:59) |
| Exposición con `fecha_fin` (sin `termina`) | evento de un día | inauguración + exposición hasta el cierre; sin hora, exposición abierta |
| Temporada jueves a domingo, tres semanas | no se podía escribir | `sesiones`: 12 funciones, cada una en su día |
| Más de 31 funciones con filas | se cortaban a 31 sin decir | «No se publicó: tiene N funciones…» antes de aceptar |
| Dos funciones el mismo día | fallaba al guardar | «No se publicó: tiene dos funciones el …» antes de aceptar |
| Taller con fin a varios días sin sesiones | un día sin fin | «No se publicó: … no dice sus sesiones» |
| Editar un evento con «$120 a $250» sin tocar el costo | se guardaba `$120` | se queda `$120 a $250` |

## 4. La forma nueva del JSON de `proponer`

Lo de antes se lee igual. Para el cuándo de un evento:

- **Un día:** `fecha` y `hora`; `hora_fin` (si es menor o igual que la de inicio, es de la madrugada siguiente).
- **Días seguidos con el mismo horario** («del 4 al 6, de 19:00 a 21:00»): además `fecha_fin` (el último día) y, si la hay, `hora_fin` (la de cada
  día). Sin `hora_fin`, dura hasta el final de su último día. Se publica como «todos los días»: si no es diario, van `sesiones`.
- **Funciones en días sueltos** (una temporada, un taller): `sesiones: [{ "fecha": "2026-12-03", "hora": "20:00", "hora_fin": "22:00" }, …]`, una por
  día, en hora de la ciudad. Con ellas, `fecha` y `hora` pueden faltar (si están, son las de la primera) y `fecha_fin` no va.
- **Exposición con su periodo:** `"clase": "exposicion"` y `fecha_fin` (el día de cierre). Con `hora`, esa hora es su inauguración; sin `hora`, es una
  exposición abierta del primer al último día.

Lo que está mal se dice y no se escribe nada: una `fecha_fin` antes del inicio, `sesiones` con `fecha_fin`, una función que no se entiende, o `fecha`
y `hora` que no son las de la primera función.

## 5. Por confirmar

- **El texto de la cooperación con cifras:** «Cooperación: $400 a $800» (y «Cooperación sugerida: $50», «Cooperación mínima: $100» cuando la agenda
  lo dice así). Por confirmar con el founder.
- **Días seguidos sin sesiones se publican como «todos los días».** Es lo que la app guarda para «del X al Y» con el mismo horario; si la agenda quiso
  decir «jueves a domingo», el chat tiene que escribir `sesiones`. El informe de `--simular` lo avisa en cada caso.
- **`fecha_fin` sin `hora_fin`** = dura hasta el final de su último día (como el alta «sin hora de fin» en varios días).
- **Exposición sin `termina` con fin en otro día:** con hora, inauguración + exposición; a las 00:00, exposición abierta.
- **Un evento de varios días que ya empezó** se publica desde su próximo día a su hora (antes se rechazaba como pasado): hoy si la función de hoy
  sigue, mañana si ya terminó (con la regla de la agenda: hora de fin, o 3 horas sin ella). Ejemplo probado: a las 22:00, función diaria de 19:00
  a 21:00 y días por delante → empieza mañana a las 19:00, con su fin intacto; el aviso dice «desde mañana». Otra opción sería conservar el inicio
  original (la agenda ya esconde los días pasados y el «Día n de N» contaría desde el primero); se eligió el próximo día para que la ficha y el
  informe digan cuándo se puede ir.
- **Un rango con más texto** («$300 a $700, preventa hasta el 20») guarda el rango en el costo y el texto entero como nota al final de la
  descripción, como la cooperación con cifras.
- **Un taller con fin a varios días y sin sesiones** no se publica (le faltan sus sesiones) en vez de inventarlas.
- **Propuesta (no hecha):** la lista de precios distintos («$150 general, $100 niños») podría guardarse entera también (cabe en 60 caracteres casi
  siempre). No se cambió: sigue el primero con su nota, y el informe ahora lo avisa.
- `OPEN_LOOPS`: la línea va arriba de la lista de «## Ahora», como las demás piezas.

## 6. Lo ya cargado: consulta de solo lectura

No se ejecutó (sin acceso a producción). La corre el gestor; cualquier reparación la decide el founder. Lista los eventos publicados desde una
propuesta cuyo `datos` traía más de lo que quedó guardado:

```sql
-- OL-522 · solo lectura: eventos publicados desde la bandeja que perdieron su fin, su rango de precio, su donativo con cifras o funciones.
with publicados as (
  select p.id as propuesta_id, c.ciudad as ciudad_slug, e.ciudad, e.id as evento_id, e.titulo, e.clase,
         p.datos, e.inicio, e.fin, e.precio,
         (select count(*) from public.eventos_sesiones s where s.evento_id = e.id) as sesiones_guardadas
  from public.propuestas p
  join public.rutinas_corridas c on c.id = p.corrida_id
  join public.eventos e on e.id = p.ficha_id
  where p.tipo = 'evento' and p.estado = 'aceptada'
)
select ciudad, titulo, evento_id, propuesta_id, que_paso, deberia_decir
from (
  -- A. Fin a más de un día y el evento sin fin (o con un fin anterior).
  select *, 'perdió su fin' as que_paso,
         'del ' || to_char((datos->>'inicio')::timestamptz at time zone 'America/Mexico_City', 'YYYY-MM-DD HH24:MI')
           || ' al ' || to_char((datos->>'fin')::timestamptz at time zone 'America/Mexico_City', 'YYYY-MM-DD HH24:MI') as deberia_decir
  from publicados
  where datos ? 'fin' and not datos ? 'sesiones'
    and (datos->>'fin')::timestamptz - (datos->>'inicio')::timestamptz >= interval '20 hours'
    and (fin is null or fin < (datos->>'fin')::timestamptz - interval '1 hour')
  union all
  -- B. Rango de precio guardado con una sola cifra.
  select *, 'precio recortado', 'precio: ' || (datos->>'precio')
  from publicados
  where datos->>'precio' ~* '(\$\s*\d[\d.,]*\s*(pesos|mxn)?\s*(-|–|—|\ma\M|\mal\M|\mhasta\M)\s*\$?\s*\d)|(\mentre\s+\$?\d[\d.,]*\s+y\s+\$?\d)'
    and precio ~ '^\$\d+$'
  union all
  -- C. Donativo o cooperación con cifras guardado como «Cooperación solidaria».
  select *, 'cooperación sin sus cifras', 'precio: ' || (datos->>'precio')
  from publicados
  where datos->>'precio' ~* '^(entrada |acceso |ingreso )?(con )?(cooperaci|donativo|donaci|aportaci|a voluntad|cuota voluntaria)'
    and datos->>'precio' ~ '\d' and precio = 'Cooperación solidaria'
  union all
  -- D. Más funciones propuestas que guardadas (el corte callado a 31).
  select *, 'funciones cortadas', (jsonb_array_length(datos->'sesiones'))::text || ' funciones propuestas, ' || sesiones_guardadas || ' guardadas'
  from publicados
  where jsonb_typeof(datos->'sesiones') = 'array' and jsonb_array_length(datos->'sesiones') > 31
) x
order by ciudad, titulo;
```

Notas: la hora del texto de A va en la zona del centro de México (las cuatro ciudades); la regla exacta de «otro día» de la app es por día en la zona
del sitio, así que A puede traer alguna noche larga de más (se revisa a ojo). En A también salen las exposiciones que se publicaron de un día.

## 7. Verificación

- `npm run lint` (0 errores; 2 avisos que ya estaban en archivos de pruebas ajenos), `npm run typecheck`, `npm test` (335 archivos, 5291 pruebas),
  `npm run inventario` («sin novedades»), `npm run medir` («64 pantallas × 4 anchos, sin novedades»; avisa que 2 pantallas bajaron de nodos y no lo
  acepté con `--aceptar`: lo decide el gestor) y `npm run build`: en verde.
- Pruebas nuevas, una por caso: `src/lib/costoDeAgenda.test.ts` (los cinco rangos, lo que no es rango, el donativo con cifras, lo de OL-441 que no
  cambia, la propuesta y editar sin tocar el costo), `src/lib/rutinas/publicarEvento.test.ts` (días seguidos sin sesiones, noche, en curso, taller
  sin sesiones, exposición con periodo en `fin` con y sin hora, temporada jueves a domingo de tres semanas, más de 31 funciones, dos el mismo día,
  precios y «Gratis» avisado), `scripts/instituciones/proponer.test.ts` (`fecha_fin` sin `hora_fin`, `sesiones`, errores nuevos, exposición, y el
  informe de `--simular` con sus avisos) y `src/lib/rutinas/formaEvento.test.ts` (lo que dice la bandeja; las sesiones ya no se cortan).
- Dos pruebas viejas cambiaron a propósito: «Donativo sugerido $50» ahora guarda «Cooperación sugerida: $50» sin nota, y la línea del festival en el
  informe dice su periodo («festival del 2026-10-30 al 2026-11-01») en vez de su primer día.
- Capturas 390×844 en [`docs/rediseno/capturas-556/`](../../../rediseno/capturas-556/), con la app compilada contra el respaldo local (sin base real):
  - `antes-01` / `despues-01`: la bandeja de San Luis con «Recital de guitarra clásica» propuesto del 25 al 27 de octubre sin sesiones. Antes, la
    tarjeta solo decía «25 oct, 6:00 pm» (se habría publicado de un día); ahora dice «Evento de 3 días · Del 25 al 27 de oct», como la feria de
    abajo.
  - `antes-02` / `despues-02`: editar «Feleal» (guardado «$120 a $250»). Antes «Revisa» decía «$120» y guardar lo recortaba; ahora dice
    «$120 a $250».

## 8. Lo que no se pudo probar

- Una corrida real de `proponer --simular` (necesita la base): se probó la parte pura (lo que arma `datos`, `comprobar` contra una base en memoria y el
  texto del informe).
- La consulta del §6 no se corrió contra ninguna base.
- No se probó en el iPhone del founder.
