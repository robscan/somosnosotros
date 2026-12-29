# 590 · OL-563 · Google Play pide más pruebas: la 1.0.2 de Android sube a la prueba interna y a la cerrada

**Fecha:** 2026-12-29. **Rama:** `android-1-0-2-en-play` (desde `origin/main` `cc33372c`). **Quién:** un chat del founder, sin agentes. **Sin código ni
migración:** solo este registro y `OPEN_LOOPS.md`. **Play Console:** una versión publicada en la prueba interna y la misma enviada a revisión para la prueba
cerrada, las dos con el sí del founder. **Estado:** la 1.0.2 está disponible en la prueba interna y «En revisión» en la prueba cerrada; falta que Google la apruebe y que el founder la
abra en su Android.

## El pedido (founder, 29 de diciembre de 2026)

«revisa el veredicto de google play console, me rechazaron pidiendo mas pruebas […] Quiero que me digas que denbo hacer, al parecer no se subieron cambios
porque el dictaminador no vió que la app cambiara. coordina con chat de mejoras para no pisar».

Después, a «¿subo la 1.0.2 a la prueba interna de Play para que la abras en tu Android?»: «Si». Y a «¿publico la 1.0.2 en la prueba cerrada de Play con esas
notas de la versión?»: «Publícala».

## Qué decía Play Console (leído sin cambiar nada)

- **Producción:** inactiva. Aviso: «Tu app requiere pruebas adicionales para acceder a producción en Google Play». «Se revisó el jueves, 1:23 p.m.», que es
  el jueves 24 de diciembre.
- **Lo que pide:** «Ejecuta la prueba cerrada con un mínimo de 12 verificadores durante 14 días más a partir de la fecha de revisión». Los otros dos
  requisitos (una versión en la prueba cerrada y al menos 12 verificadores) estaban cumplidos. El botón «Solicitar acceso a producción» está apagado; por la
  cuenta de 14 días, se enciende hacia el **7 de enero de 2027**.
- **Verificadores:** 12 aceptaron participar, de 16 que hay en la lista de la prueba cerrada. Del 1 al 27 de diciembre la app estuvo instalada en entre 8 y
  12 teléfonos al día.
- **Versiones:** la prueba cerrada tenía una sola, la 1 (1.0) del 6 de octubre. «Última publicación el 7 de octubre de 2026».
- **Comentarios de verificadores en Play:** ninguno.

El correo de Google con los motivos no se vio; lo anterior sale solo de las pantallas. La ayuda de Google dice que pide más pruebas cuando hay pocos
verificadores inscritos o cuando participan poco, y recomienda darles instrucciones claras, un canal para comentar y cambiar la app con lo que digan
mientras dura la prueba.

## Por qué pasó (lectura de este chat, no dicho por Google)

El founder tenía razón: en casi tres meses Play no recibió ninguna versión nueva ni un solo comentario. La app de Android es un envoltorio que abre
somosnosotros.org, así que los verificadores sí vieron los cambios de la web; pero Google solo cuenta las versiones que se suben a Play. La 1.0.2 estaba
preparada desde el 7 de diciembre (OL-526) y nadie la había subido.

## Qué se hizo

1. **La firma, antes de subir.** El `.aab` de OL-526 (`privado/android/salida/somosnosotros-1.0.2-vc2.aab`, 1 270 317 bytes, sha256 `5b5d6eb2…9b716b63`)
   lleva el certificado de la llave de subida: su huella SHA-256 es la del README de `apps/android` (`BC:BE:8F:FB:…:D7:6E:40:50`). En esta Mac no hay Java,
   así que `keytool` no corre; se comprobó así:

   ```
   unzip -o -q somosnosotros-1.0.2-vc2.aab 'META-INF/*'
   openssl pkcs7 -inform DER -in META-INF/SUBIDA.RSA -print_certs -out cert.pem
   openssl x509 -in cert.pem -noout -fingerprint -sha256
   ```

   `apps/android` no cambió desde que se construyó ese archivo (último commit, `8c6f72f3`, el de OL-526).
2. **Prueba interna.** «Crear una versión nueva» con ese archivo. Play lo leyó como 2 (1.0.2), Android 7 en adelante (API 24), SDK de destino 36, sin
   errores ni avisos y sin perder dispositivos (12 740 teléfonos antes y después). «Guardar y publicar»: «Disponible para verificadores internos · Fecha de
   lanzamiento: 29 dic 10:31 a.m.». Sin notas de versión. La recibe solo la lista «Equipo» (el founder).
3. **Prueba cerrada.** Desde la interna, «Promover actualización» → «Prueba cerrada - Alpha», al 100 %, con estas notas en español (las aprobó el founder):

   > Novedades:
   > • Inicio renovado con «Tu fin de semana».
   > • Filtros de un toque en la agenda.
   > • Avisos «A tu medida».
   > • Fichas de lugares con horario y descripción.

   «Guardar», y en «Descripción general de la publicación», «Enviar 1 cambio a revisión». Play avisa que la revisión suele tardar 7 días o menos. Con la
   publicación administrada apagada, al aprobarse sale sola a los verificadores.

**Cómo quedó, leído en Play hacia las 10:40 a.m.:** las verificaciones automáticas que Play corre antes de la revisión terminaron sin encontrar problemas
(«Tus cambios están en proceso de revisión»). La pista dice «Activo · Versión 2 (1.0.2) en revisión · 1 país o región». La 1 (1.0) sigue «Disponible
para verificadores específicos» mientras tanto.

## Lo que falta

1. **Que el founder la abra en su Android** (prueba interna, enlace en el README de `apps/android`). Este archivo nunca se probó en un teléfono: no hay
   emulador en la Mac. Mirar tres cosas: que abra a pantalla completa, sin barra de direcciones; que la sesión siga iniciada; y que en Ajustes → Apps diga
   1.0.2. Se envió a la prueba cerrada sin esperar esa prueba, porque así lo pidió.
2. **Que Google apruebe** la versión de la prueba cerrada.
3. **Pedir a los verificadores** que actualicen, que abran la app varios días y que dejen comentarios desde la página de la app en Play. Hoy Play no tiene
   ninguno.
4. **No bajar de 12 inscritos** hasta volver a solicitar: de los 16 de la lista, 4 no han aceptado.
5. **Una segunda versión hacia el 4 o 5 de enero**, ligada a lo que digan los verificadores, y anotar quién dijo qué y qué se cambió.
6. **Volver a solicitar el acceso a producción el 7 de enero o después**, con las respuestas completas y el paso «Pruebas adicionales» del formulario.

## Lo que no se hizo

- Nada de iPhone ni de App Store: este chat no tocó ni comprobó la 1.0.2 de iPhone de OL-526.
- Nada de código: `apps/android` queda igual.
- No hay capturas de Play Console en el repo: muestran la cuenta del founder. Lo citado arriba se leyó en pantalla el 29 de diciembre.

## Coordinación

El chat de mejoras («Revisión de cambios recientes», OL-562, rama `lineas-sin-aplastar`, PR #695) contestó que no toca `apps/android`, `apps/ios`, el
archivo de enlaces de la app ni la ficha de Play. Al unir las dos ramas chocará el `Last updated` de `OPEN_LOOPS.md`: se conservan los dos trozos.
