/**
 * Las dos pastillas flotantes de la ficha de un evento (docs/rediseno/50, P6): «Me interesa» y «Voy», cada una un conmutador. Decidido,
 * «Voy» pasa a «Vas» (verde, con su palomita) y «Me interesa» a «Te interesa» (con la estrella llena y el color de acción); sin nota
 * dentro de la pastilla; las dos en una línea y de lo que mide un toque. Sin sesión llevan a entrar. Bundle real (esbuild) de
 * `Asistencia.tsx` con sus estilos, en Chrome real a 390×844 (no corre con `npm test`).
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

const root = fileURLToPath(new URL("../../../../", import.meta.url));
let browser, server, dir, origin;

const mocks = {
  "next/link": "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link(p){const {href,...r}=p;return React.createElement('a',{href,...r})}",
  "next/navigation": "export function useRouter(){return {refresh(){},push(){},replace(){}}}",
  "@/lib/useAvisosTelefono": "export function usePlataforma(){return null} export function useEstadoPush(){return [null,()=>{}]} export function useInstalarApp(){return {puede:false, instalar: async()=>false}}",
  "@/lib/pushCliente": "export function disponibilidadPush(){return 'no-soportado'} export async function suscribirPush(){return {ok:false,motivo:'fallo'}}",
  "@/app/avisos/acciones": "export async function elegirAvisos(){return true}",
  "@/app/perfil/acciones": "export async function guardarSuscripcionPush(){return true}",
  "./HojaInstalar": "export default function HojaInstalar(){return null}",
  // La acción del servidor: apunta lo que recibió y se lo dice a la página, que la imita reenviando «miEstado» ya al día.
  // `responderEvento` (OL-543: «Ya fui»): lo mismo, y como la base, al contestar quita el «Me interesa» y al deshacer con `reponerInteres` lo repone.
  // Con `?falla=1` dice que no se pudo guardar.
  "../acciones": `export async function cambiarAsistencia(id, estado){ window.qa.acciones.push(estado); window.qa.alGuardar(estado); return true }
    export async function responderEvento(id, respuesta, opciones){ window.qa.respuestas.push([respuesta, opciones ?? null]); if (new URLSearchParams(location.search).has('falla')) return false; window.qa.alResponder(respuesta, opciones ?? {}); return true }`,
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "asistencia-componentes-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    outfile: join(dir, "app.js"),
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import React, {useState} from 'react';import {createRoot} from 'react-dom/client';
      import Asistencia from './src/app/eventos/[id]/Asistencia';import './src/app/globals.css';
      window.qa = { acciones: [], respuestas: [], alGuardar: () => {}, alResponder: () => {} };
      const q = new URLSearchParams(location.search);
      function App(){
        const [miEstado, setMiEstado] = useState(null);
        const [miRespuesta, setMiRespuesta] = useState(q.get('previa'));
        window.qa.alGuardar = setMiEstado;
        window.qa.alResponder = (respuesta, opciones) => {
          setMiRespuesta(respuesta);
          if (respuesta) setMiEstado((e) => (e === 'me_interesa' ? null : e));
          else if (opciones.reponerInteres) setMiEstado((e) => e ?? 'me_interesa');
        };
        // \`yafui\`: la ficha de una exposición que ya abrió (con \`solo\`, sin «Voy») o de un taller que ya empezó.
        // Las pastillas, al pie de la pantalla como en la ficha (el aviso se coloca sobre ellas: \`useSobreLaPastilla\`).
        return React.createElement('main', { style: { minHeight: '100dvh', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateAreas: '"flotantes"', paddingBottom: 24, boxSizing: 'border-box' } },
          React.createElement(Asistencia, { eventoId: 'e1', eventoSlug: 'concierto', titulo: 'Concierto', miEstado, conSesion: q.get('sesion') !== '0', cuenta: 'c1', avisosPreguntado: true, correo: 'p...@example.com', llavePush: '', yaFui: q.has('yafui'), soloInteres: q.has('solo'), miRespuesta }));
      }
      createRoot(document.getElementById('root')).render(React.createElement(App));
    `,
    },
    plugins: [
      {
        name: "dobles",
        setup(b) {
          b.onResolve({ filter: /.*/ }, (a) => (a.path in mocks ? { path: a.path, namespace: "mock" } : undefined));
          b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "jsx", resolveDir: root }));
        },
      },
    ],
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

async function pagina(t, consulta = "", ancho = 390) {
  const context = await browser.newContext({ viewport: { width: ancho, height: 844 }, reducedMotion: "reduce" });
  t.after(() => context.close());
  const p = await context.newPage();
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await p.goto(origin + consulta);
  await p.waitForSelector("[data-flotantes]");
  return p;
}
const VERDE = "rgb(31, 111, 67)";
const VIOLETA = "rgb(109, 52, 200)";
/** El color llega en el cuadro siguiente (con «reducir movimiento» las transiciones duran 0,01 ms, pero no cero): se espera a que llegue. */
async function colorLlega(p, loc, propiedad, esperado, mensaje) {
  let visto;
  for (let i = 0; i < 100; i++) {
    visto = await loc.evaluate((e, k) => getComputedStyle(e)[k], propiedad);
    if (visto === esperado) return;
    await p.waitForTimeout(20);
  }
  assert.equal(visto, esperado, mensaje);
}

test("sin decidir: «Me interesa» y «Voy», en una línea, de lo que mide un toque y sin nota", async (t) => {
  const p = await pagina(t);
  const interesa = p.getByRole("button", { name: "Me interesa", exact: true });
  const voy = p.getByRole("button", { name: "Voy", exact: true });
  assert.equal(await interesa.getAttribute("aria-pressed"), "false");
  assert.equal(await voy.getAttribute("aria-pressed"), "false");
  await colorLlega(p, voy, "backgroundColor", VIOLETA, "«Voy» sin decidir es la acción principal, en violeta");
  const a = await interesa.boundingBox();
  const b = await voy.boundingBox();
  assert.equal(Math.round(a.height), 48);
  assert.equal(Math.round(a.y), Math.round(b.y), "en una sola línea");
  assert.ok(b.x > a.x + a.width - 1, "«Voy» a la derecha de «Me interesa»");
  const centro = (a.x + b.x + b.width) / 2;
  assert.ok(Math.abs(centro - 195) < 2, `las dos, centradas en la pantalla (centro en ${centro})`);
  assert.equal(await p.getByRole("button", { name: /^Ya fui/ }).count(), 0, "«Ya fui» solo sale donde la ficha lo ofrece");
});

test("«Voy» pasa a «Vas» en verde con su palomita; tocarlo otra vez lo quita", async (t) => {
  const p = await pagina(t);
  await p.getByRole("button", { name: "Voy", exact: true }).click();
  const vas = p.getByRole("button", { name: "Vas", exact: true });
  await vas.waitFor();
  assert.equal(await vas.getAttribute("aria-pressed"), "true");
  await colorLlega(p, vas, "backgroundColor", VERDE, "«Vas», verde: lo que ya quedó");
  assert.equal(await vas.innerText(), "Vas", "sin nota dentro de la pastilla");
  assert.ok((await vas.locator("path").evaluateAll((ps) => ps.map((x) => x.getAttribute("d")))).includes("M5 12.5l4.5 4.5L19 7.5"), "con la palomita");
  assert.equal(await p.getByRole("button", { name: "Me interesa", exact: true }).getAttribute("aria-pressed"), "false", "«Me interesa» sigue a un lado");
  await vas.click();
  await p.getByRole("button", { name: "Voy", exact: true }).waitFor();
  assert.deepEqual(await p.evaluate(() => window.qa.acciones), ["voy", null]);
});

test("«Me interesa» pasa a «Te interesa» con la estrella llena y el color de acción, y cambiar de «Vas» a «Te interesa» suelta el Voy", async (t) => {
  const p = await pagina(t);
  await p.getByRole("button", { name: "Voy", exact: true }).click();
  await p.getByRole("button", { name: "Vas", exact: true }).waitFor();
  await p.getByRole("button", { name: "Me interesa", exact: true }).click();
  const te = p.getByRole("button", { name: "Te interesa", exact: true });
  await te.waitFor();
  assert.equal(await te.getAttribute("aria-pressed"), "true");
  await colorLlega(p, te, "color", VIOLETA, "el texto, del color de acción");
  await colorLlega(p, te, "backgroundColor", "rgb(255, 255, 255)", "sobre blanco");
  assert.equal(await te.locator("svg").first().getAttribute("fill"), "currentColor", "la estrella, llena");
  assert.equal(await te.innerText(), "Te interesa", "sin nota dentro de la pastilla");
  assert.equal(await p.getByRole("button", { name: "Voy", exact: true }).getAttribute("aria-pressed"), "false", "solo una de las dos decisiones vale a la vez");
  await te.click();
  await p.getByRole("button", { name: "Me interesa", exact: true }).waitFor();
  assert.deepEqual(await p.evaluate(() => window.qa.acciones), ["voy", "me_interesa", null]);
});

test("sin sesión, las dos pastillas son enlaces a entrar con la decisión por delante", async (t) => {
  const p = await pagina(t, "?sesion=0");
  const hrefs = await p.locator("[data-flotantes] a").evaluateAll((as) => as.map((a) => decodeURIComponent(a.getAttribute("href"))));
  assert.deepEqual(hrefs, ["/entrar?siguiente=/eventos/concierto?accion=me_interesa", "/entrar?siguiente=/eventos/concierto?accion=voy"]);
});

// OL-543 (founder, 2026-12-22: «retoma el pedido de hacer que el usuario diga "Ya fui" a una exposición o taller»; Y1, firmado el 2026-10-12:
// «Ya fui», con su palomita, a la izquierda de «Te interesa»). Los toques, por coordenadas en el centro de la pastilla.
async function tocar(p, l) {
  const c = await l.boundingBox();
  await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
}
const pastillas = (p) => p.locator("[data-flotantes] > *").evaluateAll((xs) => xs.map((x) => ({ texto: x.innerText.trim(), ...Object.fromEntries(["x", "y", "width", "height"].map((k) => [k, Math.round(x.getBoundingClientRect()[k])])) })));

test("exposición que ya abrió: «Ya fui» a la izquierda de «Me interesa», en una línea; al tocarla dice «Ya fuiste», quita el «Te interesa» y «Deshacer» repone las dos cosas", async (t) => {
  const p = await pagina(t, "?yafui=1&solo=1");
  const antes = await pastillas(p);
  assert.deepEqual(antes.map((x) => x.texto), ["Ya fui", "Me interesa"]);
  assert.ok(antes.every((x) => x.height === 48 && x.y === antes[0].y) && antes[0].x + antes[0].width <= antes[1].x, JSON.stringify(antes));
  assert.ok(Math.abs((antes[0].x + antes[1].x + antes[1].width) / 2 - 195) < 2, "las dos, centradas");
  await tocar(p, p.getByRole("button", { name: "Me interesa", exact: true }));
  await p.getByRole("button", { name: "Te interesa", exact: true }).waitFor();
  const yaFui = p.getByRole("button", { name: "Ya fui", exact: true });
  assert.equal(await yaFui.getAttribute("aria-pressed"), "false");
  assert.ok((await yaFui.locator("path").evaluateAll((ps) => ps.map((x) => x.getAttribute("d")))).includes("M5 12.5l4.5 4.5L19 7.5"), "con la palomita");
  await tocar(p, yaFui);
  const fuiste = p.getByRole("button", { name: "Ya fuiste", exact: true });
  await fuiste.waitFor();
  assert.equal(await fuiste.getAttribute("aria-pressed"), "true");
  await colorLlega(p, fuiste, "color", VIOLETA, "marcada, del color de acción");
  await p.getByRole("button", { name: "Me interesa", exact: true }).waitFor();
  const aviso = p.getByRole("status").filter({ hasText: "Ya fuiste a «Concierto»" });
  await aviso.waitFor();
  // El aviso flota sobre las pastillas, sin taparlas.
  const cajaAviso = await aviso.boundingBox();
  assert.ok(cajaAviso.y + cajaAviso.height <= (await fuiste.boundingBox()).y, "el aviso no tapa las pastillas");
  await tocar(p, aviso.getByRole("button", { name: "Deshacer" }));
  await p.getByRole("button", { name: "Ya fui", exact: true }).waitFor();
  await p.getByRole("button", { name: "Te interesa", exact: true }).waitFor();
  assert.deepEqual(await p.evaluate(() => window.qa.respuestas), [["fui", { reponerInteres: false }], [null, { reponerInteres: true }]]);
});

test("«Ya fuiste» se quita con otro toque, sin aviso; y un «Voy» no se toca al decir «Ya fui»", async (t) => {
  const p = await pagina(t, "?yafui=1");
  await tocar(p, p.getByRole("button", { name: "Voy", exact: true }));
  await p.getByRole("button", { name: "Vas", exact: true }).waitFor();
  await tocar(p, p.getByRole("button", { name: "Ya fui", exact: true }));
  await p.getByRole("button", { name: "Ya fuiste", exact: true }).waitFor();
  assert.equal(await p.getByRole("button", { name: "Vas", exact: true }).getAttribute("aria-pressed"), "true", "su «Voy» sigue");
  await p.getByRole("status").filter({ hasText: "Ya fuiste a «Concierto»" }).waitFor();
  await tocar(p, p.getByRole("button", { name: "Ya fuiste", exact: true }));
  await p.getByRole("button", { name: "Ya fui", exact: true }).waitFor();
  assert.equal(await p.getByRole("status").count(), 0, "al quitarla, la pastilla ya lo dice");
  assert.deepEqual(await p.evaluate(() => window.qa.respuestas), [["fui", { reponerInteres: false }], [null, { reponerInteres: false }]]);
  assert.deepEqual(await p.evaluate(() => window.qa.acciones), ["voy"]);
});

for (const ancho of [390, 320]) {
  test(`taller que ya empezó: tres pastillas («Ya fui», «Me interesa», «Voy») que caben a ${ancho} sin salirse ni encimarse`, async (t) => {
    const p = await pagina(t, "?yafui=1", ancho);
    const lineas = [];
    for (const marcar of [false, true]) {
      if (marcar) {
        // El estado más ancho que cabe a la vez: «Ya fuiste» y «Vas».
        await tocar(p, p.getByRole("button", { name: "Voy", exact: true }));
        await p.getByRole("button", { name: "Vas", exact: true }).waitFor();
        await tocar(p, p.getByRole("button", { name: "Ya fui", exact: true }));
        await p.getByRole("button", { name: "Ya fuiste", exact: true }).waitFor();
      }
      const cajas = await pastillas(p);
      assert.deepEqual(cajas.map((x) => x.texto), marcar ? ["Ya fuiste", "Me interesa", "Vas"] : ["Ya fui", "Me interesa", "Voy"]);
      for (const c of cajas) assert.ok(c.x >= 0 && c.x + c.width <= ancho && c.height >= 44, `${ancho}: ${JSON.stringify(c)}`);
      for (let i = 1; i < cajas.length; i++) {
        const [a, b] = [cajas[i - 1], cajas[i]];
        assert.ok(a.x + a.width <= b.x || a.y + a.height <= b.y, `${ancho}: se enciman ${JSON.stringify([a, b])}`);
      }
      // A 390 caben en una línea, marcadas o no, con aire a los lados: marcar no las hace saltar a dos.
      lineas.push(new Set(cajas.map((c) => c.y)).size);
      if (ancho === 390) assert.ok(cajas[0].x >= 12 && cajas[2].x + cajas[2].width <= ancho - 12, `a 390, con aire a los lados: ${JSON.stringify(cajas)}`);
    }
    // (Con la letra de la app caben en una línea también a 320; aquí la letra es Arial, más ancha, y a 320 van en dos.)
    assert.deepEqual(lineas, ancho === 390 ? [1, 1] : [2, 2]);
    // «Ya fui» va sin palomita junto a «Voy», que lleva la suya.
    assert.equal(await p.getByRole("button", { name: "Ya fuiste", exact: true }).locator("svg").count(), 0);
  });
}

test("sin sesión, «Ya fui» no pide entrar: se guarda en el teléfono, con «Deshacer», y sigue al volver a abrir la ficha", async (t) => {
  const p = await pagina(t, "?sesion=0&yafui=1&solo=1");
  assert.deepEqual((await pastillas(p)).map((x) => x.texto), ["Ya fui", "Me interesa"]);
  assert.equal(await p.locator("[data-flotantes] a").count(), 1, "solo «Me interesa» lleva a entrar");
  await tocar(p, p.getByRole("button", { name: "Ya fui", exact: true }));
  await p.getByRole("button", { name: "Ya fuiste", exact: true }).waitFor();
  await p.getByRole("status").filter({ hasText: "Ya fuiste a «Concierto»" }).waitFor();
  assert.deepEqual(Object.keys(JSON.parse(await p.evaluate(() => localStorage.getItem("somosnosotros:respuestas-evento")))), ["e1"]);
  await p.reload();
  await p.getByRole("button", { name: "Ya fuiste", exact: true }).waitFor();
  await tocar(p, p.getByRole("button", { name: "Ya fuiste", exact: true }));
  await p.getByRole("button", { name: "Ya fui", exact: true }).waitFor();
  assert.equal(await p.evaluate(() => localStorage.getItem("somosnosotros:respuestas-evento")), null);
  assert.deepEqual(await p.evaluate(() => window.qa.respuestas), [], "sin sesión nada va al servidor");
});

test("si no se pudo guardar, «Ya fui» vuelve a como estaba y el aviso ofrece Reintentar", async (t) => {
  const p = await pagina(t, "?yafui=1&solo=1&falla=1");
  await tocar(p, p.getByRole("button", { name: "Ya fui", exact: true }));
  const fallo = p.getByRole("alert").filter({ hasText: "No se pudo guardar" });
  await fallo.waitFor();
  assert.equal(await p.getByRole("button", { name: "Ya fui", exact: true }).getAttribute("aria-pressed"), "false");
  await tocar(p, fallo.getByRole("button", { name: "Reintentar" }));
  await p.waitForFunction(() => window.qa.respuestas.length === 2);
});

test("decir «Me interesa» a algo quitado con «No me interesa» borra ese «No me interesa»", async (t) => {
  const p = await pagina(t, "?yafui=1&solo=1&previa=no_me_interesa");
  assert.equal(await p.getByRole("button", { name: "Ya fui", exact: true }).getAttribute("aria-pressed"), "false", "«No me interesa» no es «Ya fui»");
  await tocar(p, p.getByRole("button", { name: "Me interesa", exact: true }));
  await p.getByRole("button", { name: "Te interesa", exact: true }).waitFor();
  await p.waitForFunction(() => window.qa.respuestas.length === 1);
  assert.deepEqual(await p.evaluate(() => [window.qa.acciones, window.qa.respuestas]), [["me_interesa"], [[null, null]]]);
});
