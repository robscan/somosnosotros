/**
 * Prueba de componente de «Tu fin de semana» en Inicio (OL-548, prototipo firmado de la bitácora 583): `Inicio` real, con su `Cabecera`, la portada, la
 * lista con filtros y sus estilos, y el reloj fijo en la ciudad: el jueves 10 de diciembre de 2026 a las 7:05 pm o, con `?dia=sab`, el sábado 12 a la
 * 1:00 pm. Cubre el bloque (qué dice y dónde va), que nada se repite abajo, «Ver todo» y la ✕ de lo puesto, los planes con filtros, «No me interesa» y su
 * suplente, lo que ya terminó, y la pregunta del pie en cada teléfono; y, de los filtros de Inicio (OL-550), quitar todo y deshacerlo. Todos los toques, de verdad: clic por coordenadas en el centro del control.
 * PLAYWRIGHT_MODULE=/ruta/playwright-core/index.mjs CHROME_EXECUTABLE=/ruta/chrome node --test este-archivo
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const AHORA = { jue: "2026-12-11T01:05:00Z", sab: "2026-12-12T19:00:00Z" }; // seis horas detrás de UTC
const ZONA = "America/Mexico_City";
const [JUE, VIE, SAB, DOM, LUN] = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"];
const hora = (dia, h) => new Date(`${dia}T${h}:00-06:00`).toISOString();
const evento = (id, titulo, inicio, cambios = {}) => ({ id, slug: id, titulo, inicio, fin: null, imagen: null, precio: null, lugar_id: null, sitio_texto: "Foro", sitio_reservado: false, zona: ZONA, lugar: null, creado_en: "2026-11-01T10:00:00Z", van: 0, ...cambios });
const expo = (id, titulo, desde, hasta, cambios = {}) => evento(id, titulo, hora(desde, "00:00"), { clase: "exposicion", fin: hora(hasta, "23:59"), ...cambios });
const ENTRE_SEMANA = [{ dias: [1, 2, 3, 4, 5], abre: "09:00", cierra: "18:00" }];
const EVENTOS = [
  evento("hoy", "Concierto de hoy", hora(JUE, "21:00")),
  // Los tres: una película el viernes, una obra con dos funciones (el sábado es la del plan) y una exposición nueva.
  evento("peli", "Cine en el jardín", hora(VIE, "20:00"), { precio: "$60", disciplina: "cine", sitio_texto: "Cineteca" }),
  evento("obra", "Fábula para niños", hora(SAB, "12:00"), { fin: hora(DOM, "14:00"), sesiones: [SAB, DOM].map((d) => ({ inicio: hora(d, "12:00"), fin: hora(d, "14:00") })), precio: "$150", sitio_texto: "Teatro" }),
  expo("barro", "Barro negro", "2026-12-04", "2027-01-20"),
  // Los que esperan: otro del sábado, otra exposición (se sabe que no tiene horario) y uno del domingo.
  evento("jazz", "Noche de jazz", hora(SAB, "20:00"), { sitio_texto: "Café" }),
  expo("tinta", "Tinta y sal", "2026-09-01", "2027-02-20", { horario: [] }),
  evento("coro", "Coro del domingo", hora(DOM, "18:00")),
  // Y lo demás del fin de semana y de después.
  evento("feria", "Feria del libro", hora(VIE, "18:00")),
  evento("charla", "Charla del lunes", hora(LUN, "18:00")),
];
const plan = (evento_id, dia, motivo = null) => ({ evento_id, dia, motivo });
const TRES = [plan("peli", VIE, "artista:Luna Hermoso"), plan("obra", SAB, "lugar"), plan("barro", VIE)];
const SUPLENTES = [plan("coro", DOM), plan("jazz", SAB), plan("tinta", VIE)];
let browser, server, dir, origin;

const mocks = {
  "next/image": "import React from 'react';export default function Image({quality,...p}){return React.createElement('img',p)}",
  "next/link": "import React from 'react';export function useLinkStatus(){return {pending:false}}export default function Link({replace,prefetch,...p}){return React.createElement('a',p)}",
  "next/navigation": `import {useSyncExternalStore} from 'react';
    const oyentes=new Set();const reemplazar=history.replaceState.bind(history);
    history.replaceState=(...a)=>{reemplazar(...a);oyentes.forEach((f)=>f())};
    const suscribir=(f)=>{oyentes.add(f);return()=>oyentes.delete(f)};
    export const usePathname=()=>useSyncExternalStore(suscribir,()=>location.pathname);
    export const useSearchParams=()=>new URLSearchParams(useSyncExternalStore(suscribir,()=>location.search));
    export const useRouter=()=>({push(){},replace(){},refresh(){}});`,
  "@/app/eventos/acciones": `export async function cambiarAsistencia(id, valor){(window.__voy ??= []).push([id, valor]);return true}
    export async function responderEvento(id, valor){(window.__respondido ??= []).push([id, valor]);return true}`,
  "./ConsentimientoAvisos": "export default function Consentimiento(){return null}",
  // Lo que guarda la pregunta, en `window.__guardado`. Con `window.__falla` puesto, la acción de ese nombre dice que no se pudo.
  "@/app/avisos/acciones": `const guardar=(que,x)=>{(window.__guardado ??= []).push([que,x]);return window.__falla!==que};
    export async function elegirAvisos(x){return guardar('avisos',x)}
    export async function elegirMisAvisos(x){return guardar('palancas',x)}`,
  "@/app/perfil/acciones": "export async function guardarSuscripcionPush(x){(window.__guardado ??= []).push(['telefono',x]);return window.__falla!=='telefono'}",
  // El teléfono: lo que puede (`?telefono=`) y qué contesta su permiso (`window.__permiso`, el motivo del fallo; sin él, lo concede).
  "@/lib/pushCliente": `export const disponibilidadPush=()=>new URLSearchParams(location.search).get('telefono') ?? 'apagado';
    export async function suscribirPush(){return window.__permiso?{ok:false,motivo:window.__permiso}:{ok:true,sub:{endpoint:'e',keys:{p256dh:'',auth:''}}}}`,
  "@/lib/useAvisosTelefono": "const p={ios:false,safari:false,chrome:true,instalada:false,computadora:false,deOtraApp:null,versionSafari:null};export const usePlataforma=()=>p",
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "tu-fin-de-semana-"));
  await build({
    absWorkingDir: root,
    bundle: true,
    outfile: join(dir, "app.js"),
    jsx: "automatic",
    loader: { ".png": "dataurl" },
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
      import {createRoot} from 'react-dom/client';
      import Inicio from './src/components/Inicio';import './src/app/globals.css';
      const q = new URLSearchParams(location.search);
      const cuenta = q.has('cuenta');
      const ciudad = { slug: 'san-luis-potosi', nombre: 'San Luis Potosí', centro: { lng: -100.97, lat: 22.14 }, centroConocido: true, zoom: 13, lugares: 9, eventos: 4, zona: '${ZONA}' };
      // \`?cerrada\`: el lugar de «Barro negro» abre de lunes a viernes.
      const eventos = ${JSON.stringify(EVENTOS)}.map((e) => (q.has('cerrada') && e.id === 'barro' ? { ...e, horario: ${JSON.stringify(ENTRE_SEMANA)} } : e));
      const agenda = Promise.resolve({ eventos, seguidos: null, eventosSeguidos: [], artistasSeguidos: null, asistencias: cuenta ? { barro: 'me_interesa' } : null, respuestas: cuenta ? {} : null, destacados: [] });
      // \`?pregunta=\`: 'recibe', ya tiene un teléfono dado de alta; 'alta', no tiene. Sin ella, ya eligió o no tiene cuenta.
      const pregunta = q.has('pregunta') ? { yaRecibe: q.get('pregunta') === 'recibe' } : null;
      const finde = q.has('sin-planes') ? Promise.resolve(null) : Promise.resolve({ semana: q.get('semana') ?? '${VIE}', tres: ${JSON.stringify(TRES)}, suplentes: ${JSON.stringify(SUPLENTES)}, pregunta });
      createRoot(document.getElementById('root')).render(<Inicio agenda={agenda} finde={finde} ciudad={ciudad} ciudades={[ciudad]} hoy={q.get('dia') === 'sab' ? '${SAB}' : '${JUE}'} zona={ciudad.zona} conSesion={cuenta} avisos={cuenta ? { cuenta: 'cuenta-de-prueba', preguntado: true, correo: '', llavePush: 'llave' } : null} />);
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
  const pagina = ["text/html", '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"><style>:root{--fuente-bricolage:Arial}</style><div id="root"></div><script src="/app.js"></script>'];
  server = createServer((req, res) => {
    const a = assets.get(req.url.split("?")[0]) ?? pagina;
    res.writeHead(200, { "Content-Type": `${a[0]}; charset=utf-8` });
    res.end(a[1]);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  origin = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE ?? (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : undefined) });
});
after(async () => {
  await browser?.close();
  await new Promise((r) => server?.close(r));
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function abrir(t, consulta = "", ancho = 390) {
  const c = await browser.newContext({ viewport: { width: ancho, height: 844 } });
  t.after(() => c.close());
  const p = await c.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  t.after(() => assert.deepEqual(errores, []));
  p.setDefaultTimeout(5000);
  await p.clock.install({ time: new Date(AHORA[consulta.includes("dia=sab") ? "sab" : "jue"]) });
  await p.goto(`${origin}/${consulta}`);
  await p.getByRole("button", { name: /^Filtros/ }).waitFor();
  return p;
}
/** Un toque de verdad: el ratón en el centro del control, al centro de la pantalla para que nada fijo lo tape. */
async function tocar(p, l) {
  await l.evaluate((e) => e.scrollIntoView({ block: "center" }));
  const c = await l.boundingBox();
  await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
}
const bloque = (p) => p.locator("section", { has: p.getByRole("heading", { name: /^Tu fin de semana/ }) });
const filas = (p) => bloque(p).locator("li");
const planes = (p) => filas(p).locator("a b").first().waitFor().then(() => filas(p).evaluateAll((ls) => ls.map((l) => l.querySelector("a b").innerText)));
const titulos = (p) => p.locator("h2").evaluateAll((hs) => hs.map((h) => h.firstChild?.textContent?.trim() ?? "").filter(Boolean));
const puesto = (p, nombre) => p.locator("header").getByRole("button", { name: `Quitar ${nombre}`, exact: true });
const verTodo = (p) => p.getByRole("button", { name: "Ver todo el fin de semana" });
const resultados = (p) => p.getByRole("status").filter({ hasText: /^\d+ resultados?$/ }).innerText();
const quitarTodo = (p) => p.getByRole("button", { name: "Quitar todo", exact: true });
const toast = (p, texto) => p.getByRole("status").filter({ hasText: texto });
async function noMeInteresa(p, titulo) {
  await tocar(p, p.getByRole("button", { name: `Más acciones — ${titulo}`, exact: true }));
  const hoja = p.getByRole("dialog", { name: "Más acciones" });
  await tocar(p, hoja.getByRole("button", { name: /^No me interesa/ }));
  await hoja.waitFor({ state: "detached" });
}

// ---------- el bloque ----------

test("es lo primero de Inicio, sin cuenta: los tres planes con por qué, cuándo, cuánto y dónde", async (t) => {
  const p = await abrir(t);
  assert.deepEqual(await planes(p), ["Cine en el jardín", "Fábula para niños", "Barro negro"]);
  assert.match(await bloque(p).getByRole("heading").innerText(), /^Tu fin de semana\s*·\s*3$/);
  assert.deepEqual((await titulos(p)).slice(0, 2), ["Tu fin de semana", "Hoy"], "antes que «Hoy»");
  const texto = await filas(p).allInnerTexts();
  assert.match(texto[0], /Sigues a Luna Hermoso\s+Mañana\s+8:00 pm\s+\$60\s+Cineteca/);
  assert.match(texto[1], /Sigues este lugar\s+sáb 12\s+12:00–2:00 pm[\s\S]*Teatro/, "la obra, en su función del plan");
  assert.match(texto[2], /Nueva\s+hasta el mié 20 de ene[\s\S]*Foro/);
  assert.doesNotMatch(texto[2], /Sigues|Te interesa/, "sin un porqué que decir, no se inventa");
  // «···» en los tres; «Voy», solo donde se va un día a una hora. De 44, hermanos del enlace y sin que nada los tape.
  const botones = await filas(p).evaluateAll((ls) =>
    ls.map((l) =>
      [...l.querySelectorAll("button")].map((b) => {
        const c = b.getBoundingClientRect();
        return { nombre: b.getAttribute("aria-label"), cabe: c.width >= 44 && c.height >= 44 && c.right <= innerWidth, suyo: b.contains(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)), suelto: !b.closest("a") };
      }),
    ),
  );
  assert.deepEqual(botones.map((bs) => bs.map((b) => b.nombre)), [["Más acciones — Cine en el jardín", "Voy — Cine en el jardín"], ["Más acciones — Fábula para niños", "Voy — Fábula para niños"], ["Más acciones — Barro negro"]]);
  assert.ok(botones.flat().every((b) => b.cabe && b.suyo && b.suelto), JSON.stringify(botones));
  assert.equal(await p.getByText("¿Te los mando").count(), 0, "sin cuenta no se pregunta");
});

test("lo que ya sale en el bloque no se repite abajo; las otras funciones del mismo evento sí salen en su día", async (t) => {
  const p = await abrir(t);
  await planes(p);
  // Las exposiciones cuentan una menos: «Barro negro» está arriba.
  assert.match(await p.getByRole("heading", { name: /^Exposiciones/ }).innerText(), /·\s*1$/);
  for (const dia of ["vie 11 de dic", "sáb 12 de dic", "dom 13 de dic"]) {
    const plegado = p.locator("details", { has: p.getByRole("heading", { name: dia }) });
    if (await plegado.count()) await tocar(p, plegado.locator("summary"));
  }
  assert.equal(await p.getByRole("link", { name: /Cine en el jardín/ }).count(), 1);
  assert.equal(await p.getByRole("link", { name: /Barro negro/ }).count(), 1);
  const obra = await p.getByRole("link", { name: /Fábula para niños/ }).allInnerTexts();
  assert.equal(obra.length, 2, "la del sábado, arriba; la del domingo, en su día");
  assert.match(obra[1], /Día 2 de 2/);
});

test("«Voy» desde el bloque se guarda y el renglón lo dice; lo que ya le interesaba dice «Te interesa»", async (t) => {
  const p = await abrir(t, "?cuenta=1");
  await planes(p);
  assert.match(await filas(p).nth(2).innerText(), /Te interesa/);
  await tocar(p, p.getByRole("button", { name: "Voy — Cine en el jardín" }));
  await p.getByRole("button", { name: "Ya vas — Cine en el jardín" }).waitFor();
  assert.deepEqual(await p.evaluate(() => window.__voy), [["peli", "voy"]]);
  assert.deepEqual(await planes(p), ["Cine en el jardín", "Fábula para niños", "Barro negro"], "decir «Voy» no cambia los planes");
});

test("«No me interesa» trae otro plan del mismo día, y a una exposición, otra; «Deshacer» devuelve el suyo", async (t) => {
  const p = await abrir(t);
  await planes(p);
  await noMeInteresa(p, "Fábula para niños");
  assert.deepEqual(await planes(p), ["Cine en el jardín", "Noche de jazz", "Barro negro"], "otro del sábado, no el del domingo que iba antes en la lista");
  await noMeInteresa(p, "Barro negro");
  assert.deepEqual(await planes(p), ["Cine en el jardín", "Noche de jazz", "Tinta y sal"]);
  assert.equal(await p.getByRole("link", { name: /Tinta y sal/ }).count(), 1, "la que sube al bloque deja de estar en Exposiciones");
  await tocar(p, toast(p, "Quitaste «Barro negro» de tu Inicio").getByRole("button", { name: "Deshacer" }));
  await bloque(p).getByText("Barro negro", { exact: true }).waitFor();
  assert.deepEqual(await planes(p), ["Cine en el jardín", "Noche de jazz", "Barro negro"]);
});

test("el sábado: lo que ya terminó se fue y no trae a otro; lo de hoy va por su hora y dice «Hoy»", async (t) => {
  const p = await abrir(t, "?dia=sab");
  assert.deepEqual(await planes(p), ["Fábula para niños", "Barro negro"]);
  assert.match(await bloque(p).getByRole("heading").innerText(), /·\s*2$/);
  assert.match(await filas(p).first().innerText(), /Hoy\s+12:00–2:00 pm/);
});

test("una exposición que cierra sábado y domingo no se recomienda aunque su plan se guardara; de la que no se sabe el horario, se dice (OL-552)", async (t) => {
  for (const dia of ["", "&dia=sab"]) {
    const cerrada = await abrir(t, `?cerrada=1${dia}`);
    assert.deepEqual(await planes(cerrada), dia ? ["Fábula para niños"] : ["Cine en el jardín", "Fábula para niños"]);
    assert.equal(await cerrada.getByRole("link", { name: /Barro negro/ }).count(), 1, "sigue en Exposiciones");
  }
  const p = await abrir(t);
  await planes(p);
  await noMeInteresa(p, "Barro negro");
  await bloque(p).getByText("Tinta y sal", { exact: true }).waitFor();
  assert.match(await filas(p).nth(2).innerText(), /Hasta el sáb 20 de feb[\s\S]*Horario por confirmar[\s\S]*Foro/);
});

test("sin tres planes esa semana, Inicio es el de siempre", async (t) => {
  const p = await abrir(t, "?sin-planes=1");
  await p.getByRole("heading", { name: /^Hoy/ }).waitFor();
  assert.equal(await bloque(p).count(), 0);
  assert.equal(await p.getByRole("link", { name: /Cine en el jardín/ }).count() > 0, true);
});

// ---------- los filtros ----------

test("«Ver todo» pone «Fin de semana» con su ✕ en la segunda fila, los planes siguen encima y al quitarla vuelve la portada, sin apilar historial", async (t) => {
  const p = await abrir(t);
  await planes(p);
  const antes = await p.evaluate(() => history.length);
  const altoDeUnaFila = await p.locator("header").first().evaluate((h) => h.getBoundingClientRect().height);
  await tocar(p, verTodo(p));
  await puesto(p, "Fin de semana").waitFor();
  assert.equal(new URL(p.url()).search, `?desde=${VIE}&hasta=${DOM}`);
  assert.deepEqual(await planes(p), ["Cine en el jardín", "Fábula para niños", "Barro negro"]);
  // Con filtros el bloque encabeza la lista: sin «Ver todo», y lo que enseña no sale otra vez abajo.
  assert.equal(await verTodo(p).count(), 0);
  assert.deepEqual((await titulos(p)).slice(0, 2), ["Tu fin de semana", "Mañana"]);
  assert.equal(await p.getByRole("link", { name: /Cine en el jardín/ }).count(), 1);
  assert.equal(await p.getByText("Feria del libro", { exact: true }).count(), 1);
  assert.equal(await p.getByText("Charla del lunes", { exact: true }).count(), 0);
  // La fecha lleva su ✕, en una fila propia bajo la de las tres puertas, y se toca en 44.
  const fila = await puesto(p, "Fin de semana").evaluate(async (b) => {
    await Promise.all(b.getAnimations().map((a) => a.finished)); // el resorte con que entra
    const c = b.getBoundingClientRect();
    const [x, y] = [c.left + c.width / 2, c.top + c.height / 2];
    return { abajo: c.top > document.querySelector("header button").getBoundingClientRect().bottom, toque: [-21, 0, 21].map((d) => b.contains(document.elementFromPoint(x, y + d))) };
  });
  assert.deepEqual(fila, { abajo: true, toque: [true, true, true] });
  assert.equal(await p.locator("header").first().evaluate((h) => h.getBoundingClientRect().height), altoDeUnaFila + 48);
  await tocar(p, puesto(p, "Fin de semana"));
  await verTodo(p).waitFor();
  assert.deepEqual(await planes(p), ["Cine en el jardín", "Fábula para niños", "Barro negro"]);
  assert.equal(new URL(p.url()).search, "");
  assert.equal(await p.evaluate(() => history.length), antes);
});

test("con filtros siguen encima solo los planes que los cumplen; si nada los cumple, tampoco sale el bloque", async (t) => {
  const p = await abrir(t, `?desde=${SAB}&hasta=${SAB}`);
  assert.deepEqual(await planes(p), ["Fábula para niños", "Barro negro"], "la del sábado y la exposición, que también se visita ese día");
  await puesto(p, "sáb 12 dic").waitFor();
  // La cantidad es la de todo lo que cumple, esté en el bloque o abajo: la obra, el jazz y las dos exposiciones.
  assert.equal(await resultados(p), "4 resultados");
  const lunes = await abrir(t, `?desde=${LUN}&hasta=${LUN}`);
  await lunes.getByText("Charla del lunes", { exact: true }).waitFor();
  assert.deepEqual(await planes(lunes), ["Barro negro"]);
  const nada = await abrir(t, "?cuanto=cooperacion&que=talleres");
  await nada.getByRole("heading", { name: "Nada con todo esto a la vez" }).waitFor();
  assert.equal(await bloque(nada).count(), 0);
});

test("lo puesto se quita de un toque: cada cosa con su ✕, y con dos o más «Quitar todo», que se deshace", async (t) => {
  const p = await abrir(t);
  await planes(p);
  const historial = await p.evaluate(() => history.length);
  await tocar(p, verTodo(p));
  assert.equal(await quitarTodo(p).count(), 0, "con una sola, basta su ✕");
  // Junto a lo puesto, lo que todavía acorta la lista: «Gratis» ya está a un toque.
  const gratis = p.locator("header").getByRole("button", { name: /^Gratis/ });
  const n = (await gratis.innerText()).match(/\d+/)[0];
  await tocar(p, gratis);
  await puesto(p, "Gratis").waitFor();
  assert.equal(await resultados(p), `${n} resultados`, "lo que dice la opción es lo que sale");
  await tocar(p, quitarTodo(p));
  await verTodo(p).waitFor();
  assert.equal(new URL(p.url()).search, "");
  await tocar(p, toast(p, "Quitaste 2 filtros").getByRole("button", { name: "Deshacer" }));
  await puesto(p, "Gratis").waitFor();
  assert.equal(new URL(p.url()).search, `?desde=${VIE}&hasta=${DOM}&cuanto=gratis`);
  assert.equal(await resultados(p), `${n} resultados`);
  assert.equal(await p.evaluate(() => history.length), historial, "filtrar no es navegar");
});

test("lo que la persona quitó tampoco sale con filtros", async (t) => {
  const p = await abrir(t);
  await planes(p);
  await noMeInteresa(p, "Fábula para niños");
  await tocar(p, verTodo(p));
  await puesto(p, "Fin de semana").waitFor();
  assert.deepEqual(await planes(p), ["Cine en el jardín", "Noche de jazz", "Barro negro"]);
  assert.equal(await p.getByText("Fábula para niños", { exact: true }).count(), 0, "ni en el bloque ni en su función del domingo");
});

test("la dirección manda: al volver a Inicio sin filtros (la pestaña, el logotipo) la portada sale entera", async (t) => {
  const p = await abrir(t, `?desde=${LUN}&hasta=${LUN}`);
  await p.getByText("Charla del lunes", { exact: true }).waitFor();
  assert.equal(await p.getByRole("heading", { name: /^Hoy/ }).count(), 0);
  await p.evaluate(() => history.replaceState(null, "", "/"));
  await p.getByRole("heading", { name: /^Hoy/ }).waitFor();
  assert.equal(await p.getByRole("button", { name: /^Quitar / }).count(), 0);
  assert.equal((await planes(p)).length, 3);
});

test("a 320 los dos botones van uno sobre otro, el título gana el ancho de uno y nada se sale de lado", async (t) => {
  const p = await abrir(t, "", 320);
  await planes(p);
  // Lo que no cabe en la línea de la hora baja entero y alineado con ella, no bajo el icono: ni el día, ni la hora, ni el precio se parten o se cortan
  // (`ui/LineaCuando`, OL-562).
  const piezas = (i) => filas(p).nth(i).evaluate((l) => [...l.querySelectorAll("small > span:has(> b) > :is(b, span:not([class]))")].map((x) => ({ t: x.textContent, cajas: [...x.getClientRects()].map((r) => [Math.round(r.left), Math.round(r.top)]), cortada: x.scrollWidth > x.clientWidth })));
  for (const [i, dice] of [[0, ["Mañana", "8:00 pm", "$60"]], [1, ["sáb 12", "12:00–2:00 pm", "$150"]]]) {
    const fila = await piezas(i);
    assert.deepEqual(fila.map((x) => x.t), dice);
    assert.ok(fila.every((x) => x.cajas.length === 1 && !x.cortada), JSON.stringify(fila));
    const dondeEmpiezan = Object.values(Object.groupBy(fila, (x) => x.cajas[0][1])).map((renglon) => renglon[0].cajas[0][0]);
    assert.ok(dondeEmpiezan.every((x) => x === dondeEmpiezan[0]), `cada renglón empieza donde el primero: ${JSON.stringify(fila)}`);
  }
  const [ancho, cajas] = await filas(p).first().evaluate((l) => [document.documentElement.scrollWidth, [l.querySelector("a b"), ...l.querySelectorAll("button")].map((x) => x.getBoundingClientRect())].map((x) => JSON.parse(JSON.stringify(x))));
  assert.equal(ancho, 320);
  const [titulo, mas, voy] = cajas;
  assert.equal(mas.left, voy.left, "en la misma columna");
  assert.ok(voy.top >= mas.bottom, "«Voy» bajo «···»");
  assert.ok(titulo.width >= 150, `al título le quedan ${titulo.width} px`);
});

// ---------- la pregunta del pie ----------

const pregunta = (p) => p.getByText(/^¿Te los mando los jueves a las 7/);
const si = (p) => p.getByRole("button", { name: "Sí", exact: true });
const guardado = (p) => p.evaluate(() => window.__guardado ?? []);
const PALANCA = ["palancas", { mi_fin_de_semana: true, ciudad: "san-luis-potosi" }];

test("la pregunta va al pie del bloque, solo en la portada; con «Sí» enciende la palanca, se va y no vuelve; «Deshacer» la repone", async (t) => {
  const p = await abrir(t, "?cuenta=1&pregunta=recibe");
  await pregunta(p).waitFor();
  assert.ok(await pregunta(p).evaluate((x) => x.getBoundingClientRect().top >= [...document.querySelectorAll("section")].find((s) => s.innerText.startsWith("Tu fin de semana")).getBoundingClientRect().bottom - 1));
  await tocar(p, verTodo(p));
  await puesto(p, "Fin de semana").waitFor();
  assert.equal(await pregunta(p).count(), 0, "con filtros no pregunta");
  await tocar(p, puesto(p, "Fin de semana"));
  await tocar(p, si(p));
  await toast(p, "Te llegan los jueves a las 7 pm").waitFor();
  assert.equal(await pregunta(p).count(), 0);
  assert.deepEqual(await guardado(p), [PALANCA], "ya recibe avisos: ni permiso ni alta");
  await tocar(p, toast(p, "Te llegan").getByRole("button", { name: "Deshacer" }));
  await pregunta(p).waitFor();
  assert.deepEqual((await guardado(p)).slice(1), [["palancas", { mi_fin_de_semana: false }]]);
  await tocar(p, si(p));
  await pregunta(p).waitFor({ state: "detached" });
  await p.reload();
  await planes(p);
  assert.equal(await pregunta(p).count(), 0, "ya contestó");
});

test("la ✕ es «No, gracias»: se guarda y no vuelve", async (t) => {
  const p = await abrir(t, "?cuenta=1&pregunta=recibe");
  await tocar(p, p.getByRole("button", { name: "No, gracias" }));
  await pregunta(p).waitFor({ state: "detached" });
  assert.deepEqual(await guardado(p), [["palancas", { mi_fin_de_semana: false }]]);
  await p.reload();
  await planes(p);
  assert.equal(await pregunta(p).count(), 0);
});

test("sin contestar sigue ahí ese fin de semana y no vuelve al siguiente", async (t) => {
  const p = await abrir(t, "?cuenta=1&pregunta=recibe");
  await pregunta(p).waitFor();
  await p.reload();
  await pregunta(p).waitFor();
  await p.goto(`${origin}/?cuenta=1&pregunta=recibe&semana=2026-12-18`);
  await planes(p);
  assert.equal(await pregunta(p).count(), 0);
});

test("sin un teléfono dado de alta, «Sí» lo da de alta en el mismo toque, y «Deshacer» lo deja sin avisos", async (t) => {
  const p = await abrir(t, "?cuenta=1&pregunta=alta");
  await tocar(p, si(p));
  await toast(p, "Te llegan los jueves a las 7 pm").waitFor();
  assert.deepEqual((await guardado(p)).map(([que]) => que), ["telefono", "palancas"]);
  await tocar(p, toast(p, "Te llegan").getByRole("button", { name: "Deshacer" }));
  await p.waitForFunction(() => window.__guardado.length === 4);
  assert.deepEqual((await guardado(p)).slice(2), [["palancas", { mi_fin_de_semana: false }], ["avisos", { push: false }]]);
});

test("si no se pudo, la pregunta sigue ahí y el aviso ofrece Reintentar; nunca dice que llegan", async (t) => {
  const p = await abrir(t, "?cuenta=1&pregunta=alta");
  await pregunta(p).waitFor();
  await p.evaluate(() => (window.__permiso = "fallo"));
  await tocar(p, si(p));
  const fallo = p.getByRole("alert");
  await fallo.getByText("No pudimos darte de alta en este teléfono").waitFor();
  assert.equal(await pregunta(p).count(), 1);
  assert.deepEqual(await guardado(p), [], "sin alta no se enciende nada");
  await p.evaluate(() => {
    window.__permiso = undefined;
    window.__falla = "palancas";
  });
  await tocar(p, fallo.getByRole("button", { name: "Reintentar" }));
  await fallo.getByText("No se pudo guardar").waitFor();
  assert.equal(await pregunta(p).count(), 1);
  await p.evaluate(() => (window.__falla = undefined));
  await tocar(p, fallo.getByRole("button", { name: "Reintentar" }));
  await toast(p, "Te llegan los jueves a las 7 pm").waitFor();
});

test("si niega el permiso, la palanca queda puesta y el aviso dice dónde se activan", async (t) => {
  const p = await abrir(t, "?cuenta=1&pregunta=alta");
  await pregunta(p).waitFor();
  await p.evaluate(() => (window.__permiso = "bloqueado"));
  await tocar(p, si(p));
  await toast(p, "Quedaron bloqueados. Se activan en Chrome").waitFor();
  assert.deepEqual(await guardado(p), [PALANCA]);
  assert.equal(await pregunta(p).count(), 0);
});

test("en un iPhone sin instalar, «Sí» enseña los pasos; al cerrarlos dice lo que falta y dónde", async (t) => {
  const p = await abrir(t, "?cuenta=1&pregunta=alta&telefono=instalar-primero");
  await tocar(p, si(p));
  const pasos = p.getByRole("dialog", { name: /^Instala / });
  await tocar(p, pasos.getByRole("button", { name: "Cerrar" }));
  await toast(p, "Falta un paso: instálala y, al abrirla, toca Activar en Novedades").waitFor();
  assert.deepEqual(await guardado(p), [["avisos", { push: true }], PALANCA]);
  assert.equal(await pregunta(p).count(), 0);
});

test("donde no pueden llegar avisos no se pregunta, salvo que ya reciba en otro teléfono", async (t) => {
  for (const telefono of ["no-soportado", "bloqueado", "otra-app"]) {
    const p = await abrir(t, `?cuenta=1&pregunta=alta&telefono=${telefono}`);
    await planes(p);
    assert.equal(await pregunta(p).count(), 0, telefono);
  }
  const p = await abrir(t, "?cuenta=1&pregunta=recibe&telefono=no-soportado");
  await pregunta(p).waitFor();
});
