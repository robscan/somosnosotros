# 580 · OL-546 · La prueba de las páginas del documento, con su límite de 20 s

**Fecha:** 2026-12-25 (viernes); la sesión empezó el jueves 24. **Rama:** `prueba-documento-limite` (desde `origin/main` `129f0232`), en su
árbol de trabajo. **Quién:** chat del founder en la Mac (Claude Fable 5.2), sin agentes, sin council. **Estado:** **solo una prueba**, sin
código de la app, sin migración ni variables. Nada se tocó en producción ni en la base.

## Antes: lo de la nube, en `main` (24 de diciembre)

**Lo pedido** (founder): «hola, hay cosas que trabajé en la nube que no se pudieron bajar, puedes revisar y poner local al día?»

- En GitHub había una rama de un chat de la nube sin PR: `claude/happy-hopper-m5kbam`, un commit (`cc2b3f83`) con el prototipo de OL-544 y
  su bitácora [579](579-prototipo-bienvenida-y-avisos.md): 48 archivos, todos en `docs/` y `scripts/`. La carpeta de la Mac ya estaba igual que `main`.
- Revisada antes de proponerla: nace del `main` de ese momento (`319bd52e`) y no le faltaba nada de él; en lo añadido no hay correos reales
  (solo la dirección de ejemplo de un campo) ni llaves; los cuatro guiones `.mjs` pasan `node --check` y el lint; tres de las 39 capturas
  abiertas, sin artefactos. Sus números (579, OL-544 y OL-545) no chocaban con ninguna reserva.
- Órdenes del founder, en orden: «Abre el PR» ([#683](https://github.com/robscan/somosnosotros/pull/683)), «Activa Auto-fix» y «Une el PR
  cuando pasen las comprobaciones». Unido con `codigo`, `contratos`, `interfaz`, `verificar` y Vercel en verde: `129f0232`, 2026-12-24 a las
  23:30 UTC (17:30 de San Luis Potosí). Después: despliegue de producción terminado, somosnosotros.org responde 200 y la Mac tiene ese `main`.
- **Se quedó como estaba:** el prototipo de OL-544 sigue por firmar; la rama `claude/happy-hopper-m5kbam` sigue en GitHub y en la Mac, ya
  unida; `claude/republish-rinoceronte-theater-xfhjza` (noviembre) tampoco se tocó.

## El fallo

La CI de `main` de esa unión (corrida 51686699039) falló en el primer intento: en `codigo`, `npm test` dio 1 fallo de 5 443 pruebas.

```
FAIL src/lib/carteles/documento.test.ts > las páginas del documento (OL-396) > carta a 150 ppp (1275 × 1650) y A4 (1240 × 1754), …
Error: Test timed out in 5000ms.
```

La prueba tardó 5 024 ms. `build` no llegó a correr y `verificar` falló porque depende de `codigo`; `contratos` e `interfaz` pasaron. El #683
solo traía documentos y guiones: ese mismo árbol había pasado media hora antes en la CI del PR (3,49 s en esa prueba). Se relanzó solo lo
fallido (`gh run rerun --failed`) y el segundo intento salió en verde (4,43 s).

**Lo pedido** (founder, 2026-12-25): «Sí, arréglala», a la propuesta de darle a esa prueba un límite de tiempo más amplio, en su propia rama y
con su PR.

## La causa

La prueba dibuja las páginas enteras (JPEG a 150 ppp) de una presentación de 16 fechas y **no tenía límite propio**: corría con los 5 s que
Vitest da por omisión (`vitest.config.mts` no fija otro). En el corredor de GitHub ese dibujo tarda casi eso.

Medido en el registro del trabajo `codigo` de las últimas 30 corridas de la CI (del 14 al 24 de diciembre; 29 con dato, una se canceló antes
de las pruebas):

| Dónde | Cuánto tarda «carta a 150 ppp…» |
|---|---|
| CI, la más rápida | 2,46 s |
| CI, mediana | 3,34 s |
| CI, la más lenta que pasó | 4,50 s |
| CI, por encima de 4,2 s | 8 de 29 |
| CI, el intento que falló | 5,02 s |
| Esta Mac (tres vueltas) | 0,60 a 0,63 s |

Las otras diez pruebas del archivo suman menos de 1 s en la CI: la única pesada es esta.

**Antecedente:** el 2026-10-31 el límite de 5 s paró dos veces las dos pruebas de `src/app/api/documento/route.test.ts`, que dibujan el PDF
entero, y el gestor VII les dio 20 s (`aa4ec078`, registro 61). Esta, que dibuja lo mismo sin pasar por la ruta, se quedó fuera. Antes,
OL-449 (2026-10-22) había buscado ese «documento route timeout» en siete suites completas sin reproducirlo.

## El arreglo (solo en la prueba)

`src/lib/carteles/documento.test.ts`, una línea: la prueba «carta a 150 ppp…» recibe `20_000` como límite, con su comentario, igual que sus
dos hermanas. Son 20 s porque es el número que ya usa el archivo hermano y deja más de cuatro veces lo que tardó la corrida más lenta. No se
aligeró la prueba: comprueba el tamaño real del JPEG a 150 ppp, y para eso hay que dibujarlo.

Que el remedio sirve en el corredor ya se ve en la muestra: «una cuenta ligada o la administración: 200; el informe en A4 y por año», de
`route.test.ts`, tardó hasta 5,06 s en una corrida y pasó, por sus 20 s.

## Otras pruebas con el mismo riesgo

Con los mismos 29 registros, las pruebas más lentas de toda la suite (máximo de cada una):

| Prueba | Máximo | Mediana | Límite propio |
|---|---|---|---|
| `api/documento/route.test.ts` › una cuenta ligada o la administración… | 5,06 s | 3,47 s | 20 s |
| `carteles/documento.test.ts` › carta a 150 ppp… | 4,50 s | 3,34 s | **20 s (esta pieza)** |
| `api/documento/route.test.ts` › su autor: 200, un PDF carta… | 2,77 s | 2,02 s | 20 s |
| `carteles/destacado.test.ts` › el color: de la foto si tiene tono… | 2,46 s | 1,43 s | no |
| `carteles/tuAnioCampana.test.ts` › el pie queda a la misma altura… | 2,26 s | 1,65 s | no |
| `carteles/dibujar.test.ts` › feria-boleto › 9:16 sin foto · corto | 2,08 s | 1,52 s | no |

**Ninguna otra prueba sin límite propio pasa de 2,5 s**, la mitad del límite. Quedan anotadas por si un día muerden.

## Verificación

- **El límite propio manda.** Con el límite general bajado a 300 ms (`npx vitest run src/lib/carteles/documento.test.ts --testTimeout=300`;
  la prueba tarda unos 600 ms en la Mac): antes del cambio, «Test timed out in 300ms» (1 falla, 10 pasan); después, **11 de 11** (619 ms).
- Corrida normal de `documento.test.ts` y `route.test.ts`: 16 de 16.
- `npx eslint src/lib/carteles/documento.test.ts`: sin errores ni avisos. `npm run typecheck`: verde (`tsc --noEmit`, salida 0).
- La suite entera y el `build` quedan a la CI del PR (regla de pruebas por costo: es una línea de una prueba). No hay pantalla que capturar.

## Lo que no se pudo probar

- Una corrida real de más de 5 s de **esta** prueba que pase: el corredor de GitHub no se puede hacer lento a voluntad. Lo que hay es el
  mecanismo comprobado con el límite general bajado y la corrida de 5,06 s de la prueba hermana.
- Por qué el corredor tarda unas veces 2,5 s y otras 4,5 s con el mismo código (máquinas compartidas). No se investigó.

## Para el gestor

- No hay un chat gestor abierto estos días (el último cerró su jornada con el registro 80, el 22 de diciembre): los números **580** y
  **OL-546** se tomaron con `scripts/ops/siguiente-bitacora.sh` después de un `git fetch`, sin reserva en `ASIGNACIONES.md`.
- En `ASIGNACIONES.md` no queda registro de esta jornada (la unión del #683 y esta pieza): está aquí.
- El árbol `.claude/worktrees/prueba-documento-limite` se quita cuando la rama quede unida.
- Siguientes libres: bitácora 581 y OL-547.
