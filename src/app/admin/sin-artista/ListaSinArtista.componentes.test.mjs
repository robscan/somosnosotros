/** OL-530 (bitácora 564): los renglones de «Eventos sin artista» en Chrome a 390×844 con toques reales. Un renglón por ficha sugerida con «Ligar»;
 *  el toque llama a la acción con el evento y la ficha, la línea dice «Ligando…» y luego «Ligado a …» y el botón se va; si falla, la causa y el
 *  botón vuelve. Sin sugerencia, el nombre que se lee en el título y ningún botón. Cada renglón abre la edición del evento. Solo se simula la
 *  acción (`window.qa.resultado`) y `next/link`.
 * PLAYWRIGHT_MODULE=/ruta/playwright-core/index.mjs node --test este-archivo   (o `npm run test:componentes`) */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
let dir, server, browser, origin;

const mocks = {
  "./acciones": "export async function ligarArtistaAEvento(e,a){const q=window.qa;q.ligadas.push([e,a]);await new Promise((r)=>{q.soltar=r});if(q.resultado==='lanza')throw Error('red');return q.resultado==='falla'?{ok:false,error:'No se pudo ligar. Intenta de nuevo.'}:{ok:true}}",
  "next/link": "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link({prefetch,...p}){return React.createElement('a',p)}",
  "./Imagen": "import React from 'react';export default function Imagen({src,alt,className,width,height,loading}){return React.createElement('img',{src,alt,className,width,height,loading})}",
};

const E1 = "bbbb0530-0000-4000-8000-000000000001";
const E4 = "bbbb0530-0000-4000-8000-000000000004";
const EVENTOS = [
  { id: E1, titulo: "Concierto navideño con Jaime Galán", imagen: null, detalle: "Mañana · 7:00 pm · Teatro de la Paz", sugeridas: [{ id: "cccc0530-0000-4000-8000-000000000001", nombre: "Jaime Galán", foto: null, donde: "titulo" }], sinFicha: null },
  { id: E4, titulo: "Noche de blues con Ed Barb", imagen: null, detalle: "Mié 16 dic · 9:00 pm · Aether", sugeridas: [], sinFicha: "Ed Barb" },
];

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "sinartista-componentes-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    outfile: join(dir, "app.js"),
    jsx: "automatic",
    banner: { js: "var process = { env: {} };" },
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';
      import ListaSinArtista from './src/app/admin/sin-artista/ListaSinArtista';import './src/app/globals.css';
      window.qa = { ligadas: [], resultado: 'ok' };
      createRoot(document.getElementById('root')).render(<main><ListaSinArtista eventos={${JSON.stringify(EVENTOS)}} /></main>);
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

async function abrir(resultado = "ok") {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(origin + "/");
  await page.waitForFunction(() => !!window.qa);
  await page.evaluate((r) => { window.qa.resultado = r; }, resultado);
  return { context, page };
}
async function toca(page, loc) {
  const caja = await loc.boundingBox();
  assert.ok(caja, "el elemento se ve");
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
}
const ligar = (page) => page.getByRole("button", { name: "Ligar a Jaime Galán con «Concierto navideño con Jaime Galán»" });

test("los renglones: la sugerencia con «Ligar»; sin sugerencia, el nombre del título y sin botón; cada uno abre la edición", async () => {
  const { context, page } = await abrir();
  const renglones = page.locator("li");
  assert.equal(await renglones.count(), 2);
  assert.deepEqual(await renglones.nth(0).locator("small > span").allTextContents(), ["Jaime Galán · en el título", "Mañana · 7:00 pm · Teatro de la Paz"]);
  assert.equal(await renglones.nth(0).getByRole("button").textContent(), "Ligar");
  // «Ligar» va a la derecha del renglón, en su misma fila (no debajo, como lo mandaba el `grid-area: accion` de la píldora).
  const [enlace, pildora] = [await renglones.nth(0).locator("a").boundingBox(), await renglones.nth(0).getByRole("button").boundingBox()];
  assert.ok(pildora.x >= enlace.x + enlace.width && pildora.y < enlace.y + enlace.height, `la píldora en la fila: ${JSON.stringify({ enlace, pildora })}`);
  assert.deepEqual(await renglones.nth(1).locator("small > span").allTextContents(), ["Ed Barb · sin ficha", "Mié 16 dic · 9:00 pm · Aether"]);
  assert.equal(await renglones.nth(1).getByRole("button").count(), 0);
  assert.deepEqual(await page.locator("li > a").evaluateAll((a) => a.map((x) => x.getAttribute("href"))), [`/eventos/${E1}/editar`, `/eventos/${E4}/editar`]);
  await context.close();
});

test("«Ligar»: en camino, luego «Ligado a …» y el botón se va", async () => {
  const { context, page } = await abrir();
  await toca(page, ligar(page));
  assert.deepEqual(await page.evaluate(() => window.qa.ligadas), [[E1, "cccc0530-0000-4000-8000-000000000001"]]);
  await page.getByRole("status").filter({ hasText: "Ligando a Jaime Galán…" }).waitFor();
  assert.equal(await ligar(page).isDisabled(), true, "no se toca dos veces");
  await page.evaluate(() => window.qa.soltar());
  await page.getByRole("status").filter({ hasText: "Ligado a Jaime Galán" }).waitFor();
  assert.equal(await ligar(page).count(), 0);
  await context.close();
});

for (const resultado of ["falla", "lanza"]) {
  test(`si no se pudo (${resultado}), lo dice y el botón vuelve`, async () => {
    const { context, page } = await abrir(resultado);
    await toca(page, ligar(page));
    await page.evaluate(() => window.qa.soltar());
    await page.getByRole("status").filter({ hasText: resultado === "falla" ? "No se pudo ligar. Intenta de nuevo." : "Sin conexión. Intenta de nuevo." }).waitFor();
    assert.equal(await ligar(page).isEnabled(), true);
    await context.close();
  });
}
