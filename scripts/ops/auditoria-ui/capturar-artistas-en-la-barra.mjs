// Evidencia de OL-528 (bitácora 568, Artistas vuelve a la barra) en la app real compilada contra el respaldo local, con el Chrome de la Mac a
// 390×844 (2×) y el reloj fijo (el servidor con `reloj-fijo.cjs`, el navegador con `clock.setFixedTime`): sábado 12 de diciembre de 2026, 12:00 en
// la ciudad. Datos: el respaldo de siempre más `RESPALDO_ARTISTAS_SEMANA=1` (exposiciones con artistas, una artista de Querétaro que expone aquí y Pimpolina
// elegida hace 2 días); la app con una llave de servicio inventada, para leer cuándo se eligió cada destacado (del respaldo, nunca de producción).
// Todos los toques, de verdad: clic por coordenadas en el centro del control, nunca `element.click()`. Nunca toca producción ni un `.env`.
//   RESPALDO_ARTISTAS_SEMANA=1 node scripts/ops/auditoria-ui/capturar-artistas-en-la-barra.mjs <carpeta>
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
const { chromium } = createRequire(path.join(RAIZ, "package.json"))("playwright-core");
const NEXT = path.join(RAIZ, "node_modules/next/dist/bin/next");
const SALIDA = process.argv[2];
const AHORA = "2026-12-12T18:00:00Z";
if (!SALIDA) { console.error("uso: capturar-artistas-en-la-barra.mjs <carpeta>"); process.exit(1); }
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: córrelo en un árbol sin .env"); process.exit(1); }
if (process.env.RESPALDO_ARTISTAS_SEMANA !== "1") { console.error("falta RESPALDO_ARTISTAS_SEMANA=1"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });

const puertoLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const hijos = [];
const lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: "ignore" }); hijos.push(h); return h; };
const esperar = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error("no arranca " + url); };
const fallos = [];
const comprobar = (si, texto) => { console.log(si ? "  ok" : "  FALLA", texto); if (!si) fallos.push(texto); };

const [puertoRespaldo, puertoApp] = [Number(process.env.PUERTO_RESPALDO ?? 8898), await puertoLibre()];
const app = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${puertoRespaldo}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado" };
const servicio = { SUPABASE_SERVICE_ROLE_KEY: "llave-servicio-inventada" };
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${path.join(AQUI, "reloj-fijo.cjs")}` };
let browser;
try {
  lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(puertoRespaldo)], { ...reloj, RESPALDO_URL: `http://127.0.0.1:${puertoRespaldo}` });
  await esperar(`http://127.0.0.1:${puertoRespaldo}/rest/v1/eventos?select=id&limit=1`);
  if (process.env.SIN_COMPILAR !== "1") {
    const r = spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
    if (r.status !== 0) throw new Error(`next build falló\n${(r.stdout + r.stderr).slice(-3000)}`);
  }
  lanzar([NEXT, "start", "-p", String(puertoApp)], { ...app, ...servicio, ...reloj });
  const base = `http://127.0.0.1:${puertoApp}`;
  await esperar(base + "/entrar");
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  async function abrir(url) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-MX" });
    await ctx.clock.setFixedTime(new Date(AHORA));
    const page = await ctx.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.errores = errores;
    await page.goto(base + url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    return page;
  }
  const tocar = async (p, loc) => { await loc.evaluate((e) => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(200); const c = await loc.boundingBox(); await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2); await p.waitForTimeout(500); };
  const foto = async (p, nombre, entera = false) => { await p.mouse.move(0, 0); return p.screenshot({ path: path.join(SALIDA, nombre), fullPage: entera }); };
  // Desplaza hasta dejar `loc` a `arriba` px del borde y espera a que la barra termine de recogerse.
  const llevarA = async (p, loc, arriba) => { await loc.evaluate((e, a) => window.scrollBy(0, e.getBoundingClientRect().top - a), arriba); await p.waitForTimeout(1200); };
  const titulos = (p) => p.evaluate(() => [...document.querySelectorAll("main h2")].filter((h) => h.offsetParent).map((h) => h.firstChild?.textContent?.trim()).filter(Boolean));
  const destinos = (p) => p.locator("nav[aria-label=Secciones] a").evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute("aria-current")]));
  /**
   * Las franjas fijas a la vista: la cabecera, la tira de letras y los títulos que se pegan, si en este momento están pegados (su borde de arriba en
   * su línea de pegado). Nunca tres; y de títulos, uno a la vez.
   */
  const franjas = (p) => p.evaluate(() => {
    const fijas = [...document.querySelectorAll("main header, main [role=group][aria-label='Ir a una letra'], main h2")].filter((e) => getComputedStyle(e).position === "sticky" && e.offsetParent);
    return fijas.filter((e) => Math.abs(e.getBoundingClientRect().top - parseFloat(getComputedStyle(e).top)) < 1.5 && e.getBoundingClientRect().bottom > 0).map((e) => (e.tagName === "HEADER" ? "cabecera" : e.tagName === "H2" ? `título «${e.firstChild?.textContent?.trim()}»` : "tira de letras"));
  });
  const cerrar = async (p, nombre) => { comprobar(p.errores.length === 0, `${nombre}: sin errores en la página ${p.errores.join(" | ")}`); await p.context().close(); };

  // 01 y 02: la barra con Artistas encendido y la semana primero (5 artistas a la vista: 3 o más).
  let p = await abrir("/artistas");
  const enArtistas = await destinos(p);
  comprobar(JSON.stringify(enArtistas.map((d) => d[0])) === JSON.stringify(["Inicio", "Lugares", "Artistas", "Perfil"]) && enArtistas[2][1] === "page" && enArtistas.filter((d) => d[1]).length === 1, `la barra de cuatro con Artistas encendido: ${JSON.stringify(enArtistas)}`);
  const orden = await titulos(p);
  console.log("  títulos:", orden.join(" · "));
  comprobar(orden[0] === "Con eventos esta semana" && orden.indexOf("Artistas destacadxs") > orden.indexOf("Siguen en exposición"), "con 3 o más esta semana, la semana (y su plegado) va primero; luego los destacados");
  comprobar(orden.includes("Siguen en exposición") && orden.includes("Todos los artistas"), "«Siguen en exposición» y «Todos los artistas»");
  const semana = p.locator("main section", { has: p.getByRole("heading", { name: /^Con eventos esta semana/ }) });
  const nombresSemana = await semana.locator("li b").allInnerTexts();
  console.log("  semana:", nombresSemana.join(" · "));
  comprobar(nombresSemana.includes("Inés Toral (demo)"), "cuenta la artista de otra ciudad (Querétaro) que expone aquí");
  const destacadas = await p.locator("main section", { has: p.getByRole("heading", { name: "Artistas destacadxs" }) }).locator("li a").evaluateAll((as) => as.map((a) => a.getAttribute("aria-label")));
  console.log("  destacadxs:", destacadas.join(" | "));
  comprobar(destacadas.every((d) => !nombresSemana.some((n) => d.startsWith(`${n}.`))), "nada se repite: ningún destacado sale también en la semana");
  const cuentas = await p.evaluate(() => [...document.querySelectorAll("main h2")].map((h) => h.textContent.replace(/\s+/g, " ").trim()).filter((t) => /·/.test(t)));
  console.log("  cuentas:", cuentas.join(" | "));
  // El aire antes del «·» es un margen (CSS), no un espacio del texto.
  comprobar(cuentas.length >= 3 && cuentas.every((t) => /^[^·]+· \d+$/.test(t)), "la cuenta se escribe igual en todos los grupos («Título · N»)");
  comprobar((await p.locator("main details summary small").count()) === 0, "sin cuenta aparte bajo el título del plegado");
  comprobar((await p.locator("main header [role=group][aria-label='Ir a una letra']").count()) === 0, "la tira de letras no va en la cabecera");
  await foto(p, "01-barra-artistas-semana-primero.png");

  // 03: un destacado con fecha esta semana: la fecha en violeta en su tarjeta.
  const carril = p.locator("main section", { has: p.getByRole("heading", { name: "Artistas destacadxs" }) });
  comprobar(destacadas.some((d) => /Hoy · 6:00/.test(d)) && destacadas.some((d) => /Pimpolina/.test(d)), "la Orquesta (novedad) con «Hoy · 6:00…» y Pimpolina (elegida hace 2 días) en destacados");
  await llevarA(p, carril, 120);
  comprobar((await franjas(p)).length <= 2, `a la altura de los destacados, dos franjas fijas como mucho: ${await franjas(p)}`);
  await foto(p, "03-destacado-con-fecha.png");

  // 04: «Siguen en exposición» abierto: un solo título fijo (el de la semana ya no lo acompaña).
  const siguen = p.locator("main details").filter({ has: p.locator("summary h2", { hasText: "Siguen en exposición" }) });
  await tocar(p, siguen.locator("summary"));
  comprobar((await siguen.getAttribute("open")) !== null, "«Siguen en exposición» se abre con un toque");
  // El plegado arriba, bajo la cabecera: el título de la semana ya se fue con su grupo y no hay otro pegado encima de lo expuesto.
  await llevarA(p, siguen.locator("summary"), 60);
  const conSiguen = await franjas(p);
  comprobar(!conSiguen.some((f) => f.includes("Con eventos esta semana")) && conSiguen.filter((f) => f.startsWith("título")).length <= 1 && conSiguen.length <= 2, `plegado abierto: sin el título de la semana pegado encima: ${conSiguen}`);
  await foto(p, "04-siguen-en-exposicion-abierto.png");

  // 05: el directorio con la tira pegada bajo la cabecera, sin títulos de letra pegados.
  const directorio = p.locator("main section", { has: p.getByRole("heading", { name: /^Todos los artistas/ }) });
  await llevarA(p, directorio.locator("li").nth(4), 300);
  const enDirectorio = await franjas(p);
  comprobar(JSON.stringify(enDirectorio) === JSON.stringify(["cabecera", "tira de letras"]), `en el directorio, la cabecera y la tira, nada más: ${enDirectorio}`);
  await foto(p, "05-directorio-tira-pegada.png");

  // Memoria: tocar una letra no apila Atrás; a una ficha y Atrás repone el plegado abierto y el scroll.
  const historia = await p.evaluate(() => history.length);
  const letra = p.locator("main [role=group][aria-label='Ir a una letra'] button").nth(2);
  const nombreLetra = await letra.innerText();
  const c = await letra.boundingBox();
  await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
  // El salto a la letra puede ir con animación: se espera a que termine antes de leer la posición.
  await p.waitForTimeout(1500);
  comprobar((await p.evaluate(() => history.length)) === historia, `tocar la letra ${nombreLetra} no apila pasos en Atrás`);
  comprobar((await letra.getAttribute("aria-current")) === "true", `la letra ${nombreLetra} se ilumina`);
  const y = await p.evaluate(() => scrollY);
  const ficha = p.locator(`main section#${await p.evaluate((l) => [...document.querySelectorAll("main section[id]")].find((s) => s.querySelector("h2")?.textContent.trim() === l)?.id, nombreLetra)} li a`).first();
  const cf = await ficha.boundingBox();
  await p.mouse.click(cf.x + cf.width / 2, cf.y + cf.height / 2);
  await p.waitForURL(/\/artistas\/.+/);
  // La URL cambia antes de que la ficha se pinte: Atrás en ese instante no es la vuelta de una persona (aún no hay ficha que dejar).
  await p.locator("main h1").first().waitFor();
  await p.waitForTimeout(800);
  await p.goBack({ waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  const repuesto = { y: await p.evaluate(() => scrollY), siguen: (await siguen.getAttribute("open")) !== null };
  comprobar(repuesto.siguen && Math.abs(repuesto.y - y) < 120, `Atrás repone «Siguen en exposición» abierto y el scroll: ${JSON.stringify(repuesto)} contra ${Math.round(y)}`);
  await cerrar(p, "artistas");

  // 02: la pantalla entera, en una página aparte (la foto de página entera cambia el tamaño de la ventana un momento).
  p = await abrir("/artistas");
  await foto(p, "02-artistas-entera.png", true);
  await cerrar(p, "artistas entera");

  // 06: con menos de 3 en la semana (Música: dos sin destacar), los destacados van primero. Y el filtro vale para los dos grupos.
  p = await abrir("/artistas?hace=musica");
  const conMusica = await titulos(p);
  console.log("  música:", conMusica.join(" · "));
  comprobar(conMusica[0] === "Artistas destacadxs" && conMusica[1] === "Con eventos esta semana", "con menos de 3 en la semana, primero los destacados");
  comprobar(!conMusica.includes("Siguen en exposición"), "el plegado sin artistas de música desaparece");
  await foto(p, "06-destacados-primero.png");
  await cerrar(p, "música");

  // 07: un filtro activo (Artes visuales): sin destacados de esa disciplina no hay carril.
  p = await abrir("/artistas?hace=artes_visuales");
  const conVisuales = await titulos(p);
  console.log("  artes visuales:", conVisuales.join(" · "));
  comprobar(!conVisuales.includes("Artistas destacadxs") && conVisuales[0] === "Con eventos esta semana", "filtro: el carril de destacados desaparece y la semana queda");
  await foto(p, "07-filtro-artes-visuales.png");
  await cerrar(p, "artes visuales");

  // 08: Buscar sin «Ver artistas».
  p = await abrir("/buscar");
  comprobar((await p.getByRole("link", { name: "Ver artistas", exact: true }).count()) === 0, "Buscar sin «Ver artistas»");
  await foto(p, "08-buscar-sin-ver-artistas.png");
  await cerrar(p, "buscar");

  // 09: una ficha de artista enciende Artistas.
  p = await abrir("/artistas/pimpolina");
  const enFicha = await destinos(p);
  comprobar(enFicha.length === 4, `la ficha trae la barra de cuatro (en el teléfono, oculta en las fichas): ${JSON.stringify(enFicha)}`);
  await cerrar(p, "ficha");
  console.log(fallos.length ? `\n${fallos.length} fallas` : "\ntodo bien");
} finally {
  await browser?.close();
  for (const h of hijos) h.kill();
}
process.exit(fallos.length ? 1 : 0);
