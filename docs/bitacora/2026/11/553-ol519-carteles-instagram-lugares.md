# 553 · OL-519 · «Buscar carteles» lee el Instagram del lugar (Business Discovery, sin IA)

**Fecha:** 2026-11-28/29. **Rama:** `carteles-instagram-lugares` (desde `origin/main` 55c16b9e). **Quién:** operador del Gestor de cambios X (árbol
aislado, sin otros agentes). **Migración:** ninguna. **Modelo:** ninguno: la pieza no llama a la API de Anthropic, ni en el código nuevo ni en las
pruebas.

## Qué pidió el founder (2026-11-28, textual)

«propongo una búsqueda de carteles en las redes sociales de los lugares donde es el evento». Y el 11 de noviembre: «no hay créditos disponibles… no los
uses ni corras ninguna actividad usando créditos de momento». Contexto: 39 eventos próximos sin cartel en las cuatro ciudades, 18 en lugares con
Instagram en su ficha (13 en San Luis). «Buscar carteles» (OL-444) saltaba Instagram («no se lee desde el servidor»), pero desde OL-489 la app lee
cuentas profesionales con Business Discovery y la conexión de «Conectar Instagram».

## 1. Qué cambió

- **Un paso gratis nuevo en «Buscar carteles»** (`pasoCarteles`, `src/lib/rutinas/carteles.ts`). El orden ahora es: la lista (gratis) → la página de
  cada evento y su `og:image` (gratis, OL-509) → **el Instagram de cada lugar** (gratis, OL-519) → las llamadas pagadas al modelo (solo con tope). El
  primer paso arma, además de las tareas de siempre, la lista de lugares con Instagram en su ficha (`agruparPorLugar` devuelve `cuentas`: el primer
  usuario de Instagram de sus redes, con **todos** sus eventos sin cartel, también los de lugares que solo tienen Instagram, que antes se apartaban sin
  más). Cada lugar se lee **una vez por corrida** con `leerCuenta` (la cuenta de «Conectar Instagram», la misma de «Completar fichas»; el motor ya la
  pasaba a todas las rutinas). Si Meta dice que no hay cupo (`limite`), el paso para con el aviso «Instagram dijo que ya no hay cupo de lecturas…»;
  sin Instagram conectado, «Instagram no está conectado: no se leyeron las cuentas de los lugares». Una cuenta personal, privada o que no devuelve
  publicaciones se cuenta en `resumen.instagram_sin_leer` y no se insiste. El token nunca sale del objeto de la cuenta (ni en el resumen, ni en avisos,
  ni en registros; una prueba lo comprueba).
- **Casar publicaciones con eventos sin modelo** (`src/lib/rutinas/cartelInstagram.ts`, funciones puras con pruebas). La regla en llano, en §2.
- **La propuesta** es un `cartel` igual que los demás: `datos` con evento, título, inicio, lugar, `imagen` (la de la publicación), `pagina` y `url` (el
  enlace de la publicación), ciudad, `leida`, `gratis: true`, y además `instagram` (la cuenta) y `publicada` (cuándo se publicó); fuente **«Instagram
  del lugar»**, costo 0. Antes de proponerla se baja la imagen con `imagenWeb.ts` (JPEG, PNG o WebP) y tiene que medir 600 px de ancho o más. Si la
  primera publicación que casa no sirve, se prueba la siguiente (hasta tres). Una publicación que casa con dos eventos se baja una vez. **No se acepta
  sola**: va a la bandeja. No se vuelve a proponer una publicación ya rechazada para ese evento aunque Instagram le cambie la dirección a la imagen
  (`propuestosAntes` guarda, por evento, las imágenes **y las páginas** rechazadas).
- **Lo que sale gratis ya no paga**: un evento con propuesta de Instagram sale de las llamadas pagadas (`quitarHechos`, que ahora también limpia las
  cuentas por leer cuando la `og:image` ya dio cartel). El aviso «N eventos de lugares solo con Instagram o Facebook: se revisan a mano» se calcula
  **después** de leer Instagram y descuenta lo que salió de ahí.
- **Aceptar un cartel de Instagram** (`ponerCartel`, `src/lib/rutinas/aceptarCartel.ts`): sigue bajando la imagen al aceptar. Si ya no se puede y la
  página es de instagram.com, la tarjeta dice **«La imagen de Instagram ya no está: recházala y vuelve a buscar.»** (antes, «La imagen ya no se pudo
  bajar de esa página»). Al rechazarla y volver a correr, la misma publicación no vuelve (ver arriba): si la regla dio con ella, vuelve a salir solo si
  el lugar la publicó de nuevo. Ver §3.1.
- **Solo lo gratis** (`parametros.solo_gratis`). La hoja de «Buscar carteles» ahora admite tope **0,00** (y lo trae por omisión, ver §3.2): «Correr»
  con 0 deja una corrida con `solo_gratis: true` y `tope_usd` 0,01 (`TOPE_SOLO_GRATIS`: la base exige `tope_usd > 0` y no quise migración; con 0,01
  ninguna llamada cabe, la más barata se estima en 0,35). La rutina hace la lista, las páginas y el Instagram y **termina «Terminada»** sin tocar el
  modelo: no cuenta «Llegó al tope» ni «Sin llave de la API». La tarjeta y Corridas dicen «solo lo gratis» mientras espera y «sin gasto» mientras corre.
  **Cómo estaba antes con tope chico:** la rutina ya hacía la lista y la `og:image` antes de mirar el tope, así que no se detenía antes; terminaba
  como «Llegó al tope», que para una corrida gratis a propósito era engañoso. Y la hoja no dejaba escribir 0.
- **La tarjeta de la corrida y Corridas** (`lineaBusqueda`, `detalleCorrida`, `lineaInstagram` en `src/lib/ciudadesAdmin.ts`): «Instagram: 9 leídos, 2
  carteles, 4 sin leer» en la línea de «Carteles» del panel de la ciudad y en la lista de Corridas. Sin pantallas nuevas.
- **La hoja** (`HOJAS.carteles`): el texto dice que también mira el Instagram del lugar; las fuentes, en su orden: «Página del evento (gratis)»,
  «Instagram del lugar, si es cuenta profesional (gratis)», «Sitio del lugar», «Búsqueda web: notas de prensa y agendas»; el estimado: «Con 0,00 solo
  busca lo gratis: la página del evento y el Instagram del lugar. Con tope, también su sitio y la web: entre 0,50 y 2 USD.» `leerTope`/`errorTope`
  aceptan 0 solo para esta hoja («Un tope de 0 a 50 USD, como 2,00 (0,00 es solo lo gratis).»).

## 2. La regla de casamiento, en llano

Una publicación del Instagram del lugar se propone como cartel de un evento suyo sin cartel si cumple las tres:

1. **Es una imagen o un carrusel** (no un video), con imagen y enlace.
2. **Se publicó hace 60 días o menos.**
3. **Su texto menciona el título o la fecha del evento:**
   - **El título:** salen al menos **dos palabras fuertes** del título. Una palabra fuerte tiene cuatro letras o más (sin tildes ni mayúsculas), no es un
     mes, un día de la semana ni una palabra de relleno («para», «desde», «evento», «presenta»…), **y no es del nombre del lugar** (así un post que
     solo dice «Te esperamos en el Teatro de la Paz» no casa con nada). Si al título le queda una sola palabra fuerte, o es de una sola palabra, tiene
     que salir **el título entero** («Noche de Jazz»; «Son»). Un evento que se llama como el lugar no casa por el título.
   - **La fecha:** el día y el mes del inicio (en la zona de la ciudad) en una forma habitual: «5 de diciembre», «5 dic», «5 y 6 de diciembre», «4, 5 y
     6 de diciembre», «del 4 al 6 de diciembre», «4-6 dic», «05/12», «5/12/2026», «05.12» o «sábado 5». No casan «15 de diciembre», «25/12», «viernes
     5» (si el 5 es sábado) ni «5-12 años» (con guion y sin mes es una edad, no una fecha).

Si varias casan, **la más reciente**. Con títulos reales: «Candlelight: Clásicos de Navidad» (fuertes: candlelight, clasicos, navidad), «Diciembre
Sonoro: Vita Voce» (sonoro, vita, voce: «diciembre» no cuenta) y «La Posadera. Canto Goldoni» en el Teatro de la Paz (posadera, canto, goldoni).

## 3. Decisiones por confirmar

1. **La imagen se guarda al aceptar, no al proponer.** El encargo dejaba elegir. Elegí no subir nada a Storage al proponer: lo rechazado no deja
   archivos huérfanos en el bucket y no suma tráfico de Supabase (la cuota de egress ya se agotó una vez). El costo: si la imagen de Instagram caduca
   antes de que el founder acepte (sus direcciones duran días), la tarjeta lo dice en una frase y hay que volver a correr. Si el founder revisa la
   bandeja una vez por semana o menos, conviene cambiar a guardar al proponer como «Completar fichas» (carpeta de espera en `fotos`).
2. **El tope por omisión de «Buscar carteles» pasa de 2,00 a 0,00 (solo lo gratis).** Por la instrucción del 11 de noviembre de no usar créditos. Con
   créditos, basta escribir 2,00 en la hoja. Si el founder prefiere que la hoja siga en 2,00, es una línea (`HOJAS.carteles.tope`).
3. **Tope 0 sin migración:** la corrida de solo lo gratis guarda 0,01 de tope con `parametros.solo_gratis`. Si se prefiere un 0 de verdad, haría falta
   una migración que relaje `tope_usd > 0` a `>= 0`, que no es «solo añadir».
4. **La regla acepta la fecha sola** (como pide el encargo): en un lugar con dos eventos el mismo día, un post con la fecha y el título del otro casaría
   con los dos. Se ve en la bandeja (mismo cartel en dos tarjetas) y se rechaza uno; no lo endurecí para no perder carteles que solo dicen «sábado 5».
5. **Las tarjetas de cartel siguen sin miniatura** (solo «ver el cartel»), como las de OL-444. No lo cambié: no lo pide el encargo y sería otra pieza.

## 4. Verificación

- `npm run lint` (0 errores; 2 avisos viejos fuera de la pieza), `npm run typecheck`, `npm test` (335 archivos, 5 271 pruebas) y `npm run build` en
  verde. El primer `next build` se detuvo con un aviso de Next («SecurityFatalError: Your version of Next.js is affected by a known security
  vulnerability», recomienda actualizar); al repetirlo compiló entero. No actualicé Next: queda anotado para el gestor.
- Pruebas nuevas: `src/lib/rutinas/cartelInstagram.test.ts` (la regla: títulos reales, falsos positivos con el nombre del lugar, meses que no cuentan,
  todas las formas de fecha y las que no casan, la zona de la ciudad, video y antigüedad, la más reciente) y `src/lib/rutinas/cartelesInstagram.test.ts`
  (el paso con `leerCuenta` falso: dos lugares, uno profesional con tres publicaciones de las que casa una —las otras son un video y la fachada— y otro
  que no devuelve nada; solo se baja la imagen que casó; la propuesta exacta; el resumen; el aviso descontado; el token no aparece; una segunda corrida
  no repite la rechazada aunque cambie la dirección de la imagen; con tope, el evento de Instagram no va al modelo y el del lugar con sitio sí; sin
  cupo y sin conexión; la línea de la tarjeta; el tope 0 de la hoja). La corrida de solo lo gratis usa una API falsa que **lanza** si la llaman: termina
  sin llamarla. En `aceptarCartel.test.ts`, la frase de la imagen de Instagram caducada.
- Capturas 390×844 (Chrome real con playwright-core, respaldo Node local sin red con datos inventados, nada de producción):
  - `docs/rediseno/capturas-553/bandeja-instagram-390.png`: la bandeja de San Luis con dos carteles bajo la fuente «INSTAGRAM DEL LUGAR 2»
    («Candlelight: Clásicos de Navidad», 5 dic, 8:00 pm, Teatro de la Paz; «Diciembre Sonoro: Vita Voce», 7 dic), cada uno con «ver el cartel» y
    «fuente: instagram.com», Rechazar y Aceptar. Abierta y mirada.
  - `docs/rediseno/capturas-553/tarjeta-carteles-390.png`: la tarjeta «Carteles» del panel de la ciudad: «Terminada · Ayer, 11:58 pm · 2 propuestos ·
    Instagram: 9 leídos, 2 carteles, 4 sin leer · 0,00 USD» y el botón «Buscar carteles». Abierta y mirada (el 0 de eventos sin cartel es del respaldo).
- No se corrió contra producción ni contra la Graph API de verdad: la prueba real es una corrida con tope 0 en San Luis desde Administración › Ciudades
  (13 eventos en lugares con Instagram), sin costo.
