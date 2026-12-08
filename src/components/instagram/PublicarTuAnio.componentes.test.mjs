/**
 * «Publicar en Instagram» desde la pantalla «Tu año» de un lugar (OL-524): los componentes de verdad (`VistaTuAnio` con la acción de la
 * administración, `PublicarTuAnio`, y la hoja de la ficha, `HojaFicha`, con la pieza «Tu año») en Chromium a 390×844, con las acciones del
 * servidor de doble.
 *   · quien gestiona el lugar sin ser la administración: la pantalla de siempre, «Compartir» y «Guardar», sin la acción;
 *   · la administración: además «Publicar en Instagram», a lo ancho bajo los dos, y todo cabe en una pantalla (la imagen cede su alto);
 *   · al tocarla se abre la misma hoja de la ficha con la pieza: la felicitación que saldrá (4:5; la historia 9:16 sin texto), su texto de
 *     felicitación, a quién etiqueta, la ubicación y Facebook, sin la tira de eventos; «Publicar ahora» manda el pedido con su pieza, cierra y avisa;
 *   · quitar la etiqueta y escribir el texto: el pedido los lleva y el texto del sistema deja de mencionar su cuenta;
 *   · su «Tu año» de este año ya salió: lo dice; «Publicar otra vez» pide confirmar y «Sí, publicar otra vez» manda `repetir`;
 *   · no se puede (sin nada este año): la frase y sin botón.
 * Capturas: `CAPTURAS=<carpeta>`; con `IMAGENES_TU_ANIO=<carpeta>` las imágenes son las que dibuja la app (`<slug>-tu-anio-720.jpg`,
 * `<slug>-felicitacion-4x5-720.jpg` y `<slug>-felicitacion-9x16-720.jpg`); sin ella, un JPEG de un punto.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const capturas = process.env.CAPTURAS;
const imagenes = process.env.IMAGENES_TU_ANIO;
let dir, server, browser, origin;

const acciones = `
  const apuntar = (nombre, args) => window.qa.acciones.push([nombre, ...JSON.parse(JSON.stringify(args))]);
  export async function prepararFicha(...a) { apuntar('prepararFicha', a); return JSON.parse(JSON.stringify(window.qa.ficha)); }
  export async function publicarFicha(...a) { apuntar('publicarFicha', a); return window.qa.ficha.en?.salio && !a[3] ? { ok: false, repetido: window.qa.ficha.en.salio } : { ok: true }; }
`;
const mocks = {
  "next/link": "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link({prefetch,replace,scroll,...p}){return React.createElement('a',p)}",
  "next/navigation": "export const useRouter=()=>({push(){},refresh(){},back(){},replace(){}});export const usePathname=()=>'/lugares/teatro-de-la-paz/tu-anio';export const useSearchParams=()=>new URLSearchParams();",
  "@/app/admin/instagram/accionesFicha": acciones,
};

const SLUG = "teatro-de-la-paz";
const ID = "eeee0000-0000-4000-8000-000000000524";
// Lo que dice su ficha el 7 de diciembre de 2026 (bitácora 558, ejemplo 1).
const TU_ANIO = {
  nombre: "Teatro de la Paz", slug: SLUG, tipo: "foro", detalle: null, ciudad: "San Luis Potosí", cuenta: "teatrodelapazslp", credito: null, anio: "2026",
  eventos: 59, artistas: 34, mas: { que: "Quien más pasó", quien: "Orquesta Sinfónica de San Luis Potosí", cuantas: "20 veces" }, desde: "5 de febrero", hasta: "7 de diciembre",
};
const DATOS = { nombre: "Teatro de la Paz", slug: SLUG, descripcion: "El teatro de la ciudad.", tipo: "foro", ciudad: "San Luis Potosí", direccion: null, redes: [{ url: "https://www.instagram.com/teatrodelapazslp" }], semana: [] };
const LUGAR = {
  ok: true, tipo: "lugar", nombre: "Teatro de la Paz", contenido: { tipo: "lugar", datos: DATOS, cuenta: "teatrodelapazslp", credito: null }, carrusel: { titulos: ["Teatro de la Paz"], eventos: 0 },
  ubicacion: { nombre: "San Luis Potosí" }, ciudad: { nombre: "San Luis Potosí" }, en: { salio: null, publicando: false, programada: null }, ahora: "2026-12-07T18:00:00.000Z", tuAnio: TU_ANIO,
};
const FICHAS = {
  nueva: LUGAR,
  salio: { ...LUGAR, en: { salio: "Salió en Instagram hace 2 días", publicando: false, programada: null } },
  sinAnio: { ok: false, mensaje: "Este lugar todavía no tiene eventos pasados este año: no hay «Tu año» que publicar." },
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "publicar-tu-anio-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    define: { "process.env": "{}" },
    outfile: join(dir, "app.js"),
    stdin: {
      resolveDir: join(root, "src/components/instagram"),
      loader: "tsx",
      contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';
      import VistaTuAnio from '../VistaTuAnio';
      import PublicarTuAnio from './PublicarTuAnio';
      import '../../app/globals.css';
      window.qa = { acciones: [], ficha: window.FICHA };
      // Lo mismo que arma PantallaTuAnio: la administración recibe la acción; cualquier otra persona que gestione el lugar, no.
      createRoot(document.getElementById('root')).render(
        <VistaTuAnio titulo="Tu 2026" que="lugar" volver="/lugares/${SLUG}" imagen="/api/tu-anio?que=lugar&id=${ID}&ancho=720" completa="/api/tu-anio?que=lugar&id=${ID}&ancho=1080"
          descarga="/api/tu-anio?que=lugar&id=${ID}&ancho=1080&descarga=1" archivo="tu-2026-${SLUG}.jpg" alt="Tu 2026 de Teatro de la Paz, del 5 feb al 7 dic: 59 eventos con 34 artistas."
          accion={window.ADMIN ? <PublicarTuAnio id="${ID}" /> : undefined} />
      );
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
  const assets = new Map([
    ["/app.js", ["text/javascript", await readFile(join(dir, "app.js"))]],
    ["/app.css", ["text/css", await readFile(join(dir, "app.css"))]],
  ]);
  const PIXEL = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==", "base64");
  const dibujada = async (nombre) => (imagenes ? readFile(join(imagenes, `${SLUG}-${nombre}.jpg`)).catch(() => PIXEL) : PIXEL);
  const IMAGEN = { tuAnio: await dibujada("tu-anio-720"), "4x5": await dibujada("felicitacion-4x5-720"), "9x16": await dibujada("felicitacion-9x16-720") };
  server = createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const jpeg = (bytes) => {
      res.writeHead(200, { "Content-Type": "image/jpeg" });
      res.end(bytes);
    };
    if (url.pathname === "/api/tu-anio") return jpeg(IMAGEN.tuAnio);
    // Solo la felicitación: si la hoja pidiera la tarjeta de la ficha (sin `pieza`), no hay imagen.
    if (url.pathname.startsWith("/api/instagram/ficha/")) return url.searchParams.get("pieza") === "tu-anio" ? jpeg(IMAGEN[url.searchParams.get("formato") === "9x16" ? "9x16" : "4x5"]) : res.writeHead(404).end();
    if (url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(
        `<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"><style>:root{--fuente-bricolage:Arial}</style><div id="root"></div><script>window.ADMIN=${url.searchParams.get("admin") !== "0"};window.FICHA=${JSON.stringify(FICHAS[url.searchParams.get("ficha") ?? "nueva"])}</script><script src="/app.js"></script>`,
      );
    }
    const a = assets.get(url.pathname);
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

async function abrir(t, { admin = true, ficha = "nueva" } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", deviceScaleFactor: capturas ? 2 : 1 });
  t.after(() => context.close());
  const p = await context.newPage();
  p.setDefaultTimeout(5000);
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  t.after(() => assert.deepEqual(errores, []));
  await p.goto(`${origin}/?ficha=${ficha}&admin=${admin ? 1 : 0}`);
  await p.getByRole("img", { name: /^Tu 2026 de Teatro de la Paz/ }).waitFor();
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
  return p;
}
async function tocar(p, l) {
  await l.first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = await l.first().boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const qa = (p) => p.evaluate(() => window.qa);
const texto = (l) => l.innerText().then((x) => x.replace(/\s+/g, " ").trim());
const hoja = (p) => p.getByRole("dialog").last();
const campo = (p) => hoja(p).locator('[name="texto"]').first().inputValue();
const de = async (p, nombre) => (await qa(p)).acciones.filter((a) => a[0] === nombre);
const captura = async (p, nombre) => capturas && p.screenshot({ path: join(capturas, `${nombre}.png`) });
const caja = (l) => l.first().boundingBox();
const boton = (p) => p.getByRole("button", { name: "Publicar en Instagram" });
async function abrirHoja(p) {
  await tocar(p, boton(p));
  await p.getByRole("dialog", { name: "Publicar en Instagram" }).waitFor();
  await p.waitForFunction(() => !document.querySelector('[aria-label="Preparando la vista previa"]'));
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
}

test("quien gestiona el lugar sin ser la administración ve la pantalla de siempre: «Compartir» y «Guardar», sin la acción", async (t) => {
  const p = await abrir(t, { admin: false });
  assert.equal(await boton(p).count(), 0);
  assert.equal(await p.getByRole("button", { name: "Compartir" }).count(), 1);
  assert.equal(await p.getByRole("link", { name: "Guardar" }).count(), 1);
  assert.equal(await p.locator("main").getAttribute("data-accion"), null);
  assert.equal(await p.locator("[data-flotantes]").count(), 0, "sin la acción, los avisos salen donde siempre");
  const img = await caja(p.getByRole("img", { name: /^Tu 2026/ }));
  assert.ok(Math.abs(img.width / img.height - 0.8) < 0.01, "la imagen conserva su 4:5");
  await captura(p, "tu-anio-sin-accion");
  assert.deepEqual((await qa(p)).acciones, [], "sin la acción no se prepara nada");
});

test("la administración tiene además «Publicar en Instagram», a lo ancho bajo los dos, y todo cabe en una pantalla", async (t) => {
  const p = await abrir(t);
  const [compartir, guardar, publicar, img, barra] = await Promise.all([caja(p.getByRole("button", { name: "Compartir" })), caja(p.getByRole("link", { name: "Guardar" })), caja(boton(p)), caja(p.getByRole("img", { name: /^Tu 2026/ })), caja(p.locator("header"))]);
  assert.ok(publicar.height >= 44, "el alto de un toque");
  assert.ok(Math.abs(publicar.x - compartir.x) < 1 && Math.abs(publicar.x + publicar.width - (guardar.x + guardar.width)) < 1, "a lo ancho de los dos de arriba");
  assert.ok(publicar.y >= compartir.y + compartir.height + 4, "debajo de «Compartir» y «Guardar», sin tocarlos");
  assert.ok(publicar.y + publicar.height <= 844, "cabe en la pantalla");
  assert.ok(img.y >= barra.y + barra.height - 1 && img.y + img.height <= compartir.y, "la imagen entera entre la barra y los botones");
  assert.ok(Math.abs(img.width / img.height - 0.8) < 0.01, "y conserva su 4:5");
  assert.equal(await p.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight && document.documentElement.scrollWidth <= window.innerWidth), true, "sin desplazar");
  assert.deepEqual((await qa(p)).acciones, [], "nada se prepara hasta abrir la hoja");
  await captura(p, "tu-anio-con-publicar");
});

test("abre la hoja de la ficha con la pieza «Tu año»: la felicitación que saldrá, su texto, la etiqueta, la ubicación y Facebook; «Publicar ahora» manda el pedido con su pieza, cierra y avisa", async (t) => {
  const p = await abrir(t);
  await abrirHoja(p);
  const h = hoja(p);
  assert.deepEqual(await de(p, "prepararFicha"), [["prepararFicha", "lugar", ID, "tu-anio"]]);
  const img = h.getByRole("img", { name: "Felicitación: el año de Teatro de la Paz" });
  assert.equal(await img.getAttribute("src"), `/api/instagram/ficha/${ID}?tipo=lugar&formato=4x5&pieza=tu-anio`);
  assert.ok(await img.evaluate((i) => i.naturalWidth > 0), "la imagen de la felicitación llegó");
  const todo = await texto(h);
  assert.match(todo, /Sale ahora en @smsnstrsapp, con su historia\./);
  assert.match(todo, /Se etiqueta en la foto y se menciona en el texto:/);
  assert.match(todo, /Ubicación: San Luis Potosí/);
  assert.doesNotMatch(todo, /Sale con \d+ imágenes|programada/, "sin tira de eventos ni día de la semana");
  assert.equal(await h.getByRole("list", { name: "Imágenes del carrusel" }).count(), 0);
  assert.equal(await h.getByRole("button", { name: "Quitar @teatrodelapazslp" }).count(), 1, "la etiqueta con su ✕");
  assert.equal(await h.getByRole("checkbox", { name: /También en Facebook/ }).getAttribute("aria-checked"), "true");
  const t0 = await campo(p);
  assert.match(t0, /^Felicidades, Teatro de la Paz \(@teatrodelapazslp\)\.\n\nTu 2026 en Somos Nosotrxs: 59 eventos con 34 artistas\.\nQuien más pasó: Orquesta Sinfónica de San Luis Potosí, 20 veces\.\n/);
  assert.match(t0, /^Contamos los eventos que pasaron por nuestra agenda del 5 de febrero al 7 de diciembre\.$/m);
  assert.match(t0, /#SanLuisPotosi #Tu2026 #EspaciosCulturales #Foro #SomosNosotrxs$/);
  await captura(p, "tu-anio-hoja-publicar");
  // El texto y el botón, más abajo en la misma hoja.
  const publicarAhora = h.getByRole("button", { name: "Publicar ahora" });
  await h.getByRole("button", { name: "Texto de la publicación" }).evaluate((e) => e.scrollIntoView({ block: "center" }));
  await captura(p, "tu-anio-hoja-texto");
  assert.ok((await caja(publicarAhora)).height >= 44);
  await tocar(p, publicarAhora);
  await p.getByRole("dialog").waitFor({ state: "detached" });
  assert.deepEqual(await de(p, "publicarFicha"), [["publicarFicha", "lugar", ID, { texto: null, quitadas: [], facebook: true, pieza: "tu-anio" }, false]]);
  const aviso = p.getByRole("status").filter({ hasText: "Publicación en camino" });
  assert.equal(await texto(aviso), "Publicación en camino");
  // Con dos filas de botones, el aviso sube sobre el pie: no tapa «Compartir» ni «Guardar».
  await p.waitForTimeout(450);
  const [a, compartir, delAnio] = await Promise.all([caja(aviso), caja(p.getByRole("button", { name: "Compartir" })), caja(p.getByRole("img", { name: /^Tu 2026/ }))]);
  assert.ok(a.y + a.height <= compartir.y, `el aviso (${Math.round(a.y + a.height)}) queda encima de «Compartir» (${Math.round(compartir.y)})`);
  assert.ok(a.y >= delAnio.y + delAnio.height, `y debajo de la imagen (${Math.round(a.y)} / ${Math.round(delAnio.y + delAnio.height)})`);
  await captura(p, "tu-anio-publicacion-en-camino");
});

test("la historia 9:16: su vista previa es la felicitación alta y no lleva texto", async (t) => {
  const p = await abrir(t);
  await abrirHoja(p);
  await tocar(p, hoja(p).getByRole("button", { name: "Historia 9:16" }));
  const img = hoja(p).getByRole("img", { name: "Historia: el año de Teatro de la Paz" });
  assert.equal(await img.getAttribute("src"), `/api/instagram/ficha/${ID}?tipo=lugar&formato=9x16&pieza=tu-anio`);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
  assert.match(await texto(hoja(p)), /La historia sale con la publicación y dura 24 horas: no lleva texto\./);
  assert.equal(await hoja(p).getByRole("button", { name: "Texto de la publicación" }).count(), 0);
  await captura(p, "tu-anio-hoja-historia");
});

test("quitar la etiqueta, apagar Facebook y escribir el texto: el pedido los lleva con su pieza; sin la cuenta, el texto del sistema no la menciona", async (t) => {
  const p = await abrir(t);
  await abrirHoja(p);
  await tocar(p, hoja(p).getByRole("button", { name: "Quitar @teatrodelapazslp" }));
  await hoja(p).getByRole("button", { name: "Volver a etiquetar" }).waitFor();
  assert.match(await campo(p), /^Felicidades, Teatro de la Paz\.\n/, "sin la cuenta, la felicitación no la menciona");
  assert.doesNotMatch(await campo(p), /@teatrodelapazslp/);
  await tocar(p, hoja(p).getByRole("checkbox", { name: /También en Facebook/ }));
  await tocar(p, hoja(p).getByRole("button", { name: "Texto de la publicación" }));
  await p.getByRole("dialog", { name: "Texto de la publicación" }).locator("textarea").fill("Gracias por este año, Teatro de la Paz.");
  await tocar(p, p.getByRole("button", { name: "Listo" }));
  await hoja(p).getByRole("button", { name: "Volver al texto del sistema" }).waitFor();
  await tocar(p, hoja(p).getByRole("button", { name: "Publicar ahora" }));
  await p.getByRole("dialog").waitFor({ state: "detached" });
  assert.deepEqual(await de(p, "publicarFicha"), [["publicarFicha", "lugar", ID, { texto: "Gracias por este año, Teatro de la Paz.", quitadas: ["teatrodelapazslp"], facebook: false, pieza: "tu-anio" }, false]]);
});

test("su «Tu año» de este año ya salió: lo dice; «Publicar otra vez» pide confirmar con las cifras de hoy y «Sí, publicar otra vez» manda `repetir`", async (t) => {
  const p = await abrir(t, { ficha: "salio" });
  await abrirHoja(p);
  assert.match(await texto(hoja(p)), /Salió en Instagram hace 2 días\. Sale ahora en @smsnstrsapp/);
  await tocar(p, hoja(p).getByRole("button", { name: "Publicar otra vez" }));
  await p.getByRole("dialog", { name: "¿Publicar otra vez el año de Teatro de la Paz?" }).waitFor();
  assert.match(await texto(hoja(p)), /Salió en Instagram hace 2 días\. Sale ahora, con las cifras de hoy\. La publicación anterior sigue en Instagram: si ya no la quieres, se borra desde la cuenta\./);
  assert.equal((await de(p, "publicarFicha")).length, 0, "todavía no se pidió");
  await tocar(p, hoja(p).getByRole("button", { name: "Sí, publicar otra vez" }));
  await p.getByRole("dialog").waitFor({ state: "detached" });
  assert.deepEqual(await de(p, "publicarFicha"), [["publicarFicha", "lugar", ID, { texto: null, quitadas: [], facebook: true, pieza: "tu-anio" }, true]]);
});

test("si no se puede (sin nada pasado este año), la hoja dice por qué y no hay botón; la pantalla sigue igual", async (t) => {
  const p = await abrir(t, { ficha: "sinAnio" });
  await tocar(p, boton(p));
  await p.getByRole("dialog", { name: "Publicar en Instagram" }).waitFor();
  assert.match(await texto(hoja(p).getByRole("alert")), /todavía no tiene eventos pasados este año/);
  assert.equal(await hoja(p).getByRole("button", { name: /Publicar/ }).count(), 0);
  assert.equal((await de(p, "publicarFicha")).length, 0);
});
