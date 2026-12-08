# 555 · OL-521 · Inicio por tiempo y barra de tres

**Fecha:** 2026-12-07. **Rama:** `inicio-por-tiempo` (desde `prototipo-inicio-respuesta`, `24a655ae`). **Quién:** un agente operador encargado por el
chat gestor (Opus 5.5), solo, sin council ni agentes propios. **Sin migración.** **Producción:** ni se leyó ni se tocó; todo contra el respaldo local
con reloj fijo. **Estado:** commit local, sin push (el gestor revisa y sube).

Primera pieza de código del prototipo firmado «Inicio que responde» (OL-520, bitácora [554](554-prototipo-inicio-que-responde.md), «Sí, lo firmo»):
la persona «1 · Primera visita» sin la misión de arriba. Lo que contesta («···», «Ya fui», «No me interesa»), los gustos, las misiones y «Nuevo desde
el jueves» quedan para las piezas que siguen.

## Precisión del founder tras firmar: «Exposiciones», no «Para visitar»

Founder, 7 de diciembre, textual: «Dices para visitar. Me gustaría que aclararas que son galerías, talleres, lo que sea que sean los elementos
listados […]. Creo que quedaría más claro […], porque para un usuario es común ver una galería abierta durante un periodo de tiempo determinado.»

- El bloque de la portada se titula **«Exposiciones · N»**; «Últimos días», «Nueva» y «Siguen abiertas · 14 exposiciones» no cambian.
- `tituloParaVisitar` (Agenda e Inicio filtrado) dice **«Exposiciones para visitar hoy / mañana / el sáb 12 de dic»**; con Qué = Exposiciones el grupo
  y su vacío dicen **«Exposiciones»**; en `EventosPorDia` (ficha de un lugar) el `h3` y su `aria-label`, **«Exposiciones»**.
- Búsqueda de «para visitar» en `src` sin distinguir mayúsculas: quedan solo nombres de funciones y comentarios. El botón de la hoja Filtros/Cuándo
  («Ver 2 para visitar») pasa a «Ver 2 exposiciones» / «Ver 7 eventos y 2 exposiciones» (`textoVer`), por la misma regla.
- **Regla general (el título dice qué contiene):** revisados los títulos nuevos: «Hoy», «Mañana», «mié 9 de dic» y «Recién anunciado» son tiempo y
  dicen cuándo pasa lo de dentro, como en el prototipo firmado; «Siguen abiertas» va dentro de «Exposiciones». En Buscar, la puerta nueva al directorio
  de artistas va bajo el título «Artistas». Ninguno más cambió.
- «Exposiciones para visitar el sáb 10 de oct · 2» cabe en una línea a 390 y se parte en dos a 320; nunca se corta (capturas 15 y 16). A 320 la
  cuenta «· 2» se partía en dos («·» arriba, «2» abajo): `ui/Grupo` ahora no parte su cuenta (`white-space: nowrap`).

## Qué cambió

**Barra de tres.** `DESTINOS` (`lib/armazon.ts`) = Inicio · Lugares · Perfil, en la barra del teléfono y en el carril de escritorio (≥792: Inicio y
Lugares arriba, Perfil al pie). Cada destino puede encenderse también en otras rutas (`tambien`): `/agenda` enciende Inicio; `/artistas` no enciende
ninguno. `/agenda` y `/artistas` siguen vivas (página, metadatos y sitemap intactos; sin redirección). `template.tsx` guarda `/agenda` en la memoria
de Inicio. Revisado lo que suponía cinco: pruebas de `armazon`, `Armazon.componentes` (44×44, en fila, carril de escritorio, ciudad entre secciones,
memoria de filtros), `NavSecciones` (rejilla de 3), `medidas.aceptadas.json` (64 pantallas bajaron de nodos: anotado con `--aceptar`), el
esqueleto de Inicio.

**Inicio sin filtros = la portada por tiempo** (`components/inicio/PortadaPorTiempo.tsx`, lógica pura en `lib/portadaInicio.ts` con sus pruebas):
1. **Hoy**: con 2 piezas o más, carril de tarjetas grandes (`Destacados` forma grande) con su sello y el «Voy» elevado arriba a la izquierda
   (`BotonRenglon relieve="elevado"`; verde «Vas» al marcar, la misma lógica de asistencia y su aviso). Lo que no lleva «Voy» en las listas
   (`soloInteres`) tampoco aquí. Con 1 pieza, el grupo «Hoy · 1»; sin nada, nada.
2. El banner para compartir (o, en una ciudad sin eventos, el llamado a publicar de OL-454).
3. **Exposiciones · N**: a la vista las que cierran en 7 días o menos («Últimos días · hasta el mié 9 de dic»), las que abrieron o se publicaron en
   los últimos 7 («Nueva · hasta el jue 31 de dic»), las marcadas (Voy o Me interesa) y las destacadas vigentes; la que cierra antes primero. El resto
   en un `ui/Plegado` «Siguen abiertas · 14 exposiciones» («1 exposición»). `Plegado` ganó la variante `vigente` (a color, aire de lista raíz) y el
   modo controlado (`abierto`, `onCambiar`) para la memoria; no hay componente nuevo. Sin exposiciones, sin bloque.
4. **Recién anunciado**: el carril de «Nuevos eventos» (`CarrilNuevos`, la marca de lo ya visto en el teléfono) pero solo con lo que pasa después del
   último día que enseña la portada, sin «Ver la agenda» y con 2 piezas o más (antes 3).
5. **El día siguiente con eventos, abierto** («Mañana · 7» o su fecha), compuesto como en Agenda; un festival con 2 actos o más ese día es un solo
   renglón (`BloqueFestival` con `plegado`: «3 actividades · 5:00–7:00 pm» y su flecha) que se abre en su sitio; con 1 acto, el acto. Con más de 5
   piezas, 4 y «Ver N más» (`CargarMas` con `texto`), que enseña el resto en su sitio.
6. **El resto de la semana** (hasta hoy + 6, solo días con eventos): un `Plegado` vigente por día, «mié 9 de dic» · «9 eventos · 4:00–8:00 pm»
   («1 evento»), con «· vas a 1» si vas a algo ese día. De jueves a domingo, el sábado y el domingo de esa semana van abiertos.
7. **«Ver más días»** (`CargarMas`): cada toque suma los 7 días a partir del siguiente día con eventos, plegados, sin navegar; desaparece cuando no
   hay más. Si esta semana está vacía y hay eventos después, la lista empieza en el primer día con eventos (sustituye a «Más adelante»).
8. **Destacados**: sin carril; un destacado vigente va primero en su día (también dentro de los actos de su festival) y sube entre las exposiciones.
   Vigente en Inicio = elegido por la administración, no quitado, dentro de su `hasta` y con 7 días o menos desde que se eligió. Lo que «destacado»
   significa en otras pantallas y en Instagram no cambia.

**Memoria de pantalla** (`useMemoriaPantalla("inicio")`): filtros, días abiertos, «Siguen abiertas», festivales abiertos, «Ver N más» abiertos y
cuántas veces se tocó «Ver más días»; el scroll lo repone la memoria de siempre (comprobado: a una ficha y Atrás, mismos 11 días y el mismo scroll).

**Carga:** la página manda una sola promesa (`cargarAgenda` + la fecha de los destacados); la cabecera sale enseguida y la portada llega con su
esqueleto (carril grande + renglones), el mismo que pinta `app/loading.tsx` (`InicioEsqueleto`). Menos lecturas que antes: ya no se leen la semana
de eventos, los lugares y artistas de la semana, los artistas destacados ni la persona («Tus planes»).

**Inicio con Cuándo o Filtros filtra la misma pantalla**: la lista de la agenda (`AgendaLista`, con sus vacíos) en vez de la portada, la dirección
reemplazada (`/?desde=…`, sin apilar historial: el mismo número de entradas que el mismo recorrido en Agenda, donde la hoja apunta la suya); al
quitar los filtros vuelve la portada. Los enlaces viejos `/agenda?...` siguen funcionando (Agenda intacta) y `hrefInicio` usa la misma consulta.

**Escritorio ≥792:** el mismo contenido en la columna; el carril con los tres destinos (captura 14).

## Las salidas que tenían Inicio y la barra, y dónde viven ahora

| Antes | Ahora |
| --- | --- |
| Barra: **Agenda** | Inicio mismo es la agenda por tiempo; Cuándo y Filtros la filtran en su sitio; `/agenda` sigue viva y enciende Inicio |
| Barra: **Artistas** | Buscar (sin texto): grupo «Artistas» con «Ver artistas» al directorio con la ciudad (nuevo, con `ui/Grupo` y `ui/Chip`); la ficha de artista («‹ Artistas»); Novedades y Perfil vacíos («Ver artistas») |
| Carriles estelar «Destacados», «Esta semana», «Festivales y expos» y «Más adelante», con su «Ver la agenda» | Hoy, Exposiciones, los días de la semana y «Ver más días» en la portada; el festival, como renglón en su día |
| «Nuevos eventos», con «Ver la agenda» (pestaña Nuevos) | «Recién anunciado» en la portada; la pestaña Nuevos sigue en `/agenda?ver=nuevos` |
| «Tus planes» («Ver todos» a Perfil) | Perfil (sus planes, como antes); en Inicio, la palomita verde «Vas» en su día y «· vas a 1» en el día plegado |
| Fila «Ahora» (historias) | Sin sustituto en Inicio (lo de hoy está en «Hoy»); por confirmar |
| «Lugares de la semana» («Ver lugares») | La barra: Lugares |
| «Artistas destacadxs» y «Artistas de la semana» («Ver artistas») | Buscar («Ver artistas») y las fichas |

## Lo que se borró (nada más lo usaba)

`components/inicio/`: `CarrilAgenda`, `CarrilAhora`, `CarrilEntidad`, `CarrilEntidadCliente`, `CarrilMasAdelante`, `CarrilMasAdelanteCliente`,
`CarrilTusPlanes`, `EstadoCarriles`, `FilaAhora` (+ CSS y prueba), `Historias` (+ CSS y tres pruebas de gestos). `lib/`: `ahora`, `cargarArtistasDestacados`,
`cargarEventosSemana`, `eventosSemana` (cada uno con su prueba). En `globals.css`, el selector `html[data-historia]`.

**Se quedan a propósito:** `lib/inicio.ts` (los carriles viejos) porque lo importan pruebas de `agendaPorClase`, `series` y `festivalSinPrograma`; recortarlo
pide tocar esas pruebas (pieza aparte). `festivalesVigentes` y `porCercania` quedan solo para ella.

## Decisiones por confirmar

1. **La fecha del destacado se lee con la llave de servicio**, solo para los destacados elegidos de la tira (`conFechaDeDestacados`): la tabla
   `destacados` solo la lee la administración y `tira_destacados` no devuelve cuándo se eligió. Sin migración. La alternativa limpia es una migración
   que sume `creado_en` a lo que devuelve `tira_destacados`. Lo que entra a la tira solo por asistentes o vistas no tiene fecha y no sube.
2. **«· vas a 1»** en el renglón de un día plegado (no está en el prototipo).
3. **Sin «Ahora» ni «Tus planes» en Inicio**: los planes viven en Perfil y en la palomita verde de cada día.
4. **Exposiciones · N** cuenta también las que abren en los próximos 7 días (la definición de `exposicionesVigentes`); las que abren pronto y no son
   nuevas van a «Siguen abiertas».
5. **«Recién anunciado» aparece tras leer la marca del teléfono** (lo ya visto): en la primera pintura no está y entra luego; puede empujar un poco lo
   de abajo. La ventana de «después de la semana» es la del bloque de entrada, no crece con «Ver más días».
6. En Hoy, un festival con 2 actos o más hoy es una tarjeta (su marco) sin «Voy»; una tarjeta marcada «Te interesa» enseña el «Voy» encima, que tapa
   su marcador.
7. Puerta a Artistas en Buscar: título «Artistas», chip «Ver artistas».

## Diferencias con el prototipo firmado (lado a lado)

- Sin «···» («Ya fui», «No me interesa»), sin misión arriba, sin gustos, sin «Nuevo desde el jueves»: fuera de esta pieza.
- El bloque se llama «Exposiciones» (precisión del founder), no «Para visitar».
- Con los datos del respaldo local Hoy tiene 2 tarjetas (en el prototipo, más); ningún día abierto pasa de 5 piezas, así que «Ver N más» no sale en
  las capturas: lo prueba `Inicio.componentes.test.mjs` con un día de 7 piezas.
- «Mañana · 1» lleva la cuenta junto al título como todos los grupos de Agenda; los días plegados, la suya debajo («5 eventos · 10:00 am–9:00 pm»).

## Pruebas

- `npm run lint` (2 avisos que ya estaban), `npm run typecheck`, `npm test` (5 224, nuevas: `portadaInicio.test.ts` con 24 pruebas, una por regla del
  punto 2 —exposiciones a la vista, plegadas y en orden, sus notas, la ventana de días y «Ver más días», semana vacía, qué días van abiertos de lunes a
  domingo, el resumen de un día, el umbral del festival, «Ver N más», destacados vigentes y «Recién anunciado»—; `armazon.test.ts` con los tres destinos;
  `hrefInicio`), `npm run inventario` sin novedades, `npm run medir` sin novedades (presupuestos anotados), `npm run build`, `npm run test:componentes`
  (803: `Inicio.componentes.test.mjs` reescrita con toques reales para el orden, Hoy con «Voy», Exposiciones y «Siguen abiertas», el festival,
  «Ver 3 más», un día plegado, «Ver más días», Cuándo y la ciudad vacía; `Armazon`, `AgendaNuevos` y `BuscarPantalla` al día).
- Capturas: `RESPALDO_VACIO=1 RESPALDO_FESTIVAL_IG=1 node scripts/ops/auditoria-ui/capturar-inicio-por-tiempo.mjs <carpeta>` (app compilada contra el
  respaldo local, Chrome de la Mac, 390×844 a 2×, reloj fijo el miércoles 7 de octubre de 2026 a las 10:00, toques por coordenadas; todas sus comprobaciones bien, «todo bien»).
- **Sin probar:** el iPhone del founder (Safari real, la web instalada y la app de la tienda).

## Capturas (`docs/rediseno/capturas-555/`)

1. `01-inicio-arriba.png`: la cabecera, «Hoy» con dos tarjetas grandes, cada una con su sello y la palomita blanca arriba a la izquierda; el banner;
   «Exposiciones · 2» con «Reflejo atemporal» y «Nueva · hasta el dom 15 de nov»; la barra Inicio · Lugares · Perfil, Inicio encendido.
2. `02-inicio-entero.png`: la página entera: Hoy, banner, Exposiciones, «Siguen abiertas · 1 exposición», «Recién anunciado» (tarjetas del 15, 16 y
   18), «Mañana · 1» abierto y cinco días plegados (vie 9 a mar 13) con su resumen, y «Ver más días» (la barra fija sale a media página por la captura entera).
3. `03-siguen-abiertas.png`: «Siguen abiertas» abierto con «Un mundo para mí · Hasta el dom 8 de nov».
4. `04-dia-abierto.png`: «vie 9 de oct · 5 eventos · 10:00 am–9:00 pm» abierto: Fellini, el taller y «Cultura Mística (demo) · 3 actividades ·
   5:30–9:00 pm» cerrado.
5. `05-festival-abierto.png`: el festival abierto en su sitio con sus tres actos (5:30, 6:30 y 9:00 pm).
6. `07-ver-mas-dias.png`: tras «Ver más días»: del sáb 10 al dom 18 de oct plegados; el botón ya no está (no hay más días).
7. `08-voy-con-aviso.png`: con sesión, «Voy» tocado en la tarjeta del concierto: el círculo verde y el aviso «Vas a «Concierto de la Orquesta
   Sinfónica de S…»» con «Deshacer».
8. `09-con-cuando.png`: Cuándo = Fin de semana: el chip morado «Fin de semana», la lista de la agenda del sáb 10 (el festival con sus actos), sin
   portada; la dirección `/?desde=2026-10-10&hasta=2026-10-11`.
9. `10-ciudad-sin-eventos.png`: Querétaro: «¿Sabes de algo que pase en Querétaro?» y «+ Publicar un evento», nada más.
10. `11-lugares-barra-de-tres.png`: Lugares con la barra de tres y Lugares encendido.
11. `12-agenda-inicio-encendido.png`: `/agenda` viva (Todos · Nuevos, «Hoy · 2», «Exposiciones para visitar hoy · 2», «Mañana») con Inicio encendido.
12. `13-artistas-sin-destino.png`: `/artistas` viva, ningún destino encendido.
13. `14-escritorio-1280.png`: 1280×800: el carril con Inicio y Lugares arriba y Perfil al pie; la portada en la columna.
14. `15-exposiciones-titulo-390.png`: Inicio con Cuándo = sáb 10, desplazado hasta el grupo: «Exposiciones para visitar el sáb 10 de oct · 2» en
    **una sola línea** a 390, con «Un mundo para mí» y «Reflejo atemporal» debajo; la cabecera y la barra enteras.
15. `16-exposiciones-titulo-320.png`: lo mismo cargado ya a 320: el título en **dos líneas** («Exposiciones para / visitar el sáb 10 de oct»), entero,
    con «· 2» junto a la primera línea; la cabecera y la barra Inicio · Lugares · Perfil enteras.
16. `17-buscar-puerta-artistas.png`: Buscar sin texto a 390: la ciudad, «Esta semana» (Hoy, Fin de semana, Gratis) y el grupo nuevo «Artistas» con el
    chip «Ver artistas» (lleva a `/artistas`, con la ciudad si no es San Luis).
17. `18-banner-cerrado.png`: el banner cerrado con su ✕ (el aviso «Cerrado hasta que vuelvas a abrir la app · Deshacer» abajo): las tarjetas de Hoy y,
    a 32 px, «Exposiciones · 2», «Siguen abiertas» y «Recién anunciado».
18. `19-sin-hoy-banner-arriba.png`: a las 23:30 del mismo día (lo de hoy ya terminó; otra `next start` con `RELOJ_FIJO` de noche sobre el mismo
    respaldo): sin «Hoy», el banner arriba del todo y, a 32 px, «Exposiciones · 2»; luego «Recién anunciado».

## Revisión del gestor (misma rama, encima del primer commit)

1. **La captura 15 no enseñaba el título** (quedaba bajo el pliegue: `scrollIntoViewIfNeeded` no lo movía y el `scrollBy(-120)` lo devolvía abajo).
   Repetida desplazando hasta dejar el grupo a 260 px del borde y comprobando que el título queda dentro de la pantalla. A 390 el título cabe en
   **una** línea (la bitácora decía dos: corregido); a 320, en dos.
2. **La 16 salía con la cabecera cortada arriba y la barra cortada abajo: era de la captura, no un fallo.** Cada página se carga ya a su ancho
   (contexto nuevo a 320, sin cambiar el ancho de una página cargada). Medido al cargar, antes de mover nada, a 390 y a 320, en Inicio filtrado y en
   Lugares (que esta pieza no toca): `scrollY` 0, la barra de arriba en 0 y la de abajo al pie (844); en Inicio el documento mide más que la ventana
   porque es la lista (1 129 px a 390, 1 238 a 320), como siempre, y en Lugares cabe justo (844). La foto vieja se tomaba al instante tras dos
   desplazamientos seguidos (bajar con `scrollIntoViewIfNeeded` y subir 120): bajar recoge la barra de arriba y la de abajo con una transición y subir
   las devuelve, y la foto caía a media transición (25 px de cada una). Ahora cada foto tras desplazar espera 1,2 s y comprueba dónde quedan las
   barras: enteras (arriba 0, abajo 844).
3. **Captura de la puerta nueva en Buscar**: la 17.
4. **El banner pegado a «Exposiciones»** (unos 14 px, frente a los ~50 entre «Hoy» y el banner). `ui/Grupo` gana `aparte`: el aire de arriba es
   el de entre dos carriles (`--espacio-7`, 32 px, el mismo `padding-top` de `Destacados`); en la portada lo llevan «Exposiciones» y el primer día
   abierto. Medido con la app: Hoy → banner 32 px, banner → «Exposiciones» 32 px; con el banner cerrado, Hoy → «Exposiciones» 32 px; sin Hoy, el banner
   arriba (su `margin-top` de siempre, 32) y banner → «Exposiciones» 32 px. Capturas 01, 18 y 19 (y todas las demás, rehechas en la misma corrida).
5. **La corrección del prototipo** (`ef45146b`, «Exposiciones» en el prototipo firmado) unida con `git merge --no-edit prototipo-inicio-respuesta`,
   sin choques: `OPEN_LOOPS.md` conserva la línea de OL-521 y la de OL-520 como quedó en esa rama, y los dos trozos de «Last updated». Los archivos
   del prototipo no se tocaron.
