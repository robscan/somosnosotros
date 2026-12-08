# 559 · OL-525 · «Hoy» sin el botón «Voy» sobre el cartel

**Fecha:** 2026-12-07. **Rama:** `hoy-sin-voy` (desde `origin/main`, `06b2792e`). **Quién:** un agente operador encargado por el chat gestor, solo,
sin council ni agentes propios. **Sin migración.** **Producción:** ni se leyó ni se tocó; todo contra el respaldo local con reloj fijo. **Estado:**
commit local, sin push (el gestor revisa y sube).

## Qué pidió el founder

7 de diciembre, textual, al ver el Inicio nuevo (OL-521, bitácora [555](555-ol521-inicio-por-tiempo.md)) en producción: «Quita el botón de vas, por
favor, de la ficha de los elementos listados en hoy. No se entiende y tapa el espacio del cartel.» El botón era el círculo blanco con la palomita,
arriba a la izquierda de cada tarjeta de «Hoy».

Esta decisión **sustituye al «Voy» en la tarjeta** del prototipo firmado OL-520 (bitácora [554](554-prototipo-inicio-que-responde.md)). La pieza que
sigue («Ya fui» / «No me interesa») no debe volver a poner un control encima del cartel sin un prototipo antes.

## Qué cambió

- Las tarjetas de «Hoy» (`components/inicio/PortadaPorTiempo.tsx`) quedan como la tarjeta de carril firmada: el cartel 4:5 con su sello de fecha y
  **un solo enlace** a la ficha del evento (o del festival). Nada encima del cartel.
- La ficha del evento **no cambia**: «Voy» y «Me interesa» siguen ahí.
- Con una sola pieza hoy, el bloque es el renglón «Hoy · 1» de siempre, que conserva su «Voy» como en Agenda (no es una tarjeta ni tapa ningún cartel).
- Tamaños, orden de los bloques, «Exposiciones» y los días: sin tocar. Al quitar el botón nada se descuadró: las tarjetas miden lo mismo antes y
  después (capturas 01 y 02), y el aire entre «Hoy», el banner y «Exposiciones» sigue en 32 px (medido por el guion). En la tarjeta sin foto ahora
  se ve el símbolo SN de la portada del sistema, que el botón tapaba.

## Qué se borró y qué se quedó, pieza por pieza

Comprobado con `git grep` antes de borrar: cada pieza solo tenía un consumidor, la tarjeta de «Hoy».

| Pieza | Qué pasó | Por qué |
| --- | --- | --- |
| `accionDe` en `Destacados` | **Borrada** | Solo la usaba «Hoy» |
| Clase `conAccion` y su CSS (`Destacados.module.css`: la celda compartida y la posición del botón) | **Borrada** | Solo existía para el botón |
| `relieve` en `ui/BotonRenglon` | **Borrada** | Solo «Hoy» pedía `elevado`; los renglones usan el de siempre (plano) |
| En la portada: el mapa `deTarjeta` (tarjeta → evento) y la función `accion` | **Borrados** | Solo servían para saber con qué evento hablaba el botón |
| Imports de `BotonRenglon` y `Tarjeta` en `PortadaPorTiempo` | **Borrados** | Quedaron sin uso |
| `relieve` de `ui/BotonIcono` (`elevado`, `contorno`) | Se queda | Lo usan la ficha, el mapa, los formularios, etc. |
| `estadoDe` en `Destacados` | Se queda | Dice «Vas» o «Te interesa» en el nombre del enlace de la tarjeta y pinta el marcador «Te interesa» |
| `botonDe` en la portada | Se queda | Lo usan los renglones de los días y el «Hoy · 1» |
| «· vas a 1» en los días plegados | Se queda | Es del día plegado, no del botón |
| El aviso «Vas a … · Deshacer» (`asistencia.extras`) | Se queda | Lo usan los «Voy» de los renglones de la portada |

Comentarios al día: la cabecera de `PortadaPorTiempo` (punto 1, «Hoy») y la de `BotonRenglon` dicen que las tarjetas no llevan botón.

## Pruebas

- `npm run lint` (los 2 avisos que ya estaban, en archivos que no son de esta pieza), `npm run typecheck`, `npm test` (5 246 bien),
  `npm run inventario` sin novedades, `npm run medir`: tres pantallas de Inicio (`01-inicio`, `s01-inicio-sesion`, `s28-inicio-banner-compartir`)
  bajan 4 nodos cada una (los dos botones y sus dos iconos); anotado con `--aceptar` en `medidas.aceptadas.json`; el resto sin novedades.
- `Inicio.componentes.test.mjs`: la prueba vieja («Voy» elevado arriba a la izquierda) se sustituye por una que **falla si vuelve un botón dentro
  de una tarjeta de «Hoy»**: cada tarjeta tiene un solo hijo, un solo enlace y ningún botón; lo que se toca en la esquina de arriba a la izquierda del
  cartel es la tarjeta misma; ningún botón en todo el bloque. Corre dos veces: sin sesión y con un evento de hoy ya marcado «Voy» (ahí, además, la
  tarjeta dice «Vas» en su enlace). Comprobado que falla contra el código de `main` (0 de 2) y pasa con el nuevo (9 de 9 en el archivo).
- Guion de capturas `scripts/ops/auditoria-ui/capturar-inicio-por-tiempo.mjs`: en la 01 comprueba que las tarjetas de «Hoy» no tienen botones; la
  vieja 08 (tocar «Voy» en la tarjeta) se sustituye por: con sesión, «Hoy» sin botones; marcar «Voy» en un evento de hoy desde su renglón de la Agenda
  (la misma acción que tenía la tarjeta); volver a Inicio con un toque en la barra; la tarjeta dice «Vas» en su enlace y «Hoy» sigue sin botones.
  Contra `main`: fallan justo esas tres comprobaciones; con esta rama: «todo bien». La compilación no imprimió ningún aviso de seguridad de Next.

## Capturas (`docs/rediseno/capturas-559/`, 390×844 a 2×, app compilada contra el respaldo local, reloj fijo el 7 de octubre de 2026 a las 10:00)

1. `01-antes-hoy.png` (código de `main`): «Hoy» con dos tarjetas; cada una con el círculo blanco y la palomita arriba a la izquierda, encima del
   cartel (en el concierto tapa parte del texto del cartel; en «Macario, Xantolo» tapa el símbolo SN).
2. `02-despues-hoy.png` (esta rama): las mismas dos tarjetas, del mismo tamaño, con el cartel limpio y su sello «oct 7»; en «Macario» se ve el
   símbolo SN. El banner y «Exposiciones · 2» en su sitio.
3. `03-antes-hoy-con-voy-marcado.png` (`main`, con sesión, el concierto marcado «Voy»): el círculo verde con la palomita sobre el cartel del
   concierto y el blanco sobre «Macario».
4. `04-despues-hoy-con-voy-marcado.png` (esta rama, lo mismo): ningún rastro del botón; las tarjetas iguales que sin sesión. Que vas lo dice el nombre
   del enlace («… Vas»), no se ve.
5. `05-agenda-voy-marcado.png`: dónde se marcó: la Agenda, «Hoy · 2», el concierto con el círculo verde de su renglón y el aviso «Vas a «Concierto de
   la Orquesta Sinfónica de S…»» con «Deshacer».

## Decisiones por confirmar

1. **Una tarjeta de «Hoy» marcada «Voy» no lo enseña a la vista**: solo lo dice el nombre del enlace (para lector de pantalla), como en todas las
   tarjetas de carril desde OL-370. «Te interesa» sí lleva su marcador arriba a la izquierda. Si el founder quiere ver «Vas» en la tarjeta, pide
   prototipo (y no tapar el cartel).
2. **El «Hoy · 1»** (un solo evento hoy) sigue siendo un renglón con su «Voy», como en Agenda: no es tarjeta ni tapa cartel, así que no entra en el
   pedido. Si el founder lo quería fuera también, es una línea.
3. **La captura «con Voy marcado» se marca desde la Agenda**, no desde la ficha: en el respaldo local, tocar «Voy» en la ficha no quedaba marcado en
   la captura automática (la ficha no cambió en esta pieza). El resultado en Inicio es el mismo: la asistencia es la misma.
   **Causa, comprobada después a pedido del gestor: es el montaje de la prueba, no la app.** El respaldo local
   (`scripts/ops/auditoria-ui/respaldo-local/server.mjs`, bloque «Escrituras») contesta la escritura de `asistencias` pero no la guarda (su
   comentario dice «salvo asistencias/seguimientos en memoria» y ese manejo no existe, desde OL-227). La ficha vuelve a leer su asistencia al
   guardar y recibe vacío; los renglones de las listas recuerdan la marca en el teléfono y por eso sí se veían marcados. Con toque real y página
   hidratada: la petición sale y responde 200; sin sesión, «Voy» lleva a Entrar. En producción la escritura va a la base: el 7 de diciembre se
   guardaron dos «Voy» (lectura del gestor, solo conteo). Queda como mejora aparte que el respaldo local guarde asistencias y seguimientos.

## Sin probar

- El iPhone del founder (Safari real, la web instalada y la app de la tienda).
