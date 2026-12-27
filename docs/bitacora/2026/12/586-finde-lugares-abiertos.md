# 586 · OL-552 · «Tu fin de semana» no recomienda un lugar que cierra sábado y domingo

**Fecha:** 2026-12-27. **Rama:** `finde-expo-abierta` (desde `origin/main` `c5d98117`). **Quién:** el chat que hace de gestor estos días, sin agentes.
**Sin migración.** **Producción:** solo se leyó la agenda pública. **Estado:** construido y comprobado en esta Mac; el founder dio el «si» para
publicarlo el mismo 27 de diciembre, en cuanto pasaran las comprobaciones de su PR. Tenía que salir antes del jueves 31 a las 7 pm, porque el aviso usa
la misma regla.

## El pedido (founder, 27 de diciembre de 2026, textual)

- «En mi fin de semana, recomienda ir a una Expo en un lugar que cierra sábado y domingo»
- «corrige el fallo que sugiere lugares cerrados.»

## Qué pasaba

El fallo era de la regla, no de los datos. Una exposición entraba si abría cualquiera de los tres días, y bastaba el viernes: «DESIERTO: Observación y
Espacio», en Aether, que abre de lunes a viernes de 9 a 6. El sábado y el domingo el bloque la seguía enseñando.

Había una segunda mitad: cuando no se sabe el horario de una exposición, su renglón en «Exposiciones» dice «Horario por confirmar», pero en «Tu fin de
semana» ese dato no salía.

## Qué cambia

1. **Una exposición es plan de fin de semana solo si abre el sábado o el domingo.** Vale para Inicio y para el aviso del jueves, que eligen con la misma
   función.
2. **Se va del bloque cuando ya no queda rato para ir:** la que cierra el sábado a las 3, a esa hora; la que abre el domingo hasta las 2, a las 2. También
   si su plan venía de un aviso ya enviado. Sigue en «Exposiciones».
3. **Primero las que se sabe que abren.** Entre exposiciones de la misma razón, las que no tienen horario van después (como en «Para visitar hoy», OL-381)
   y su renglón dice «Horario por confirmar».

## Con la agenda real

Los tres de quien no sigue nada, calculados con la regla de antes y con la nueva:

| Fin de semana | San Luis, antes | San Luis, ahora |
| --- | --- | --- |
| 11 de diciembre | DESIERTO, Improntas de la memoria, «Sala Emergente» | No junta tres |
| 18 de diciembre | Villa Navideña, DESIERTO, Hierro entre cenizas | No junta tres |
| 25 de diciembre | DESIERTO, Expressio, «Sala Emergente» | Expressio, Belenes del mundo, «Sala Emergente» |
| 1 de enero | No junta tres | No junta tres |

En Ciudad de México, Oaxaca y San Miguel de Allende no se cae ninguna, porque ahí casi no hay horarios guardados.

## Lo que la regla no puede saber

De las exposiciones abiertas hoy no tienen horario las 54 de Ciudad de México (26 lugares), las 7 de Oaxaca (4 lugares), 1 de 4 en San Miguel de Allende y
1 de 14 en San Luis («Sala Emergente», Teatro de la Paz). Mientras no lo tengan, la app solo puede decir «Horario por confirmar».

## Por confirmar con el founder

Quedan como están escritos si no dice otra cosa.

1. **El viernes solo no basta**, aunque el filtro «Fin de semana» sí incluye el viernes (OL-532): el filtro dice qué se puede visitar esos días; una
   recomendación promete más.
2. **Las que no tienen horario se siguen recomendando**, al final y diciéndolo. Quitarlas dejaría a Ciudad de México sin bloque.
3. **La que cierra se va y no trae a otra**, como lo que ya terminó (regla firmada, bitácora [583](583-prototipo-inicio-filtros.md)).

## Lo que preguntó ese mismo día, sin decidir todavía

«Que pasa si no me gusta mi fin de semana? Que pasa si no me gustó solo una sugerencia?». Hoy:

- **Una sugerencia:** «···» → «No me interesa» la quita de Inicio y entra otra del mismo día u otra exposición, con «Deshacer». Pero el repuesto exige la
  misma razón que los tres (la sigues, está destacada, o es una exposición nueva o en sus últimos días), y suele no haber: en San Luis, este fin de semana,
  ninguno.
- **Los tres:** no hay un gesto; se quitan uno por uno, y al acabarse los planes el bloque desaparece.

Medido con la agenda real de cuatro ciudades y cuatro fines de semana, para quien no sigue nada: juntan sus tres 3 de 16. Si las exposiciones que abren
sábado o domingo completaran los tres y sirvieran de repuesto, los 16, y San Luis tendría de 8 a 12 repuestos. Cambia una regla firmada («sin tres planes con
motivo no hay bloque»): es del founder decidirlo.

## Para quien lo mantenga

- `src/lib/finDeSemana.ts`: `diasDeVisita` (sábado y domingo), el orden entre exposiciones (`antes`) y `renglonDelPlan` (`paso`).
- `src/lib/agendaPorClase.ts`: `quedaPorVisitar`, que es `abreEnRango` mirando el reloj.
- `src/components/inicio/TuFinDeSemana.tsx`: la nota del horario va en su propia línea, con el reloj; el texto es `notaDeClase`, el mismo de las listas.

## Qué probar en el iPhone

1. Abrir la app un sábado o un domingo: en «Tu fin de semana» no debe salir ninguna exposición en un lugar que ese día ya cerró por el fin de semana.
2. En Ciudad de México, las exposiciones del bloque dicen «Horario por confirmar».
3. El jueves 31 a las 7 pm, el aviso y el bloque: los mismos planes, ninguno en un lugar que cierre sábado y domingo.

## Verificación

- `npm run lint` (0 errores, los 2 avisos de siempre), `npm run typecheck`, `npm test` (347 archivos, 5 549 pruebas) e `npm run inventario` (sin novedades).
- Las 886 pruebas de componentes, y `npm run medir` (73 pantallas × 4 anchos, sin novedades). El último ajuste, la nota del horario en su propia línea, vino
  después de medir: se repitieron las pruebas de componentes, el recorrido entero y la medida de las 6 pantallas de Inicio.
- Las pruebas nuevas fallan con la regla de antes: la que abre solo entre semana, la que cierra el sábado a las 3 y el domingo a las 2, un plan guardado
  con el viernes, el orden entre exposiciones y, en pantalla, el lugar que cierra y la nota del horario.
- El recorrido `capturar-tu-fin-de-semana.mjs` pasa entero, con dos escenas nuevas. Para verlas, el respaldo local ya sabe cambiar o quitar el horario de
  un lugar.
- La elección, con la agenda pública real de cuatro fines de semana y cuatro ciudades (la tabla de arriba).

Sin comprobar todavía: la app instalada en un iPhone de verdad.

## Capturas (`docs/rediseno/capturas-586/`, abiertas y miradas; comprimidas con `comprimir.mjs`)

La app real contra el respaldo local (datos inventados), a 2×, 390 × 844. Reloj: jueves 8 de octubre de 2026, 7:05 pm. Son las escenas 13 y 14 de
`node scripts/ops/auditoria-ui/capturar-tu-fin-de-semana.mjs <carpeta> inicio`.

1. `01-su-lugar-cierra.png` — la exposición del aviso está en un lugar que abre de lunes a viernes: el bloque dice «· 2» y no la trae.
2. `02-sin-horario.png` — no se sabe su horario: se recomienda, con «Horario por confirmar» en su línea, y «Hoy» se sigue viendo sin bajar.
