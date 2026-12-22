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
  "@/app/eventos/acciones": "export async function cambiarAsistencia(){return true}",
  "./ConsentimientoAvisos": "export default function Consentimiento(){return null}",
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
      import Inicio from './src/components/Inicio';import {filtrosDeUrl} from './src/lib/agenda';import './src/app/globals.css';
      const q = new URLSearchParams(location.search);
      const vacia = q.get('modo') === 'vacia';
      const ciudad = { slug: 'san-luis-potosi', nombre: 'San Luis Potosí', centro: { lng: -100.97, lat: 22.14 }, centroConocido: true, zoom: 13, lugares: 9, eventos: 4, zona: '${ZONA}' };
      const agenda = Promise.resolve({ eventos: vacia ? [] : q.get('modo') === 'expos-lejanas' ? ${JSON.stringify(EVENTOS_EXPOS_LEJANAS)} : ${JSON.stringify(EVENTOS)}, seguidos: null, eventosSeguidos: [], artistasSeguidos: null, asistencias: q.get('modo') === 'voy' ? { h1: 'voy' } : null, destacados: [] });
      const filtros = filtrosDeUrl({ desde: q.get('desde') ?? undefined, hasta: q.get('hasta') ?? undefined });
      createRoot(document.getElementById('root')).render(<Inicio agenda={agenda} ciudad={ciudad} ciudades={[ciudad]} hoy="2026-12-07" zona={ciudad.zona} conSesion={false} avisos={null} filtrosIniciales={filtros} />);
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
  assert.match(texto, /Ecos de papel[\s\S]*Últimos días · hasta el mié 9 de dic/);
  assert.match(texto, /Grabado potosino[\s\S]*Nueva · hasta el jue 31 de dic/);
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
