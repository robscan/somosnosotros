/** Prueba de componente de `CabeceraEventos` (docs/rediseno/50, P5; OL-550): la cabecera de Inicio y Agenda con sus hojas Cuándo y Filtros, con sus
 *  estilos. Un toque pone y un toque quita: cada opción dice cuántos resultados da (la que no da ninguno sale apagada), tocarla la aplica y cierra la
 *  hoja, y tocar una puesta la quita; el calendario se aplica día por día sin cerrar, con un punto en los días con algo. Lo puesto va en una segunda
 *  fila, cada cosa con su ✕, y a su lado las opciones que todavía acortan la lista. «Solo lo que sigo» solo se ofrece con sesión; lo contestado en
 *  Inicio no cuenta; la hoja de ciudades abre la lista directa y elige con replace. Y (ajuste del founder, 2026-09-30) lo que se pone se nota: el chip
 *  entra con el resorte y la fila se desliza para mostrarlo, otra fecha se anima en su sitio, y al quitar uno sale cerrando el hueco antes de quitarse
 *  el filtro; lo que trae la pantalla al abrir y «reducir movimiento» no se animan.
 * PLAYWRIGHT_MODULE=/ruta/playwright-core/index.mjs CHROME_EXECUTABLE=/ruta/chrome node --test este-archivo
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../", import.meta.url));
const HOY = "2026-09-29"; // martes: el fin de semana es el 3 y el 4 de octubre
// A las 19:00 de la ciudad (seis horas detrás de UTC): hoy, mañana, sábado 3 (cooperación), domingo 4 ($150) y el 10 de octubre.
const EVENTOS = [
  ["e1", "2026-09-30T01:00:00Z", null, null],
  ["e2", "2026-10-01T01:00:00Z", null, "L1"],
  ["e3", "2026-10-04T01:00:00Z", "Cooperación solidaria", null],
  ["e4", "2026-10-05T01:00:00Z", "$150", null],
  ["e5", "2026-10-11T01:00:00Z", null, null],
].map(([id, inicio, precio, lugar_id]) => ({ id, titulo: `Evento ${id}`, inicio, fin: null, imagen: null, precio, lugar_id, sitio_texto: null, sitio_reservado: false, zona: "America/Mexico_City", lugar: null, creado_en: "2026-09-01T00:00:00Z", van: 0 }));
let browser, server, dir, origin;

const mocks = {
  "next/link": "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link(p){return React.createElement('a',p)}",
  "next/navigation": "export const useRouter=()=>({push(href){window.qa?.apilados?.push(href)},replace(href){window.qa?.reemplazos?.push(href)}});export const usePathname=()=>'/agenda';export const useSearchParams=()=>new URLSearchParams();",
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "filaeventos-componentes-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    outfile: join(dir, "app.js"),
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React, {useState} from 'react';import {createRoot} from 'react-dom/client';
      import CabeceraEventos from './src/components/CabeceraEventos';import {puestosDe, SIN_FILTROS} from './src/lib/agenda';import './src/app/globals.css';
      const params = new URLSearchParams(location.search);
      const inicial = params.get('puestos') ? { cuando: null, cuanto: ['gratis','cooperacion'], siguiendo: true } : SIN_FILTROS;
      const sin = new Set(params.get('sin')?.split(',') ?? []);
      window.qa = { cambios: [] };
      const agenda = Promise.resolve({ eventos: ${JSON.stringify(EVENTOS)}, seguidos: ['L1'], eventosSeguidos: [], asistencias: null, destacados: [] });
      const ciudad = { slug: 'san-luis-potosi', nombre: params.get('ciudad') ?? 'San Luis Potosí', centro: { lng: -100.97, lat: 22.14 }, centroConocido: true, zoom: 13, lugares: 9, eventos: 5, zona: 'America/Mexico_City' };
      const queretaro = { slug: 'queretaro', nombre: 'Querétaro', centro: { lng: -100.39, lat: 20.59 }, centroConocido: true, zoom: 13, lugares: 3, eventos: 12, zona: 'America/Mexico_City' };
      function App(){
        const [valor,setValor]=useState(inicial);
        const filtros = { valor, vacio: SIN_FILTROS, puestos: puestosDe(valor, '${HOY}', 'America/Mexico_City'), onCambiar: (v)=>{window.qa.cambios.push(v);setValor(v);} };
        return <CabeceraEventos ciudad={ciudad} ciudades={[ciudad, queretaro]} hrefDeCiudad={()=>'/agenda'} hoy='${HOY}' zona='America/Mexico_City' agenda={agenda} conSesion={!params.has('sinSesion')} filtros={filtros} sin={sin} />;
      }
      createRoot(document.getElementById('root')).render(<App/>);
    `,
    },
    plugins: [{
      name: "dobles",
      setup(b) {
        b.onResolve({ filter: /.*/ }, (a) => (a.path in mocks ? { path: a.path, namespace: "mock" } : undefined));
        b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js", resolveDir: root }));
      },
    }],
  });
  const assets = new Map([
    ["/", ["text/html", '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"><style>:root{--fuente-bricolage:Arial}</style><div id="root"></div><script src="/app.js"></script>']],
    ["/app.js", ["text/javascript", await readFile(join(dir, "app.js"))]],
    ["/app.css", ["text/css", await readFile(join(dir, "app.css"))]],
  ]);
  server = createServer((req, res) => {
    const a = assets.get(req.url.split("?")[0]);
    res.writeHead(a ? 200 : 404, { "Content-Type": `${a?.[0] ?? "text/plain"}; charset=utf-8` });
    res.end(a?.[1] ?? "");
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((r) => server.close(r));
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function abrir(consulta = "", reducir = false, ancho = 390) {
  const context = await browser.newContext({ viewport: { width: ancho, height: 844 }, reducedMotion: reducir ? "reduce" : "no-preference" });
  const page = await context.newPage();
  await page.clock.install({ time: new Date(`${HOY}T12:00:00`) });
  await page.goto(origin + consulta);
  return { context, page };
}
const hoja = (page, nombre) => page.getByRole("dialog", { name: nombre });
const dia = (page, fecha) => page.locator(`[data-fecha="${fecha}"]`);
const abrirHoja = async (page, nombre) => {
  await page.getByRole("button", { name: nombre, exact: true }).click();
  await hoja(page, nombre).waitFor();
  return hoja(page, nombre);
};
/** Lo que dicen los chips de un bloque de la hoja o de una fila de la cabecera: «Hoy 1», «Gratis». */
const dicen = async (zona) => (await zona.getByRole("button").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
/** La fila de la cabecera: la primera (ciudad, Cuándo y Filtros) y, con algo puesto, la segunda. */
const fila = (page, n) => page.locator("header > div").nth(n);
const cambios = (page) => page.evaluate(() => window.qa.cambios);
const cerca = (a, b, t = 2) => assert.ok(Math.abs(a - b) <= t, `${a} debía estar a ${t} de ${b}`);

test("Cuándo: cada atajo dice cuántos resultados da; un toque lo aplica y cierra la hoja, y su ✕ lo quita", async () => {
  const { context, page } = await abrir();
  assert.equal(await page.locator("header > div").count(), 1, "sin nada puesto no hay segunda fila");
  const dialogo = await abrirHoja(page, "Cuándo");
  assert.deepEqual(await dicen(dialogo.getByRole("group", { name: "Cuándo" })), ["Hoy 1", "Mañana 1", "Fin de semana 2", "Esta semana 4"], "sábado 3 y domingo 4; de hoy al lunes 5, sin el del 10");
  await dialogo.getByRole("button", { name: /^Fin de semana/ }).click();
  await dialogo.waitFor({ state: "detached" });
  assert.deepEqual((await cambios(page)).map((c) => c.cuando), [{ desde: "2026-10-02", hasta: "2026-10-04" }], "un toque: un solo cambio");
  assert.deepEqual(await dicen(fila(page, 0)), ["San Luis Potosí", "Cuándo", "Filtros"], "la primera fila no cambia");
  await page.getByRole("button", { name: "Quitar Fin de semana" }).click();
  await page.waitForFunction(() => window.qa.cambios.length === 2);
  assert.equal((await cambios(page)).at(-1).cuando, null);
  await page.waitForFunction(() => document.querySelectorAll("header > div").length === 1);
  await context.close();
});

test("en la hoja, tocar lo puesto lo quita y otra opción lo cambia; cerrar sin tocar nada no cambia nada", async () => {
  const { context, page } = await abrir();
  await (await abrirHoja(page, "Cuándo")).getByRole("button", { name: "Cerrar" }).click();
  assert.deepEqual(await cambios(page), [], "la ✕ de la hoja no aplica nada");
  await (await abrirHoja(page, "Cuándo")).getByRole("button", { name: /^Hoy/ }).click();
  await (await abrirHoja(page, "Cuándo")).getByRole("button", { name: /^Mañana/ }).click();
  await (await abrirHoja(page, "Cuándo")).getByRole("button", { name: "Quitar Mañana" }).click();
  await page.waitForFunction(() => window.qa.cambios.length === 3);
  assert.deepEqual((await cambios(page)).map((c) => c.cuando?.desde ?? null), ["2026-09-29", "2026-09-30", null]);
  await context.close();
});

test("Cuándo: el calendario va en la misma hoja, con punto en los días con algo; un día se aplica al tocarlo y otro más adelante cierra el rango", async () => {
  const { context, page } = await abrir();
  const dialogo = await abrirHoja(page, "Cuándo");
  assert.equal(await dialogo.getByRole("grid").count(), 1, "el calendario está a la vista, sin un toque de más");
  const punto = (fecha) => dia(page, fecha).evaluate((e) => getComputedStyle(e, "::after").content !== "none");
  assert.ok(await punto("2026-09-30"), "el 30 de septiembre tiene un evento");
  await dialogo.getByRole("button", { name: "Mes siguiente" }).click();
  assert.ok(await punto("2026-10-03"), "y el 3 de octubre");
  assert.ok(!(await punto("2026-10-06")), "el 6 de octubre no tiene nada");
  const pie = dialogo.getByRole("button", { name: /^(Ver \d|Sin resultados)/ });
  assert.equal(await pie.innerText(), "Ver 5 resultados", "sin fecha, todo lo que hay");
  await dia(page, "2026-10-06").click();
  assert.equal(await pie.innerText(), "Sin resultados", "un día sin nada se puede tocar, y la hoja lo dice");
  await dia(page, "2026-10-06").click();
  assert.equal((await cambios(page)).at(-1).cuando, null, "el mismo día otra vez lo quita");
  await dia(page, "2026-10-03").click();
  assert.equal(await pie.innerText(), "Ver 1 resultado");
  assert.deepEqual((await cambios(page)).at(-1).cuando, { desde: "2026-10-03", hasta: "2026-10-03" }, "un día ya filtra la lista de atrás");
  await dia(page, "2026-10-04").click();
  assert.equal(await pie.innerText(), "Ver 2 resultados");
  assert.equal(await dia(page, "2026-10-03").getAttribute("aria-selected"), "true");
  await pie.click();
  await dialogo.waitFor({ state: "detached" });
  assert.deepEqual((await cambios(page)).at(-1).cuando, { desde: "2026-10-03", hasta: "2026-10-04" });
  assert.equal(await page.getByRole("button", { name: /^Quitar .*3.*4/ }).count(), 1, "y el rango queda puesto, con su ✕");
  await context.close();
});

test("Cuándo: con un atajo puesto, tocar un día empieza de nuevo por ese día", async () => {
  const { context, page } = await abrir();
  await (await abrirHoja(page, "Cuándo")).getByRole("button", { name: /^Hoy/ }).click();
  await abrirHoja(page, "Cuándo");
  await dia(page, "2026-09-30").click();
  assert.deepEqual((await cambios(page)).at(-1).cuando, { desde: "2026-09-30", hasta: "2026-09-30" }, "no «de hoy al 30»");
  await context.close();
});

test("Cuándo: a 320, 390 y 1280 px los siete días caben en la hoja, el círculo mide 44 donde cabe y el toque llena la fila (OL-282)", async () => {
  for (const ancho of [320, 390, 1280]) {
    const { context, page } = await abrir("", false, ancho);
    await abrirHoja(page, "Cuándo");
    await dia(page, "2026-09-30").waitFor();
    const m = await page.evaluate(() => {
      const grid = document.querySelector('[role="grid"]');
      const caja = grid.closest('[role="dialog"]').getBoundingClientRect();
      const dias = [...grid.querySelectorAll("button")];
      // El toque real: caminando desde el centro hacia arriba y hacia abajo mientras `elementFromPoint` siga devolviendo el día.
      const alto = (el) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const suyo = (y) => document.elementFromPoint(cx, y) === el;
        let a = 0, b = 0;
        while (a < 30 && suyo(r.top - a - 1)) a++;
        while (b < 30 && suyo(r.bottom + b + 0.5)) b++;
        return r.height + a + b;
      };
      const visibles = dias.filter((d) => getComputedStyle(d).visibility !== "hidden");
      return {
        sobra: Math.max(...dias.map((d) => d.getBoundingClientRect().right)) - caja.right,
        desborda: grid.scrollWidth > grid.clientWidth,
        pagina: document.documentElement.scrollWidth > innerWidth,
        circulo: Math.min(...visibles.map((d) => d.getBoundingClientRect().width)),
        altoToque: Math.min(...visibles.map(alto)),
      };
    });
    assert.ok(m.sobra <= 0, `a ${ancho} px un día sobresale ${m.sobra} px de la hoja`);
    assert.ok(!m.desborda && !m.pagina, `a ${ancho} px la rejilla o la página se desplazan de lado`);
    assert.ok(m.circulo >= (ancho === 320 ? 38 : 44), `a ${ancho} px el círculo mide ${m.circulo}`);
    assert.ok(m.altoToque >= 44, `a ${ancho} px el toque mide ${m.altoToque} de alto`);
    await context.close();
  }
});

test("Cuándo: el calendario del mes en curso arranca en la semana de hoy, sin las que ya pasaron", async () => {
  const { context, page } = await abrir();
  await abrirHoja(page, "Cuándo");
  assert.equal(await dia(page, "2026-09-14").count(), 0, "el 14 de septiembre ya no está");
  assert.equal(await dia(page, "2026-09-28").count(), 1, "la semana de hoy sí");
  await context.close();
});

test("Filtros: cada opción dice cuántos da (la de 0, apagada) y un toque la aplica; junto a lo puesto, lo que todavía acorta la lista", async () => {
  const { context, page } = await abrir();
  const dialogo = await abrirHoja(page, "Filtros");
  assert.deepEqual(await dialogo.locator("section h4").allTextContents(), ["Qué", "Cuánto", "Siguiendo"]);
  assert.deepEqual(await dicen(dialogo.getByRole("group", { name: "Qué" })), ["Eventos 5", "Exposiciones 0", "Talleres 0", "Festivales 0"]);
  assert.equal(await dialogo.getByRole("button", { name: /^Talleres/ }).isDisabled(), true, "la que no da ninguno sale apagada");
  assert.deepEqual(await dicen(dialogo.getByRole("group", { name: "Cuánto" })), ["Gratis 3", "Cooperación 1", "Con costo 1"], "e1, e2 y e5 no traen precio");
  assert.deepEqual(await dicen(dialogo.getByRole("group", { name: "Siguiendo" })), ["Solo lo que sigo 1"], "solo e2 es de un lugar que sigo");
  await dialogo.getByRole("button", { name: /^Gratis/ }).click();
  await dialogo.waitFor({ state: "detached" });
  // «Eventos» da los mismos tres y «Fin de semana», ninguno: no se ofrecen.
  assert.deepEqual(await dicen(fila(page, 1)), ["Gratis", "Hoy 1", "Solo lo que sigo 1"]);
  assert.deepEqual(await dicen(fila(page, 0)), ["San Luis Potosí", "Cuándo", "Filtros"], "Filtros no lleva cuenta: lo puesto está a la vista");
  await fila(page, 1).getByRole("button", { name: /^Solo lo que sigo/ }).click();
  assert.deepEqual((await cambios(page)).at(-1), { cuando: null, cuanto: ["gratis"], siguiendo: true });
  assert.deepEqual(await dicen(fila(page, 1)), ["Gratis", "Solo lo que sigo"], "con uno solo, nada lo acorta más");
  await page.getByRole("button", { name: "Quitar Gratis" }).click();
  await page.waitForFunction(() => window.qa.cambios.at(-1).cuanto.length === 0); // el chip sale con su animación y solo entonces se quita el filtro
  assert.deepEqual((await cambios(page)).at(-1), { cuando: null, cuanto: [], siguiendo: true });
  await context.close();
});

test("Filtros: «Solo lo que sigo» solo se ofrece con sesión, ni en la hoja ni en la fila; lo demás sigue igual", async () => {
  const { context, page } = await abrir("/?sinSesion=1");
  const dialogo = await abrirHoja(page, "Filtros");
  assert.deepEqual(await dialogo.locator("section h4").allTextContents(), ["Qué", "Cuánto"], "sin sesión: ni el título «Siguiendo» ni su opción");
  assert.equal(await dialogo.locator("section").count(), 2, "no sobra ninguna raya entre bloques");
  await dialogo.getByRole("button", { name: /^Gratis/ }).click();
  assert.deepEqual(await dicen(fila(page, 1)), ["Gratis", "Hoy 1"]);
  await context.close();
});

test("lo que la persona ya contestó en Inicio no sale, y tampoco cuenta", async () => {
  const { context, page } = await abrir("/?sin=e1,e3");
  assert.deepEqual(await dicen((await abrirHoja(page, "Cuándo")).getByRole("group", { name: "Cuándo" })), ["Hoy 0", "Mañana 1", "Fin de semana 1", "Esta semana 2"]);
  assert.equal(await hoja(page, "Cuándo").getByRole("button", { name: /^Hoy/ }).isDisabled(), true);
  await context.close();
});

/** Lo que anima un chip de la fila (por su nombre accesible): la duración y las propiedades de cada animación en curso. */
const animaciones = (page, nombre) =>
  page.getByRole("button", { name: nombre }).evaluate((e) => e.getAnimations().map((a) => ({ duracion: a.effect.getTiming().duration, propiedades: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !["offset", "easing", "composite", "computedOffset"].includes(k)).sort() })));
test("lo que la persona pone entra con el resorte y la fila se desliza para mostrarlo; lo que trae la pantalla al abrir no se anima", async () => {
  // Al abrir con los filtros ya puestos (la URL, la memoria de pantalla) nada se anima.
  const abierta = await abrir("/?puestos=1");
  await abierta.page.getByRole("button", { name: "Quitar Cooperación" }).waitFor();
  await abierta.page.waitForTimeout(200);
  assert.equal(await abierta.page.evaluate(() => document.getAnimations().length), 0, "nada se anima al abrir con filtros puestos");
  await abierta.context.close();

  const { context, page } = await abrir("", false, 320);
  await page.waitForTimeout(200);
  const antes = await page.evaluate(() => ({ scrollY, izquierda: [...document.querySelectorAll("header > div:first-child > *")].map((e) => e.offsetLeft) }));
  // El primero trae la segunda fila; los siguientes entran detrás de los que ya había.
  for (const [nombre, etiqueta] of [[/^Gratis/, "Quitar Gratis"], [/^Cooperación/, "Quitar Cooperación"], [/^Solo lo que sigo/, "Quitar Solo lo que sigo"]]) {
    await (await abrirHoja(page, "Filtros")).getByRole("button", { name: nombre }).click();
    await page.getByRole("button", { name: etiqueta }).waitFor();
    assert.deepEqual(await animaciones(page, etiqueta), [{ duracion: 800, propiedades: ["opacity", "transform"] }], `${etiqueta} entra con el resorte`);
  }
  // La fila se desliza lo justo para que el último quede entero, y solo de lado; mientras el chip aún crece, recibe el toque (no se le quita).
  await page.waitForFunction(() => { const e = document.querySelector('[aria-label="Quitar Solo lo que sigo"]'); return e.getAnimations().length > 0 && e.getBoundingClientRect().right <= innerWidth; });
  assert.equal(await page.evaluate(() => { const e = document.querySelector('[aria-label="Quitar Solo lo que sigo"]'); const r = e.getBoundingClientRect(); return e.getAnimations().length > 0 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("button") === e; }), true, "el chip recibe el toque mientras todavía entra");
  await page.waitForTimeout(1100);
  const { chip, caja, relleno } = await fila(page, 1).evaluate((t) => ({ chip: document.querySelector('[aria-label="Quitar Solo lo que sigo"]').getBoundingClientRect().toJSON(), caja: t.getBoundingClientRect().toJSON(), relleno: parseFloat(getComputedStyle(t).scrollPaddingRight) }));
  assert.ok(chip.right <= caja.right - relleno + 0.5 && chip.right > caja.right - relleno - 2, `el último chip queda entero y pegado al aire de la fila (${chip.right} contra ${caja.right - relleno})`);
  assert.ok((await fila(page, 1).evaluate((e) => e.scrollLeft)) > 0, "la fila se deslizó");
  const despues = await page.evaluate(() => ({ scrollY, izquierda: [...document.querySelectorAll("header > div:first-child > *")].map((e) => e.offsetLeft) }));
  assert.deepEqual(despues, antes, "ni la página se desplazó ni los chips de la primera fila se movieron de su sitio");
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0, "al terminar no queda ninguna animación");
  await context.close();
});

test("otra fecha se anima en su sitio; con «reducir movimiento» no se anima nada y la fila se desliza de golpe", async () => {
  const { context, page } = await abrir();
  await page.waitForTimeout(200);
  for (const [nombre, etiqueta] of [[/^Hoy/, "Quitar Hoy"], [/^Mañana/, "Quitar Mañana"]]) {
    await (await abrirHoja(page, "Cuándo")).getByRole("button", { name: nombre }).click();
    assert.deepEqual(await animaciones(page, etiqueta), [{ duracion: 800, propiedades: ["opacity", "transform"] }], `${etiqueta}: el chip de la fecha se anima con cada valor`);
    await page.waitForFunction(() => document.getAnimations().length === 0);
  }
  assert.equal((await dicen(fila(page, 1)))[0], "Mañana", "en el mismo sitio, no uno más");
  await context.close();

  const quieto = await abrir("", true, 320);
  await quieto.page.waitForTimeout(200);
  for (const nombre of [/^Gratis/, /^Cooperación/, /^Solo lo que sigo/]) await (await abrirHoja(quieto.page, "Filtros")).getByRole("button", { name: nombre }).click();
  await quieto.page.getByRole("button", { name: "Quitar Solo lo que sigo" }).waitFor();
  assert.equal(await quieto.page.evaluate(() => document.getAnimations().length), 0, "con «reducir movimiento» nada se anima");
  const chip = await fila(quieto.page, 1).evaluate((t) => ({ derecha: document.querySelector('[aria-label="Quitar Solo lo que sigo"]').getBoundingClientRect().right, fila: t.getBoundingClientRect().right }));
  assert.ok(chip.derecha <= chip.fila, "la fila ya lo enseña entero en el primer cuadro: se desliza de golpe");
  await quieto.context.close();
});

test("al quitar un chip, su ✕ lo encoge y cierra el hueco, y solo entonces se quita el filtro: los de detrás no saltan", async () => {
  const { context, page } = await abrir("/?puestos=1");
  const gratis = page.getByRole("button", { name: "Quitar Gratis" });
  const cooperacion = page.getByRole("button", { name: "Quitar Cooperación" });
  await cooperacion.waitFor();
  await page.waitForTimeout(200);
  // Pausar la animación real al crearla: el reloj de la prueba no depende de cuántos cuadros entregue CI.
  await gratis.evaluate((chip) => {
    const animar = chip.animate.bind(chip);
    chip.animate = (...args) => {
      const animacion = animar(...args);
      animacion.pause();
      animacion.currentTime = 0;
      window.salida = animacion;
      return animacion;
    };
  });
  await gratis.click();
  assert.equal(await page.evaluate(() => window.qa.cambios.length), 0, "el filtro no se quita hasta que el chip termina de salir");
  assert.deepEqual(await animaciones(page, "Quitar Gratis"), [{ duracion: 366, propiedades: ["marginRight", "opacity", "transform"] }], "sale con el recorte del resorte");
  const antes = (await cooperacion.boundingBox()).x;
  const finalConChip = await page.evaluate(() => {
    window.salida.finish();
    // La animación ya tiene su estilo final; la promesa finished aún no ha retirado el nodo.
    return { x: document.querySelector('[aria-label="Quitar Cooperación"]').getBoundingClientRect().x,
      chip: !!document.querySelector('[aria-label="Quitar Gratis"]'), cambios: window.qa.cambios.length };
  });
  assert.equal(finalConChip.chip, true);
  assert.equal(finalConChip.cambios, 0);
  assert.ok(finalConChip.x < antes - 40, `el hueco se cerró antes de retirar el chip (de ${antes} a ${finalConChip.x})`);
  await page.waitForFunction(() => window.qa.cambios.length === 1);
  await gratis.waitFor({ state: "detached" });
  assert.deepEqual(await page.evaluate(() => window.qa.cambios.at(-1).cuanto), ["cooperacion"]);
  cerca((await cooperacion.boundingBox()).x, finalConChip.x, 2.5); // misma tolerancia, ahora entre dos estados finales
  await context.close();
});

test("la primera fila cabe entera hasta en 320, y la de lo puesto se desliza y avisa que sigue hasta llegar al final (H-11)", async () => {
  const { context, page } = await abrir("/?puestos=1", false, 320);
  await page.getByRole("button", { name: "Quitar Cooperación" }).waitFor();
  assert.ok(await fila(page, 0).evaluate((e) => e.scrollWidth <= e.clientWidth), "ciudad, Cuándo y Filtros caben sin deslizar");
  const puestos = fila(page, 1);
  assert.ok(await puestos.evaluate((e) => e.scrollWidth > e.clientWidth), "los tres puestos no caben en 320");
  assert.equal(await puestos.getAttribute("data-sigue"), "", "todavía hay más a la derecha");
  assert.notEqual(await puestos.evaluate((e) => getComputedStyle(e).maskImage), "none", "y el borde se desvanece");
  await puestos.evaluate((e) => e.scrollTo({ left: e.scrollWidth }));
  await page.waitForFunction(() => document.querySelectorAll("header > div")[1].getAttribute("data-sigue") === null);
  assert.equal(await puestos.evaluate((e) => getComputedStyle(e).maskImage), "none", "al final, sin desvanecer");
  await context.close();
});

test("en un teléfono el nombre de la ciudad se lee entero: lo que cede son los iconos de delante (OL-562)", async () => {
  /** El primer chip: si su nombre se corta, cuántos iconos lleva él y cuántos los otros dos. */
  const ciudad = (page) => fila(page, 0).evaluate((f) => {
    const [chip, ...otros] = f.querySelectorAll(":scope > button");
    const nombre = chip.querySelector("span");
    const visibles = (b) => [...b.querySelectorAll(":scope > svg")].filter((s) => getComputedStyle(s).display !== "none").length;
    return { cortado: nombre.scrollWidth > nombre.clientWidth, iconos: visibles(chip), deOtros: otros.map(visibles), cabe: f.scrollWidth <= f.clientWidth, toque: chip.getBoundingClientRect().height };
  });
  // Con la letra de la prueba (más ancha que la de la app) y sus tres iconos, «San Luis Potosí» no cabe ni a 390.
  for (const [nombre, anchos] of [["San Luis Potosí", [430, 390, 375, 360]], ["San Miguel de Allende", [430]]]) {
    for (const ancho of anchos) {
      const { context, page } = await abrir(`/?ciudad=${encodeURIComponent(nombre)}`, false, ancho);
      await page.getByRole("button", { name: nombre }).waitFor();
      assert.deepEqual(await ciudad(page), { cortado: false, iconos: 1, deOtros: [0, 0], cabe: true, toque: 36 }, `${nombre} a ${ancho}: entero, con su flecha y sin iconos delante`);
      await context.close();
    }
  }
  // Donde hay sitio, los iconos siguen.
  const { context, page } = await abrir("", false, 768);
  await page.getByRole("button", { name: "San Luis Potosí" }).waitFor();
  assert.deepEqual(await ciudad(page), { cortado: false, iconos: 2, deOtros: [1, 1], cabe: true, toque: 36 });
  await context.close();
});

test("Ciudades: lista directa, elección con replace y cierre sin apilar ni pasos anteriores", async () => {
  const { context, page } = await abrir();
  await page.evaluate(() => { history.replaceState(null, "", "/agenda?ciudad=san-luis-potosi"); window.qa.reemplazos = []; window.qa.apilados = []; });
  await page.getByRole("button", { name: /San Luis Potosí/ }).first().click();
  const dialogo = hoja(page, "Ciudades con eventos");
  await dialogo.waitFor();
  assert.equal(await dialogo.locator("li button").count(), 2, "ambas ciudades están desde que abre");
  assert.match(await dialogo.getByRole("button", { name: /Querétaro/ }).innerText(), /Querétaro\s+3 lugares · 12 eventos/);
  assert.equal(await dialogo.getByRole("searchbox").count(), 0, "dos ciudades no necesitan buscador");
  assert.equal(await hoja(page, "Dónde estás").count(), 0);
  assert.equal(await dialogo.getByRole("button", { name: /Otra ciudad|Cerca de ti/ }).count(), 0);
  await dialogo.getByRole("button", { name: /Querétaro/ }).click();
  await dialogo.waitFor({ state: "detached" });
  assert.deepEqual(await page.evaluate(() => window.qa.reemplazos), ["/agenda?ciudad=queretaro"]);
  assert.deepEqual(await page.evaluate(() => window.qa.apilados), []);
  assert.equal(await page.evaluate(() => localStorage.getItem("sn:ciudad-elegida")), "queretaro");
  await context.close();
});
