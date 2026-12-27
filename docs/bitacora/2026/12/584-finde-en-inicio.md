# 584 · OL-548 · «Tu fin de semana» es el primer bloque de Inicio, y la fecha puesta se quita con su ✕

**Fecha:** 2026-12-26. **Rama:** `finde-en-inicio` (desde `origin/main` `d19d0a31`; lleva dentro el prototipo firmado, bitácora
[583](583-prototipo-inicio-filtros.md)). **Quién:** el chat que hace de gestor estos días, sin agentes. **Sin migración.** **Producción:** solo se leyó
la agenda pública y se comprobó que existen las columnas y los permisos que usa lo nuevo. **Estado:** construido y comprobado en esta Mac; en su PR,
sin unir: espera la prueba del founder en su iPhone y su «publica».

Es la primera de las dos piezas del prototipo firmado. La segunda, los filtros en todas las secciones (OL-550), va después porque toca los mismos
archivos.

## El pedido (founder, 26 de diciembre de 2026, textual)

- «Al entrar a la notificación puedo ver mi listado sugerido, pero al seleccionar otro filtro o ver todo el fin de semana, como puedo bombear
  [volver] a ver esas sugerencias? Deberían aparecer en inicio de manera natural? Te reto a mejorar esa propuesta.»
- «Firmo», al prototipo «Tu fin de semana y los filtros».

## Qué cambia

1. **El bloque vive en Inicio.** Del jueves a las 7 pm al domingo, en la hora de la ciudad, «Tu fin de semana» es lo primero, con cuenta o sin ella. Cada
   plan dice cuándo, cuánto y dónde, y por qué te toca si hay algo que decir («Sigues este lugar», «Te interesa»).
2. **El aviso abre Inicio, no una pantalla aparte.** A quien le llegó, los mismos tres que decía. Las direcciones de los avisos ya enviados
   (`/?ver=tu-fin-de-semana`) siguen valiendo.
3. **«Ver todo» pone el filtro «Fin de semana».** Los planes que cumplen lo que está puesto siguen arriba de la lista. Al quitarlo, la portada vuelve
   con su bloque.
4. **Lo puesto va en una segunda fila, cada cosa con su ✕, la fecha también.** Antes la fecha era lo único que no la llevaba. Al bajar se queda esa fila y
   se va la de ciudad, «Cuándo» y «Filtros»; al subir un poco vuelven las dos.
5. **La pestaña Inicio y el logotipo quitan los filtros.** Antes limpiaban la dirección y la pantalla seguía filtrada: ahora los filtros viven solo en
   la dirección.
6. **«No me interesa» y «Ya fui» traen otro plan** del mismo día (por una exposición, otra; si no hay, el mejor de los que quedan), con «Deshacer». Lo
   que ya terminó se va solo. Lo que está en el bloque no se repite más abajo, y lo que quitaste tampoco sale al filtrar.
7. **Al pie, una sola vez: «¿Te los mando los jueves a las 7 pm?».** «Sí» enciende «Mi fin de semana» con la ciudad que se está viendo y, si hace falta,
   pide el permiso del teléfono en ese mismo toque.

## Los toques

| Para… | Antes | Ahora |
| --- | --- | --- |
| Quitar «Fin de semana» | 3 | 1 |
| Volver a tus tres planes tras «Ver todo» | No se podía | 1 |

Los demás de la tabla firmada (poner con 2, tres filtros con 4, quitarlos con 1) son de la segunda pieza.

## Contra lo firmado

Las mismas diez escenas, con la misma agenda, montadas con el prototipo firmado y con el código nuevo, y restadas punto por punto:

- **Portada** (tras el aviso, al abrir la app, sin cuenta, «No me interesa», el sábado, un fin de semana con poco y a 320): iguales. En cada pantalla
  cambian lo bastante para verse, como mucho, 2 puntos.
- **Con filtros** (tras «Ver todo», al bajar y a 320): lo que falta es de la segunda pieza, es decir, las opciones blancas con su número, la línea «32
  resultados» y las exposiciones al final.

El bloque mide 454 px con su aire de arriba, y 506 con la pregunta. A 390 × 844 el título de «Hoy» se ve sin bajar. Al bajar por una lista filtrada
quedan dos franjas fijas, 97 px (antes, 93).

## Por confirmar con el founder

Quedan como están escritos si no dice otra cosa.

1. **Sin tres planes con motivo no hay bloque ese fin de semana**, igual que el aviso. Motivo es lo que sigues, lo destacado, o una exposición nueva o en
   sus últimos días. Con la agenda de hoy, el fin de semana del 1 al 3 de enero todavía no junta tres para quien no sigue nada, en ninguna ciudad. En San
   Luis Potosí son dos: basta destacar uno más antes del jueves 31 a las 7 pm.
2. **La pregunta la ve quien tiene cuenta, nunca eligió «Mi fin de semana» y puede recibir avisos en ese teléfono.** Si no la contesta, sigue ahí hasta
   el domingo y no vuelve. La ✕ es «No, gracias». Las dos respuestas se cambian en Ajustes.
3. **Un evento con varias funciones** sale en el bloque con la suya; las demás siguen en sus días.
4. **En teléfonos de 360 px o menos, «···» y «Voy» van uno sobre otro** también en los talleres de Inicio, como se firmó para el bloque.

## Lo que encontré al construirlo

- **«Al abrirla, toca Activar» manda a un botón que no está.** Se le dice a quien instala la app en el iPhone (`ConsentimientoAvisos.tsx`,
  `AvisosPerfil.tsx`, `TelefonoAun.tsx` y `HojaInstalar.tsx`), pero la tarjeta que lo traía, `ActivarAvisos`, se quedó en Agenda cuando la app pasó a
  abrir en Inicio. Hoy se activa al pie de Novedades o en Ajustes, y la pregunta nueva ya lo dice («toca Activar en Novedades»). Se le propone al founder,
  aparte, poner esa tarjeta en Inicio.
- **La medición de pantallas siempre corría en miércoles**, así que nada que saliera de jueves a domingo se medía. Al medirlo aparecieron dos toques de menos
  de 44 («Ver todo» y «Sí»), ya corregidos. Ahora una pantalla puede traer su propio día (`ahora`, en `pantallas-sesion.json`): se miden también el Inicio
  del jueves y uno con filtros puestos.

## Límites conocidos

- Los tres se fijan con lo que había el jueves a las 7 pm. Lo que se publica, se empieza a seguir o se destaca después no los cambia; sí pueden
  cambiarlos quien retira un «Voy» de antes, quien pasa después de «Me interesa» a «Voy» y la administración si vuelve a destacar algo o lo quita.
- El domingo, «Ver todo» pone solo ese día, y su chip dice «Hoy».
- La pregunta aparece un instante después que el bloque y baja lo de abajo 52 px.
- En el primer momento, antes de saber si hay bloque, la app enseña la silueta del Inicio de siempre: puede haber un salto pequeño.
- Quien dice «Sí» en un teléfono sin avisos los da de alta también para «Mis planes» y «Lo que sigo», como cualquier alta; «Deshacer» lo quita todo.
- Si la app se queda abierta hasta el lunes, Inicio sigue con lo del domingo hasta que se vuelve a cargar, como hoy.

## Para quien lo mantenga

- **Las reglas:** `src/lib/finDeSemana.ts` (qué días sale, `semanaDelBloque`; los tres, `elegirFinDeSemana`, la misma función del aviso; los que esperan,
  `suplentesDe`; lo que se enseña ahora mismo, `vigentes`).
- **Lo que lee el servidor:** `cargarFindeDeInicio`, en `src/lib/finDeSemanaServidor.ts`. Si algo falla, Inicio sale como siempre, sin el bloque.
- **La pantalla:** `src/components/Inicio.tsx`, `inicio/TuFinDeSemana.tsx` e `inicio/PreguntaJueves.tsx`. La segunda fila es `puestos`, de `ui/Cabecera`, y
  «Ver todo» es `accion`, de `ui/Grupo`: las dos quedan listas para la segunda pieza.

## Qué probar en el iPhone

1. Con la vista previa abierta de jueves a domingo: ver los tres planes arriba, tocar «Ver todo» y quitar «Fin de semana» con su ✕.
2. Poner otro filtro y tocar la pestaña Inicio: vuelve la portada con el bloque.
3. En «···» de un plan, «No me interesa»: entra otro (si lo hay); «Deshacer» lo regresa.
4. El jueves 31 a las 7 pm, tocar el aviso de verdad: abre Inicio con esos tres.

## Capturas (`docs/rediseno/capturas-584/`, todas abiertas y miradas; comprimidas con `comprimir.mjs`)

La app real contra el respaldo local (datos inventados), a 2×, de 390 × 844 salvo que se diga otra cosa. Reloj: jueves 8 de octubre de 2026, 7:05 pm.

1. `01-abrio-la-app-390.png` — al abrir la app con cuenta: los tres planes, «Ver todo», la pregunta del pie y, debajo, «Hoy».
2. `02-tras-el-aviso-390.png` — al tocar el aviso: el mismo Inicio; no hay pregunta porque ya lo tiene encendido.
3. `03-ver-todo-390.png` — tras «Ver todo»: «Fin de semana ✕» en la segunda fila, los tres arriba y, debajo, «Mañana».
4. `04-al-bajar-390.png` — al bajar por esa lista: quedan fijos solo «Fin de semana ✕» y el título del grupo.
5. `05-no-me-interesa-390.png` — sin cuenta, quitado uno: entra otro en su sitio y abajo está «Deshacer».
6. `06-te-llegan-390.png` — tras «Sí»: la pregunta ya no está y abajo dice «Te llegan los jueves a las 7 pm», con «Deshacer».
7. `07-sabado-390.png` — el sábado a la 1 pm: el plan del viernes ya se fue; quedan dos.
8. `08-sin-cuenta-390.png` — sin cuenta: tres planes, sin porqué ni pregunta.
9. `09-iphone-pasos-390.png` — «Sí» en un iPhone sin instalar la app: los cinco pasos.
10. `09-iphone-falta-un-paso-390.png` — al cerrarlos: «Falta un paso: instálala y, al abrirla, toca Activar en Novedades».
11. `10-angosto-320x568.png` — a 320 × 568: «···» y «Voy» uno sobre otro; la hora y el precio bajan alineados con el texto.
12. `11-angosto-filtros-320x568.png` — a 320 × 568 con «Fin de semana» puesto.
13. `12-escritorio-1440x900.png` — a 1440 × 900.
14. `13-firmado-y-construido.png` — lo firmado junto a lo construido, al abrir la app y tras «Ver todo».

## Cómo regenerarlas

```
node scripts/ops/auditoria-ui/capturar-tu-fin-de-semana.mjs <capturas> inicio
node scripts/ops/auditoria-ui/comprimir.mjs docs/rediseno/capturas-584 <capturas>/*.png
```

La última se armó aparte, con el prototipo y sus datos.

## Verificación

Con el código final:

- `npm run lint`: 0 errores (2 avisos de antes, en archivos que esta rama no toca). `npm run typecheck`: bien. `npm test`: 344 archivos, 5 527 pruebas, en
  verde. `npm run inventario`: sin novedades.
- `npm run test:componentes`: 859 de 859.
- `npm run medir`: 67 pantallas a 4 anchos, sin novedades. A 320 px, Inicio baja de nodos (las tres puertas van sin icono) y queda anotado.
- `npm run medir -- --letra=2`, con la letra al doble: Inicio y el bloque, bien. Salen 11 detalles en otras pantallas, los mismos 11 que en `main`: uno en
  Novedades y diez en pantallas de administración, todos a 320 px (uno, también a 390).
- `capturar-tu-fin-de-semana.mjs` con toques en el centro de cada control: 39 comprobaciones de Inicio y 15 de Ajustes, todas bien.
- `npm run test:db` no hace falta: no hay migración ni cambia ninguna función de la base.

**Sin probar:** en el iPhone del founder, y con sus planes de verdad.
