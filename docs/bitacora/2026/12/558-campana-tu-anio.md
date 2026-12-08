# 558 · OL-524 · Campaña «Tu año» de lugares en redes (diciembre de 2026): propuesta para firmar

**Fecha:** 2026-12-07. **Rama:** `campana-tu-anio` (desde `origin/main` `06b2792e`). **Quién:** operador del gestor de cambios (Claude Fable 5.2, árbol de trabajo aislado, sin agentes, sin API de pago). **Estado:** propuesta del tramo 1. Nada se programó ni se publicó, no se tocó la cuenta de Instagram, producción se leyó en solo lectura. Sin código de la app y sin migración: solo esta bitácora, nueve imágenes de muestra y el guion de prototipo que las dibuja.

## En cinco minutos

- **Cuántos entran.** En San Luis Potosí, **41 lugares** tienen hoy 3 o más eventos de 2026 (serán 42 si se cumple un evento del miércoles 9). En todas las ciudades son 134.
- **Qué se ve.** La imagen de «Tu año» ya existe, pero solo en formato de publicación (4:5) y le habla al dueño del lugar. Propongo cinco cambios chicos y un formato nuevo para historia (9:16). Abajo están las tres muestras reales, en publicación e historia.
- **Qué dice.** «Felicidades, Teatro de la Paz (@teatrodelapazslp). Tu 2026 en Somos Nosotrxs: 59 eventos con 34 artistas.» La plantilla y tres ejemplos completos, abajo.
- **Cuándo.** Dos lugares por día, a las 12:00 pm y a las 4:00 pm, cada uno con su historia, todos los días del viernes 11 al jueves 31 de diciembre. Caben los 42. Calendario día por día, abajo.
- **Qué falta.** Hoy la app no puede programar esta campaña: hace falta código (cuatro piezas chicas, descritas abajo). Con la firma el martes 8, la primera publicación podría salir el viernes 11.
- **Lo que decides tú:** ¿solo San Luis o todas las ciudades?, ¿«3 o más» o «más de 3»?, ¿la imagen, el texto y el calendario así?

## El pedido

Founder (2026-12-07): «Ahora que estamos en diciembre, vamos a formar para redes sociales la ficha del año, es decir, tenemos una ficha que dice tu año y que genera una imagen con la cantidad de presentaciones y artistas de cada lugar. Entonces vamos a agendar que durante diciembre se vayan publicando todos los años de los lugares que tengan de 3 o más eventos. Entonces obviamente tenemos muchísimos más lugares, pero los que tengan más de 3 eventos, agendarlos para publicación en redes sociales con una especie de felicitación en ese formato. Se van a publicar como publicaciones dentro del feed y además como historias.»

## 1. Cuántos lugares entran

**Cómo cuenta «Tu año» (la misma cuenta que la ficha, OL-394).** Eventos del lugar que ya terminaron, visibles, que no son borrador ni están cancelados, y que empezaron en 2026 según la hora de su ciudad. Los artistas son los distintos que pasaron por esos eventos. Un evento que todavía no termina no cuenta (una exposición abierta empieza a contar el día que cierra).

Medido en producción el 7 de diciembre a las 8:00 pm, en solo lectura. Los números suben conforme pasan los eventos de diciembre.

| Ciudad | Lugares con 3 o más | Sus eventos | Con artistas | Con cuenta de Instagram | Sin foto | Lugares con más de 3 |
|---|---|---|---|---|---|---|
| **San Luis Potosí** | **41** | 1 372 | 38 | 30 | 3 | **39** |
| Ciudad de México | 72 | 823 | 2 | 9 | 43 | 61 |
| Oaxaca | 10 | 85 | 0 | 7 | 3 | 9 |
| San Miguel de Allende | 11 | 117 | 2 | 2 | 6 | 10 |
| Aguascalientes | 0 | 0 | 0 | 0 | 0 | 0 |
| Todas | 134 | 2 397 | 42 | 48 | 55 | 119 |

- **San Luis Potosí, aparte.** Los 41 lugares, con sus eventos y artistas, están uno por uno en el calendario de la sección 4, marcados los 11 que no tienen cuenta de Instagram en su ficha y los que saldrían sin foto. Tres no tienen artistas en sus eventos (Teatro del IMSS, Cinema 7B y Bajo Ceiba): su imagen lleva solo los eventos. Ocho ya salieron este semestre como «Lugar de la semana».
- **Sin foto en San Luis:** Aurora Co-Lab, Cinema 7B y La Carrilla no tienen portada. Casa Museo Mariano Jiménez sí la tiene, pero pesa más de lo que admite el motor que dibuja la imagen, así que hoy también saldría sin foto.
- **«3 o más» contra «más de 3».** La diferencia hoy son dos lugares con 3 exactos: Bajo Ceiba y el Departamento de Arte y Cultura de la UASLP (que llega a 4 el 15 de diciembre). Al cierre del año, «3 o más» da 42 lugares y «más de 3» da 40 (quedarían fuera Bajo Ceiba y el Museo de Sitio de la UASLP, que hoy tiene 2 y suma uno el miércoles 9).
- **Las otras ciudades.** Suman 93 lugares más, pero su agenda casi no tiene artistas enlazados (4 de 93), 52 no tienen foto y solo 18 tienen cuenta de Instagram: casi todas sus imágenes dirían solo «N eventos», sin foto y sin a quién mencionar.

La lista completa de las cuatro ciudades (con cuentas y datos de uso) está fuera del repositorio, en `privado/gestor/campana-tu-anio/lugares-tu-anio-2026-12-07.csv`.

## 2. La imagen: lo que hay hoy y lo que falta

Miré la imagen que genera hoy la app para tres lugares reales de San Luis: uno con muchos eventos (Teatro de la Paz, 59), uno con 3 exactos (Bajo Ceiba) y uno sin foto (Aurora Co-Lab, 13). Las tres columnas de abajo están dibujadas con el motor de la app (las mismas letras, la misma figura, el mismo símbolo SN) y con los datos reales de cada lugar.

**Lo que hay hoy** sirve para que el dueño del lugar la descargue, y por eso no alcanza para una felicitación pública:

1. Solo existe en formato de publicación (1080 × 1350). **No hay formato de historia**: subida tal cual a una historia, Instagram le pone franjas arriba y abajo.
2. No felicita: la ceja dice «Lugar · Somos Nosotrxs».
3. Muestra «fueron» (cuántas personas marcaron «Voy»). En San Luis el máximo es 8 y 18 de los 41 lugares tienen 0: junto a 59 eventos, «3 fueron» le resta al lugar en vez de celebrarlo.
4. Repite el dato: «eventos con 34 artistas» y, debajo, «34 artistas» otra vez.
5. El pie dice `somosnosotros.org`; la línea de marca pide `somosnosotrxs.org`.
6. Con pocos datos el pie sube: en Bajo Ceiba queda vacío más de un cuarto de la imagen, y cada imagen de la serie tendría el símbolo en otra altura.
7. Solo la ve quien administra el lugar (hace falta sesión); no hay forma de que la cola de Instagram la pida.

**La propuesta** es la composición ya firmada (calma sobre crema) con cinco cambios: «Felicidades,» sobre el nombre; sin «fueron»; los artistas una sola vez, como cifra chica; el dominio con x; y el pie siempre abajo. La historia es la misma composición en 1080 × 1920, más grande y repartida, sin nada en los 250 px de arriba ni en los 340 de abajo, que es lo que Instagram tapa con su barra y su caja de respuesta.

| Lo que genera hoy la app | Propuesta · publicación (4:5) | Propuesta · historia (9:16) |
|---|---|---|
| ![Teatro de la Paz hoy](../../../rediseno/capturas-558/teatro-de-la-paz-hoy-4x5.png) | ![Teatro de la Paz, publicación](../../../rediseno/capturas-558/teatro-de-la-paz-feed-4x5.png) | ![Teatro de la Paz, historia](../../../rediseno/capturas-558/teatro-de-la-paz-historia-9x16.png) |
| ![Bajo Ceiba hoy](../../../rediseno/capturas-558/bajo-ceiba-hoy-4x5.png) | ![Bajo Ceiba, publicación](../../../rediseno/capturas-558/bajo-ceiba-feed-4x5.png) | ![Bajo Ceiba, historia](../../../rediseno/capturas-558/bajo-ceiba-historia-9x16.png) |
| ![Aurora Co-Lab hoy](../../../rediseno/capturas-558/aurora-co-lab-hoy-4x5.png) | ![Aurora Co-Lab, publicación](../../../rediseno/capturas-558/aurora-co-lab-feed-4x5.png) | ![Aurora Co-Lab, historia](../../../rediseno/capturas-558/aurora-co-lab-historia-9x16.png) |

Cada una, abierta y mirada (carpeta `docs/rediseno/capturas-558/`):

- `teatro-de-la-paz-hoy-4x5.png`: foto del teatro en círculo, ceja «Lugar · Somos Nosotrxs», «59», «eventos con 34 artistas», «Tu 2026 · del 5 feb al 7 dic», cifras «34 artistas» y «3 fueron», «Quien más pasó: Orquesta Sinfónica de San Luis Potosí · 20 veces», símbolo SN y `somosnosotros.org` a media altura del último quinto.
- `teatro-de-la-paz-feed-4x5.png`: lo mismo con «Felicidades,» sobre el nombre, «eventos» a secas, una sola cifra chica («34 artistas»), sin «fueron», pie abajo con `somosnosotrxs.org`. Nada se corta ni se encima.
- `teatro-de-la-paz-historia-9x16.png`: la misma pieza en vertical; el «59» más grande, la franja de arriba y la de abajo vacías, el renglón de la Orquesta cabe entero.
- `bajo-ceiba-hoy-4x5.png`: foto de la ceiba, «3», «eventos», «El mes más movido: Octubre · 2 eventos»; el pie queda a 73 % de la altura y lo de abajo, vacío.
- `bajo-ceiba-feed-4x5.png`: «Felicidades, Bajo Ceiba», «3 eventos», el mes más movido y el pie abajo: con solo dos datos la pieza se sostiene.
- `bajo-ceiba-historia-9x16.png`: igual en vertical, el «3» al centro de la pantalla.
- `aurora-co-lab-hoy-4x5.png`: sin círculo de foto (la ceja y el nombre empiezan en el margen), «13», «eventos con 13 artistas», «13 artistas», «Quien más pasó: Ballroom SLP · 2 veces».
- `aurora-co-lab-feed-4x5.png`: «Felicidades, Aurora Co-Lab» sin foto; se lee bien, pero pierde la cara del lugar frente a las otras dos.
- `aurora-co-lab-historia-9x16.png`: lo mismo en vertical.

Medido además con el propio motor (`medidas.json` en la misma carpeta): en las tres publicaciones los textos van del píxel 80 al 1 251 de 1 350; en las tres historias, del 250 al 1 558 de 1 920. Ningún texto cae en lo que Instagram tapa. Dibujé también los 41 lugares de San Luis (fuera del repositorio): ninguno se sale de la zona segura.

**Qué se ve en las muestras que conviene saber:**

- La imagen dice «eventos», que es la palabra de la app; tú dijiste «presentaciones». Lo dejé en «eventos» porque cuenta también exposiciones y talleres. Por confirmar.
- El renglón «Tu 2026 · del 5 feb al 7 dic» dice desde cuándo hay eventos de ese lugar en la app: así nadie lee «59» como todo lo que pasó en el teatro, sino lo que pasó por nuestra agenda.
- El lugar sin foto sale sin círculo, como hoy. Recomiendo subirles portada a los tres antes de su día (por eso van al final del calendario).

## 3. La felicitación

Sigue las costumbres de los textos que ya publica la cuenta (el enlace «en la bio», la invitación a seguir a @smsnstrsapp, etiquetas sin acentos). La publicación lleva este texto y etiqueta la cuenta del lugar en la imagen; la historia no lleva texto (Instagram no lo permite por esta vía), por eso la felicitación va escrita dentro de la imagen.

**Plantilla**

```
Felicidades, {nombre del lugar} (@{su cuenta}).

Tu 2026 en Somos Nosotrxs: {N} eventos con {M} artistas.
{Quien más pasó: {artista}, {V} veces. | El mes más movido: {mes}, {K} eventos.}

Gracias por abrir la puerta este año.

{Tipo de lugar} · {Ciudad}
Lee su ficha en somosnosotrxs.org/lugares/{enlace} (enlace en la bio).

Contamos los eventos que pasaron por nuestra agenda del {primer día} al {día en que sale}.

Sigue a @smsnstrsapp para conocer más lugares de tu ciudad.

#{Ciudad} #Tu2026 #EspaciosCulturales #{Tipo} #SomosNosotrxs
```

Reglas de la plantilla: sin cuenta en la ficha, el paréntesis no sale; sin artistas, «con {M} artistas» no sale; con uno, «1 artista» y «1 evento»; el renglón de «lo más» sale solo si la ficha lo tiene (alguien que repitió o, si nadie repitió, un mes con más de un evento); los números son los del día en que sale, no los de hoy. La etiqueta es `#Tu2026` y no «tu año», porque las etiquetas de la cuenta van sin acentos ni eñes.

**Ejemplo 1 · Teatro de la Paz** (muchos eventos, con cuenta)

```
Felicidades, Teatro de la Paz (@teatrodelapazslp).

Tu 2026 en Somos Nosotrxs: 59 eventos con 34 artistas.
Quien más pasó: Orquesta Sinfónica de San Luis Potosí, 20 veces.

Gracias por abrir la puerta este año.

Foro · San Luis Potosí
Lee su ficha en somosnosotrxs.org/lugares/teatro-de-la-paz (enlace en la bio).

Contamos los eventos que pasaron por nuestra agenda del 5 de febrero al 7 de diciembre.

Sigue a @smsnstrsapp para conocer más lugares de tu ciudad.

#SanLuisPotosi #Tu2026 #EspaciosCulturales #Foro #SomosNosotrxs
```

**Ejemplo 2 · Bajo Ceiba** (3 eventos exactos, sin artistas)

```
Felicidades, Bajo Ceiba (@bajoceiba_salas).

Tu 2026 en Somos Nosotrxs: 3 eventos.
El mes más movido: octubre, 2 eventos.

Gracias por abrir la puerta este año.

Foro · San Luis Potosí
Lee su ficha en somosnosotrxs.org/lugares/bajo-ceiba (enlace en la bio).

Contamos los eventos que pasaron por nuestra agenda del 8 de agosto al 7 de diciembre.

Sigue a @smsnstrsapp para conocer más lugares de tu ciudad.

#SanLuisPotosi #Tu2026 #EspaciosCulturales #Foro #SomosNosotrxs
```

**Ejemplo 3 · Aurora Co-Lab** (sin foto)

```
Felicidades, Aurora Co-Lab (@aurora.co_lab).

Tu 2026 en Somos Nosotrxs: 13 eventos con 13 artistas.
Quien más pasó: Ballroom SLP, 2 veces.

Gracias por abrir la puerta este año.

Colectivo · San Luis Potosí
Lee su ficha en somosnosotrxs.org/lugares/aurora-co-lab (enlace en la bio).

Contamos los eventos que pasaron por nuestra agenda del 10 de octubre al 7 de diciembre.

Sigue a @smsnstrsapp para conocer más lugares de tu ciudad.

#SanLuisPotosi #Tu2026 #EspaciosCulturales #Colectivo #SomosNosotrxs
```

Un lugar sin cuenta empieza así: «Felicidades, Casa de Cultura del Barrio de San Miguelito.» Todos los textos quedan muy por debajo de los 2 200 caracteres, con 5 etiquetas y 2 menciones.

## 4. El calendario

**La regla, en llano**

- **Dos lugares por día, todos los días**, también domingos, el 24, el 25 y el 31. Del viernes 11 al jueves 31 son 21 días y 42 lugares: caben todos.
- **A las 12:00 pm y a las 4:00 pm.** El ritmo de siempre publica a las 9:00 am (martes, jueves y sábado) o a las 7:00 pm (lunes, miércoles y viernes): la campaña queda a tres horas de las dos y no pisa nada. Cada publicación saca su historia en el mismo momento, como hoy las tarjetas de lugar.
- **A las 12:00 uno de los lugares con más eventos y a las 4:00 pm uno de los de menos**, los dos grupos de menos a más: la serie crece y cierra el año con los más activos.
- **Cada lugar sale cuando su número ya no cambia**, es decir, después de su último evento de 2026. Por eso el CEART no puede salir antes del 21, el Museo del Ferrocarril antes del 28 y el Museo del Virreinato antes del 31.
- **Los que saldrían sin foto van del 26 en adelante**, uno por día como mucho, para dar tiempo de subirles portada.
- **Cineteca Alameda sale el 17**, no antes: es «Lugar de la semana» el miércoles 9.
- **Abre un lugar con cuenta de Instagram y artistas** (Casa de Cultura del Barrio de San Sebastián), no uno que nadie pueda compartir.
- **Límite de Instagram:** 100 publicaciones por día. Un día de campaña suma 2 publicaciones y 2 historias, más la del ritmo de siempre con su historia: 6.

**Día por día** (si se firma el martes 8 y el código se publica el jueves 10). «Eventos» es el número de hoy y, tras la flecha, el que tendrá ese día con lo que falta por pasar.

| Día | Ya programado ese día | Hora | Lugar | Eventos | Artistas |
|---|---|---|---|---|---|
| vie 11 | artista 7:00 pm | 12:00 pm | Casa de Cultura del Barrio de San Sebastián | 23 | 3 |
|  |  | 4:00 pm | Bajo Ceiba | 3 | 0 |
| sáb 12 | evento 9:00 am | 12:00 pm | Teatro del IMSS San Luis Potosí · sin cuenta | 13 | 0 |
|  |  | 4:00 pm | Museo de Sitio UASLP (entra si se cumple su evento del 9) | 2 → 3 | 1 |
| dom 13 | descanso | 12:00 pm | Casa del Poeta Ramón López Velarde · sin cuenta | 16 | 4 |
|  |  | 4:00 pm | Centro Cultural Palacio Municipal · sin cuenta | 4 | 2 |
| lun 14 | artista 7:00 pm | 12:00 pm | Centro Cultural Universitario Bicentenario (CC200) | 23 | 15 |
|  |  | 4:00 pm | Jardín Botánico El Izotal | 4 | 1 |
| mar 15 | evento 9:00 am | 12:00 pm | Museo Nacional de la Máscara | 27 | 5 |
|  |  | 4:00 pm | ACHE Galería | 5 | 3 |
| mié 16 | lugar 7:00 pm | 12:00 pm | Biblioteca Central del Estado · sin cuenta | 33 | 13 |
|  |  | 4:00 pm | Departamento de Arte y Cultura de la UASLP · sin cuenta | 3 → 4 | 1 |
| jue 17 | «Esta semana» 9:00 am | 12:00 pm | Cineteca Alameda | 29 → 32 | 2 |
|  |  | 4:00 pm | Centro Cultural Universitario Caja Real | 5 | 2 |
| vie 18 | artista 7:00 pm | 12:00 pm | Casa Museo Manuel José Othón | 35 → 36 | 26 |
|  |  | 4:00 pm | El Maravilla Café | 5 | 4 |
| sáb 19 | evento 9:00 am | 12:00 pm | Museo Leonora Carrington | 45 | 13 |
|  |  | 4:00 pm | Foro Sombra | 4 → 6 | 3 |
| dom 20 | descanso | 12:00 pm | Museo Laberinto de las Ciencias y las Artes | 46 | 12 |
|  |  | 4:00 pm | Foro lunaria | 6 | 5 |
| lun 21 | artista 7:00 pm | 12:00 pm | Museo de Arte Contemporáneo (MAC) | 54 | 18 |
|  |  | 4:00 pm | Galería José Jayme · sin cuenta | 6 | 4 |
| mar 22 | evento 9:00 am | 12:00 pm | Teatro de la Paz | 59 → 61 | 34 |
|  |  | 4:00 pm | Museo Regional Potosino · sin cuenta | 7 | 2 |
| mié 23 | lugar 7:00 pm | 12:00 pm | Centro de Difusión Cultural Raúl Gamboa | 76 → 78 | 50 |
|  |  | 4:00 pm | NODO Centro Cultural | 7 | 2 |
| jue 24 | «Esta semana» 9:00 am | 12:00 pm | Instituto Potosino de Bellas Artes (IPBA) | 81 → 90 | 20 |
|  |  | 4:00 pm | MUNI Museo Universitario UASLP | 8 | 9 |
| vie 25 | artista 7:00 pm | 12:00 pm | Casa de Cultura del Barrio de San Miguelito · sin cuenta | 89 → 91 | 21 |
|  |  | 4:00 pm | Teatro El Rinoceronte Enamorado | 8 | 8 |
| sáb 26 | evento 9:00 am | 12:00 pm | Aurora Co-Lab · sin foto | 13 | 13 |
|  |  | 4:00 pm | Centro Cultural Julián Carrillo | 9 | 5 |
| dom 27 | descanso | 12:00 pm | Museo Francisco Cossío | 110 → 114 | 30 |
|  |  | 4:00 pm | La Carrilla · sin foto | 6 | 4 |
| lun 28 | artista 7:00 pm | 12:00 pm | Museo Federico Silva Escultura Contemporánea | 108 → 115 | 64 |
|  |  | 4:00 pm | Casa Museo Mariano Jiménez · sin foto · sin cuenta | 9 | 1 |
| mar 29 | evento 9:00 am | 12:00 pm | Museo del Ferrocarril Jesús García Corona | 133 → 141 | 9 |
|  |  | 4:00 pm | Auditorio Rafael Nieto · sin cuenta | 5 → 10 | 5 |
| mié 30 | lugar 7:00 pm | 12:00 pm | Centro de las Artes de San Luis Potosí Centenario (CEART) | 158 → 173 | 63 |
|  |  | 4:00 pm | Cinema 7B · sin foto | 10 | 0 |
| jue 31 | «Esta semana» 9:00 am | 12:00 pm | Museo del Virreinato | 76 → 81 | 13 |
|  |  | 4:00 pm | Casa de Cultura del Barrio de Tlaxcala · sin cuenta | 11 | 10 |

**Si el arranque se mueve.** «El día siguiente a la firma» no se puede cumplir con la app como está, porque primero hay que publicar el código (dos días con su revisión). La regla es la misma con otra fecha de arranque: si se empieza el lunes 14 son 18 días, 12 con dos lugares y 6 con tres (el tercero a las 2:00 pm); si se empieza el viernes 18, tres por día todos los días. Después del 18 ya no caben a tres por día: o salen cuatro, o la serie termina en enero.

**Entran todos.** Con este calendario no queda fuera ningún lugar de San Luis con 3 o más eventos. Con «más de 3» serían 40 y dos días llevarían una sola publicación.

**Lo que se revisa al programar de verdad (tramo 2):** los números y quién entra se vuelven a calcular ese día; si el «Lugar de la semana» que la app elija para el 16, el 23 o el 30 coincide con un lugar de la campaña en la misma semana, el de la campaña se mueve.

El calendario con cuentas y el guion que lo arma están fuera del repositorio, en `privado/gestor/campana-tu-anio/` (`calendario-propuesto-2026-12-11-umbral3.csv` y `calendario.py`).

## 5. Qué se puede hacer hoy y qué necesita código

**Con la app como está**

- Tú, como administrador, puedes abrir `/lugares/<lugar>/tu-anio`, descargar la imagen de hoy (4:5, con «fueron» y sin felicitación) y subirla a mano desde el teléfono. Son 42 publicaciones y 42 historias a mano, sin formato de historia.
- Ya existen y se reutilizan: la cola que publica a su hora, la publicación con su historia automática y su copia a Facebook, el aviso si algo falla y la cuenta del límite diario.
- **No se puede programar nada de esta campaña sin código:** la cola solo sabe publicar eventos, tarjetas de artista o de lugar y el carrusel de la semana, y solo guarda una publicación por ciudad y día.

**Lo que hay que construir** (nada de esto está hecho; solo existe el guion de prototipo que dibuja las muestras)

| Pieza | Qué es | Su prueba |
|---|---|---|
| A. La imagen de campaña | La plantilla de las muestras, dentro de la app, en 4:5 y 9:16. Reduce la portada que pese de más en vez de quedarse sin foto. | Pruebas automáticas: ningún texto fuera de la zona segura con nombre corto y largo, 1 a 3 cifras, con y sin foto, con y sin artistas, con y sin «lo más»; el pie siempre abajo; el dominio con x. |
| B. El año de un lugar sin sesión | La cola necesita leer el año de un lugar sin que haya nadie con sesión. La misma cuenta que la ficha, ni un criterio más. | Con los mismos datos, da el mismo resumen que la ficha; ignora ocultos, borradores y cancelados. |
| C. La publicación «Tu año» en la cola | Un trabajo nuevo: dibuja la imagen (A) con los datos del momento (B), escribe la felicitación, publica, saca su historia y su copia a Facebook. Si el lugar ya no llega al mínimo o está oculto, no publica y dice por qué. | Pruebas del texto (con y sin cuenta, sin artistas, singular, las dos formas de «lo más», menos de 2 200 caracteres) y del trabajo con Instagram simulado. |
| D. Programar con fecha y lista en Administración | Una migración: la campaña guarda lugar, día y hora (solo el administrador), y sus publicaciones **no cuentan** para la regla que saca de «Lugar de la semana» a quien salió en los últimos seis meses. En Administración › Instagram, la lista por día con «Quitar» y «Mover». Un guion siembra el calendario: primero imprime la lista y, con tu «sí», la escribe. | Comprobaciones de base: solo el administrador, un lugar una vez, no en el pasado, el lugar sigue siendo candidato a «Lugar de la semana». Capturas 390 × 844 de la lista. |

El riesgo que resuelve la pieza D, dicho aparte porque no se ve: hoy, cualquier lugar que sale en Instagram queda fuera de «Lugar de la semana» seis meses. Si la campaña se registrara igual, los 42 lugares más activos de San Luis desaparecerían de esa rotación hasta junio.

## 6. Lo que decides tú

1. **¿Solo San Luis Potosí o todas las ciudades?** Tu pedido dice «todos los lugares»; tu decisión del 28 de noviembre dice que la cuenta de Instagram publica solo San Luis. **Recomiendo solo San Luis (42 lugares).** Las otras ciudades sumarían 93, pero casi todas sus imágenes dirían solo «N eventos», más de la mitad sin foto, y la serie pasaría de dos a seis o siete publicaciones diarias para que cupieran.
2. **¿«3 o más» o «más de 3»?** Dijiste las dos. **Recomiendo «3 o más»**: son solo dos lugares de diferencia y la pieza con «3» se sostiene (mira la de Bajo Ceiba).
3. **¿La imagen y el texto así?** «Felicidades,» sobre el nombre, sin «fueron», artistas una vez, dominio con x, pie abajo, historia en 9:16, y la plantilla de la sección 3.
4. **¿El calendario así?** Dos por día, 12:00 pm y 4:00 pm, todos los días del 11 al 31, de menos a más.

## Por confirmar (lo decidí para no detenerme; se cambia fácil)

- **«Eventos» y no «presentaciones»** en la imagen y el texto.
- **Las horas** (12:00 pm y 4:00 pm). No medí a qué hora responde mejor la cuenta; las elegí para no pisar las 9:00 am ni las 7:00 pm.
- **Publicar también el 24, el 25 y el 31.**
- **Copia a Facebook**, igual que las tarjetas de lugar.
- **Casa Museo Manuel José Othón sin mención:** la cuenta que tiene en su ficha es la general del gobierno del estado, no la del museo.
- **IPBA y Centro de Difusión Cultural Raúl Gamboa comparten cuenta:** los dos la mencionan, en días distintos (23 y 24).
- **Mencionar también la cuenta del artista** en «Quien más pasó», si la tiene. No está en los ejemplos; es un renglón más en la pieza C.
- **Las exposiciones que siguen abiertas no cuentan** hasta que cierran (así cuenta la ficha): Teatro de la Paz y el Museo de la Máscara tienen cada uno una que cierra el 31 por la noche y no entra en su número.
- **Los lugares sin foto salen sin círculo** si para su día no tienen portada.

## Lo que te toca a ti antes de su día (sin código)

- Portada para Aurora Co-Lab, Cinema 7B y La Carrilla (salen el 26, el 30 y el 27).
- Si quieres mención para los 11 lugares «sin cuenta» del calendario, agregar su Instagram a la ficha.

## Hallazgos fuera de la pieza (para el gestor)

1. **Urgente: esta semana la cuenta está publicando otras ciudades.** El lunes 7 a las 7:00 pm salieron los artistas de Ciudad de México, Oaxaca y San Miguel de Allende además del de San Luis, y siguen programados los de martes a sábado para las cuatro ciudades (el martes 8 a las 9:00 am, eventos de Ciudad de México y San Miguel). Va contra la decisión del 28 de noviembre. No toqué nada.
2. La imagen de «Tu año» de la app dice `somosnosotros.org`; la línea de marca pide el dominio con x.
3. Un evento que empieza en 2026 y termina en 2027 no cuenta en el «Tu año» de ningún año. En San Luis son 11 eventos largos de 7 lugares.
4. La portada de Casa Museo Mariano Jiménez pesa más de lo que admite el motor de imágenes: su «Tu año» sale sin foto.
5. Al dibujar con el motor desde un guion suelto, los espacios al borde de un texto se pierden salvo que se pida conservarlos; en la app no pasa. Solo importa al pasar el prototipo a la app.

## Cómo se hizo y qué se verificó

- **Medición:** consultas de solo lectura a producción (sesión abierta con transacciones de solo lectura; comprobado que crear una tabla temporal falla). Sin cadenas de conexión ni llaves en la salida. Listas con cuentas y datos de uso, fuera del repositorio.
- **Muestras:** `docs/rediseno/prototipos/campana-tu-anio/muestras.mjs` (prototipo, nada de la app lo usa) arma las imágenes con las piezas de la app: `resumirTuAnio`, `dibujarImagenTuAnio`, `figuraTuAnio`, las letras y el símbolo SN. La columna «hoy» es la función de la app sin tocar. Las nueve imágenes se regeneraron al final y se abrieron una por una.
- **Calendario:** armado con un guion a partir de la medición; comprobado que ningún lugar sale antes de que su número quede firme, que nunca hay dos sin foto el mismo día y que con arranque el 11, el 14 y el 18 caben todos.
- **Pruebas:** no se tocó código de la app ni ninguna pantalla, así que no hay capturas 390 × 844 ni cambia el resultado de las pruebas. Se corrió `npm run lint` porque el guion vive en el repositorio.

**Desviaciones, dichas:** la rama se creó en un árbol de trabajo aparte (`.claude/worktrees/campana-tu-anio`) en vez de cambiar de rama en la carpeta compartida, por la regla de no cambiar de rama donde trabajan otros chats; los módulos de Node se clonaron de la carpeta principal para poder dibujar.

## Siguiente paso

Tramo 2, solo con la firma del founder: construir A a D, verificarlas, imprimir la lista definitiva y, con su «sí» a esa lista, programarla.
