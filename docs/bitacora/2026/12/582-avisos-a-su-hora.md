# 582 · OL-549 · Los avisos de hoy, a su hora

**Fecha:** 2026-12-26 (sábado). **Rama:** `avisos-a-su-hora` (desde `registro-gestor-83`, `65658776`, ya en `main` con #687). **Quién:** un agente
operador abierto por el chat que hace de gestor (Claude Opus 5.6; sin council, sin agentes propios, sin API de pago). **Estado:** código, pruebas y una
migración **sin aplicar**. Commits locales; sin subir. Nada está en producción.

**Lo pedido** (founder, 2026-12-24): «Sigo sin recibir notificaciones en los días que te había solicitado […] Me gusta como si me da sugerencias
oportunas y pareciera que se construyen a mi medida.» El 25 firmó («Firmo») el plan (OL-544, bitácora [579](579-prototipo-bienvenida-y-avisos.md)) y
esta es su segunda pieza: «Los avisos de hoy, a su hora. Silencio de 9 pm a 9 am, un aviso al día como máximo y el recordatorio el día a las 9 am. No
pide datos nuevos ni pantallas. Quien publica vuelve a recibir sus recordatorios.» El 26 la encargó («Si encarga») contando también lo que entra con
las agendas.

Dos palabras que se usan abajo: **de tus planes** es el recordatorio y el cambio de algo a lo que dijiste «Voy»; **elegido para ti** es lo nuevo de lo
que sigues y «Tu fin de semana».

## Qué quedó

**1. Nada de 9 pm a 9 am.** Una sola función de la base dice a qué hora puede salir un aviso, en la zona del evento (tus planes) o de tu ciudad (lo
elegido). Se mira al crear el aviso y otra vez al mandarlo, así que un reintento de las 9:10 pm también espera. Un cambio de noche espera a las 9, salvo
que el evento empiece antes de esa hora (o empezara, antes del cambio): ese sale al momento. El texto se escribe al salir, y otra vez en cada reintento, con
lo de ese momento: «hoy» es hoy, y si corrigieron el nombre o el lugar, dice el bueno.

**2. El recordatorio, el día a las 9 am**, o la víspera a las 7 pm si empieza antes de las 11 am. Le llega también a quien publicó el evento, si dijo
«Voy». Uno por persona, evento y hora de inicio. No lo recibe quien dijo «Voy» después de esa hora, ni quien ya lo recibió a la manera de antes.

Si la hora del evento cambia cuando el recordatorio ya salió, depende de quién la cambió. Si fue una persona, el aviso de cambio ya dice la nueva y no hay
otro. Si la corrigió una agenda, que no avisa a nadie, sale otro con la hora nueva en la pasada siguiente, con el silencio de siempre. Y si la agenda la
devuelve a como estaba, se dice otra vez: nadie debe quedarse con una hora que le dijimos y ya no es. Lo que esto no cubre está en «Límites conocidos».

**3. Lo nuevo de lo que sigues, de lunes a jueves a las 9 am, en un solo aviso.** Publicar ya no avisa al momento. Cuenta igual lo que publica una persona
y lo que carga una agenda; lo cargado no es «tuyo» aunque lo firme tu cuenta. Lo que entra de viernes a domingo sale el lunes. No cuenta lo que ya viste
en Novedades, lo que ya te llegó en otro aviso, lo que contestaste («Voy», «Me interesa», «Ya fui», «No me interesa»), lo de alguien que bloqueaste ni lo
creado antes de que lo siguieras; mira 14 días atrás, como Novedades. Justo antes de mandar se comprueba otra vez y, si algo cambió, se rehace. Va a los
mismos aparatos que «Tu fin de semana»: si tienes la app, solo a la app.

**4. Última hora.** Si algo nuevo empieza en menos de 24 horas y no alcanza el siguiente aviso de las 9, sale solo, de día y dentro del máximo de uno.

**5. Los topes, en un solo sitio** (`avisos_topes`): un elegido al día y cinco a la semana. Lo de tus planes no cuenta; lo que no llegó a salir, tampoco. El
jueves, quien tiene «Mi fin de semana» encendida guarda su lugar para las 7 pm; quien no, recibe lo nuevo a las 9.

**6. Novedades enseña lo mismo que contó el aviso**, y lo de avisos anteriores que no hayas visto. Abre con el grupo «Nuevo de lo que sigues», en el mismo
orden y con su punto. Es una sola regla en la base (`lo_nuevo_de`), que usan los dos. Los actos de un festival nuevo cuentan como uno con su festival. Lo
nuevo se queda arriba durante la visita, también al volver de una ficha.

**7. Ajustes** dice debajo de la tarjeta de Avisos: «Nunca de 9 pm a 9 am. Máximo uno al día, sin contar los de tus planes.»

**8. La medida.** Tipo nuevo `resumen` («Lo nuevo de lo que sigues») en Avisos abiertos de Administración. Un aviso de un solo evento se sigue contando como
«nuevo», que es lo que dice su dirección.

**9. La ruta de prueba** manda solo a teléfonos vivos y sabe mandar lo nuevo de verdad de una cuenta y el recordatorio de un evento.

**10. `/privacidad`** gana una frase: «De los avisos de «Lo que sigo» guardamos 30 días qué eventos llevaban, para no repetírtelos; también se borra con tu
cuenta.» La cumple la limpieza diaria de OL-547. Para que sea verdad entera, esa limpieza se lleva también lo viejo con más de 30 días: los avisos de «evento
nuevo» de antes de esta pieza y el registro de septiembre (`avisos_enviados`), que ya nadie escribe.

**11. Un defecto que salió al mirar la pantalla.** Tras abrir una ficha desde un aviso y decir «Voy», la dirección recuperaba `?desde=aviso&tipo=…`: recargar
contaba otra apertura y compartirla la llevaba puesta. Le pasa al código que está en producción (viene de OL-480). Arreglado en `AvisoAbierto.tsx`.

## La misma semana, antes y después

Ensayo con el servidor de avisos de verdad contra una base local, reloj controlado, y Apple y los navegadores de mentira: 3271 pasadas de cinco minutos, del
1 al 12 de octubre de 2026. Datos inventados. Ana tiene la app y la web; Lucía publica eventos y dice «Voy» a los suyos.

| | Hoy | Con esta pieza |
|---|---|---|
| Ana, dos eventos nuevos de lo que sigue | lun 7 pm y mar **11:40 pm**, en la app y en la web | mar 9 am y mié 9 am, solo en la app |
| Ana, charla del jueves 7:30 pm | mié 7:30 pm, «Mañana a las 7:30 pm» | jue 9 am, «Hoy a las 7:30 pm» |
| Ana, jueves | «Tu fin de semana», 7 pm | igual |
| Bruno, 40 eventos de una agenda y uno de una persona | un aviso por el de la persona, 11:40 pm; de la agenda, nada | mié 9 am, «41 nuevos de lo que sigues» |
| Bruno, yoga del sábado 8:30 am que el viernes a las 11:10 pm pasa a las 7:30 | tres avisos: vie 8:30 am, y dos a las 11:10 pm | vie 7 pm y, porque no puede esperar, el cambio a las 11:10 pm |
| Lucía, que publica | nada | sus cuatro recordatorios, cada uno el día a las 9 am |

La semana de Ana sale igual que la firmada (captura `17-la-semana-de-ana` de `capturas-579/`), sin «Le interesa» ni «Sugerencia de hoy», que son la pieza 7.
Lo que cuenta el aviso de Bruno son los mismos 41 que ve arriba en Novedades, con el mismo primero.

## Cómo probarlo

Con la migración aplicada y el código publicado (lo corre quien tiene el secreto de los crons; `<id>` es el de una cuenta de administración con la app):

```
curl -X POST https://somosnosotros.org/api/avisos/prueba \
  -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{"usuario_id":"<id>","resumen":true}'
```

Manda a la app lo nuevo de lo que sigue esa cuenta en los últimos 14 días, aunque ya lo haya visto; si no hay nada, contesta 404 `nada_nuevo`. Para el
recordatorio de un evento por venir: `{"usuario_id":"<id>","evento_id":"<id del evento>","recordatorio":true}`. Las dos salen a cualquier hora, no pasan por
la cola y no cuentan para el máximo. No se llamó a producción.

**En el iPhone del founder:** 1) Pedir la prueba de lo nuevo, verla con el teléfono bloqueado y tocarla: se abre Novedades. Lo que no había visto sale
arriba, con su punto; lo ya visto, en su día y sin punto. 2) Abrir uno y volver: los de arriba siguen ahí. 3) Pedir la prueba del recordatorio y tocarla: se
abre la ficha. 4) Ajustes › Avisos: leer la nota. 5) Decir «Voy» a algo de mañana por la tarde y esperar el recordatorio a las 9 am. 6) El siguiente día de
lunes a jueves, esperar lo nuevo a las 9 am. 7) De 9 pm a 9 am, que no suene nada.

**El texto exacto:**

| Aviso | Título | Subtítulo (solo iPhone) | Cuerpo |
|---|---|---|---|
| Varios nuevos | 3 nuevos de lo que sigues | (no hay) | Noche de danzón · Teatro de la Paz · vie 9 · 8 pm, y 2 más |
| Uno solo | Noche de danzón | Nuevo en Teatro de la Paz | vie 9 · 8 pm · Baile de salón con orquesta |
| Uno solo, por el artista | Noche de danzón | De Luna Hermoso, a quien sigues | vie 9 · 8 pm · Teatro de la Paz |
| Recordatorio | Charla: San Luis Potosí en la… | Hoy a las 7:30 pm | Casa de Cultura del Barrio de San Miguelito · Jardín de San Miguelito |

En Android y web no hay subtítulo: esa línea abre el cuerpo. Con nombres largos, el del primer evento se corta a 34 letras y el del lugar a lo que quepa; la
fecha y cuántos más hay salen siempre enteros.

## La migración (sin aplicar) y quién puede qué

`supabase/migrations/20261226180000_avisos_a_su_hora.sql`. Solo añade o reemplaza con la misma firma y los mismos permisos; no quita ni renombra nada.

- **Columnas:** `asistencias.voy_en` (desde cuándo dices «Voy»; la pone la base y se lee con las mismas reglas que `creado_en`), `avisos_jobs.inicio_antes`
  y `avisos_config.resumen_desde`. **Tipo** `resumen` en `avisos_jobs`, con un índice que solo deja uno por persona y día.
- **Funciones nuevas:** todas solo del servidor, menos `lo_nuevo_de`, que también usa Novedades con la sesión de la persona: lee con sus permisos y solo dice
  lo suyo, pida lo que pida. Sin sesión no se puede llamar.
- **Funciones reemplazadas** (conviene compararlas con producción antes de aplicar): `avisos_quiere`, `avisos_encolar`, `avisos_evento_trigger`,
  `avisos_destinatarios`, `avisos_recordatorios`, `avisos_expandir`, `avisos_tomar`, `avisos_autorizar`, `avisos_preparar`, `avisos_finde_personas`,
  `avisos_finde_crear`, `avisos_finde_limpiar`, `avisos_finde_autorizar`, `avisos_contar_abierto` y `panel_avisos`.
- **Filas que cambia, una vez:** `resumen_desde` queda en ese instante, y los recordatorios a la manera de antes que no hayan salido se rehacen a su hora.

**Orden.** 1) No antes de ver salir el primer «Tu fin de semana» real, el jueves 31 de diciembre a las 7 pm. 2) La migración. 3) El código. 4) La prueba.

**Entre la migración y el código**, el servidor de hoy sigue cada cinco minutos con las funciones nuevas. Ensayado: los recordatorios y los cambios ya salen a
su hora; publicar no avisa y lo publicado queda esperando; ningún trabajo del tipo nuevo se crea hasta que llega el código. Lo que se publicó en ese rato
entra en el primer aviso.

**Desde cuándo cuenta la primera vez** lo decide el founder al publicar. Queda en el instante de aplicar la migración: solo lo que entre después. Para juntar
también las últimas dos semanas, antes de publicar el código:

```
update public.avisos_config set resumen_desde = resumen_desde - interval '14 days' where id;
```

Con cualquiera de los dos sale un solo aviso por persona. Con las dos semanas, si el código se publica de lunes a jueves entre 9 am y 9 pm, el primero sale en
ese momento; si se publica a otra hora, a las 9 del siguiente día de lunes a jueves.

**Apagar solo lo nuevo de lo que sigues**, sin desplegar: `update public.avisos_config set resumen_desde = null where id;`. Los recordatorios siguen.

**Volver atrás solo el código** (ensayado): lo nuevo de lo que sigues deja de avisar y queda en Novedades (si uno estaba por salir en ese momento, falla ocho
veces y no llega); los recordatorios siguen a las 9. Para volver del todo hay que volver a crear las funciones de antes.
**Al revés, el código antes que la migración** (ensayado): no se rompe nada, el servidor deja en cada pasada el mensaje «Lo que sigo» se aplaza y Novedades se
queda sin lo nuevo de lo que sigues hasta que se aplique.

## Por confirmar

**Para decidir al publicar:** desde cuándo cuenta la primera vez (arriba); la frase nueva de `/privacidad`; y que la limpieza de la primera noche borre
también esos avisos viejos (no se recuperan; la app ya no los necesita).

**Las cuatro del encargo:**

1. Cinco elegidos a la semana como máximo, de lunes a domingo.
2. El jueves, quien tiene «Mi fin de semana» encendida no recibe nada a las 9: espera a las 7 pm.
3. Lo de última hora cuenta dentro del máximo de uno al día.
4. Un cambio suena de noche solo si el evento empieza antes de las 9 (o empezaba, antes del cambio, esa misma noche).

**Decidido al construir. En los avisos:**

5. Quien publica recibe recordatorios y cambios solo si dijo «Voy» a su evento, como cualquiera.
6. Varias cosas de última hora van juntas en un aviso.
7. Lo publicado de día que empieza mañana antes de las 9 am sí avisa ese día; de noche, no.
8. Lo publicado el viernes para el domingo sale el sábado, cuando faltan menos de 24 horas.
9. Lo de última hora sale en la pasada siguiente, sin los 15 minutos de margen que se pensaron en octubre.
10. «Tu fin de semana» puede llevar algo que ya salió en un aviso de lunes a miércoles.
11. Quien enciende «Mi fin de semana» un jueves cuando ya le llegó su aviso de las 9 no lo recibe hasta el jueves siguiente.
12. Quien enciende los avisos a media tarde, de lunes a jueves, recibe entonces lo de ese día.
13. Si una agenda corrige la hora cuando el recordatorio ya salió, sale otro con la hora nueva, y otro más cada vez que la vuelva a cambiar. Las
    correcciones de las agendas siguen sin crear avisos de cambio, como hoy.
14. Lo que Apple o el navegador rechazaron no se vuelve a intentar hasta el día siguiente.
15. El recordatorio y un cambio de anoche pueden llegar juntos a las 9.
16. Un aviso que dice «mañana» no le llega pasada la medianoche a un teléfono que estaba apagado: ya no sería verdad.
17. El recordatorio sigue diciendo el lugar y su dirección, y el de un solo evento nuevo, su descripción, como hoy; los dibujos firmados no las traen.

**En las pantallas:**

18. Novedades estrena el grupo «Nuevo de lo que sigues», arriba. Hoy lo nuevo va repartido por día.
19. Al abrir Novedades, lo nuevo se queda arriba y con su punto media hora. Hoy el punto se apaga al segundo de abrir.
20. Los actos de un festival nuevo van dentro de su festival. Hoy salen sueltos.
21. Si algo te toca por el artista y por el lugar, Novedades dice el artista, como el aviso. Hoy dice el lugar.
22. Lo de un rato que ya empezó no se avisa, pero sí se ve en Novedades.
23. Lo nuevo de alguien que bloqueaste ya no sale en Novedades.
24. La nota de Ajustes sale también donde el teléfono todavía no puede recibir avisos. Con los avisos apagados sale la de siempre.

## Lo que sobra o se quitó

- **Se quitó**, porque publicar ya no avisa: el máximo de tres avisos de alta por autor al día y su candado, el rehacer un alta corregida, y el mandar la cola
  justo después de publicar (`acciones.ts`, `sugerencias.ts`; al editar se queda). Con eso salen `TOPE_AVISOS_POR_AUTOR_DIA`, `superoTopeAvisos` y
  `ventanaRecordatorio` de `src/lib/avisos.ts`.
- **Pruebas que se fueron con ello**, en `avisos-fiables.test.mjs`: la cuota de tres altas (a la vez y al borrar) y el corregir o reemplazar un alta. Lo que
  comprobaban de la cola (candados, reintentos, turnos) se prueba ahora con el aviso de un cambio.
- **Sobra y se queda**, para otra pieza: `pendientesDeAviso`, `lotes` y `Canales` en `avisos.ts` (solo los usan sus pruebas); los textos por correo; el tipo
  `nuevo_evento` en la cola, que solo sirve a lo que quede de antes; `avisos_origen`, que ya solo impide crear dos veces el mismo evento; y la tabla
  `avisos_enviados`, que quedará vacía y se puede quitar.

## Límites conocidos

- **No hay aviso de cancelación** porque la app no tiene dónde cancelar un evento por venir («Se canceló» es para lo que ya pasó). Su texto está listo; cuando
  exista, hay que sumarlo a la excepción de noche de `avisos_salida`, que hoy solo mira los cambios.
- **Los avisos de administración siguen al momento**, también de noche, como pedía el encargo. En esas cuentas la nota de Ajustes no es del todo cierta.
- Quien tiene la web y la app en el mismo teléfono recibe dos veces el recordatorio («Sin duplicados», de octubre, fuera de esta pieza).
- **Quien dijo «Voy» después de la hora del recordatorio no lo recibe, tampoco el corregido** (hoy sí le llegaría). Cuenta la hora del recordatorio nuevo: si
  esta noche una agenda pasa lo de mañana de las 8 pm a las 10:30 am, quien dijo «Voy» hoy después de las 7 pm no recibe ninguno.
- **Dos correcciones de una agenda que el recordatorio no alcanza a decir**, cuando ya había salido: si de noche lo adelanta a antes de las 9 am, no llega
  otro; y si lo pasa a otro día, quien va lo sabe con el recordatorio del día nuevo, no antes.
- Los avisos de tus planes no se borran a los 30 días: no cambió. Si la pasada de cada cinco minutos no corre en todo el día, lo nuevo sale al siguiente.

## Verificación

- `npm run lint`: `✖ 2 problems (0 errors, 2 warnings)`; los dos avisos son de archivos que esta pieza no toca.
- `npm run typecheck`: `✓ Types generated successfully`, sin errores.
- `npm test`: `Test Files 343 passed (343) · Tests 5499 passed (5499)`. La primera vez fallaron 5: esperaban que publicar mandara la cola; ahora
  comprueban que no.
- `npm run inventario`: `inventario: sin novedades`.
- `npm run medir`: la primera vez falló, `s04-ajustes … 110 nodos, el presupuesto es 109`: es el párrafo de la nota. Se subió 1 en cada ancho, solo en esa
  pantalla. Después, `medidas: 65 pantallas × 4 anchos en 182 s, sin novedades`.
- `npm run test:db`: `ok 140 migraciones aplicadas`, `ok 3544 pruebas: 0 fallaron` (antes de la pieza, 3343).
- `npm run test:componentes`, entera: `tests 841 · pass 841 · fail 0`.
- `capturar-avisos-a-su-hora.mjs`: compila la app (`next build`) y recorre las pantallas con toques reales: `todas las comprobaciones pasaron`.
- **Banco nuevo con reloj fijo** (`supabase/tests/pg/avisos-a-su-hora.test.mjs`), 199 comprobaciones con todos los casos del encargo: 8:59 y 9:00 de la
  mañana y de la noche; una ciudad en otra zona; un reintento que cae en silencio; un cambio que espera y otro que no puede; eventos a las 10:59 y a las
  11:00; «Voy» dicho después; quien publica; lo que ya llegó a la manera de antes; 40 eventos de una agenda en un aviso; lo cargado y lo publicado con la
  misma firma; lo visto, lo contestado, lo bloqueado y lo anterior a seguir; de viernes a lunes; el jueves con la palanca encendida y apagada; un solo
  evento; última hora de día, de noche y con el día ya usado; los topes; la primera vez con los dos valores; dos servidores a la vez; y la hora que cambia
  después del recordatorio: la corrige una agenda, la mueve una persona, una y luego la otra, la agenda la devuelve, pasa a otro día o es de noche.
- **Ese banco, puesto a prueba**: se rompieron a propósito 89 reglas de la migración, de una en una, y las 89 hicieron fallar alguna comprobación. Lo mismo
  con 16 reglas del código de la app.
- **Un defecto de esta pieza que salió en la última lectura**, ya arreglado y con su prueba: si a un teléfono le fallaba el envío y, antes del reintento,
  corregían el nombre del evento, podía salir con el nombre viejo. Por eso ahora cada intento escribe su texto.
- **Un caso que salió en la revisión del gestor**, ya arreglado y con sus pruebas: si una agenda corregía la hora cuando el recordatorio ya había salido, la
  persona se quedaba con la hora mala. Se repitió la semana del ensayo con agendas que corrigen: «Hoy a las 8 pm» a las 9; una agenda la pasa a las 7 y en la
  pasada siguiente sale «Hoy a las 7 pm»; una persona la mueve a las 7:30 y sale solo el cambio; la agenda la corrige otra vez y sale el recordatorio con la
  última. Los demás recorridos del ensayo dan los mismos avisos que antes del arreglo.
- **Lo que cuesta**, con datos inventados: 4 milésimas de segundo por persona al abrir Novedades y un tercio de segundo por cada cien personas al crear los
  avisos.

## Capturas (`docs/rediseno/capturas-582/`)

App real compilada contra el respaldo local, reloj en el miércoles 7 de octubre de 2026 a las 9:05 am, toques reales. Datos inventados. Miradas una por una.
Las `hoy-` son las mismas pantallas con el código que está en producción.

- `01-novedades-desde-el-aviso-390` y `-320`: abierta desde «3 nuevos de lo que sigues». Arriba, «Nuevo de lo que sigues» con esos tres en violeta y con su
  punto: Noche de danzón (vie 9), Festival de Jazz del Centro (del 15 al 17, varias sedes) y Barro y maíz, que ya abrió. Debajo, «Esta semana», como
  siempre. A 320 algunas líneas pasan a dos o tres renglones; nada se corta. Al abrir Noche de danzón, decir «Voy» y volver, la captura es idéntica byte a
  byte (no se guarda repetida).
- `hoy-01-novedades-desde-el-aviso-390`: abre con «Ayer» y los dos actos del festival sueltos. Noche de danzón no sale, porque la cargó una agenda con la
  firma de esa cuenta. Ningún punto: se apagaron al segundo de abrir.
- `03-ajustes-encendido-390` y `-320`: la nota, en gris y en dos renglones, debajo de «Ciudad» y antes de «Cuenta». `hoy-03-ajustes-encendido-390`: sin nota.
- `04-ajustes-apagado-390` y `-320`: «Apagados en este teléfono: no llega ninguno. Lo que elegiste se conserva para cuando los enciendas.», como hoy.

**Contra lo firmado** (`capturas-579/`). La 28 y la 29: mismo texto, mismo sitio y mismo orden. Falta «Sugerencia de hoy», que es la pieza 7, y la nota queda 7
píxeles más cerca de la tarjeta: es el aire que ya tiene en producción la de «Apagados». La 17: las mismas horas y los mismos avisos, sin los dos de
la pieza 7. La 19 y la 26: mismo título y misma razón debajo; el cuerpo lleva además la descripción (un evento nuevo) o la dirección del lugar (recordatorio),
que ya salen hoy y los dibujos no traían.

## Lo que no se pudo probar

- **El aviso en un iPhone de verdad**: cómo parte iOS las líneas y qué abre al tocarlo con el teléfono bloqueado. Se probó el texto, la cola en PostgreSQL y
  la pantalla que abre.
- **Safari del iPhone.** Las pantallas se vieron en el Chrome de la Mac a tamaño de teléfono; los avisos «encendidos», con una suscripción inventada.
- **La base real**: no se leyó ni se escribió. Las funciones reemplazadas se copiaron de las migraciones, no de producción.

## Pendiente

- Ver el primer «Tu fin de semana» real, el jueves 31 de diciembre a las 7 pm; después, «publica» del founder. **Primero la migración, luego el código.**
