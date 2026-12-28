/**
 * Prueba de componente de Inicio por tiempo (OL-521, prototipo firmado «Inicio que responde»): `Inicio` real, con su `Cabecera`, la portada y sus
 * estilos, el reloj fijo el lunes 7 de diciembre de 2026 a las 12:00 en la ciudad. Cubre el orden de la portada (Hoy, Exposiciones, Recién
 * anunciado, el día siguiente abierto, el resto plegado y, al final, el banner para compartir: OL-542), que no queda ningún carril viejo, las tarjetas de Hoy sin ningún botón encima del cartel (OL-525),
 * también con sesión y un evento de hoy ya marcado «Voy», las notas de las exposiciones y «Siguen abiertas», el festival que se abre en su sitio, «Ver N más», un día plegado con su resumen, «Ver más
 * días», Cuándo filtrando la misma pantalla y la ciudad sin eventos (OL-454). Todos los toques, de verdad: clic por coordenadas en el centro del control.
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
const AHORA = "2026-12-07T18:00:00Z"; // lunes, 12:00 en la ciudad (seis horas detrás de UTC)
const ZONA = "America/Mexico_City";
const hora = (dia, h) => new Date(`${dia}T${h}:00-06:00`).toISOString();
const ayer = "2026-12-06T18:00:00Z";
const evento = (id, titulo, inicio, cambios = {}) => ({ id, slug: id, titulo, inicio, fin: null, imagen: null, precio: null, lugar_id: null, sitio_texto: "Foro", sitio_reservado: false, zona: ZONA, lugar: null, creado_en: "2026-11-01T10:00:00Z", van: 0, ...cambios });
const expo = (id, titulo, desde, hasta, cambios = {}) => evento(id, titulo, hora(desde, "00:00"), { clase: "exposicion", fin: hora(hasta, "23:59"), ...cambios });
const EVENTOS = [
  // Hoy: tres eventos (un carril de tarjetas, sin botón encima del cartel: OL-525).
  evento("h1", "Concierto de hoy", hora("2026-12-07", "19:00")),
  evento("h2", "Cine de hoy", hora("2026-12-07", "20:00")),
  evento("h3", "Lectura de hoy", hora("2026-12-07", "21:00")),
  // Exposiciones: cierra el miércoles; abrió el viernes; dos que siguen abiertas.
  expo("cierra", "Ecos de papel", "2026-11-01", "2026-12-09"),
  expo("nueva", "Grabado potosino", "2026-12-04", "2026-12-31"),
  expo("sigue1", "Fotovisión", "2026-09-01", "2027-01-10"),
  expo("sigue2", "Barro y fuego", "2026-09-01", "2027-02-10"),
  // Mañana: un festival con tres actos y seis eventos sueltos (siete piezas: se ven 4 y «Ver 3 más»).
  evento("fest", "Festival de invierno", hora("2026-12-08", "17:00"), { clase: "festival", fin: hora("2026-12-13", "22:00"), programa: { registrados: 3 } }),
  evento("a1", "Acto uno", hora("2026-12-08", "17:00"), { evento_padre_id: "fest" }),
  evento("a2", "Acto dos", hora("2026-12-08", "18:00"), { evento_padre_id: "fest" }),
  evento("a3", "Acto tres", hora("2026-12-08", "19:00"), { evento_padre_id: "fest" }),
  ...[1, 2, 3, 4, 5, 6].map((n) => evento(`m${n}`, `Mañana ${n}`, hora("2026-12-08", `${17 + n}:30`))),
  // El miércoles, dos eventos (plegado).
  evento("x1", "Miércoles uno", hora("2026-12-09", "16:00")),
  evento("x2", "Miércoles dos", hora("2026-12-09", "20:00")),
  // Lejos de la semana: recién anunciados (publicados ayer) y uno viejo el 20.
  evento("r1", "Recién uno", hora("2026-12-18", "19:00"), { creado_en: ayer }),
  evento("r2", "Recién dos", hora("2026-12-19", "19:00"), { creado_en: ayer }),
  evento("lejos", "El del domingo 20", hora("2026-12-20", "19:00")),
];
// OL-543 (founder, 2026-12-22: «“···” en sus renglones»): un taller que ya empezó (sábado 5, miércoles 9 y jueves 10) y otro que empieza el jueves
// 10 y sigue el viernes 11. `solo-taller`: una ciudad sin exposiciones.
const sesion = (dia) => ({ inicio: hora(dia, "17:00"), fin: hora(dia, "19:00") });
const taller = (id, titulo, dias) => evento(id, titulo, hora(dias[0], "17:00"), { clase: "taller", fin: hora(dias.at(-1), "19:00"), sesiones: dias.map(sesion) });
const TALLERES = [taller("t1", "Taller de grabado", ["2026-12-05", "2026-12-09", "2026-12-10"]), taller("t2", "Taller de barro", ["2026-12-10", "2026-12-11"])];
const EVENTOS_CON_TALLER = [...EVENTOS, ...TALLERES];
// Una exposición que abre el jueves 10: el bloque la enseña (abre esta semana), pero todavía no se puede haber ido.
const EVENTOS_EXPO_POR_ABRIR = [...EVENTOS, expo("abre", "Luz de enero", "2026-12-10", "2027-01-31")];
const EVENTOS_SOLO_TALLER = [...EVENTOS.filter((e) => e.clase !== "exposicion"), ...TALLERES];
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
  // `responderEvento` (OL-543) anota cada llamada en `window.__respondido` y, con `?falla=1`, dice que no se pudo guardar.
  "@/app/eventos/acciones": `export async function cambiarAsistencia(){return true}
    export async function responderEvento(id, valor, opciones){(window.__respondido ??= []).push([id, valor, opciones]);return !new URLSearchParams(location.search).has('falla')}`,
  "./ConsentimientoAvisos": "export default function Consentimiento(){return null}",
  // La pregunta al pie de «Tu fin de semana», con sus acciones: ese bloque se prueba en `TuFinDeSemana.componentes.test.mjs`.
  "./inicio/PreguntaJueves": "export default function Pregunta(){return null}",
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "inicio-portada-"));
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
      import React from 'react';import {createRoot} from 'react-dom/client';
      import Inicio from './src/components/Inicio';import './src/app/globals.css';
      const q = new URLSearchParams(location.search);
      const vacia = q.get('modo') === 'vacia';
      // Con cuenta (OL-543): le interesa «Fotovisión»; con \`contestado\`, ya dijo «Ya fui» a «Ecos de papel».
      const sesion = q.get('modo') === 'sesion';
      const ciudad = { slug: 'san-luis-potosi', nombre: 'San Luis Potosí', centro: { lng: -100.97, lat: 22.14 }, centroConocido: true, zoom: 13, lugares: 9, eventos: 4, zona: '${ZONA}' };
      const agenda = Promise.resolve({ eventos: vacia ? [] : q.get('modo') === 'expos-lejanas' ? ${JSON.stringify(EVENTOS_EXPOS_LEJANAS)} : q.get('modo') === 'taller' ? ${JSON.stringify(EVENTOS_CON_TALLER)} : q.get('modo') === 'solo-taller' ? ${JSON.stringify(EVENTOS_SOLO_TALLER)} : q.get('modo') === 'expo-por-abrir' ? ${JSON.stringify(EVENTOS_EXPO_POR_ABRIR)} : ${JSON.stringify(EVENTOS)}, seguidos: null, eventosSeguidos: [], artistasSeguidos: null, asistencias: q.get('modo') === 'voy' ? { h1: 'voy' } : sesion ? { sigue1: 'me_interesa' } : null, respuestas: sesion ? (q.get('contestado') ? { cierra: 'fui' } : {}) : null, destacados: [] });
      createRoot(document.getElementById('root')).render(<Inicio agenda={agenda} ciudad={ciudad} ciudades={[ciudad]} hoy="2026-12-07" zona={ciudad.zona} conSesion={sesion} avisos={sesion ? { cuenta: 'cuenta-de-prueba', preguntado: true, correo: '', llavePush: '' } : null} finde={null} />);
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

async function abrir(t, consulta = "") {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  t.after(() => c.close());
  const p = await c.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  t.after(() => assert.deepEqual(errores, []));
  p.setDefaultTimeout(5000);
  await p.clock.install({ time: new Date(AHORA) });
  await p.goto(`${origin}/${consulta}`);
  return p;
}
/** Un toque de verdad: el ratón en el centro del control, tras traerlo a la vista. */
async function tocar(p, l) {
  await l.scrollIntoViewIfNeeded();
  const c = await l.boundingBox();
  await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
}
// OL-542: la misma agenda sin las dos exposiciones que cumplen la regla (la que cierra el miércoles y la nueva) y con tres más que siguen abiertas:
// cinco exposiciones, ninguna en sus últimos días ni nueva.
const EVENTOS_EXPOS_LEJANAS = [
  ...EVENTOS.filter((e) => e.id !== "cierra" && e.id !== "nueva"),
  expo("sigue3", "Tinta y sal", "2026-09-01", "2026-12-20"),
  expo("sigue4", "Jardín de vidrio", "2026-09-01", "2027-03-15"),
  expo("sigue5", "Mapas del cerro", "2026-09-01", "2027-01-05"),
];

const titulos = (p) => p.locator("main h2, h2").evaluateAll((hs) => [...new Set(hs.map((h) => h.firstChild?.textContent?.trim() ?? ""))].filter(Boolean));

test("el orden de la portada y ningún carril viejo", async (t) => {
  const p = await abrir(t);
  await p.getByRole("heading", { name: /^Recién anunciado/ }).waitFor();
  const orden = await titulos(p);
  const pos = (x) => orden.indexOf(x);
  for (const x of ["Hoy", "Exposiciones", "Siguen abiertas", "Recién anunciado", "Mañana", "mié 9 de dic"]) assert.ok(pos(x) >= 0, `falta «${x}»: ${orden.join(" | ")}`);
  assert.ok(pos("Hoy") < pos("Exposiciones") && pos("Exposiciones") < pos("Siguen abiertas") && pos("Siguen abiertas") < pos("Recién anunciado") && pos("Recién anunciado") < pos("Mañana") && pos("Mañana") < pos("mié 9 de dic"), orden.join(" | "));
  for (const viejo of ["Ahora", "Destacados", "Tus planes", "Esta semana", "Festivales y expos", "Más adelante", "Lugares de la semana", "Artistas destacadxs", "Artistas de la semana", "Para visitar"]) assert.equal(pos(viejo), -1, `«${viejo}» ya no está en Inicio`);
  // El banner para compartir, al final de la portada: después de todos los bloques y de «Ver más días» (OL-542; founder, 2026-12-22: «Hay que bajar
  // ese banner hasta abajo, se ve como spam»; antes iba tras Hoy, OL-387). Con eventos, sin el llamado a publicar.
  const banner = p.getByRole("region", { name: "Comparte la app" });
  await banner.waitFor();
  const antesDelBanner = await banner.evaluate((b) => {
    const va = (x) => !!x && !!(x.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const titulos = [...document.querySelectorAll("h2")].filter((h) => !b.contains(h));
    const verMas = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Ver más días");
    return { titulos: titulos.length > 0 && titulos.every(va), verMas: va(verMas) };
  });
  assert.deepEqual(antesDelBanner, { titulos: true, verMas: true }, "el banner va después de todos los títulos y de «Ver más días»");
  assert.equal(await p.getByRole("heading", { name: /^¿Sabes de algo/ }).count(), 0);
  // Lo que está lejos de la semana espera tras «Ver más días».
  assert.equal(await p.getByText("El del domingo 20", { exact: true }).count(), 0);
});

// OL-542 (founder, 2026-12-22: «para las exposiciones no tiene sentido que aparezca plegado, debemos mostrar aun que sea un poco de contenido»):
// «Mínimo fijo de tres»): si ninguna cumple la regla, el bloque enseña las tres que cierran antes, con su «Hasta el …» y sin nota, y pliega el resto.
test("Exposiciones: si ninguna está en sus últimos días ni es nueva, se ven las tres que cierran antes (OL-542)", async (t) => {
  const p = await abrir(t, "?modo=expos-lejanas");
  const bloque = p.locator("section", { has: p.getByRole("heading", { name: /^Exposiciones/ }) });
  await bloque.waitFor();
  assert.match(await bloque.getByRole("heading").innerText(), /^Exposiciones\s*·\s*5$/);
  const texto = await bloque.innerText();
  assert.match(texto, /Tinta y sal[\s\S]*Mapas del cerro[\s\S]*Fotovisión/, "las tres que cierran antes, en ese orden");
  assert.match(texto, /Tinta y sal[\s\S]*Hasta el dom 20 de dic/);
  assert.doesNotMatch(texto, /Últimos días|Nueva|Barro y fuego|Jardín de vidrio/);
  assert.equal(await bloque.getByRole("link").count(), 3);
  const siguen = p.locator("details", { has: p.getByRole("heading", { name: "Siguen abiertas" }) });
  assert.equal(await siguen.locator("summary small").innerText(), "2 exposiciones");
  assert.equal(await siguen.getAttribute("open"), null);
});

// OL-525 (founder, 2026-12-07: «Quita el botón de vas […] de la ficha de los elementos listados en hoy. No se entiende y tapa el espacio del
// cartel»): cada tarjeta de Hoy es un solo enlace a su ficha, con el cartel limpio; ningún botón dentro de la tarjeta ni encima de ella. Falla si
// vuelve a aparecer uno, con o sin sesión y con un evento de hoy ya marcado «Voy» (ahí la tarjeta lo dice en su enlace, «Vas»).
for (const [nombre, consulta] of [["sin sesión", ""], ["con un evento de hoy ya marcado «Voy»", "?modo=voy"]]) {
  test(`Hoy: un carril de tarjetas, cada una un solo enlace y ningún botón sobre el cartel (${nombre})`, async (t) => {
    const p = await abrir(t, consulta);
    const hoy = p.locator("section", { has: p.getByRole("heading", { name: "Hoy", exact: true }) });
    await hoy.waitFor();
    const tarjetas = await hoy.locator("li").evaluateAll((ls) =>
      ls.map((l) => {
        const a = l.querySelector("a").getBoundingClientRect();
        // Lo que se toca en la esquina de arriba a la izquierda del cartel (donde estaba «Voy») es la tarjeta misma (solo en las que se ven).
        const arriba = a.left + 30 < innerWidth ? document.elementFromPoint(a.left + 30, a.top + 30) : undefined;
        return { hijos: l.children.length, enlaces: l.querySelectorAll("a").length, botones: l.querySelectorAll("button, [role=button]").length, esquinaEsTarjeta: arriba === undefined ? null : !!arriba?.closest("a") && l.contains(arriba) };
      }),
    );
    assert.equal(tarjetas.length, 3);
    assert.ok(tarjetas.every((x) => x.hijos === 1 && x.enlaces === 1 && x.botones === 0 && x.esquinaEsTarjeta !== false) && tarjetas.filter((x) => x.esquinaEsTarjeta).length >= 2, JSON.stringify(tarjetas));
    assert.equal(await hoy.getByRole("button").count(), 0, "ningún botón en el bloque Hoy");
    if (consulta) assert.ok(await hoy.getByRole("link", { name: /Concierto de hoy/ }).filter({ hasText: "" }).evaluate((a) => /Vas/.test(a.getAttribute("aria-label"))), "la tarjeta marcada lo dice en su enlace");
  });
}

test("Exposiciones: las notas a la vista y «Siguen abiertas» se abre con un toque", async (t) => {
  const p = await abrir(t);
  const bloque = p.locator("section", { has: p.getByRole("heading", { name: /^Exposiciones/ }) });
  await bloque.waitFor();
  assert.match(await bloque.getByRole("heading").innerText(), /^Exposiciones\s*·\s*4$/, "el bloque cuenta todas las vigentes");
  const texto = await bloque.innerText();
  assert.match(texto, /Ecos de papel[\s\S]*Últimos días ·\s+hasta el mié 9 de dic/);
  assert.match(texto, /Grabado potosino[\s\S]*Nueva ·\s+hasta el jue 31 de dic/);
  // Mínimo fijo de tres (OL-542; founder, 2026-12-22): cumplen dos, así que sube la que cierra antes de las que siguen abiertas, sin nota y al final
  // (cierra después que las otras dos); la cuarta queda plegada.
  assert.match(texto, /Ecos de papel[\s\S]*Grabado potosino[\s\S]*Fotovisión[\s\S]*Hasta el dom 10 de ene de 2027/);
  assert.equal(await bloque.getByRole("link").count(), 3);
  assert.doesNotMatch(texto, /Barro y fuego/);
  const siguen = p.locator("details", { has: p.getByRole("heading", { name: "Siguen abiertas" }) });
  assert.equal(await siguen.locator("summary small").innerText(), "1 exposición");
  assert.equal(await siguen.getAttribute("open"), null);
  await tocar(p, siguen.locator("summary"));
  await siguen.getByText("Barro y fuego", { exact: true }).waitFor();
  assert.notEqual(await siguen.getAttribute("open"), null);
});

// OL-543 (founder, 2026-12-07: «las galerías activas […] siempre aparecen ahí, aunque no tenga interés o aunque ya las haya visitado. No puedo
// declarar que ya las visité o quitarlas de ahí»; 2026-12-22: «retoma el pedido de hacer que el usuario diga "Ya fui" a una exposición o taller»).
// Prototipo firmado «Inicio que responde» (bitácora 554), regla 4: «···» en cada exposición, a la vista y plegada.
const bloqueExpos = (p) => p.locator("section", { has: p.getByRole("heading", { name: /^Exposiciones/ }) });
// El pie va bajo el bloque y bajo «Siguen abiertas», fuera de la sección del título: se busca en la pantalla.
const pie = (p) => p.locator("p", { has: p.getByRole("button", { name: "Ver lo que ya no sale en tu Inicio" }) });
const textoPie = async (p) => ((await pie(p).count()) ? (await pie(p).innerText()).replace(/\s+/g, " ").trim() : null);
const mas = (p, titulo) => p.getByRole("button", { name: `Más acciones — ${titulo}`, exact: true });
/** Abre el «···» de una exposición y toca una de sus dos respuestas. */
async function contestar(p, titulo, respuesta) {
  await tocar(p, mas(p, titulo));
  const hoja = p.getByRole("dialog", { name: "Más acciones" });
  await hoja.waitFor();
  await tocar(p, hoja.getByRole("button", { name: new RegExp(`^${respuesta}`) }));
  await hoja.waitFor({ state: "detached" });
}

test("Exposiciones: cada renglón lleva «···», a la vista y dentro de «Siguen abiertas», de 44 y sin tapar el enlace", async (t) => {
  const p = await abrir(t);
  const bloque = bloqueExpos(p);
  await bloque.waitFor();
  const todos = p.getByRole("button", { name: /^Más acciones — / });
  assert.equal(await todos.count(), 3, "uno por exposición a la vista");
  await tocar(p, p.locator("details", { has: p.getByRole("heading", { name: "Siguen abiertas" }) }).locator("summary"));
  await mas(p, "Barro y fuego").waitFor();
  const medidas = await todos.evaluateAll((bs) =>
    bs.map((b) => {
      b.scrollIntoView({ block: "center" });
      const c = b.getBoundingClientRect();
      const enlace = b.closest("li").querySelector("a").getBoundingClientRect();
      // El botón es hermano del enlace, nunca va dentro ni encima, y lo que se toca en su centro es él.
      return { ancho: c.width, alto: c.height, dentroDeEnlace: !!b.closest("a"), encima: b.contains(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)), cabe: c.right <= innerWidth, pisaEnlace: enlace.right > c.left + 0.5 };
    }),
  );
  assert.equal(medidas.length, 4);
  for (const m of medidas) assert.ok(m.ancho >= 44 && m.alto >= 44 && !m.dentroDeEnlace && m.encima && m.cabe && !m.pisaEnlace, JSON.stringify(m));
  // Sin talleres, ni Hoy ni los días llevan «···» (cuatro exposiciones, cuatro botones en toda la pantalla).
  assert.deepEqual(await todos.evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label").replace("Más acciones — ", ""))), ["Ecos de papel", "Grabado potosino", "Fotovisión", "Barro y fuego"]);
});

test("«···» abre una hoja con el título y dos respuestas; «Ya fui» la saca de Inicio, baja el contador, sube otra y «Deshacer» la devuelve", async (t) => {
  const p = await abrir(t);
  const bloque = bloqueExpos(p);
  await bloque.waitFor();
  await tocar(p, mas(p, "Ecos de papel"));
  const hoja = p.getByRole("dialog", { name: "Más acciones" });
  await hoja.waitFor();
  assert.equal(await hoja.getByRole("heading").innerText(), "Ecos de papel");
  const filas = await hoja.locator("li button").evaluateAll((bs) => bs.map((b) => ({ texto: b.innerText.replace(/\s+/g, " ").trim(), alto: b.getBoundingClientRect().height })));
  assert.deepEqual(filas.map((f) => f.texto), ["Ya fui Sale de tu Inicio y queda en tu historial.", "No me interesa Sale de tu Inicio. Sigue en Buscar y en el mapa."]);
  assert.ok(filas.every((f) => f.alto >= 44), JSON.stringify(filas));
  await tocar(p, hoja.getByRole("button", { name: /^Ya fui/ }));
  await hoja.waitFor({ state: "detached" });
  // Sale del bloque, el contador baja y la que estaba plegada sube: siguen tres a la vista y ya no hay «Siguen abiertas».
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*3$/ }).waitFor();
  assert.equal(await bloque.getByText("Ecos de papel", { exact: true }).count(), 0);
  assert.equal(await bloque.getByRole("link").count(), 3);
  assert.match(await bloque.innerText(), /Grabado potosino[\s\S]*Fotovisión[\s\S]*Barro y fuego/);
  assert.equal(await p.getByRole("heading", { name: "Siguen abiertas" }).count(), 0);
  // El aviso, por el canal único de Inicio, con «Deshacer»; y el pie bajo el bloque.
  const aviso = p.getByRole("status").filter({ hasText: "Ya fuiste a «Ecos de papel»" });
  await aviso.waitFor();
  assert.equal(await textoPie(p), "Ya fuiste a 1 · Ver");
  // El pie va justo bajo el bloque, antes de «Recién anunciado».
  assert.ok(await pie(p).evaluate((x) => !!(x.compareDocumentPosition([...document.querySelectorAll("h2")].find((h) => h.textContent.startsWith("Recién anunciado"))) & Node.DOCUMENT_POSITION_FOLLOWING)));
  await tocar(p, aviso.getByRole("button", { name: "Deshacer" }));
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*4$/ }).waitFor();
  assert.match(await bloque.innerText(), /Ecos de papel[\s\S]*Últimos días/);
  assert.equal(await textoPie(p), null);
  assert.equal(await p.getByRole("heading", { name: "Siguen abiertas" }).count(), 1);
});

test("sin cuenta, lo contestado se queda en el teléfono: «No me interesa» sigue quitado al volver a abrir Inicio", async (t) => {
  const p = await abrir(t);
  await bloqueExpos(p).waitFor();
  await contestar(p, "Grabado potosino", "No me interesa");
  await p.getByRole("status").filter({ hasText: "Quitaste «Grabado potosino» de tu Inicio" }).waitFor();
  assert.equal(await p.evaluate(() => window.__respondido), undefined, "sin cuenta nada va al servidor");
  await p.reload();
  const bloque = bloqueExpos(p);
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*3$/ }).waitFor();
  assert.equal(await bloque.getByText("Grabado potosino", { exact: true }).count(), 0);
  assert.equal(await textoPie(p), "Quitaste 1 · Ver");
});

test("el pie cuenta lo contestado y «Ver» abre la lista, con «Deshacer» en cada renglón", async (t) => {
  const p = await abrir(t);
  const bloque = bloqueExpos(p);
  await bloque.waitFor();
  await contestar(p, "Ecos de papel", "Ya fui");
  await contestar(p, "Grabado potosino", "No me interesa");
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*2$/ }).waitFor();
  await p.locator("p", { hasText: "Ya fuiste a 1 · quitaste 1 · Ver" }).waitFor();
  const ver = pie(p).getByRole("button", { name: "Ver lo que ya no sale en tu Inicio" });
  // El toque de «Ver» llega a 44 de alto aunque la línea sea chica: 20 px arriba y abajo de su centro sigue siendo él.
  // (Al centro de la pantalla: abajo, el aviso de la respuesta recién dada flota encima unos segundos.)
  const toque = await ver.evaluate((b) => {
    b.scrollIntoView({ block: "center" });
    const c = b.getBoundingClientRect();
    const x = c.left + c.width / 2;
    const y = c.top + c.height / 2;
    return [-20, 0, 20].map((d) => b === document.elementFromPoint(x, y + d));
  });
  assert.deepEqual(toque, [true, true, true]);
  await tocar(p, ver);
  const lista = p.getByRole("dialog", { name: "Ya no salen en tu Inicio" });
  await lista.waitFor();
  assert.deepEqual(await lista.locator("ul > li").evaluateAll((ls) => ls.map((l) => [l.querySelector("b").innerText, l.querySelector("small").innerText])), [["Ecos de papel", "Ya fuiste"], ["Grabado potosino", "No te interesa"]]);
  const deshacer = lista.getByRole("button", { name: "Deshacer — Ecos de papel" });
  assert.ok((await deshacer.boundingBox()).height >= 44);
  await tocar(p, deshacer);
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*3$/ }).waitFor();
  assert.equal(await lista.locator("ul > li").count(), 1);
  assert.equal(await bloque.getByText("Ecos de papel", { exact: true }).count(), 1);
  assert.equal(await textoPie(p), "Quitaste 1 · Ver");
  // Al deshacer la última, la hoja se va con el pie.
  await tocar(p, lista.getByRole("button", { name: "Deshacer — Grabado potosino" }));
  await lista.waitFor({ state: "detached" });
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*4$/ }).waitFor();
  assert.equal(await textoPie(p), null);
  // Y no se reabre sola con la siguiente respuesta.
  await contestar(p, "Fotovisión", "Ya fui");
  await p.locator("p", { hasText: "Ya fuiste a 1 · Ver" }).waitFor();
  assert.equal(await p.getByRole("dialog").count(), 0);
});

test("contestadas todas, el bloque se queda con su pie para poder deshacer", async (t) => {
  const p = await abrir(t);
  const bloque = bloqueExpos(p);
  await bloque.waitFor();
  for (const titulo of ["Ecos de papel", "Grabado potosino", "Fotovisión", "Barro y fuego"]) await contestar(p, titulo, "No me interesa");
  await p.locator("p", { hasText: "Quitaste 4 · Ver" }).waitFor();
  assert.equal(await bloque.getByRole("link").count(), 0);
  assert.equal(await p.getByRole("heading", { name: "Siguen abiertas" }).count(), 0);
});

test("con cuenta: se guarda en el servidor, lo que ya contestó llega quitado y «Deshacer» repone su «Me interesa»", async (t) => {
  const p = await abrir(t, "?modo=sesion&contestado=1");
  const bloque = bloqueExpos(p);
  // «Ecos de papel» ya venía contestada del servidor: no sale y el pie la cuenta.
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*3$/ }).waitFor();
  assert.equal(await bloque.getByText("Ecos de papel", { exact: true }).count(), 0);
  assert.equal(await textoPie(p), "Ya fuiste a 1 · Ver");
  // «Fotovisión» le interesaba: al contestar, el servidor quita ese interés; al deshacer, se pide reponerlo.
  await contestar(p, "Fotovisión", "Ya fui");
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*2$/ }).waitFor();
  const aviso = p.getByRole("status").filter({ hasText: "Ya fuiste a «Fotovisión»" });
  await tocar(p, aviso.getByRole("button", { name: "Deshacer" }));
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*3$/ }).waitFor();
  await contestar(p, "Grabado potosino", "No me interesa");
  await p.locator("p", { hasText: "Ya fuiste a 1 · quitaste 1 · Ver" }).waitFor();
  assert.deepEqual(await p.evaluate(() => window.__respondido), [
    ["sigue1", "fui", { diferir: true, reponerInteres: false }],
    ["sigue1", null, { diferir: true, reponerInteres: true }],
    ["nueva", "no_me_interesa", { diferir: true, reponerInteres: false }],
  ]);
  assert.equal(await p.evaluate(() => localStorage.getItem("somosnosotros:respuestas-evento")), null, "con cuenta no se guarda en el teléfono");
});

test("con cuenta, si no se pudo guardar: la exposición vuelve y el aviso ofrece Reintentar", async (t) => {
  const p = await abrir(t, "?modo=sesion&falla=1");
  const bloque = bloqueExpos(p);
  await bloque.waitFor();
  await contestar(p, "Ecos de papel", "Ya fui");
  const fallo = p.getByRole("alert").filter({ hasText: "No se pudo guardar «Ecos de papel»" });
  await fallo.waitFor();
  await bloque.getByRole("heading", { name: /^Exposiciones\s*·\s*4$/ }).waitFor();
  assert.equal(await bloque.getByText("Ecos de papel", { exact: true }).count(), 1);
  assert.equal(await textoPie(p), null);
  await tocar(p, fallo.getByRole("button", { name: "Reintentar" }));
  await p.waitForFunction(() => window.__respondido?.length === 2);
  assert.deepEqual(await p.evaluate(() => window.__respondido.map((x) => x.slice(0, 2))), [["cierra", "fui"], ["cierra", "fui"]]);
});

// ---------- «···» en los renglones de un taller (OL-543; founder, 2026-12-22: «“···” en sus renglones») ----------
const diaPlegado = (p, titulo) => p.locator("details", { has: p.getByRole("heading", { name: titulo }) });
async function abrirDia(p, titulo) {
  const dia = diaPlegado(p, titulo);
  await dia.waitFor();
  await tocar(p, dia.locator("summary"));
  return dia;
}

test("un taller lleva «···» a la izquierda de su «Voy» en cada día; lo demás del día, no", async (t) => {
  const p = await abrir(t, "?modo=taller");
  const mie = await abrirDia(p, "mié 9 de dic");
  await mie.getByText("Taller de grabado", { exact: true }).waitFor();
  assert.equal(await mie.locator("summary small").innerText(), "3 eventos · 4:00–8:00 pm");
  const filas = await mie.locator("li").evaluateAll((ls) =>
    ls.map((li) => {
      li.scrollIntoView({ block: "center" });
      const caja = (x) => x.getBoundingClientRect();
      const enlace = li.querySelector("a");
      const botones = [...li.querySelectorAll(":scope > button")].map((b) => ({ nombre: b.getAttribute("aria-label"), izq: Math.round(caja(b).left), der: Math.round(caja(b).right), ancho: caja(b).width, alto: caja(b).height, suyo: b.contains(document.elementFromPoint(caja(b).left + caja(b).width / 2, caja(b).top + caja(b).height / 2)) }));
      return { titulo: li.querySelector("b").innerText, enlaceDer: Math.round(caja(enlace).right), tituloAncho: Math.round(caja(li.querySelector("b")).width), botones };
    }),
  );
  const [uno, taller, dos] = ["Miércoles uno", "Taller de grabado", "Miércoles dos"].map((x) => filas.find((f) => f.titulo === x));
  // El taller: «···» y «Voy», en ese orden, pegados, de 44 cada uno, hermanos del enlace y sin que el enlace los pise.
  assert.deepEqual(taller.botones.map((b) => b.nombre), ["Más acciones — Taller de grabado", "Voy — Taller de grabado"]);
  for (const b of taller.botones) assert.ok(b.ancho >= 44 && b.alto >= 44 && b.suyo, JSON.stringify(b));
  assert.equal(taller.botones[0].der, taller.botones[1].izq, "pegados: el título pierde solo el ancho de un botón");
  assert.ok(taller.enlaceDer <= taller.botones[0].izq, JSON.stringify(taller));
  // «Voy» no se mueve del borde: queda en la misma columna que en los otros renglones del día, que llevan solo «Voy».
  assert.deepEqual(uno.botones.map((b) => b.nombre), ["Voy — Miércoles uno"]);
  assert.deepEqual(dos.botones.map((b) => b.nombre), ["Voy — Miércoles dos"]);
  assert.equal(taller.botones[1].der, uno.botones[0].der);
  assert.equal(taller.botones[1].izq, uno.botones[0].izq);
  assert.ok(taller.tituloAncho >= 150, `al título le quedan ${taller.tituloAncho} px a 390`);
  // La sesión dice cuál es.
  assert.match(await mie.locator("li", { hasText: "Taller de grabado" }).innerText(), /Sesión 2 de 3/);
});

test("a un taller que ya empezó: «Ya fui» saca de Inicio todas las sesiones que le faltan, el pie lo cuenta y «Deshacer» las devuelve", async (t) => {
  const p = await abrir(t, "?modo=taller");
  const mie = await abrirDia(p, "mié 9 de dic");
  await tocar(p, mie.getByRole("button", { name: "Más acciones — Taller de grabado" }));
  const hoja = p.getByRole("dialog", { name: "Más acciones" });
  await hoja.waitFor();
  assert.equal(await hoja.getByRole("heading").innerText(), "Taller de grabado");
  assert.deepEqual(await hoja.locator("ul button b").allInnerTexts(), ["Ya fui", "No me interesa"]);
  await tocar(p, hoja.getByRole("button", { name: /^Ya fui/ }));
  await hoja.waitFor({ state: "detached" });
  // Se va del miércoles y del jueves (donde queda el otro taller); el resumen del día baja.
  await p.waitForFunction(() => !document.body.innerText.includes("Taller de grabado\n"));
  assert.equal(await p.getByRole("link", { name: /Taller de grabado/ }).count(), 0);
  assert.equal(await diaPlegado(p, "mié 9 de dic").locator("summary small").innerText(), "2 eventos · 4:00–8:00 pm");
  assert.equal(await diaPlegado(p, "jue 10 de dic").locator("summary small").innerText(), "1 evento · 5:00 pm");
  assert.equal(await textoPie(p), "Ya fuiste a 1 · Ver");
  assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem("somosnosotros:respuestas-evento"))).t1.r, "fui");
  // «Deshacer» en el aviso: vuelven sus dos sesiones.
  const aviso = p.getByRole("status").filter({ hasText: "Ya fuiste a «Taller de grabado»" });
  await tocar(p, aviso.getByRole("button", { name: "Deshacer" }));
  await diaPlegado(p, "mié 9 de dic").getByText("Taller de grabado", { exact: true }).waitFor();
  assert.equal(await diaPlegado(p, "jue 10 de dic").locator("summary small").innerText(), "2 eventos · 5:00 pm");
  assert.equal(await textoPie(p), null);
});

test("a un taller que no ha empezado solo se le puede decir «No me interesa»; con exposiciones, el pie y «Ver» lo cuentan junto a ellas", async (t) => {
  const p = await abrir(t, "?modo=taller");
  const jue = await abrirDia(p, "jue 10 de dic");
  await tocar(p, jue.getByRole("button", { name: "Más acciones — Taller de barro" }));
  const hoja = p.getByRole("dialog", { name: "Más acciones" });
  await hoja.waitFor();
  assert.deepEqual(await hoja.locator("ul button b").allInnerTexts(), ["No me interesa"]);
  await tocar(p, hoja.getByRole("button", { name: /^No me interesa/ }));
  await hoja.waitFor({ state: "detached" });
  await p.locator("p", { hasText: "Quitaste 1 · Ver" }).waitFor();
  // El viernes solo tenía ese taller: el día entero deja de salir.
  assert.equal(await diaPlegado(p, "vie 11 de dic").count(), 0);
  await contestar(p, "Ecos de papel", "Ya fui");
  await p.locator("p", { hasText: "Ya fuiste a 1 · quitaste 1 · Ver" }).waitFor();
  await tocar(p, pie(p).getByRole("button", { name: "Ver lo que ya no sale en tu Inicio" }));
  const lista = p.getByRole("dialog", { name: "Ya no salen en tu Inicio" });
  await lista.waitFor();
  assert.deepEqual(await lista.locator("ul > li").evaluateAll((ls) => ls.map((l) => [l.querySelector("b").innerText, l.querySelector("small").innerText])), [["Ecos de papel", "Ya fuiste"], ["Taller de barro", "No te interesa"]]);
  await tocar(p, lista.getByRole("button", { name: "Deshacer — Taller de barro" }));
  await diaPlegado(p, "vie 11 de dic").waitFor();
  assert.equal(await textoPie(p), "Ya fuiste a 1 · Ver");
});

test("a una exposición que todavía no abre solo se le puede decir «No me interesa»; a las abiertas, las dos", async (t) => {
  const p = await abrir(t, "?modo=expo-por-abrir");
  await bloqueExpos(p).waitFor();
  const boton = p.locator('button[aria-label="Más acciones — Luz de enero"]');
  assert.equal(await boton.count(), 1);
  // Si quedó plegada, se abre «Siguen abiertas» para tocarla.
  if (!(await boton.isVisible())) await tocar(p, p.locator("details", { has: boton }).locator("summary"));
  await boton.evaluate((b) => b.scrollIntoView({ block: "center" }));
  await tocar(p, boton);
  const hoja = p.getByRole("dialog", { name: "Más acciones" });
  await hoja.waitFor();
  assert.deepEqual(await hoja.locator("ul button b").allInnerTexts(), ["No me interesa"]);
  await tocar(p, hoja.getByRole("button", { name: "Cerrar" }));
  await hoja.waitFor({ state: "detached" });
  // De vuelta al centro: tras desplazar hasta la otra, esta puede quedar bajo la cabecera fija.
  await mas(p, "Ecos de papel").evaluate((b) => b.scrollIntoView({ block: "center" }));
  await tocar(p, mas(p, "Ecos de papel"));
  await hoja.waitFor();
  assert.deepEqual(await hoja.locator("ul button b").allInnerTexts(), ["Ya fui", "No me interesa"]);
});

test("sin exposiciones en la ciudad, el pie de lo contestado va solo y «Ver» deshace", async (t) => {
  const p = await abrir(t, "?modo=solo-taller");
  const mie = await abrirDia(p, "mié 9 de dic");
  assert.equal(await p.getByRole("heading", { name: /^Exposiciones/ }).count(), 0);
  assert.equal(await textoPie(p), null);
  await tocar(p, mie.getByRole("button", { name: "Más acciones — Taller de grabado" }));
  const hoja = p.getByRole("dialog", { name: "Más acciones" });
  await tocar(p, hoja.getByRole("button", { name: /^No me interesa/ }));
  await hoja.waitFor({ state: "detached" });
  await p.locator("p", { hasText: "Quitaste 1 · Ver" }).waitFor();
  assert.equal(await p.getByRole("heading", { name: /^Exposiciones/ }).count(), 0, "el pie no trae un bloque vacío");
  const ver = pie(p).getByRole("button", { name: "Ver lo que ya no sale en tu Inicio" });
  await ver.evaluate((b) => b.scrollIntoView({ block: "center" }));
  await tocar(p, ver);
  const lista = p.getByRole("dialog", { name: "Ya no salen en tu Inicio" });
  await tocar(p, lista.getByRole("button", { name: "Deshacer — Taller de grabado" }));
  await lista.waitFor({ state: "detached" });
  await diaPlegado(p, "mié 9 de dic").getByText("Taller de grabado", { exact: true }).waitFor();
  assert.equal(await textoPie(p), null);
});

test("Mañana abierto: el festival es un renglón que se abre en su sitio y «Ver 3 más» enseña el resto", async (t) => {
  const p = await abrir(t);
  const manana = p.locator("section", { has: p.getByRole("heading", { name: /^Mañana/ }) });
  await manana.waitFor();
  const cabeza = manana.getByRole("button", { name: /Festival de invierno/ });
  assert.match(await cabeza.innerText(), /3 actividades · 5:00–7:00 pm/);
  assert.equal(await cabeza.getAttribute("aria-expanded"), "false");
  assert.equal(await p.getByText("Acto dos", { exact: true }).count(), 0);
  await tocar(p, cabeza);
  await p.getByText("Acto dos", { exact: true }).waitFor();
  assert.equal(await cabeza.getAttribute("aria-expanded"), "true");
  // Siete piezas: se ven 4 (el festival y tres sueltos) y «Ver 3 más».
  assert.equal(await p.getByText("Mañana 6", { exact: true }).count(), 0);
  const mas = p.getByRole("button", { name: "Ver 3 más" });
  await tocar(p, mas);
  await p.getByText("Mañana 6", { exact: true }).waitFor();
  assert.equal(await p.getByRole("button", { name: "Ver 3 más" }).count(), 0);
});

test("un día plegado dice cuántos y de qué hora a qué hora, y se abre con un toque", async (t) => {
  const p = await abrir(t);
  const dia = p.locator("details", { has: p.getByRole("heading", { name: "mié 9 de dic" }) });
  await dia.waitFor();
  assert.equal(await dia.locator("summary small").innerText(), "2 eventos · 4:00–8:00 pm");
  await tocar(p, dia.locator("summary"));
  await dia.getByText("Miércoles dos", { exact: true }).waitFor();
});

test("«Ver más días» suma los siguientes días con eventos, plegados, y desaparece cuando no hay más", async (t) => {
  const p = await abrir(t);
  const boton = p.getByRole("button", { name: "Ver más días" });
  await boton.waitFor();
  const url = p.url();
  await tocar(p, boton);
  await p.locator("details", { has: p.getByRole("heading", { name: "dom 20 de dic" }) }).waitFor();
  assert.equal(await p.getByRole("button", { name: "Ver más días" }).count(), 0);
  assert.equal(p.url(), url, "no navega");
});

test("Cuándo filtra la misma pantalla: la lista de la agenda en vez de la portada", async (t) => {
  const p = await abrir(t, "?desde=2026-12-09");
  await p.getByText("Miércoles uno", { exact: true }).waitFor();
  assert.equal(await p.getByRole("heading", { name: "Hoy", exact: true }).count(), 0);
  assert.equal(await p.getByRole("button", { name: "Ver más días" }).count(), 0);
  assert.equal(await p.getByText("Concierto de hoy", { exact: true }).count(), 0);
});

test("una ciudad sin eventos: el llamado a publicar y nada más (OL-454)", async (t) => {
  const p = await abrir(t, "?modo=vacia");
  await p.getByRole("heading", { name: "¿Sabes de algo que pase en San Luis Potosí?", exact: true }).waitFor();
  assert.equal(await p.getByRole("region", { name: "Comparte la app" }).count(), 0);
  assert.equal(await p.getByRole("link", { name: "Publicar un evento", exact: true }).getAttribute("href"), "/nuevo/evento?ciudad=san-luis-potosi");
  assert.equal(await p.getByRole("button", { name: "Ver más días" }).count(), 0);
  assert.equal(await p.getByRole("heading", { name: /^Exposiciones/ }).count(), 0);
});
