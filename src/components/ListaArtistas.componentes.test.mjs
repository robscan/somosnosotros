/** Prueba de componente de Artistas con filtros (OL-550; prototipo firmado, bitácora 583): `ListaArtistas` real, con su `Cabecera`, su hoja y sus estilos,
 *  y un servidor de mentira que filtra y puede tardar. Cubre: la hoja Filtros con las disciplinas y cuántos da cada una (un toque la pone y cierra); lo
 *  puesto se ve al momento en su fila, con la lista de antes atenuada hasta que llega la nueva; los detalles de la disciplina, blancos en esa fila y en
 *  la hoja; el ✕ de la disciplina se lleva su detalle; sin nadie, qué quitar y cuántos aparecen, sin decir entretanto que tampoco hay nada; y filtrar
 *  empieza arriba, sin apilar historial.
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
let browser, server, dir, origin;

const mocks = {
  "next/image": "import React from 'react';export default function Image({quality,priority,...p}){return React.createElement('img',p)}",
  "next/link": "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link({prefetch,replace,scroll,...p}){return React.createElement('a',p)}",
  // Como Next: reemplazar pide la página otra vez y, mientras no llega (`window.qa.lento`), se queda a la vista la de antes.
  "next/navigation": "const router={push(){},refresh(){},replace(url,opciones){window.qa.reemplazos.push([url,opciones]);history.replaceState(history.state,'',url);window.qa.pedir()}};export const useRouter=()=>router;export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);",
  "@/app/artistas/acciones": "export async function cambiarSeguimientoArtista(){return true}",
  "@/app/lugares/acciones": "export async function cambiarSeguimiento(){return true}",
  "./ConsentimientoAvisos": "export default function Consentimiento(){return null}",
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "listaartistas-componentes-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    outfile: join(dir, "app.js"),
    define: { "process.env": "{}" },
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React, { Suspense, use, useState } from 'react';import { createRoot } from 'react-dom/client';
      import ListaArtistas from './src/components/ListaArtistas';import './src/app/globals.css';
      import plantilla from './src/components/ui/Plantilla.module.css';
      import { DISCIPLINAS, filtroDesdeUrl } from './src/lib/artistas';
      import { gruposConPosicion } from './src/lib/indice';
      const CIUDAD = { slug: 'san-luis-potosi', nombre: 'San Luis Potosí', centro: { lat: 22.15, lng: -100.98 }, zoom: 13, zona: 'America/Mexico_City' };
      // Catorce: seis de música (tres de rock, dos de jazz, uno sin decir qué), cinco de teatro y tres de danza.
      const QUE = [['musica', 'rock'], ['musica', 'rock'], ['musica', 'rock'], ['musica', 'jazz'], ['musica', 'jazz'], ['musica', null], ...Array(5).fill(['teatro', null]), ...Array(3).fill(['danza', null])];
      const TODOS = QUE.map(([disciplina, detalle], i) => ({ id: 'a' + i, slug: 'a' + i, nombre: String.fromCharCode(65 + i) + ' artista', disciplina, detalle, tipo: 'solista', foto: null, proxima: null, novedad: null }));
      /** Lo que trae la página del servidor para esta dirección. */
      function leer() {
        const filtro = filtroDesdeUrl(Object.fromEntries(new URLSearchParams(location.search)));
        const artistas = TODOS.filter((a) => (!filtro.hace || a.disciplina === filtro.hace) && (!filtro.que || a.detalle === filtro.que));
        const contar = (cual) => TODOS.filter(cual).length;
        const disciplinas = DISCIPLINAS.map((d) => ({ ...d, n: contar((a) => a.disciplina === d.valor) })).filter((d) => d.n > 0);
        const detalles = filtro.hace === 'musica' ? ['rock', 'jazz'].map((valor) => ({ valor, etiqueta: valor[0].toUpperCase() + valor.slice(1), n: contar((a) => a.detalle === valor) })) : [];
        const grupos = gruposConPosicion(artistas, (a) => a.nombre);
        return { artistas, total: artistas.length, quedan: 0, totalCiudad: TODOS.length, disciplinas, detalles, letras: grupos.map((g) => g.letra), posiciones: Object.fromEntries(grupos.map((g) => [g.letra, g.desde])), filtro };
      }
      window.qa = { reemplazos: [], lento: false };
      function Pagina() {
        const [datos, setDatos] = useState(() => Promise.resolve(leer()));
        window.qa.pedir = () => setDatos(window.qa.lento ? new Promise((listo) => (window.qa.llega = () => listo(leer()))) : Promise.resolve(leer()));
        return <ListaArtistas {...use(datos)} conChips pagina={50} conSesion={false} ciudad={CIUDAD} ciudades={[{ ...CIUDAD, artistas: TODOS.length }]} />;
      }
      createRoot(document.getElementById('root')).render(<main className={plantilla.raiz}><Suspense><Pagina /></Suspense></main>);
    `,
    },
    plugins: [
      {
        name: "dobles",
        setup(b) {
          b.onResolve({ filter: /.*/ }, (a) => (a.path in mocks ? { path: a.path, namespace: "mock" } : undefined));
          b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js", resolveDir: root }));
        },
      },
    ],
  });
  const pagina = ["text/html", '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"><style>:root{--fuente-bricolage:Arial}</style><div id="root"></div><script src="/app.js"></script>'];
  const assets = new Map([
    ["/artistas", pagina],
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

async function abrir(t, consulta = "") {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => context.close());
  const p = await context.newPage();
  p.setDefaultTimeout(5000);
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  t.after(() => assert.deepEqual(errores, []));
  await p.goto(`${origin}/artistas${consulta}`);
  await p.locator("header > div").first().waitFor();
  return p;
}
/** Un toque real: el ratón en el centro del elemento, que es lo que ve si algo lo tapa. */
async function toca(p, l) {
  await l.scrollIntoViewIfNeeded();
  const b = await l.boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const dicen = async (zona) => (await zona.getByRole("button").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
const fila = (p, n) => p.locator("header > div").nth(n);
const nombres = (p) => p.locator("section[aria-labelledby=todos-los-artistas] a[href^='/artistas/']").count();
const titulo = (p) => p.locator("#todos-los-artistas").innerText().then((x) => x.replace(/\s+/g, " "));
/** Espera a que llegue la lista de lo recién tocado: su título dice qué es y cuántos son. */
const llega = (p, texto) => p.waitForFunction((x) => document.querySelector("#todos-los-artistas")?.innerText.replace(/\s+/g, " ") === x, texto);
/** Espera a que lo que va bajo los filtros (la lista o «Nada con todo esto a la vez») se vea así: atenuado mientras llega lo nuevo, y ellos no. */
const seVe = (p, opacidad) => p.waitForFunction((o) => getComputedStyle(document.querySelector("h2").parentElement).opacity === o && getComputedStyle(document.querySelector("header")).opacity === "1", opacidad);
async function abreFiltros(p) {
  await toca(p, p.getByRole("button", { name: "Filtros", exact: true }));
  const hoja = p.getByRole("dialog", { name: "Filtros" });
  await hoja.waitFor();
  return hoja;
}

test("la hoja: cada disciplina con cuántos da; un toque la pone y cierra, y se ve al momento con la lista de antes atenuada hasta que llega la nueva", async (t) => {
  const p = await abrir(t);
  const historial = await p.evaluate(() => history.length);
  assert.equal(await p.locator("header > div").count(), 1, "sin nada puesto, una sola fila");
  assert.equal(await titulo(p), "Todos los artistas · 14");
  const hoja = await abreFiltros(p);
  assert.deepEqual(await hoja.locator("h4").allInnerTexts(), ["DISCIPLINA"]);
  assert.deepEqual(await dicen(hoja.getByRole("group", { name: "Disciplina" })), ["Música 6", "Teatro 5", "Danza 3"]);
  await p.evaluate(() => {
    window.qa.lento = true;
    scrollTo(0, 300);
  });
  await toca(p, hoja.getByRole("button", { name: /^Música/ }));
  await hoja.waitFor({ state: "detached" });
  assert.deepEqual(await dicen(fila(p, 1)), ["Música"], "sin esperar al servidor");
  assert.deepEqual([await nombres(p), await titulo(p)], [14, "Todos los artistas · 14"], "la de antes, a la vista");
  await seVe(p, "0.5");
  assert.equal(await p.evaluate(() => scrollY), 0, "empieza arriba");
  await p.evaluate(() => window.qa.llega());
  await llega(p, "Música · 6");
  await seVe(p, "1");
  assert.equal(await nombres(p), 6);
  assert.deepEqual(await dicen(fila(p, 1)), ["Música", "Rock 3", "Jazz 2"], "y junto a lo puesto, qué música, en blanco");
  assert.deepEqual(await p.evaluate(() => window.qa.reemplazos), [["/artistas?hace=musica", { scroll: false }]]);
  assert.equal(await p.evaluate(() => history.length), historial, "filtrar no es navegar");
});

test("los detalles de la disciplina: blancos en la fila y en la hoja; el ✕ del detalle lo quita solo a él y el de la disciplina, los dos", async (t) => {
  const p = await abrir(t, "?hace=musica");
  await toca(p, fila(p, 1).getByRole("button", { name: /^Rock/ }));
  await llega(p, "Rock · 3");
  assert.deepEqual(await dicen(fila(p, 1)), ["Música", "Rock"], "con uno puesto, los demás se eligen en la hoja");
  const hoja = await abreFiltros(p);
  assert.deepEqual(await hoja.locator("h4").allInnerTexts(), ["DISCIPLINA", "QUÉ MÚSICA"]);
  assert.deepEqual(await dicen(hoja.getByRole("group", { name: "Qué música" })), ["Rock", "Jazz 2"]);
  await toca(p, hoja.getByRole("button", { name: /^Jazz/ }));
  await llega(p, "Jazz · 2");
  await toca(p, p.getByRole("button", { name: "Quitar Jazz" }));
  await llega(p, "Música · 6");
  await toca(p, fila(p, 1).getByRole("button", { name: /^Jazz/ }));
  await llega(p, "Jazz · 2");
  await toca(p, p.getByRole("button", { name: "Quitar Música" }));
  await llega(p, "Todos los artistas · 14");
  assert.equal(await p.locator("header > div").count(), 1, "sin nada puesto, la fila se va");
  assert.deepEqual((await p.evaluate(() => window.qa.reemplazos)).map(([url]) => url), ["/artistas?hace=musica&que=rock", "/artistas?hace=musica&que=jazz", "/artistas?hace=musica", "/artistas?hace=musica&que=jazz", "/artistas"]);
});

test("al quitar un detalle, los demás se ofrecen cuando llega su lista: antes se compararían con la que se va", async (t) => {
  const p = await abrir(t, "?hace=musica&que=rock");
  await p.evaluate(() => (window.qa.lento = true));
  const quitar = p.getByRole("button", { name: "Quitar Rock" });
  await toca(p, quitar);
  await quitar.waitFor({ state: "detached" });
  assert.deepEqual(await dicen(fila(p, 1)), ["Música"]);
  await p.evaluate(() => window.qa.llega());
  await llega(p, "Música · 6");
  assert.deepEqual(await dicen(fila(p, 1)), ["Música", "Rock 3", "Jazz 2"]);
});

test("sin nadie: qué quitar y cuántos aparecen; al tocarlo, hasta que llega la lista, no dice que tampoco haya nadie sin ese filtro", async (t) => {
  const p = await abrir(t, "?hace=musica&que=bolero");
  await p.getByRole("heading", { name: "Nada con todo esto a la vez" }).waitFor();
  const salidas = p.getByRole("button", { name: /^Quitar .* · / });
  assert.deepEqual(await salidas.allInnerTexts(), ["Quitar Música · 14 artistas", "Quitar Bolero · 6 artistas"], "lo que más da, primero");
  await p.evaluate(() => (window.qa.lento = true));
  await toca(p, salidas.nth(1));
  await p.getByRole("button", { name: "Quitar Bolero", exact: true }).waitFor({ state: "detached" });
  await seVe(p, "0.5");
  assert.deepEqual([await p.locator("h2").innerText(), await salidas.count()], ["Nada con todo esto a la vez", 2]);
  await p.evaluate(() => window.qa.llega());
  await llega(p, "Música · 6");
});
