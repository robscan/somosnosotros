/** La línea del cuándo de un renglón (`ui/LineaCuando`, OL-555, bitácora 588), con los renglones reales de evento, de lugar y de artista: a ningún ancho ni con la
 *  letra al doble se corta la fecha o la hora; mientras cabe es una línea y lo de después cede con «…»; si no, la hora baja entera, alineada con la fecha, con el
 *  precio detrás y el icono con su fecha; en un teléfono angosto el año baja con la hora; y el texto se oye de corrido.
 * PLAYWRIGHT_MODULE=/ruta/playwright-core/index.mjs CHROME_EXECUTABLE=/ruta/chrome node --test este-archivo
 * FOTOS=/carpeta guarda una captura de cada ancho, para mirarla. */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const AHORA = new Date("2026-12-28T18:00:00Z"); // lunes, 12:00 en la ciudad: las fechas de enero llevan su año
const ZONA = "America/Mexico_City";
const EVENTO = { titulo: "Wilson Liu, piano", inicio: "2027-01-23T02:00:00Z", fin: "2027-01-23T03:30:00Z", imagen: null, precio: "$100", lugar_id: null, sitio_texto: "Sala Carlos Chávez", sitio_reservado: false, zona: ZONA, lugar: null, van: 0 };
const EVENTOS = [
  { id: "hora", evento: { inicio: "2026-12-30T02:00:00Z", fin: null } },
  { id: "dia", evento: {}, conDia: true },
  { id: "cede", evento: { inicio: "2026-12-30T02:00:00Z", fin: null, precio: "Cooperación solidaria de doscientos pesos por persona en taquilla" }, conDia: true },
  { id: "interesa", evento: {}, conDia: true, estado: "me_interesa" },
  { id: "cancelado", evento: { inicio: "2026-12-10T02:00:00Z", fin: "2026-12-10T03:30:00Z" }, conDia: true, cancelado: true },
];
const LUGARES = [
  { id: "proximo", proximo: { id: "a", titulo: "Ópera", inicio: "2027-01-27T16:30:00Z", zona: ZONA } },
  { id: "expo", enCurso: { id: "b", titulo: "Vía libre", inicio: "2026-10-01T16:00:00Z", fin: "2027-02-25T00:00:00Z", zona: ZONA, clase: "exposicion" } },
];
const ARTISTA = { id: "artista", slug: "artista", nombre: "Avatar", foto: null, disciplina: "musica", detalle: null, tipo: "grupo", proxima: { id: "c", inicio: "2027-01-25T03:00:00Z", sitio: "Teatro de la Paz", zona: ZONA } };
let browser, server, dir, origin;

const mocks = {
  "next/image": "import React from 'react';export default function Image({quality,...p}){return React.createElement('img',p)}",
  "next/link": "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link(p){return React.createElement('a',p)}",
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "lineacuando-componentes-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    outfile: join(dir, "app.js"),
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';
      import RenglonEvento from './src/components/RenglonEvento';import RenglonLugar from './src/components/RenglonLugar';import RenglonArtista from './src/components/RenglonArtista';
      import './src/app/globals.css';
      const boton = (objeto) => ({ objeto, decidido: false, nombreAccesible: 'Decidir', alTocar() {} });
      createRoot(document.getElementById('root')).render(
        <main style={{ padding: '0 20px', containerType: 'inline-size' }}>
          <ul style={{ listStyle: 'none' }}>
            {${JSON.stringify(EVENTOS)}.map(({ id, evento, ...p }) => <RenglonEvento key={id} evento={{ ...${JSON.stringify(EVENTO)}, id, ...evento }} boton={boton('evento')} {...p} />)}
            {${JSON.stringify(LUGARES)}.map((l) => <RenglonLugar key={l.id} lugar={{ nombre: 'Museo del Ferrocarril', tipo: 'museo', direccion: 'Sierra Leona 550', portada: null, privado: false, ...l }} boton={boton('lugar')} />)}
            <RenglonArtista artista={${JSON.stringify(ARTISTA)}} boton={boton('artista')} />
          </ul>
        </main>
      );`,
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
    const a = assets.get(req.url);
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

async function abrir(t, ancho, letra) {
  const context = await browser.newContext({ viewport: { width: ancho, height: 1400 }, timezoneId: ZONA });
  t.after(() => context.close());
  const p = await context.newPage();
  await p.clock.setFixedTime(AHORA);
  await p.goto(origin);
  await p.locator("li").first().waitFor();
  if (letra) await p.evaluate((l) => (document.documentElement.style.fontSize = l), letra);
  if (process.env.FOTOS) await p.screenshot({ path: join(process.env.FOTOS, `linea-${ancho}${letra ? "-letra" : ""}.png`), fullPage: true });
  return p;
}

/** Cada línea del cuándo, como se ve: su texto, en qué renglones cae cada pieza, el icono, lo de después, y si algo del cuándo queda fuera de su caja. */
async function lineas(t, ancho, letra) {
  return medir(await abrir(t, ancho, letra));
}
async function medir(p) {
  return Object.fromEntries(
    await p.locator("li").evaluateAll((lis) =>
      lis.map((li) => {
        const linea = [...li.querySelectorAll("small > span")].find((s) => s.querySelector(":scope > b"));
        const caja = linea.getBoundingClientRect();
        const alto = parseFloat(getComputedStyle(linea).lineHeight);
        const fila = (y) => Math.floor((y - caja.top) / alto);
        const deTexto = (n) => { // solo la letra, sin el icono ni el fondo del sello
          const r = document.createRange(), w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), todos = [];
          while (w.nextNode()) { r.selectNodeContents(w.currentNode); todos.push(...r.getClientRects()); }
          return todos.filter((q) => q.width > 0);
        };
        const cuando = [...linea.querySelectorAll(":scope > b")];
        const piezas = cuando.map((s) => {
          const r = deTexto(s);
          return { t: s.textContent, filas: [...new Set(r.map((q) => fila(q.top + q.height / 2)))], x: Math.round(Math.min(...r.map((q) => q.left)) - caja.left) };
        });
        const icono = linea.querySelector(":scope > svg, :scope > b > svg").getBoundingClientRect();
        const despues = linea.lastElementChild.tagName === "SPAN" ? linea.lastElementChild : null;
        const d = despues && deTexto(despues)[0];
        const fin = Math.max(...cuando.flatMap(deTexto).map((q) => q.right));
        return [li.querySelector("a").getAttribute("href").split("/").pop(), {
          texto: cuando.map((b) => b.textContent).join(" "),
          filas: Math.round(caja.height / alto),
          fuera: cuando.flatMap(deTexto).filter((q) => q.right > caja.right + 0.5 || q.left < caja.left - 0.5 || q.bottom > caja.bottom + 2).length,
          piezas,
          icono: { fila: fila(icono.top + icono.height / 2), x: Math.round(icono.left - caja.left) },
          sobra: caja.right - fin,
          despues: d && { fila: fila(d.top + d.height / 2), cede: despues.scrollWidth > despues.clientWidth, x: Math.round(d.left - caja.left) },
          boton: li.querySelector("button").getBoundingClientRect().left >= caja.right - 0.5,
        }];
      }),
    ),
  );
}

test("a ningún ancho se corta la fecha o la hora, ni con la letra al doble; el texto se oye de corrido", async (t) => {
  for (const [ancho, letra] of [[430], [390], [375], [360], [320], [390, "200%"]]) {
    const l = await lineas(t, ancho, letra);
    assert.deepEqual(Object.keys(l), ["hora", "dia", "cede", "interesa", "cancelado", "proximo", "expo", "artista"]);
    for (const [id, x] of Object.entries(l)) {
      const donde = `${id} a ${ancho}${letra ? ` con la letra al ${letra}` : ""}`;
      assert.equal(x.fuera, 0, `${donde}: algo del cuándo queda fuera de su línea`);
      assert.ok(x.boton, `${donde}: la línea no llega al botón`);
      assert.equal(x.icono.fila, x.piezas[0].filas[0], `${donde}: el icono va con su fecha`);
    }
    assert.equal(l.hora.texto, "8:00 pm");
    assert.equal(l.dia.texto, "vie 22 de ene de 2027 · 8:00–9:30 pm");
    assert.equal(l.cancelado.texto, "Se canceló · mié 9 de dic · 8:00–9:30 pm");
    assert.equal(l.proximo.texto, "Próximo: mié 27 de ene de 2027 · 10:30 am");
    assert.equal(l.expo.texto, "Exposición hasta el mié 24 de feb de 2027");
    assert.equal(l.artista.texto, "Próximo: dom 24 de ene de 2027 · 9:00 pm");
  }
});

test("mientras cabe es una línea, y lo que cede con «…» es lo de después", async (t) => {
  const l = await lineas(t, 390);
  assert.equal(l.hora.filas, 1);
  assert.equal(l.hora.despues.cede, false);
  assert.equal(l.cede.filas, 1, "un precio largo no añade una línea");
  assert.deepEqual([l.cede.despues.fila, l.cede.despues.cede], [0, true]);
});

test("si el cuándo cabe justo, lo de después cede del todo: no baja solo a un renglón que empezaría con un punto", async (t) => {
  const p = await abrir(t, 390);
  const { sobra } = (await medir(p)).cede;
  for (const queda of [0.25, 1, 2, 3, 4, 6, 10]) {
    await p.locator("ul").evaluate((ul, quitar) => (ul.style.paddingRight = `${quitar}px`), sobra - queda); // la lista, no la pantalla: angosta, seguiría las reglas de la letra grande
    const { cede } = await medir(p);
    assert.ok(Math.abs(cede.sobra - queda) < 0.3, `la prueba deja ${queda} y quedan ${cede.sobra}`);
    assert.equal(cede.filas, 1, `con ${queda} px de sobra sigue en una línea`);
  }
});

test("con la letra grande nada cede: lo de después sigue de corrido, y su punto se queda con la hora", async (t) => {
  const { hora, cede, dia } = await lineas(t, 390, "200%");
  for (const x of [hora, cede, dia]) {
    assert.equal(x.despues.cede, false, x.texto);
    assert.equal(x.despues.fila, x.piezas.at(-1).filas.at(-1), `${x.texto}: el punto va en el renglón de la hora`);
  }
});

test("si no cabe, la hora baja entera, alineada con la fecha, y el precio la sigue", async (t) => {
  const { dia, proximo } = await lineas(t, 390);
  for (const [x, hora] of [[dia, "8:00–9:30 pm"], [proximo, "10:30 am"]]) {
    const ultima = x.piezas.at(-1);
    assert.equal(ultima.t, hora);
    assert.deepEqual(ultima.filas, [1], "la hora, entera en el segundo renglón");
    assert.ok(x.icono.x < x.piezas[0].x, "el icono, a la izquierda de la fecha");
    // Alineada con la fecha o, si el año bajó con ella, detrás de él.
    const primeraAbajo = x.piezas.find((p) => p.filas[0] === 1);
    assert.equal(primeraAbajo.x, x.piezas[0].x);
  }
  assert.equal(dia.despues.fila, 1, "el precio va con la hora");
  assert.ok(dia.despues.x > dia.piezas.at(-1).x);
});

test("en un teléfono angosto el año baja con la hora: dos líneas, no tres", async (t) => {
  const { dia, proximo, artista, expo } = await lineas(t, 360);
  assert.equal(dia.filas, 2);
  for (const x of [proximo, artista]) {
    assert.equal(x.filas, 2, x.texto);
    assert.deepEqual(x.piezas.map((p) => [p.t, p.filas]).slice(1), [["de 2027 ·", [1]], [x.piezas.at(-1).t, [1]]], x.texto);
  }
  // Sin nada detrás, el año no se suelta: la fecha parte por dentro, repartida, y «2027» no se queda solo.
  assert.deepEqual(expo.piezas.map((p) => [p.t, p.filas]), [["Exposición hasta el mié 24 de feb de 2027", [0, 1]]]);
});

test("«Te interesa» y «Se canceló» van delante, y la fecha y la hora bajan enteras", async (t) => {
  const { interesa, cancelado } = await lineas(t, 360);
  for (const x of [interesa, cancelado]) {
    assert.ok(x.filas <= 3, x.texto);
    assert.ok(x.piezas.every((p) => p.filas.length === 1), `${x.texto}: ninguna pieza parte por dentro`);
    assert.equal(x.despues.fila, x.piezas.at(-1).filas[0], "el precio va con la hora");
  }
  assert.deepEqual(cancelado.piezas.map((p) => p.t), ["Se canceló ·", "mié 9 de dic ·", "8:00–9:30 pm"]);
});
