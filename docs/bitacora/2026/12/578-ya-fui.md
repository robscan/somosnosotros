# 578 · OL-543 · «Ya fui» y «No me interesa»: la persona contesta y su Inicio cambia

**Fecha:** 2026-12-22 (martes). **Rama:** `ya-fui` (desde `inicio-banner-abajo`, `e2d4878f`). **Quién:** un chat operador abierto por el gestor de
cambios (Claude Fable 5.2, sin agentes, sin council, sin la API de pago). **Estado:** código, pruebas y una migración **sin aplicar**. Commit
local; sin subir. Nada está en producción.

**Lo pedido** (founder, 2026-12-22): «retoma el pedido de hacer que el usuario diga "Ya fui" a una exposición o taller». Es la pieza 2 de «Inicio
que responde» (OL-520, firmado el 2026-12-07; prototipo `docs/rediseno/prototipos/inicio-respuesta.html`, capturas 10, 11, 12 y 17 de
`docs/rediseno/capturas-554/`). Viene de su queja de fondo: en Inicio «nada cambia»; lo que ya viste o no te interesa debe poder quitarse.

## Qué quedó

**En Inicio, en el bloque «Exposiciones».** Cada exposición lleva a la derecha un botón «···» (también las de «Siguen abiertas»). Abre una hoja
con el título de la exposición y dos opciones:

- «Ya fui · Sale de tu Inicio y queda en tu historial.»
- «No me interesa · Sale de tu Inicio. Sigue en Buscar y en el mapa.»

Al tocar una, la exposición sale del bloque, el contador «Exposiciones · N» baja y abajo sale el aviso de siempre («Ya fuiste a «…»» o «Quitaste
«…» de tu Inicio») con «Deshacer» durante 7 segundos. Lo contestado se quita **antes** de aplicar el mínimo de tres a la vista (OL-542): si había
una plegada, sube a ocupar el sitio. Tampoco sale ya en «Recién anunciado». Sigue en Buscar, en el mapa, en la ficha del lugar y en su propia
ficha.

**El pie del bloque.** Debajo de «Siguen abiertas» aparece una línea: «Ya fuiste a 1 · quitaste 2 · Ver» (solo la parte que aplique; sin nada
contestado no hay pie). Cuenta las exposiciones contestadas que siguen abiertas en la ciudad que se está viendo.

**«Ver» (por confirmar con el founder).** No estaba diseñado. Se construyó la propuesta del gestor: una hoja en el mismo Inicio, «Ya no salen en
tu Inicio», con cada exposición contestada, qué se contestó («Ya fuiste» o «No te interesa») y «Deshacer» en su renglón. Sin pantalla nueva. Al
deshacer la última, la hoja se cierra sola.

**En la ficha de evento.** Una exposición que ya abrió y un taller que ya empezó llevan una pastilla más, «Ya fui», a la izquierda de las que ya
había. Marcada dice «Ya fuiste» en violeta; tocarla otra vez la quita. Un evento de un solo día, un festival o algo que ya terminó no la llevan.

**Dónde se guarda.** Con cuenta, en la base: tabla nueva `respuestas_evento`. Sin cuenta, en el teléfono (`localStorage`, hasta 300 respuestas;
las más viejas se van primero). Nadie más lo ve: no sale en el perfil ni en «quién va».

**`/privacidad`.** Una línea nueva: «Lo que contestas para ordenar tu Inicio: a qué exposición o taller dices «Ya fui» y qué quitas con «No me
interesa». Solo lo ves tú: no sale en tu perfil ni en «quién va». Con cuenta se guarda en ella y se borra con ella; sin cuenta se queda en tu
teléfono.» La frase de qué se borra con la cuenta lo incluye y la fecha de actualización pasa al 22 de diciembre de 2026.

## La migración: aplicada el 22 de diciembre (nota del gestor)

**Aplicada a producción el 2026-12-22 por el gestor**, con el «Aplícala» del founder (a «¿Aplico la migración `20261222100000_respuestas_evento.sql`
a la base de producción para que puedas probar "Ya fui" con tu cuenta en la vista previa?»), antes de unir el código. Con `npm run db:push` desde
esta rama: el ensayo (`--dry-run`) listó solo esta migración. Comprobado después, con pruebas dentro de transacciones que se deshacen: la tabla
existe con sus reglas por fila y 0 filas; una persona con sesión guarda y ve su respuesta; no puede guardar a nombre de otra; otra cuenta no la ve;
sin sesión no hay permiso. Producción siguió respondiendo 200 (el código publicado no usa la tabla). Lo que sigue en esta sección se escribió antes
de aplicarla.


`supabase/migrations/20261222100000_respuestas_evento.sql`. **No se aplicó a producción** (este chat no escribe en la base real ni corre
`db:push`). Solo se aplicó a la base de pruebas local que crea y borra `npm run test:db`.

- Crea `public.respuestas_evento`: persona, evento, respuesta (`fui` o `no_me_interesa`), fecha; una respuesta por persona y evento.
- Cada quien lee y escribe solo lo suyo (RLS con `auth.uid()`); quien no tiene sesión no tiene acceso. Se borra sola al borrar la cuenta o el
  evento.
- Solo añade: no toca nada que el código de hoy use. Se puede repetir sin daño.
- **Orden al publicar:** aplicar la migración **antes** de desplegar el código. Si el código saliera primero no se rompe nada a la vista (la
  lectura de respuestas es opcional y, si falla, Inicio sale como hoy), pero a quien tiene cuenta, contestar le diría «No se pudo guardar».

## Decisiones tomadas al construir (para que el gestor y el founder las vean)

1. **Tabla propia, no ampliar `asistencias`.** `asistencias` es pública (de ahí sale «quién va» y el contador «van»); «Ya fui» y «No me
   interesa» son privados y no deben contarse como gente que va.
2. **Contestar quita el «Me interesa» de esa persona en ese evento** (ya no es un plan pendiente); «Voy» no se toca. «Deshacer» lo repone. Y al
   revés: marcar «Me interesa» o «Voy» en la ficha borra un «No me interesa» anterior.
3. **Lo contestado en el teléfono antes de iniciar sesión** sigue valiendo en ese teléfono; no se sube a la cuenta al entrar.
4. **La ficha ofrece «Ya fui» sin pedir cuenta** (se guarda en el teléfono) y sin exigir que el evento esté «en tus planes».
5. **«Queda en tu historial»** es el texto firmado. Hoy el único sitio donde se ve lo contestado es la hoja de «Ver», y solo mientras la
   exposición sigue abierta. La respuesta queda guardada, así que un historial en Perfil se puede construir después sin perder nada. **Por
   confirmar con el founder** junto con «Ver».
6. **Tres pastillas en la ficha de un taller** («Ya fui», «Me interesa», «Voy»). No estaba dibujado. Con el aire normal no cabían en una línea al
   marcarlas y el aviso quedaba encima. Van con menos aire (`data-apretadas`) y «Ya fui» sin palomita (la palomita es de «Voy»). Caben en una
   línea a 390 y a 320, marcadas o sin marcar. A 320, con las tres en su forma más larga («Ya fuiste · Me interesa · Voy»), quedan 3 px a cada
   lado: justo, pero entero.
7. **La fecha de una exposición nunca se recorta junto al «···».** El botón le quita sitio al texto. A 390 con letra de 16 cabe todo como en lo
   firmado (una línea; lo último cede con «…»). Pero en un iPhone la letra de fábrica es un 6 % más grande y «Últimos días · hasta el sáb 10 de
   oct» se cortaba por la derecha. Ahora, si la fecha sola no cabe, parte renglón (clase `cuandoEntero` en `ui/Renglon.module.css`); si cabe,
   todo sigue en una línea. Con «Te interesa» o «Se canceló» delante, la línea va como texto corrido (la clase `corrido` que ya existía,
   OL-528).

## «Ya fui» a un taller dentro de Inicio: decidido y construido (segundo commit)

El pedido dice «a una exposición o taller». Lo firmado pone el «···» solo en lo que dura, que en Inicio son las exposiciones; para el taller no
había diseño, así que el primer commit lo dejó solo en su ficha y se le preguntó al founder: «¿Cómo se dice «Ya fui» a un taller dentro de
Inicio?», con dos salidas: dejarlo solo en su ficha, o «···» también en sus renglones de cada día, junto a «Voy».

**Respuesta del founder (2026-12-22): «“···” en sus renglones».** Se construyó eso:

- **El renglón.** Un taller sale en Inicio por sesiones, una en cada día. Cada uno de esos renglones lleva ahora dos botones: «···» y, a su
  derecha, el «Voy» de siempre. «Voy» no se mueve del borde (queda en la misma columna que en los demás renglones del día) y los dos van pegados,
  de 44 × 44 cada uno, hermanos del enlace: al título le quitan solo el ancho de un botón. Lo demás del día (conciertos, charlas) sigue con «Voy»
  solo. Las tarjetas de «Hoy» siguen sin botones; cuando «Hoy» trae tan poco que sale como lista, el renglón del taller sí lleva los dos.
- **La hoja.** La misma de las exposiciones, con el título del taller. **«Ya fui» solo sale si el taller ya empezó** (no se puede haber ido a
  algo que no ha empezado); antes de eso la hoja trae solo «No me interesa». Por la misma razón, una exposición del bloque que todavía no abre
  (el bloque enseña también las que abren esta semana) ofrece ahora solo «No me interesa»: es la misma regla de la ficha, que tampoco le pone
  «Ya fui» hasta que abre. En el primer commit Inicio ofrecía las dos también a esas.
- **Al contestar** salen de Inicio **todas las sesiones que le faltan** a ese taller: de «Hoy» y de cada día. El resumen del día baja («3 eventos»
  pasa a «2 eventos») y un día que solo tenía ese taller deja de salir. Sale el aviso con «Deshacer», que las devuelve todas. Lo mismo pasa si
  se contestó desde la ficha.
- **El pie.** «Ya fuiste a 1 · quitaste 2 · Ver» cuenta ahora también los talleres contestados, junto a las exposiciones, y «Ver» los lista con su
  «Deshacer». Sigue en su sitio, bajo «Exposiciones»; en una ciudad sin exposiciones va solo en ese mismo lugar.

**Decisiones de esta parte, por confirmar con el founder** (no había dibujo):

8. **«···» a la izquierda de «Voy».** «Voy» es lo que más se toca y se queda donde la mano ya lo busca.
9. **La sesión y el precio bajan a su propia línea** en los renglones con dos botones. Junto a la hora ya no cabían: a 390 «Sesión 1 de 3» se
   cortaba en «Sesión 1 de …». Ahora el renglón del taller tiene una línea más (hora / «Sesión 1 de 3 · $300» / lugar). Los renglones con un solo
   botón no cambian.
10. **A 320 se pierde texto**: al título le quedan 112 px; «Taller de grabado en linóleo» termina en «grabado en…» y el precio se corta
    («Sesión 1 de 3 · …»). La hora, el número de sesión y el lugar se leen enteros. Es lo que cuesta el segundo botón en el teléfono más angosto.
11. **Una exposición que todavía no abre no ofrece «Ya fui» en Inicio** (solo «No me interesa»), igual que en su ficha. El prototipo firmado
    solo dibujaba exposiciones ya abiertas.
12. **Los talleres cuentan en el pie que está bajo «Exposiciones».** Es el único sitio donde hoy se ve y se deshace lo contestado; si el founder
    quiere otro lugar para lo de los talleres, se mueve.

## Qué cambió en el código

- `supabase/migrations/20261222100000_respuestas_evento.sql` y su prueba `supabase/tests/pg/respuestas-evento.test.mjs`.
- `src/lib/respuestasEvento.ts` (regla y textos: quién puede decir «Ya fui», el aviso, el pie, lo guardado en el teléfono) con sus pruebas.
- `src/lib/portadaInicio.ts`: `exposicionesDeLaPortada` recibe las respuestas, quita lo contestado antes del mínimo y devuelve `contestadas`.
- `src/lib/cargarAgenda.ts`: lee las respuestas de quien tiene sesión (lectura opcional).
- `src/lib/decisionesVisita.ts`: recuerda lo contestado en la visita para que una página vieja no lo devuelva al volver atrás.
- `src/app/eventos/acciones.ts`: `responderEvento` (guardar, quitar, reponer el interés).
- `src/components/inicio/RespuestasExposicion.tsx` y `.module.css`: el «···» con su hoja, el pie y la hoja de «Ver».
- `src/components/useRespuestasEvento.tsx` y `useRespuestasDelTelefono.ts`: el estado en pantalla, con cuenta o sin ella.
- `src/components/inicio/PortadaPorTiempo.tsx`, `src/components/RenglonEvento.tsx` (acepta otra acción en el sitio del botón),
  `src/components/ui/Renglon.module.css`.
- `src/app/eventos/[id]/Asistencia.tsx`, `page.tsx` y `src/components/ui/Ficha.module.css`: la pastilla «Ya fui».
- `src/app/privacidad/page.tsx`.
- Respaldo local (`scripts/ops/auditoria-ui/respaldo-local/server.mjs`): guarda en memoria las respuestas y el quitar y reponer del interés.
  `scripts/ops/auditoria-ui/capturar-ya-fui.mjs` (nuevo) y su párrafo en el README.
- `src/components/BotonesSinParpadeo.componentes.test.mjs`: su simulación de las acciones de evento no conocía `responderEvento` y dejaba de
  compilar; se le añadió.

Segundo commit (el taller en Inicio):

- `src/lib/portadaInicio.ts`: `diasSinLoContestado` quita de la lista de la portada las sesiones de lo contestado y lo devuelve una vez.
- `src/components/inicio/PortadaPorTiempo.tsx`: el «···» de un taller en sus renglones de día; «Ya fui» solo si ya empezó (o, la exposición, si
  ya abrió); el pie cuenta exposiciones y talleres.
- `src/components/RenglonEvento.tsx` y `src/components/ui/Renglon.module.css`: un renglón puede llevar dos acciones (una columna más en la
  rejilla, sin anidar nada) y entonces lo demás baja a su línea.
- `src/components/inicio/RespuestasExposicion.tsx`: la hoja puede salir sin «Ya fui».
- `scripts/ops/auditoria-ui/capturar-ya-fui.mjs` y su párrafo del README: el recorrido del taller en Inicio.

## Verificación

- `npm run lint`: 0 errores (2 avisos que ya estaban, en archivos ajenos). `npm run typecheck`: bien.
- `npm test`: 340 archivos, 5 434 pruebas pasan. Nuevas: la regla (`respuestasEvento`, 20), la acción (`responderEvento`, 9), lo contestado en
  la portada (6), en las decisiones de la visita (8) y en la carga de la agenda.
- Pruebas de componente con toques reales (clic por coordenadas): Inicio 17 de 17 (7 nuevas: el «···» a la vista y plegado, las dos respuestas,
  «Deshacer», el pie, «Ver», todo contestado, con cuenta y con fallo al guardar); ficha de evento 11 de 11 (7 nuevas: exposición, quitar,
  taller a 390 y a 320, sin sesión, fallo, borrar un «No me interesa»). La suite
  entera (`npm run test:componentes`): 834 de 834.
- `npm run test:db` contra la base de control local: 138 migraciones, 3 280 comprobaciones, 0 fallos (eran 3 260). La prueba nueva comprueba
  que cada quien ve y escribe solo lo suyo, que sin sesión no hay acceso, que solo valen las dos respuestas y que se borra con la cuenta y con
  el evento.
- `npm run inventario`: sin novedades.
- `npm run medir`: 65 pantallas × 4 anchos, «sin novedades». Cuatro pantallas crecieron y su presupuesto de nodos se anotó **a mano** en
  `medidas.aceptadas.json`, sin tocar el de las demás: las tres de Inicio (`01-inicio`, `s01-inicio-sesion`, `s28-inicio-banner-compartir`)
  suben 4 cada una (un «···» con su icono en cada una de sus dos exposiciones) y `s24-ficha-exposicion` sube 2 (la pastilla «Ya fui»). Los dos
  fallos que el gestor avisó que ya traía `main` (`s09-novedades` y `s15-alta-evento-pasos`) **aquí no salieron**: esas dos pantallas midieron
  lo que dice su presupuesto, en tres corridas. No se tocaron.
- `capturar-ya-fui.mjs` contra el respaldo: 92 comprobaciones, todas pasan (posiciones, toques de 44 o más, contador, pie, aviso que no tapa
  las pastillas, persistencia con cuenta tras recargar, fecha sin recortar con la letra del iPhone).

**Del segundo commit (el taller en Inicio), con el código final:**

- `npm run lint`: 0 errores (los mismos 2 avisos ajenos). `npm run typecheck`: bien.
- `npm test`: 340 archivos, 5 438 pruebas pasan (4 nuevas: las sesiones de lo contestado salen de los días, se cuentan una vez, el día que
  queda vacío deja de salir, lo que ya no saldría no cuenta).
- Pruebas de componente con toques reales: Inicio 22 de 22 (5 nuevas: «···» a la izquierda de «Voy», de 44, pegados y sin que el enlace los
  pise, con «Voy» en la misma columna que en los demás renglones; «Ya fui» a un taller empezado saca todas sus sesiones y «Deshacer» las
  devuelve; a un taller sin empezar y a una exposición sin abrir, solo «No me interesa»; el pie y «Ver» con talleres y exposiciones juntos;
  una ciudad sin exposiciones). La suite entera: 839 de 839.
- `npm run inventario`: sin novedades. (Un primer intento pegaba los dos botones con un margen negativo y el inventario lo rechazó; se cambió
  por una rejilla sin separación y un margen normal en el enlace. Mide lo mismo.)
- `npm run medir`: 65 pantallas × 4 anchos, «sin novedades». Esta vez no hubo que anotar ningún presupuesto.
- `capturar-ya-fui.mjs`: 120 comprobaciones, todas pasan (28 nuevas, del taller en Inicio a 390 y a 320).
- `npm run test:db` no se repitió: este commit no toca la base ni su prueba.

## Capturas (`docs/rediseno/capturas-578/`)

Chrome de la Mac (playwright-core), teléfono a 390×844 y 320×693, contra el respaldo local (reloj fijo en el 7 de octubre de 2026; datos de
demostración, cuatro exposiciones en San Luis). Cada una abierta y revisada; se miraron las originales, no las comprimidas.

- `01-exposiciones-con-mas-390` y `-320`: «Exposiciones · 4» con tres a la vista, cada una con su «···» violeta a la derecha, y «Siguen
  abiertas · 1 exposición». A 320 la fecha larga parte renglón («Últimos días · hasta el / sáb 10 de oct») en vez de cortarse.
- `02-siguen-abiertas-390` y `-320`: el plegado abierto; su exposición también lleva «···».
- `03-hoja-mas-390` y `-320`: la hoja con el título de la exposición y las dos opciones, cada una con su icono (palomita, ojo tachado) y su
  explicación. A 320 las explicaciones van en dos líneas, enteras.
- `04-tras-ya-fui-390` y `-320`: tras «Ya fui»: «Exposiciones · 3», la plegada subió, pie «Ya fuiste a 1 · Ver» y el aviso «Ya fuiste a
  «Improntas de la memoria (demo)»» con «Deshacer».
- `05-pie-con-las-dos-390` y `-320`: tras un «No me interesa» más: «Exposiciones · 2» y pie «Ya fuiste a 1 · quitaste 1 · Ver».
- `06-ver-lo-contestado-390` y `-320`: la hoja «Ya no salen en tu Inicio» con las dos exposiciones, qué se contestó y «Deshacer» en cada una.
- `07-tras-deshacer-en-la-lista-390` y `-320`: tras deshacer una: vuelve al bloque («Exposiciones · 3»), la hoja se queda con la otra y el pie
  dice «Quitaste 1 · Ver».
- `08-con-cuenta-tras-recargar-390`: con cuenta, después de recargar la página: lo contestado sigue fuera y el pie sigue ahí.
- `09-ficha-exposicion-390` y `-320`: ficha de una exposición abierta: «Ya fui» y «Me interesa», en una línea, centradas.
- `10-ficha-exposicion-ya-fuiste-390` y `-320`: marcada: «Ya fuiste» en violeta con su palomita y el aviso encima de las pastillas, sin taparlas.
- `11-ficha-taller-390` y `-320`: ficha de un taller que ya empezó: «Ya fui», «Te interesa» y «Voy» en una línea.
- `12-ficha-taller-ya-fuiste-390` y `-320`: marcada: «Ya fuiste · Me interesa · Voy» (el interés se fue al contestar) y el aviso encima. A 320
  las tres llegan a 3 px de cada borde.
- `13-privacidad-390`: la línea nueva de `/privacidad`.
- `14-letra-de-iphone-390` y `-375`: Inicio con la letra de fábrica del iPhone (17): la fecha larga parte renglón bajo su texto y las cortas
  siguen en una línea.

Del taller en Inicio (segundo commit; reloj en el viernes 9 de octubre a las 7:00 pm, con el taller ya empezado, salvo la 18):

- `15-taller-con-mas-390` y `-320`: «Hoy · 1» con el taller como renglón: «···» y «Voy» pegados a la derecha, «Voy» en el borde como siempre;
  hora en violeta, «Sesión 1 de 3 · $300» en su línea y «ACHE Galería» debajo. Abajo, «Exposiciones · 4» igual que antes. A 320 el título
  termina en «grabado en…» y el precio se corta («Sesión 1 de 3 · …»).
- `16-hoja-de-taller-390` y `-320`: la hoja con el título «Taller de grabado en linóleo» y las dos respuestas. A 320 las dos notas parten en
  dos líneas, enteras.
- `17-taller-tras-ya-fui-390` y `-320`: tras «Ya fui»: bajo «Siguen abiertas» sale el pie «Ya fuiste a 1 · Ver», el aviso «Ya fuiste a «Taller
  de grabado en linóleo»» con «Deshacer» flota sobre la barra sin tapar el pie, y «Mañana · 1» ya no trae el taller. A 320 el aviso parte en
  dos líneas.
- `18-hoja-de-taller-sin-empezar-390`: miércoles 7, el taller empieza el viernes: sus renglones del viernes 9 y del domingo 11 llevan «···» y
  «Voy», y la hoja trae solo «No me interesa». Los otros renglones («Cine de barrio», la charla) llevan solo «Voy», alineado con el del taller.

**Contra lo firmado** (`capturas-554/10-menu-de-una-exposicion.png` y `11-ya-fui.png`, y el prototipo medido en el navegador): el «···» mide
44×44 y termina en x = 370 (igual); la hoja lleva el título y dos renglones de 59 de alto (igual); el pie va después de «Siguen abiertas», a
20 del borde, en gris de 15 con «Ver» en violeta y negrita (igual); el aviso mide 350×52 y flota a y = 720 (igual); la nota de la exposición va
en una línea y lo último cede con «…» (igual a 390 con letra de 16). Diferencias: el prototipo no dibujaba «Ver», ni las pastillas de la
ficha, ni el caso de la letra más grande; son las decisiones 5, 6 y 7 de arriba.

## Lo que no se pudo probar

- **El iPhone del founder (Safari).** Todo se vio en el Chrome de la Mac a tamaño de teléfono. La letra del iPhone se imitó subiendo la letra
  raíz a 17; no es Safari.
- **La base real.** La migración no se aplicó; los permisos se probaron en PostgreSQL local (`test:db`) y el flujo con cuenta contra el
  respaldo local, que imita a Supabase.
- **`npm run medir` y las capturas** se corrieron en una copia de la carpeta sin `.env` (los scripts se niegan a correr donde hay uno), con el
  mismo código. El segundo commit se hizo y se verificó entero en un árbol de trabajo aparte de la rama `ya-fui` (también sin `.env`), porque
  la carpeta principal había vuelto a `main`.
- **El taller en Inicio con muchas sesiones o con «Hoy» en tarjetas.** El respaldo trae un taller de tres sesiones y «Hoy» con un solo evento
  (sale como lista). Que las tarjetas de «Hoy» no lleven botones se sabe por el código (no se tocaron), no por una captura con el taller ahí.

## Pendiente

- Revisión del gestor y «publica» del founder. Al publicar: **primero la migración, luego el código**.
- Que el founder confirme «Ver» (la hoja en Inicio) y qué es «tu historial».
- Que el founder vea el taller en Inicio en su iPhone y confirme las decisiones 8 a 12 (dónde va el «···», la línea propia de la sesión, lo
  que se corta a 320, la exposición que aún no abre y que los talleres cuenten en el pie de «Exposiciones»).
