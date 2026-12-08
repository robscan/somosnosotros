# 561 · OL-527 · Programar la campaña «Tu año» de diciembre (tramo 2 de OL-524)

**Fecha:** 2026-12-07 (lunes, por la noche). **Rama:** `campana-tu-anio-programar` (desde `main` `c6af6211`, con OL-524 ya unido). **Quién:**
operador del gestor de cambios (Claude Opus 5.5, árbol de trabajo aislado, sin agentes). **Estado:** código con **una migración que se aplica
antes de desplegar**; rama subida sin PR, como pidió el gestor (el founder no tiene tokens el miércoles y la campaña empieza el viernes 11 a las
12:00 pm). Nada se publicó de verdad ni se tocó producción, Instagram o Facebook: todo se probó contra la base local y el respaldo local con un
Instagram de mentira.

Lo firmado (founder, 2026-12-07, «firmo»): solo San Luis Potosí, lugares con 3 o más eventos de 2026, dos por día a las 12:00 pm y a las 4:00 pm
(hora de San Luis) del viernes 11 al jueves 31 de diciembre, publicación y su historia con la felicitación que ya hace OL-524.

## Qué hace

1. **Guarda el calendario y programa cada lugar en la cola de siempre.** Tabla nueva `instagram_campana` (lugar, día y hora, estado
   programado · quitado · publicado · no salió, con el motivo, y su trabajo en la cola). Solo la administración la lee; nadie la escribe directo.
   Cada lugar entra una sola vez y cada hora la tiene un solo lugar. Cada fila deja su trabajo en `redes_trabajos` con la misma pieza de OL-524
   (`pedido.pieza = "tu-anio"`) y la marca `pedido.campana`, esperando su hora: el latido de cada minuto lo toma solo.
2. **Lo programado no cuenta como «en camino».** Antes, un trabajo de un lugar sin día de la semana contaba como «se está publicando» aunque fuera
   para dentro de dos semanas: la hoja «Publicar en Instagram» del lugar habría dicho «Ya se está publicando» y la base habría dicho «duplicado».
   Ahora las tres reglas iguales (`redes_encolar_ficha`, `redes_encolar_tu_anio` y `enInstagramDeFicha`) tratan lo de la campaña como lo de la
   semana: solo cuenta cuando le falta un minuto o menos, o ya se publica. La hoja de «Tu año» de un lugar en la campaña dice el día que le toca.
3. **Se revisa otra vez justo antes de publicar.** Que siga en la campaña, que se vea y no sea privado, que no esté en «Fuera de Instagram», que
   siga en San Luis, que su «Tu año» no haya salido ya este año y que tenga 3 o más eventos con la cuenta de «Tu año» de ese momento. Si algo
   falló, no sale, su fila dice por qué en una frase llana («Tiene 2 eventos este año y la campaña pide 3 o más: no se publicó.») y llega el aviso
   al teléfono como con los demás fallos, abriendo la pestaña «Semana».
4. **No gasta el turno de «Lugar de la semana».** Lo publicado se anota con su pieza (OL-524), así que la regla de los seis meses no lo cuenta.
   Y el armado de los miércoles (y las sugerencias de los días vacíos) ya no elige como «Lugar de la semana» a un lugar que tiene su «Tu año» esa
   misma semana.
5. **En Administración › Instagram › Semana**, debajo de los siete días, el bloque «Campaña «Tu año»»: el resumen de toda la campaña («42 lugares
   del vie 11 al jue 31 de dic · 2 publicados · 40 programados») y un renglón por lugar de la semana elegida, como los días. Tocarlo abre su hoja:
   **Quitar** y **Mover** (otro día de aquí al 31 y 12:00, 2:00 o 4:00 pm); uno quitado se puede **volver a programar**; lo publicado ya no
   se cambia. Sin pantallas nuevas.
6. **El guion de siembra** `scripts/redes/campana-tu-anio.mjs <calendario.csv> [--escribir]`: lee el calendario propuesto, vuelve a mirar la regla
   en cada renglón, imprime la lista (entra · AVISO · FUERA, con el porqué) y solo guarda con `--escribir`. Sembrar dos veces no duplica nada.

## Cómo se pone en marcha (en este orden)

1. Aplicar la migración `20261208100000_campana_tu_anio.sql` (solo agrega; redefine las dos funciones de encolar con la regla nueva; el código de
   hoy sigue funcionando con ella).
2. Desplegar el código.
3. Desde la carpeta principal del repositorio (la que tiene el `.env`; el calendario está en la carpeta privada de al lado, fuera de git),
   primero sin escribir y revisar la lista:
   `node scripts/redes/campana-tu-anio.mjs ../privado/gestor/campana-tu-anio/calendario-propuesto-2026-12-11-umbral3.csv`
4. Si la lista está bien, lo mismo con `--escribir` al final. Debe quedar antes del viernes 11 a las 12:00 pm.

## Pruebas

- `npm run lint` (sin errores; los avisos son de archivos ajenos), `npm run typecheck`, `npm test` (334 archivos, 5290 pruebas, todo verde), `npm run inventario`
  (sin novedades), `npm run test:db` (136 migraciones, 3244 comprobaciones, todo verde: la migración dos veces, permisos, cada regla de sembrar, quitar y mover, la
  hoja «Publicar» que ya no se bloquea con lo programado, lo publicado que ya no se cambia y la felicitación que no gasta el turno de la ficha).
- Pruebas del trabajador (`trabajar.test.ts`): sale con todo en regla y su fila queda publicada; con menos eventos, en «Fuera de Instagram», en
  otra ciudad o quitada no sale y su fila dice por qué; si ya salió a mano este año, no sale otra vez.
- De punta a punta contra el respaldo local (`scripts/ops/auditoria-ui/capturar-campana-tu-anio.mjs`, reloj del 7 de octubre): el guion sin
  escribir no guarda; con `--escribir` programa; otra vez no duplica; el bloque en la pestaña; Mover; Quitar; Volver a programar; llega la hora y el
  trabajador publica la felicitación y su historia en el Instagram de mentira; la fila queda «Publicado». Capturas a 390×844 en
  `docs/rediseno/capturas-561/` (abiertas y revisadas):
  - `01-semana-con-campana.png`: el bloque al fondo de la semana, con su resumen («1 lugar el vie 9 de oct · 1 programado») y el museo de demo
    «Vie 9 · 12:00 pm · Tu año · Programado», entero en la pantalla.
  - `02-hoja-mover.png`: la hoja con los días y las horas; abajo «Quitar» y «Mover». Con el reloj de octubre salen 40 días; en diciembre serán los
    que queden hasta el 31.
  - `03-quitado.png`: el renglón «Quitado» y el resumen «Ningún lugar programado · 1 quitado».
  - `04-publicado.png`: ya publicado, «Publicado» en verde, y el resumen «1 lugar el sáb 10 de oct · 1 publicado».
  - `guion-sin-escribir.txt` y `guion-escribir.txt`: lo que imprime el guion (entra el museo; quedan fuera un lugar con 0 eventos y un renglón ya
    pasado). `recorrido.txt`: cada toque y lo que había debajo.

## Por confirmar (decidí para no detenerme)

1. **Un lugar cuyo «Tu año» ya salió a mano este año** no sale otra vez: el guion lo deja fuera y, si pasa después de sembrar, el trabajador
   lo marca «Ya estaba en Instagram: no se publicó otra vez.».
2. **Choque con «Lugar de la semana»**: el armado nuevo evita a los lugares de la campaña esa semana. Las semanas que ya estaban armadas no se
   cambian solas: el guion avisa «también es Lugar de la semana esa semana» y se decide a mano cuál quitar.
3. **Lugares con menos de 3 eventos hoy que llegan a 3 antes de su día** (columna `eventos_ese_dia` del calendario): entran con aviso; al
   publicar se cuentan otra vez y, si no llegaron, no salen.
4. **Mover** ofrece 12:00, 2:00 y 4:00 pm, de hoy al 31 de diciembre.
5. **El aviso al teléfono** sale por cada publicación de la campaña (unos 42 en tres semanas), a quien conectó Instagram, como los días de la semana.
6. **«Este año»** para «ya salió» empieza el 1 de enero (la misma regla que la hoja de «Tu año»).

## Archivos

Migración `supabase/migrations/20261208100000_campana_tu_anio.sql` y su prueba `supabase/tests/pg/campana-tu-anio.test.mjs` (más la tabla nueva
en `borrado-excepcional-admin` y las dos funciones de la administración en `security-advisor`); `src/lib/redes/campana.ts` (la revisión antes de
publicar), `cola.ts`, `trabajar.ts`, `reglas.ts`; `src/app/admin/instagram/campanaSemana.ts`, `accionesCampana.ts`, `CampanaInstagram.tsx` y su
CSS, `SemanaInstagram.tsx`, `page.tsx`, `semana.ts`; `src/components/instagram/HojaFicha.tsx`; `scripts/redes/campana-tu-anio.{ts,mjs}`; el
respaldo local (la tabla y sus tres funciones) y `scripts/ops/auditoria-ui/capturar-campana-tu-anio.mjs`.

## Lo que no se hizo

- No se probó contra producción ni se sembró nada: eso es el paso 3 de arriba, con la lista a la vista.
- El aviso al teléfono no se capturó (se probó su texto en las pruebas del trabajador).
- `npm run medir` no se corrió (la noche se fue en lo de arriba).
