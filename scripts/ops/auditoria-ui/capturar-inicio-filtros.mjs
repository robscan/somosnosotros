// Toques, altos y capturas del prototipo de OL-548 y OL-550 (bitácora 583). Todo se toca con el ratón en el centro de cada control, dentro del
// teléfono de la página; nunca con `element.click()`.
//
// 1. Hace lo mismo en «Hoy» y en la propuesta, comprueba que las dos terminan en la misma lista y lee el contador de la página. De ahí sale la
//    tabla de toques de las notas (`medidas.json`, que `inicio-filtros.mjs` lee al armar la página).
// 2. Captura los estados que se firman a 390 × 844 y a 320 × 568, a 2×, sin comprimir.
//
//   node scripts/ops/auditoria-ui/capturar-inicio-filtros.mjs <carpeta de salida, fuera del repo>
//   node scripts/ops/auditoria-ui/comprimir.mjs docs/rediseno/capturas-583 <carpeta>/*.png && cp <carpeta>/medidas.json docs/rediseno/capturas-583/
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../../../", import.meta.url));
const { chromium } = createRequire(path.join(RAIZ, "package.json"))("playwright-core");
if (!process.argv[2]) throw new Error("uso: capturar-inicio-filtros.mjs <carpeta de salida>");
const SALIDA = path.resolve(process.argv[2]);
fs.mkdirSync(SALIDA, { recursive: true });
const PAGINA = "file://" + path.join(RAIZ, "docs/rediseno/prototipos/inicio-filtros.html");
const navegador = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const errores = [];

/** La página abierta en escritorio, con los dos teléfonos, en el momento y con la persona que se pidan. */
async function abrir({ momento = "jueves", quien = "cuenta", ancho = 390, alto = 844 } = {}) {
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 1010 }, deviceScaleFactor: 2 });
  pagina.setDefaultTimeout(6000);
  pagina.on("pageerror", (e) => errores.push(String(e)));
  pagina.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  await pagina.goto(PAGINA);
  await pagina.addStyleTag({ content: `.telefono iframe { width: ${ancho}px !important; height: ${alto}px !important; border-radius: 0 !important; box-shadow: none !important; }` });
  const telefonos = {};
  for (const v of ["hoy", "propuesta"]) {
    telefonos[v] = await (await pagina.$("#" + v)).contentFrame();
    await telefonos[v].waitForFunction(() => document.querySelector("main h2"));
  }
  await pagina.selectOption("#momento", momento);
  await pagina.selectOption("#quien", quien);
  await pagina.waitForTimeout(400);
  const tocar = async (version, blanco) => {
    const control = blanco(telefonos[version]).first();
    await control.scrollIntoViewIfNeeded();
    const c = await control.boundingBox();
    await pagina.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
    await pagina.waitForTimeout(420);
  };
  const toques = async (version) => parseInt(await pagina.textContent(`#caja-${version} [data-toques]`), 10);
  const foto = async (version, nombre) => {
    await pagina.mouse.move(2, 2);
    await pagina.waitForTimeout(200);
    await (await pagina.$("#" + version)).screenshot({ path: path.join(SALIDA, nombre + ".png") });
  };
  return { pagina, telefonos, tocar, toques, foto };
}
/** Un botón de la pantalla; `en`, uno de la hoja abierta. */
const boton = (name) => (f) => f.getByRole("button", { name });
const en = (name) => (f) => f.getByRole("dialog").getByRole("button", { name });
const dia = (n) => (f) => f.getByRole("dialog").getByRole("gridcell", { name: new RegExp(`^\\S+ ${n} de `) });

// ── Los toques ──
const VER = en(/^Ver \d/);
const FINDE = { hoy: [boton("Cuándo"), en("Fin de semana"), VER], propuesta: [boton("Cuándo"), en(/^Fin de semana/)] };
const TRES = {
  hoy: [...FINDE.hoy, boton("Filtros"), en("Exposiciones"), en("Gratis"), VER],
  propuesta: [...FINDE.propuesta, boton(/^Gratis/), boton(/^Exposiciones/)],
};
/** `antes`: lo que ya estaba puesto y no se cuenta. */
const TAREAS = [
  { para: "Poner «Fin de semana»", hoy: FINDE.hoy, propuesta: FINDE.propuesta },
  { para: "Quitarlo", antes: FINDE, hoy: [boton(/^Fin de semana/), en("Limpiar"), VER], propuesta: [boton(/Fin de semana$/)] },
  { para: "Poner tres filtros", hoy: TRES.hoy, propuesta: TRES.propuesta },
  { para: "Quitar los tres", antes: TRES, hoy: [boton(/Gratis$/), boton(/Exposiciones$/), boton(/^Fin de semana/), en("Limpiar"), VER], propuesta: [boton("Quitar todo")] },
  { para: "Ver un solo día", hoy: [boton("Cuándo"), en("Elegir fecha…"), dia(12), VER], propuesta: [boton("Cuándo"), dia(12), VER] },
];
async function contar({ para, antes, ...pasos }) {
  const t = await abrir();
  const fila = { para }, quedo = {};
  for (const v of ["hoy", "propuesta"]) {
    for (const p of antes?.[v] ?? []) await t.tocar(v, p);
    const base = await t.toques(v);
    for (const p of pasos[v]) await t.tocar(v, p);
    fila[v] = (await t.toques(v)) - base;
    // La dirección dice qué quedó puesto; el orden de sus partes no importa.
    quedo[v] = await t.telefonos[v].evaluate(() => [...new URLSearchParams(window.__direccion.search)].map(String).sort().join("&"));
    if (fila[v] !== pasos[v].length) errores.push(`${para} (${v}): ${fila[v]} toques contados de ${pasos[v].length}`);
  }
  if (quedo.hoy !== quedo.propuesta) errores.push(`${para}: «${quedo.hoy}» en hoy y «${quedo.propuesta}» en la propuesta`);
  await t.pagina.close();
  return { ...fila, queda: quedo.propuesta };
}
/** Lo que preguntó el founder: tras tocar el aviso y «Ver todo el fin de semana», ¿cómo se vuelve a los tres? */
async function volver() {
  const t = await abrir({ quien: "aviso" });
  const tres = (v) => t.telefonos[v].getByRole("heading", { name: /^Tu fin de semana/ }).count();
  const fila = { para: "Volver a tus tres tras «Ver todo»" };
  await t.tocar("hoy", (f) => f.getByText("Ver todo el fin de semana"));
  for (const p of TAREAS[1].hoy) await t.tocar("hoy", p);
  fila.hoy = (await tres("hoy")) ? 3 : "No se puede";
  await t.tocar("propuesta", boton("Ver todo el fin de semana"));
  const base = await t.toques("propuesta");
  await t.tocar("propuesta", boton(/Fin de semana$/));
  fila.propuesta = (await t.toques("propuesta")) - base;
  if (!(await tres("propuesta"))) errores.push("la propuesta no volvió a los tres");
  await t.pagina.close();
  return fila;
}

// ── Lo que dicen las notas, en los dos teléfonos ──
const MENU = (nombre) => (f) => f.getByRole("button", { name: `Más acciones — ${nombre}` });
const NO = (f) => f.getByRole("dialog").getByText("No me interesa", { exact: true });
const DESHACER = boton("Deshacer");
const PESTANA = (f) => f.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Inicio" });
const LOGOTIPO = (f) => f.locator("header a:has(img)");
const comprobado = [];
const exigir = (texto, vale) => (vale ? comprobado : errores).push(vale ? texto : `NO se cumple: ${texto}`);
/** Los títulos de los renglones de un grupo, por el texto de su encabezado. */
const renglones = (f, grupo) => f.evaluate((g) => [...document.querySelectorAll("main section")].filter((s) => s.querySelector("h2")?.textContent.startsWith(g)).flatMap((s) => [...s.querySelectorAll("li > a > b, li > a b:first-child")].map((b) => b.textContent)), grupo);
/** Si algún renglón de la lista lleva ese título; el aviso de abajo también lo nombra y no cuenta. */
const enLista = (f, titulo) => f.evaluate((t) => [...document.querySelectorAll("main li b")].some((b) => b.textContent === t), titulo);
const direccion = (f) => f.evaluate(() => window.__direccion.search);
async function pestanas() {
  const t = await abrir();
  const { hoy, propuesta } = t.telefonos;
  for (const [salida, nombre] of [[PESTANA, "la pestaña Inicio"], [LOGOTIPO, "el logotipo"]]) {
    for (const p of FINDE.propuesta) await t.tocar("propuesta", p);
    const antes = await direccion(propuesta);
    await t.tocar("propuesta", salida);
    exigir(`en la propuesta, ${nombre} quita los filtros`, antes !== "" && (await direccion(propuesta)) === "" && (await propuesta.getByText(/^\d+ resultados?$/).count()) === 0 && (await renglones(propuesta, "Tu fin de semana")).length === 3);
  }
  for (const p of FINDE.hoy) await t.tocar("hoy", p);
  await t.tocar("hoy", PESTANA);
  exigir("en hoy, la pestaña Inicio limpia la dirección y deja el filtro puesto", (await direccion(hoy)) === "" && (await hoy.getByRole("button", { name: /^Fin de semana/ }).count()) > 0);
  await t.pagina.close();
}
async function respuestas() {
  const t = await abrir({ quien: "aviso" });
  const { propuesta } = t.telefonos;
  const tres = await renglones(propuesta, "Tu fin de semana");
  const enlaces = await propuesta.evaluate(() => [...document.querySelectorAll("main section li > a, main a[href^='/eventos/']")].map((a) => a.getAttribute("href")));
  const arriba = await propuesta.evaluate(() => [...document.querySelector("main section").querySelectorAll("li > a")].map((a) => a.getAttribute("href")));
  exigir("lo del bloque no se repite más abajo", arriba.length === 3 && arriba.every((h) => enlaces.filter((x) => x === h).length <= 2 && !enlaces.slice(enlaces.lastIndexOf(arriba[2]) + 1).includes(h)));
  await t.tocar("propuesta", MENU("Carlos Cuevas"));
  await t.tocar("propuesta", NO);
  const con = await renglones(propuesta, "Tu fin de semana");
  const entro = con.filter((x) => !tres.includes(x));
  exigir(`«No me interesa» trae otro del mismo día (entró «${entro}»)`, con.length === 3 && entro.length === 1 && (await propuesta.evaluate((x) => [...document.querySelectorAll("main section li")].find((l) => l.textContent.includes(x)).textContent.includes("sáb 12"), entro[0])));
  await t.tocar("propuesta", boton("Ver todo el fin de semana"));
  exigir("en la propuesta, lo que quitaste tampoco sale al filtrar", (await direccion(propuesta)) !== "" && !(await enLista(propuesta, "Carlos Cuevas")));
  await t.pagina.close();

  const o = await abrir();
  await o.tocar("propuesta", MENU("Carlos Cuevas"));
  await o.tocar("propuesta", NO);
  await o.tocar("propuesta", DESHACER);
  exigir("«Deshacer» devuelve el plan a su lugar", (await renglones(o.telefonos.propuesta, "Tu fin de semana")).join() === tres.join());
  for (const p of [...TRES.propuesta, boton("Quitar todo"), DESHACER]) await o.tocar("propuesta", p);
  exigir("«Deshacer» devuelve los tres filtros", (await direccion(o.telefonos.propuesta)).split("&").length === 4);
  // En hoy, una exposición quitada de Inicio vuelve a salir al filtrar.
  const expo = (await renglones(o.telefonos.hoy, "Exposiciones"))[0];
  await o.tocar("hoy", MENU(expo));
  await o.tocar("hoy", NO);
  const fuera = !(await renglones(o.telefonos.hoy, "Exposiciones")).includes(expo);
  for (const p of [boton("Filtros"), en("Exposiciones"), VER]) await o.tocar("hoy", p);
  exigir(`en hoy, lo que quitaste vuelve a salir al filtrar («${expo}»)`, fuera && (await enLista(o.telefonos.hoy, expo)));
  await o.pagina.close();
}
async function orden() {
  const t = await abrir({ momento: "tranquilo" });
  for (const p of FINDE.hoy) await t.tocar("hoy", p);
  for (const p of FINDE.propuesta) await t.tocar("propuesta", p);
  const grupos = (v) => t.telefonos[v].evaluate(() => [...document.querySelectorAll("main section > h2")].map((h) => h.textContent));
  const [antes, ahora] = [await grupos("hoy"), await grupos("propuesta")];
  exigir(`con poco, hoy pone las exposiciones antes que el evento (${antes.join(" / ")})`, /^Exposiciones/.test(antes[0]) && antes.length > 1);
  exigir(`con poco, la propuesta las pone al final (${ahora.join(" / ")})`, /^Exposiciones/.test(ahora.at(-1)));
  await t.pagina.close();
}

/** Lo que queda pegado arriba al bajar por la lista filtrada: hasta dónde llega y si la fila de las puertas sigue ahí. */
async function bajar(t, version) {
  for (const y of [260, 520]) {
    await t.telefonos[version].evaluate((a) => window.scrollTo(0, a), y);
    await t.pagina.waitForTimeout(350);
  }
}
async function franjas() {
  const t = await abrir();
  const mide = {};
  for (const v of ["hoy", "propuesta"]) {
    for (const p of FINDE[v]) await t.tocar(v, p);
    await bajar(t, v);
    // El título del día se pega justo bajo la cabecera.
    mide[v] = await t.telefonos[v].evaluate(() => Math.round(document.querySelector("main > header").getBoundingClientRect().bottom + document.querySelector("main section > h2").offsetHeight));
  }
  const puertas = await boton("Cuándo")(t.telefonos.propuesta).count();
  exigir(`al bajar con filtros quedan lo puesto y el día, ${mide.propuesta} px (hoy, ${mide.hoy})`, puertas === 0 && mide.propuesta <= mide.hoy + 8);
  await t.telefonos.propuesta.evaluate(() => window.scrollTo(0, 480));
  await t.pagina.waitForTimeout(350);
  exigir("al subir un poco vuelven la ciudad, Cuándo y Filtros", (await boton("Cuándo")(t.telefonos.propuesta).count()) === 1);
  await t.pagina.close();
}

// ── Las capturas ──
const ESCENAS = [
  { nombre: "01-hoy-tras-el-aviso", version: "hoy", quien: "aviso" },
  { nombre: "02-tras-el-aviso", quien: "aviso" },
  { nombre: "03-abrio-la-app" },
  { nombre: "04-ver-todo", quien: "aviso", pasos: [boton("Ver todo el fin de semana")] },
  { nombre: "05-tres-filtros", pasos: TRES.propuesta },
  { nombre: "06-hoja-cuando", pasos: [boton("Cuándo")] },
  { nombre: "07-hoja-filtros", pasos: [...FINDE.propuesta, boton("Filtros")] },
  { nombre: "08-sin-resultados", pasos: [boton("Filtros"), en(/^Talleres/), boton("Cuándo"), dia(15), en("Sin resultados")] },
  { nombre: "09-no-me-interesa", quien: "aviso", pasos: [MENU("Carlos Cuevas"), NO] },
  { nombre: "10-sabado", momento: "sabado", quien: "aviso" },
  { nombre: "11-finde-con-poco", momento: "tranquilo", quien: "aviso" },
  { nombre: "12-sin-cuenta", quien: "sin" },
  { nombre: "13-al-bajar", pasos: FINDE.propuesta, abajo: true },
  { nombre: "14-angosto-portada", quien: "aviso", ancho: 320, alto: 568 },
  { nombre: "15-angosto-filtros", ancho: 320, alto: 568, pasos: FINDE.propuesta },
];
async function escena({ nombre, version = "propuesta", pasos = [], abajo, ...como }) {
  const t = await abrir(como);
  for (const p of pasos) await t.tocar(version, p);
  if (abajo) await bajar(t, version);
  await t.foto(version, nombre);
  await t.pagina.close();
}
/** Cuánto ocupa el bloque y dónde queda el título de «Hoy», con y sin la pregunta del pie. */
async function altos(ancho, alto) {
  const r = { ancho, alto };
  for (const [clave, quien] of [["bloque", "aviso"], ["conPregunta", "cuenta"]]) {
    const t = await abrir({ quien, ancho, alto });
    r[clave] = await t.telefonos.propuesta.evaluate(() => {
      const titulos = [...document.querySelectorAll("main h2")];
      const hoy = titulos.find((h) => h.textContent === "Hoy");
      return { mide: Math.round(titulos[0].closest("div").getBoundingClientRect().height), hoyEn: Math.round(hoy.getBoundingClientRect().bottom), hasta: Math.round(document.querySelector("nav").getBoundingClientRect().top) };
    });
    await t.pagina.close();
  }
  return r;
}
async function paginas() {
  const tel = await (await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  const mesa = await navegador.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  for (const [p, nombre] of [[tel, "16-pagina-en-telefono"], [mesa, "17-pagina-en-escritorio"]]) {
    p.on("pageerror", (e) => errores.push(String(e)));
    await p.goto(PAGINA);
    await p.waitForTimeout(1500);
    const [cabe, hay] = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
    if (hay > cabe) errores.push(`${nombre}: ${hay} px en ${cabe}`);
    await p.screenshot({ path: path.join(SALIDA, nombre + ".png") });
    await p.close();
  }
}

// De seis en seis: todo en menos de un minuto sin ahogar la máquina.
const trabajos = [...TAREAS.map((t) => () => contar(t)), volver, () => altos(390, 844), () => altos(320, 568), pestanas, respuestas, orden, franjas, ...ESCENAS.map((e) => () => escena(e)), paginas];
const hechos = [];
let turno = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (turno < trabajos.length) {
    const i = turno++;
    try { hechos[i] = await trabajos[i](); } catch (e) { errores.push(`trabajo ${i + 1}: ${String(e.message).split("\n")[0]}`); }
  }
}));
await navegador.close();

const toques = hechos.slice(0, TAREAS.length + 1);
const medidas = hechos.slice(TAREAS.length + 1, TAREAS.length + 3);
const seVe = ({ bloque }) => bloque.hoyEn <= bloque.hasta;
const alto = medidas.every(Boolean) ? `Ocupa ${[...new Set(medidas.map((m) => m.bloque.mide))].join(" y ")} px de alto: ${medidas.map((m) => `en un teléfono de ${m.ancho} × ${m.alto} el título de «Hoy» ${seVe(m) ? "se ve sin bajar" : "queda más abajo"}`).join("; ")}.` : "";
fs.writeFileSync(path.join(SALIDA, "medidas.json"), JSON.stringify({ toques, alto, medidas, comprobado: comprobado.sort((x, y) => x.localeCompare(y, "es")) }, null, 1) + "\n");
console.table(toques);
console.log(alto);
for (const x of comprobado) console.log("✓", x);
if (errores.length) { console.log("ERRORES", [...new Set(errores)]); process.exitCode = 1; }
