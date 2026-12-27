# 583 · OL-548 y OL-550 · Prototipo «Tu fin de semana y los filtros»: los tres planes viven en Inicio y un filtro se pone y se quita con un toque (firmado el 26 de diciembre)

**Fecha:** 2026-12-26. **Rama:** `prototipo-inicio-filtros` (desde `origin/main` `d19d0a31`). **Quién:** el chat que hace de gestor estos días, sin
agentes. **Sin código de la app ni migración.** **Producción:** solo se leyó, y solo la agenda pública. **Estado:** **firmado por el founder el
2026-12-26: «Firmo»** (a la pregunta «¿Firmas el prototipo «Tu fin de semana y los filtros» para empezar con el código, o quieres cambios antes?»).

Entrega: `docs/rediseno/prototipos/inicio-filtros.html` (se abre con doble clic; 1,7 MB, lleva dentro la app, las fotos y la letra), 17 capturas en
`docs/rediseno/capturas-583/` con `medidas.json`, y los guiones en `scripts/ops/auditoria-ui/`: `prototipo/inicio-filtros-datos.mjs` (la agenda
pública), `prototipo/inicio-filtros.mjs` con `prototipo/inicio-filtros.plantilla.html` y la carpeta `prototipo/inicio-filtros/` (arman la página) y
`capturar-inicio-filtros.mjs` (toques, medidas, comprobaciones y capturas). El founder la tiene además como página privada en su cuenta de Claude,
para abrirla en el iPhone.

## El pedido (founder, 26 de diciembre de 2026, textual)

- «Al entrar a la notificación puedo ver mi listado sugerido, pero al seleccionar otro filtro o ver todo el fin de semana, como puedo bombear
  [volver] a ver esas sugerencias? Deberían aparecer en inicio de manera natural? Te reto a mejorar esa propuesta.»
- «También anota como reto el para mejorar la exploración, aplicación y desactivación de filtros. Creo que limpiar filtro es poco claro y podemos
  ahorrar taps.»
- «Sí, empiézalo», a la propuesta de un solo prototipo con los dos retos, porque los dos cambian la parte de arriba de Inicio.

## Qué propone

1. **«Tu fin de semana» vive en Inicio.** Del jueves a las 7 pm al domingo es el primer bloque, para todos, con cuenta o sin ella. El aviso abre
   Inicio y ahí está: ya no hay una pantalla aparte que se pierde al tocar un filtro. «Ver todo» pone el filtro «Fin de semana».
2. **Con filtros, los que cumplen siguen arriba.** Con «Fin de semana», los tres. Al quitar el filtro, vuelven.
3. **«No me interesa» trae otro plan del mismo día** (por una exposición, otra; si no hay, el mejor de los que quedan). Lo que ya terminó se va solo.
   Lo que está en el bloque no se repite más abajo.
4. **Un toque pone y un toque quita.** Elegir una opción la aplica y cierra la hoja. Todo lo puesto lleva su ✕, la fecha también, en una segunda
   fila que sigue a la vista al bajar. «Limpiar» desaparece; con dos o más, «Quitar todo» actúa al momento y deja «Deshacer».
5. **Cada opción dice cuántos resultados da**, y la que no da ninguno sale apagada. El número de la opción, el de la lista y el del botón salen de la
   misma cuenta. Si la lista queda vacía, la pantalla dice qué filtro quitar y cuánto aparece: «Quitar Talleres · 17 resultados».
6. **La pestaña Inicio y el logotipo quitan los filtros.** Hoy limpian la dirección, pero la pantalla sigue filtrada.

## Los toques, contados

Los mismos pasos en los dos teléfonos de la página, con el contador de la propia página; los dos terminan con los mismos filtros puestos.

| Para… | Hoy | Propuesta |
| --- | --- | --- |
| Poner «Fin de semana» | 3 | 2 |
| Quitarlo | 3 | 1 |
| Poner tres filtros (fin de semana, exposiciones y gratis) | 7 | 4 |
| Quitar los tres | 5 | 1 |
| Ver un solo día | 4 | 3 |
| Volver a tus tres planes tras «Ver todo» | No se puede | 1 |

## Medidas

- El bloque ocupa 454 px, con su aire de arriba; con la pregunta del pie, 506. En un teléfono de 390 × 844 el título de «Hoy» se ve sin bajar; en uno
  de 320 × 568 queda más abajo.
- Al bajar por una lista filtrada quedan dos franjas fijas, lo puesto y el día: 97 px, y hoy son 93. Al subir un poco vuelven la ciudad, «Cuándo» y
  «Filtros».
- Nada se sale de lado a 320, 390, 700, 1024 ni 1440.

## Por confirmar con el founder

Al firmar no cambió ninguno de estos puntos: quedan como están escritos (se le dijo: «queda así si no dices otra cosa»). El arreglo de «Gratis» se le
propuso en el mismo mensaje y va con los filtros.

1. **El bloque va antes que «Hoy».** Cambia el orden de Inicio que firmó el 7 de diciembre (bitácora
   [554](554-prototipo-inicio-que-responde.md)).
2. **Opciones blancas junto a lo puesto**, como «Gratis 20». En septiembre se quitaron los chips rápidos de esa fila (doc 50, § 6.2); estas salen solo
   cuando ya se está filtrando. La página deja verlo sin ellas: entonces la hoja Filtros se queda abierta para elegir varios.
3. **La pregunta «¿Te los mando los jueves a las 7 pm?»** sale una sola vez al pie del bloque, a quien tiene cuenta y no ha encendido «Mi fin de
   semana».
4. **Lo que se quitó con «No me interesa» tampoco sale al filtrar.** Hoy vuelve a aparecer, aunque la hoja dice «Sale de tu Inicio».
5. **Con filtros, primero lo que tiene día** y al final tres exposiciones con «Ver más». Hoy van primero las exposiciones de hoy: en el fin de semana
   del 26, trece delante del único evento.

## Lo que se descartó

- **Encoger el bloque a un renglón mientras se filtra**, como proponía OL-548: gasta alto en cada lista y es una cosa más que abrir. En su lugar, los
  planes que cumplen el filtro encabezan la lista.
- **Atajos fijos en la portada** («Hoy», «Gratis»), que OL-550 dejaba por resolver: a 390 la fila ya está llena con la ciudad, «Cuándo» y «Filtros».

## Lo que encontré al armarlo

- **«Gratis» enseña cosas que no sabemos si son gratis.** Pasa hoy en producción: el filtro cuenta como gratis lo que no tiene costo anotado
  (`cuesta`, en `src/lib/agenda.ts`, usa `claseDeCosto`), y en la ficha de esa misma exposición dice «Por confirmar» (`sabidoGratis`, en
  `src/lib/eventos.ts`). En el fin de semana del 11 de diciembre son 11 de los 20 resultados, todas exposiciones. Propuesta para la construcción:
  «Gratis» enseña solo lo que se sabe que es gratis. En el prototipo la cuenta es la de hoy.
- **Tres franjas fijas al bajar.** La primera versión dejaba pegadas la fila de las puertas, la de lo puesto y el día. Se vio al desplazar en Safari
  del simulador, no en las capturas de arriba de la lista. Corregido: dos, como en el resto de la app (`ui/Grupo`).

## Cómo se hizo

Sobre la pantalla real (regla de OL-409), pero esta vez con la app corriendo y no con su HTML guardado: cada teléfono de la página monta los
componentes y los estilos de `src/`. «Hoy» es el `Inicio` de producción sin tocar. «Propuesta» usa el mismo armazón, la misma portada y los mismos
renglones, con cuatro piezas propias que viven en la carpeta del prototipo: la cabecera de filtros, el bloque, la lista filtrada y la cuenta. Los tres
planes los elige la misma función que los del aviso (`elegirFinDeSemana`), el jueves a las 7 pm de esa semana, y no cambian después.

La agenda es la pública de San Luis Potosí, leída con la llave pública del sitio como la lee cualquier visita, en dos momentos: un fin de semana lleno
(del 11 al 13 de diciembre) y uno con poco (el del 26). No lleva direcciones ni cuánta gente va. Lo que sigue la persona del prototipo y lo que está
destacado es inventado, y la página lo dice.

## Lo que el prototipo no hace

- Solo existe Inicio. Lo que lleva a otra pantalla (una ficha, Lugares, Buscar, entrar) no se abre: la página dice qué se abriría.
- No guarda nada ni manda avisos.
- No se ha probado en el iPhone del founder; sí en Safari de un iPhone 17 simulado (iOS 27).

## Para quien lo construya

1. **El bloque.** La elección se hace en el servidor para cualquier visita; a quien ya le llegó el aviso, los mismos tres. Hacen falta también los que
   entran si se quita alguno (`suplentesDe`, en `finde.ts` del prototipo). La dirección de los avisos ya enviados (`/?ver=tu-fin-de-semana`) tiene
   que seguir abriendo Inicio.
2. **«Ver todo»** va en la línea del título del grupo: `ui/Grupo` necesita ese sitio; en el prototipo está puesto encima.
3. **Las dos filas** son de `ui/Cabecera`: la segunda solo existe con algo puesto, y al bajar se queda ella y se va la primera. En Agenda y Artistas,
   que ya llevan un segundo nivel, hay que cuidar que nunca queden tres franjas.
4. **Los filtros se leen de la dirección** en cada cambio, no solo al montar (`src/components/Inicio.tsx`): con eso la pestaña Inicio y el logotipo
   los quitan solos.
5. **La misma hoja en Agenda, Lugares, Artistas y las listas de Administración** (`ui/HojaFiltros`), para que un filtro se comporte igual en todas.
6. **«Disciplina»**, firmada en OL-544, entra como un grupo más de la hoja cuando cada evento la tenga (pieza 3 de OL-544).
7. Van en dos piezas, una detrás de otra porque tocan los mismos archivos: primero el bloque en Inicio con la ✕ de la fecha, que contesta la pregunta
   del founder; después los filtros en todas las secciones.

La ciudad que sigue a la persona es OL-551, aparte.

## Capturas (`docs/rediseno/capturas-583/`, todas abiertas y miradas; comprimidas con `comprimir.mjs`)

A 2×, de 390 × 844 salvo que se diga otra cosa. Momento: jueves 10 de diciembre, 7:30 pm.

1. `01-hoy-tras-el-aviso.png` — hoy, al tocar el aviso: los tres planes solos y «Ver todo el fin de semana».
2. `02-tras-el-aviso.png` — propuesta, al tocar el aviso: el bloque arriba con «Ver todo» en su título y, debajo, «Hoy».
3. `03-abrio-la-app.png` — propuesta, al abrir la app con cuenta: lo mismo y, al pie, «¿Te los mando los jueves a las 7 pm?».
4. `04-ver-todo.png` — tras «Ver todo»: «Fin de semana ✕» en violeta, opciones blancas con su número, «32 resultados», los tres y «Mañana».
5. `05-tres-filtros.png` — tres filtros puestos, los tres a la vista con su ✕, «13 resultados» y «Quitar todo».
6. `06-hoja-cuando.png` — la hoja «Cuándo»: cuatro atajos con su número, el calendario con puntos y «Ver 62 resultados».
7. `07-hoja-filtros.png` — la hoja «Filtros» con «Fin de semana» puesto: «Cooperación 0» sale apagada.
8. `08-sin-resultados.png` — «Nada con todo esto a la vez», con «Quitar Talleres · 17 resultados» y «Quitar mar 15 dic · 2 resultados».
9. `09-no-me-interesa.png` — quitado «Carlos Cuevas», entra otro concierto del mismo sábado; abajo, «Deshacer».
10. `10-sabado.png` — el sábado a la 1 pm: el plan del viernes ya no está; quedan dos, «Hoy» y «Mañana».
11. `11-finde-con-poco.png` — el fin de semana del 26: un evento y dos exposiciones en sus últimos días.
12. `12-sin-cuenta.png` — sin cuenta: tres planes por lo destacado, sin porqué ni pregunta.
13. `13-al-bajar.png` — al bajar por la lista filtrada: solo lo puesto y el día quedan fijos.
14. `14-angosto-portada.png` — a 320 × 568: las tres puertas caben sin su icono; «···» y «Voy», uno sobre otro.
15. `15-angosto-filtros.png` — a 320 × 568 con «Fin de semana» puesto.
16. `16-pagina-en-telefono.png` — la página abierta en un teléfono, con sus pestañas Propuesta, Hoy y Notas.
17. `17-pagina-en-escritorio.png` — la página a 1440 × 900: los dos teléfonos y las notas al lado.

## Cómo regenerarlo

```
node --env-file=<carpeta principal>/.env scripts/ops/auditoria-ui/prototipo/inicio-filtros-datos.mjs <datos>
node scripts/ops/auditoria-ui/prototipo/inicio-filtros.mjs <datos>
node scripts/ops/auditoria-ui/capturar-inicio-filtros.mjs <capturas>
node scripts/ops/auditoria-ui/comprimir.mjs docs/rediseno/capturas-583 <capturas>/*.png && cp <capturas>/medidas.json docs/rediseno/capturas-583/
```

La tabla de toques y los altos de las notas salen de `medidas.json`: si cambian, se arma la página otra vez.

## Verificación

- `npm run lint`: 0 errores (2 avisos de antes, en archivos que esta rama no toca). `npm run typecheck`: bien. `npm test`: 342 archivos, 5 490 pruebas,
  en verde. `npm run inventario`: sin novedades. `npm run medir` y la compilación no corren: no hay código de la app.
- 13 comprobaciones de lo que dicen las notas, con toques en el centro de cada control, en los dos teléfonos: todas se cumplen
  (`medidas.json`, `comprobado`).
- Tocado en Safari de un iPhone 17 simulado: «Ver todo», otro filtro, «Cuándo», desplazar, «No me interesa», «Quitar todo» y las tres pestañas.
- Dentro de un marco cerrado y sin red, como el visor de Claude, a 320, 390, 700 y 1440: corre, cuenta los toques y no pide nada fuera.
- Busqué llaves, correos, teléfonos y direcciones dentro de la página: ninguno.
