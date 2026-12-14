/** OL-530 (bitácora 564): «Quién» propone las fichas que nombran el título y la descripción del evento, listas para agregar con un toque. Con el
 *  `SelectorQuien` real en Chrome a 390×844 y toques reales (clics de ratón por coordenadas). Del servidor solo se simula `artistasNombrados`
 *  (`window.qa.nombradas` dice qué contesta y `window.qa.pedidos` guarda lo que se le pidió) y la búsqueda por nombre (`artistas_con_nombre`).
 *  Nada se agrega sin el toque; una vez agregada, la ficha no se vuelve a proponer; al escribir mandan las encontradas.
 * PLAYWRIGHT_MODULE=/ruta/playwright-core/index.mjs node --test este-archivo   (o `npm run test:componentes`) */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../../", import.meta.url));
let dir, server, browser, origin;

const mocks = {
  "./nombrados": "export async function artistasNombrados(t,d,c){const q=window.qa;q.pedidos.push([t,d,c]);return structuredClone(q.nombradas)}",
  "@/lib/supabase/navegador": "export function clienteNavegador(){return {rpc:async()=>({data:window.qa.encontradas})}}",
};

const GALAN = { id: "a0000000-0000-4000-8000-000000000001", slug: "jaime-galan", nombre: "Jaime Galán", disciplina: "musica", detalle: null, tipo: "solista", foto: null, ciudad: "San Luis Potosí", donde: "titulo" };
const ABBACO = { id: "a0000000-0000-4000-8000-000000000002", slug: "grupo-abbaco", nombre: "Grupo ABBACO", disciplina: "musica", detalle: "Tributo a ABBA", tipo: "grupo", foto: null, ciudad: "Morelia", donde: "descripcion" };

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "selectorquien-componentes-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    outfile: join(dir, "app.js"),
    jsx: "automatic",
    // Lo que Next pone en el navegador: las variables públicas (aquí vacías) y `process.env` para lo demás que la lee.
    define: { "process.env.NEXT_PUBLIC_MAPBOX_TOKEN": '"pk.prueba"', "process.env.NEXT_PUBLIC_MAPBOX_STYLE": '""', "process.env.NEXT_PUBLIC_SUPABASE_URL": '""', "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": '""' },
    banner: { js: "var process = { env: {} };" },
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React, {useState} from 'react';import {createRoot} from 'react-dom/client';
      import SelectorQuien from './src/app/eventos/SelectorQuien';import './src/app/globals.css';
      window.qa = { pedidos: [], cambios: [], nombradas: [], encontradas: [] };
      function Probador(){
        const p = new URLSearchParams(location.search);
        const [valor, setValor] = useState(p.has('elegido') ? [{ id: '${GALAN.id}', nombre: 'Jaime Galán' }] : []);
        const [titulo, setTitulo] = useState(p.get('titulo') ?? '');
        window.qa.titulo = setTitulo;
        return <main style={{padding:16}}>
          <SelectorQuien valor={valor} onCambio={(v)=>{window.qa.cambios.push(v);setValor(v)}} mios={[]} ciudadContexto="San Luis Potosí" nombrado={{ titulo, descripcion: p.get('descripcion') ?? '' }} />
        </main>;
      }
      createRoot(document.getElementById('root')).render(<Probador/>);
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
    ["/app.js", ["text/javascript", await readFile(join(dir, "app.js"))]],
    ["/app.css", ["text/css", await readFile(join(dir, "app.css"))]],
  ]);
  server = createServer((req, res) => {
    const a = assets.get(req.url.split("?")[0]);
    res.writeHead(200, { "Content-Type": `${a?.[0] ?? "text/html"}; charset=utf-8` });
    res.end(a?.[1] ?? '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"><style>:root{--fuente-bricolage:Arial}</style><div id="root"></div><script src="/app.js"></script>');
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright-core");
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((r) => server.close(r));
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function abrir(consulta, nombradas) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await page.goto(origin + "/" + consulta);
  await page.waitForFunction(() => !!window.qa).catch(() => assert.fail(`la página no arrancó: ${errores.join(" · ")}`));
  await page.evaluate((n) => { window.qa.nombradas = n; }, nombradas);
  return { context, page };
}
/** Un toque real: el ratón en el centro de lo que se ve; si algo lo tapa, el toque cae en otra cosa y la prueba lo nota. */
async function toca(page, loc) {
  const caja = await loc.boundingBox();
  assert.ok(caja, "el elemento se ve");
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
}
const propuestas = (page) => page.getByRole("list", { name: "Fichas que nombra el evento" });

test("propone la ficha que nombra el título; nada se agrega sin el toque; un toque la agrega y deja de proponerse", async () => {
  const { context, page } = await abrir("?titulo=" + encodeURIComponent("Concierto navideño con Jaime Galán"), [GALAN]);
  const lista = propuestas(page);
  await lista.waitFor();
  assert.deepEqual(await lista.locator("li b").allTextContents(), ["Jaime Galán"]);
  assert.equal(await lista.locator("li small").textContent(), "Se nombra en el título · Música · Solista");
  assert.equal(await page.getByText("Escribe dos letras").count(), 0, "la propuesta ocupa el sitio de la nota");
  assert.deepEqual(await page.evaluate(() => window.qa.pedidos), [["Concierto navideño con Jaime Galán", "", "San Luis Potosí"]], "pregunta con el título, la descripción y la ciudad");
  assert.deepEqual(await page.evaluate(() => window.qa.cambios), [], "sin el toque no se agrega nada");
  await toca(page, page.getByRole("button", { name: "Agregar a Jaime Galán" }));
  assert.deepEqual(await page.evaluate(() => window.qa.cambios), [[{ id: GALAN.id, nombre: "Jaime Galán" }]]);
  assert.equal(await page.getByLabel("Quitar a Jaime Galán").count(), 1, "queda elegida, con su ✕");
  assert.equal(await lista.count(), 0, "ya no se propone");
  await context.close();
});

test("la de la descripción dice dónde la nombra y su ciudad si es otra; la ya elegida no se propone", async () => {
  const { context, page } = await abrir("?elegido&titulo=" + encodeURIComponent("Jaime Galán en vivo") + "&descripcion=" + encodeURIComponent("Con Grupo ABBACO."), [GALAN, ABBACO]);
  const lista = propuestas(page);
  await lista.waitFor();
  assert.deepEqual(await lista.locator("li b").allTextContents(), ["Grupo ABBACO"]);
  assert.equal(await lista.locator("li small").textContent(), "Se nombra en la descripción · Tributo a ABBA · Grupo · Morelia");
  await context.close();
});

test("al escribir mandan las encontradas; al borrar, vuelve la propuesta", async () => {
  const { context, page } = await abrir("?titulo=" + encodeURIComponent("Concierto con Jaime Galán"), [GALAN]);
  await propuestas(page).waitFor();
  await page.evaluate(() => { window.qa.encontradas = [{ id: "a0000000-0000-4000-8000-000000000009", slug: "trio", nombre: "Trío Xochitl", disciplina: "musica", detalle: null, tipo: "grupo", foto: null, ciudad: "San Luis Potosí" }]; });
  await toca(page, page.getByRole("textbox", { name: "Nombre de artista o grupo" }));
  await page.keyboard.type("Trí", { delay: 20 });
  await page.getByRole("listbox", { name: "Fichas de artista encontradas" }).waitFor();
  assert.equal(await propuestas(page).count(), 0, "una cosa a la vez: con texto, las encontradas");
  await toca(page, page.getByRole("button", { name: "Borrar" }));
  await propuestas(page).waitFor();
  await context.close();
});

test("sin título ni descripción no pregunta; un título que no nombra a nadie deja la nota", async () => {
  const { context, page } = await abrir("", []);
  await page.waitForTimeout(700);
  assert.deepEqual(await page.evaluate(() => window.qa.pedidos), []);
  await page.evaluate(() => window.qa.titulo("Recital de guitarra"));
  await page.waitForFunction(() => window.qa.pedidos.length === 1);
  await page.getByText("Escribe dos letras").waitFor();
  assert.equal(await propuestas(page).count(), 0);
  await context.close();
});
