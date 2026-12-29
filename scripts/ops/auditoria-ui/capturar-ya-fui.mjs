// Evidencia de OL-543 (bitácora 578, «Ya fui» y «No me interesa») en la app real compilada contra el respaldo local, con el Chrome de la Mac a
// 390×844 y a 320×844 (2×) y el reloj fijo (el servidor con `reloj-fijo.cjs`, el navegador con `clock.setFixedTime`): miércoles 7 de octubre de
// 2026, 10:00 en la ciudad; y una segunda app con el reloj en el viernes 9 a las 19:00, cuando el taller de grabado ya dio su primera sesión.
// Datos: el respaldo de siempre más `RESPALDO_ARTISTAS_SEMANA=1` (dos exposiciones más: cuatro en San Luis, tres a la vista y una plegada).
// Recorre: «···» en cada exposición de Inicio, la hoja con las dos respuestas, lo que pasa al contestar (sale, baja el contador, sube otra, aviso
// con «Deshacer», pie), la lista de «Ver», lo mismo con cuenta (se guarda y sigue al recargar) y «Ya fui» en la ficha de una exposición y de un
// taller. Todos los toques, de verdad: clic por coordenadas en el centro del control, nunca `element.click()`. Nunca toca producción ni un `.env`.
//   RESPALDO_ARTISTAS_SEMANA=1 node scripts/ops/auditoria-ui/capturar-ya-fui.mjs <carpeta>
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { cookie } from "./respaldo-local/fixture.mjs";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
const { chromium } = createRequire(path.join(RAIZ, "package.json"))("playwright-core");
const NEXT = path.join(RAIZ, "node_modules/next/dist/bin/next");
const SALIDA = process.argv[2];
const AHORA = "2026-10-07T16:00:00Z";
const VIERNES = "2026-10-10T01:00:00Z"; // viernes 9, 19:00 en la ciudad: el taller empezó a las 17:00
if (!SALIDA) { console.error("uso: capturar-ya-fui.mjs <carpeta>"); process.exit(1); }
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: córrelo en un árbol sin .env"); process.exit(1); }
if (process.env.RESPALDO_ARTISTAS_SEMANA !== "1") { console.error("falta RESPALDO_ARTISTAS_SEMANA=1"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });

const puertoLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const hijos = [];
const lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: "ignore" }); hijos.push(h); return h; };
const esperar = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error("no arranca " + url); };
const fallos = [];
const comprobar = (si, texto) => { console.log(si ? "  ok" : "  FALLA", texto); if (!si) fallos.push(texto); };

// El respaldo en un puerto fijo: la dirección va dentro de lo compilado, así `SIN_COMPILAR=1` vuelve a usar la compilación anterior.
const [puertoRespaldo, puertoApp, puertoViernes] = [Number(process.env.PUERTO_RESPALDO ?? 8897), await puertoLibre(), await puertoLibre()];
const app = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${puertoRespaldo}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado" };
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${path.join(AQUI, "reloj-fijo.cjs")}` };
let browser;
try {
  lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(puertoRespaldo)], { ...reloj, RESPALDO_URL: `http://127.0.0.1:${puertoRespaldo}` });
  await esperar(`http://127.0.0.1:${puertoRespaldo}/rest/v1/eventos?select=id&limit=1`);
  if (process.env.SIN_COMPILAR !== "1") {
    const r = spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
    if (r.status !== 0) throw new Error(`next build falló\n${(r.stdout + r.stderr).slice(-3000)}`);
  }
  fs.rmSync(path.join(RAIZ, ".next/cache/fetch-cache"), { recursive: true, force: true }); // lo que guardó otra corrida (con ello, el viernes salía con o sin «Tu fin de semana»)
  lanzar([NEXT, "start", "-p", String(puertoApp)], { ...app, ...reloj });
  lanzar([NEXT, "start", "-p", String(puertoViernes)], { ...app, ...reloj, RELOJ_FIJO: VIERNES });
  const base = `http://127.0.0.1:${puertoApp}`;
  const baseViernes = `http://127.0.0.1:${puertoViernes}`;
  await esperar(base + "/entrar");
  await esperar(baseViernes + "/entrar");
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  async function abrir(url, { sesion = false, ancho = 390, viernes = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-MX" });
    await ctx.clock.setFixedTime(new Date(viernes ? VIERNES : AHORA));
    const origen = viernes ? baseViernes : base;
    if (sesion) await ctx.addCookies([{ name: "sb-127-auth-token", value: cookie, url: origen }]);
    const page = await ctx.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.errores = errores;
    page.ancho = ancho;
    await page.goto(origen + url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    return page;
  }
  // Al centro de la pantalla antes del toque: pegado abajo, el clic caería en la barra fija de navegación.
  const tocar = async (p, loc, { centrar = true } = {}) => {
    if (centrar) { await loc.evaluate((e) => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(250); }
    const c = await loc.boundingBox();
    // Lo que se toca en ese punto es el control (o algo suyo): nada fijo lo tapa.
    const libre = await loc.evaluate((e, [x, y]) => { const t = document.elementFromPoint(x, y); return !!t && (e === t || e.contains(t)); }, [c.x + c.width / 2, c.y + c.height / 2]);
    if (!libre) comprobar(false, `algo tapa el control en (${Math.round(c.x + c.width / 2)}, ${Math.round(c.y + c.height / 2)})`);
    await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
    await p.waitForTimeout(500);
  };
  // El ratón fuera de la pantalla antes de cada foto: si no, el último toque deja su renglón en estado «hover».
  const foto = async (p, nombre) => { await p.mouse.move(0, 0); return p.screenshot({ path: path.join(SALIDA, `${nombre}-${p.ancho}.png`) }); };
  // Desplaza el documento hasta dejar `loc` a `arriba` px del borde y espera a que las barras terminen de recogerse.
  const llevarA = async (p, loc, arriba = 200) => { await loc.evaluate((e, a) => window.scrollBy(0, e.getBoundingClientRect().top - a), arriba); await p.waitForTimeout(1200); };
  const cerrar = async (p, nombre) => { comprobar(p.errores.length === 0, `${nombre}: sin errores en la página ${p.errores.join(" | ")}`); await p.context().close(); };

  const bloque = (p) => p.locator("main section", { has: p.getByRole("heading", { name: /^Exposiciones/ }) });
  const cuenta = async (p) => (await bloque(p).getByRole("heading").innerText()).replace(/\s+/g, " ").trim();
  const aLaVista = (p) => bloque(p).locator("li a").evaluateAll((as) => as.map((a) => a.querySelector("b").innerText.replace(/\s+/g, " ").trim()));
  const siguenAbiertas = (p) => p.locator("main details").filter({ has: p.locator("summary h2", { hasText: "Siguen abiertas" }) });
  const masDe = (p, titulo) => p.getByRole("button", { name: `Más acciones — ${titulo}`, exact: true });
  const pie = (p) => p.locator("main p", { has: p.getByRole("button", { name: "Ver lo que ya no sale en tu Inicio" }) });
  const textoPie = async (p) => ((await pie(p).count()) ? (await pie(p).innerText()).replace(/\s+/g, " ").trim() : null);
  const hojaMas = (p) => p.getByRole("dialog", { name: "Más acciones" });
  async function contestar(p, titulo, respuesta) {
    await tocar(p, masDe(p, titulo));
    await hojaMas(p).waitFor();
    await tocar(p, hojaMas(p).getByRole("button", { name: new RegExp(`^${respuesta}`) }), { centrar: false });
    await hojaMas(p).waitFor({ state: "detached" });
  }
  // Las cajas de lo que mide un toque (con lo que su `::before` le sume): alto real al tocar arriba y abajo de su centro.
  const medidaToque = (loc) => loc.evaluate((e) => {
    const c = e.getBoundingClientRect();
    const x = c.left + c.width / 2, y = c.top + c.height / 2;
    const suyo = (dx, dy) => { const t = document.elementFromPoint(x + dx, y + dy); return !!t && (e === t || e.contains(t)); };
    return { ancho: Math.round(c.width), alto: Math.round(c.height), arriba: suyo(0, -21), abajo: suyo(0, 21), izquierda: suyo(-21, 0), derecha: suyo(21, 0) };
  });

  // ---------- Inicio sin cuenta, a 390 y a 320 ----------
  for (const ancho of [390, 320]) {
    console.log(`\nInicio sin cuenta, ${ancho}`);
    const p = await abrir("/", { ancho });
    await bloque(p).waitFor();
    const antes = { cuenta: await cuenta(p), vista: await aLaVista(p) };
    console.log("  ", antes.cuenta, "·", antes.vista.join(" | "));
    const botones = bloque(p).getByRole("button", { name: /^Más acciones — / });
    comprobar((await botones.count()) === antes.vista.length && antes.vista.length === 3, `«···» en cada una de las ${antes.vista.length} exposiciones a la vista`);
    // 01: el bloque con «···» en cada renglón.
    await llevarA(p, bloque(p), 150);
    await foto(p, "01-exposiciones-con-mas");
    const m = await medidaToque(masDe(p, antes.vista[0]));
    comprobar(m.ancho >= 44 && m.alto >= 44 && m.arriba && m.abajo && m.izquierda && m.derecha, `el «···» mide 44 o más y se toca entero: ${JSON.stringify(m)}`);
    const sinDesborde = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    comprobar(sinDesborde, "la pantalla no se desborda a lo ancho");

    // 02: «Siguen abiertas», abierto: «···» también en cada renglón plegado.
    const siguen = siguenAbiertas(p);
    comprobar((await siguen.count()) === 1, "hay una exposición plegada en «Siguen abiertas»");
    await tocar(p, siguen.locator("summary"));
    const dentro = await siguen.locator("li").evaluateAll((ls) => ls.map((l) => ({ titulo: l.querySelector("a b").innerText.trim(), botones: l.querySelectorAll("button[aria-label^='Más acciones']").length })));
    comprobar(dentro.length === 1 && dentro[0].botones === 1, `«···» también dentro de «Siguen abiertas»: ${JSON.stringify(dentro)}`);
    const md = await medidaToque(masDe(p, dentro[0].titulo));
    comprobar(md.ancho >= 44 && md.alto >= 44 && md.arriba && md.abajo && md.izquierda && md.derecha, `y mide lo mismo: ${JSON.stringify(md)}`);
    await llevarA(p, bloque(p), 150);
    await foto(p, "02-siguen-abiertas");

    // 03: la hoja con el título y las dos respuestas.
    await tocar(p, masDe(p, antes.vista[0]));
    await hojaMas(p).waitFor();
    await p.waitForTimeout(500);
    comprobar((await hojaMas(p).getByRole("heading").innerText()).trim() === antes.vista[0], "la hoja lleva el título de la exposición");
    const filas = await hojaMas(p).locator("li button").evaluateAll((bs) => bs.map((b) => ({ texto: b.innerText.replace(/\s+/g, " ").trim(), alto: Math.round(b.getBoundingClientRect().height), abajo: Math.round(b.getBoundingClientRect().bottom) })));
    comprobar(filas.length === 2 && filas[0].texto === "Ya fui Sale de tu Inicio y queda en tu historial." && filas[1].texto === "No me interesa Sale de tu Inicio. Sigue en Buscar y en el mapa." && filas.every((f) => f.alto >= 44 && f.abajo <= 844), `las dos respuestas, enteras y de 44 o más: ${JSON.stringify(filas)}`);
    await foto(p, "03-hoja-mas");

    // 04: tras «Ya fui».
    await tocar(p, hojaMas(p).getByRole("button", { name: /^Ya fui/ }), { centrar: false });
    await hojaMas(p).waitFor({ state: "detached" });
    const aviso = p.getByRole("status").filter({ hasText: "Ya fuiste a" });
    await aviso.waitFor();
    const tras = { cuenta: await cuenta(p), vista: await aLaVista(p), pie: await textoPie(p) };
    console.log("  ", tras.cuenta, "·", tras.vista.join(" | "), "·", tras.pie);
    comprobar(!tras.vista.includes(antes.vista[0]) && tras.vista.length === 3 && tras.vista.includes(dentro[0].titulo), "la contestada sale y sube la que estaba plegada: siguen tres a la vista");
    comprobar((await siguenAbiertas(p).count()) === 0, "ya no queda ninguna plegada: «Siguen abiertas» se va");
    comprobar(Number(tras.cuenta.match(/\d+/)[0]) === Number(antes.cuenta.match(/\d+/)[0]) - 1, `el contador baja uno: ${antes.cuenta} → ${tras.cuenta}`);
    comprobar(tras.pie === "Ya fuiste a 1 · Ver", `el pie: ${tras.pie}`);
    const cajaAviso = await aviso.boundingBox();
    const nav = await p.locator("nav[aria-label=Secciones]").boundingBox();
    comprobar(cajaAviso.x >= 0 && cajaAviso.x + cajaAviso.width <= ancho && (!nav || cajaAviso.y + cajaAviso.height <= nav.y + 1), `el aviso cabe y flota sobre la barra de abajo: ${JSON.stringify(cajaAviso)}`);
    comprobar((await aviso.getByRole("button", { name: "Deshacer" }).boundingBox()).height >= 44, "«Deshacer» mide 44 o más");
    await llevarA(p, bloque(p), 150);
    await foto(p, "04-tras-ya-fui");

    // 05: «No me interesa» a otra; el pie cuenta las dos.
    await contestar(p, tras.vista[0], "No me interesa");
    await p.getByRole("status").filter({ hasText: "de tu Inicio" }).waitFor();
    comprobar((await textoPie(p)) === "Ya fuiste a 1 · quitaste 1 · Ver", `el pie cuenta las dos: ${await textoPie(p)}`);
    await llevarA(p, bloque(p), 150);
    await p.waitForTimeout(7200); // el aviso se va solo
    comprobar((await p.getByRole("status").count()) === 0, "el aviso se va solo a los 7 s");
    const v = await medidaToque(pie(p).getByRole("button"));
    comprobar(v.arriba && v.abajo, `«Ver» se toca en 44 de alto aunque la línea sea chica: ${JSON.stringify(v)}`);
    await foto(p, "05-pie-con-las-dos");

    // 06: «Ver»: la lista de lo contestado, con «Deshacer» en cada renglón.
    await tocar(p, pie(p).getByRole("button"));
    const lista = p.getByRole("dialog", { name: "Ya no salen en tu Inicio" });
    await lista.waitFor();
    await p.waitForTimeout(500);
    const renglones = await lista.locator("ul > li").evaluateAll((ls) => ls.map((l) => ({ titulo: l.querySelector("b").innerText, que: l.querySelector("small").innerText, deshacer: Math.round(l.querySelector("button").getBoundingClientRect().height), cabe: l.querySelector("button").getBoundingClientRect().right <= innerWidth })));
    comprobar(renglones.length === 2 && renglones[0].que === "Ya fuiste" && renglones[1].que === "No te interesa" && renglones.every((r) => r.deshacer >= 44 && r.cabe), `la lista: ${JSON.stringify(renglones)}`);
    await foto(p, "06-ver-lo-contestado");
    await tocar(p, lista.getByRole("button", { name: `Deshacer — ${renglones[0].titulo}` }), { centrar: false });
    comprobar((await lista.locator("ul > li").count()) === 1 && (await textoPie(p)) === "Quitaste 1 · Ver", `«Deshacer» en la lista la devuelve a Inicio: ${await textoPie(p)}`);
    comprobar((await aLaVista(p)).includes(renglones[0].titulo), "y vuelve a verse en el bloque");
    await foto(p, "07-tras-deshacer-en-la-lista");
    await cerrar(p, `Inicio sin cuenta ${ancho}`);
  }

  // ---------- Inicio con cuenta: se guarda y sigue al recargar ----------
  console.log("\nInicio con cuenta, 390");
  let p = await abrir("/", { sesion: true });
  await bloque(p).waitFor();
  const conCuenta = { cuenta: await cuenta(p), vista: await aLaVista(p) };
  console.log("  ", conCuenta.cuenta, "·", conCuenta.vista.join(" | "));
  await contestar(p, conCuenta.vista[1], "Ya fui");
  await p.getByRole("status").filter({ hasText: "Ya fuiste a" }).waitFor();
  comprobar((await textoPie(p)) === "Ya fuiste a 1 · Ver" && !(await aLaVista(p)).includes(conCuenta.vista[1]), "con cuenta: sale y el pie lo cuenta");
  await p.waitForTimeout(800);
  await p.reload({ waitUntil: "networkidle" });
  await p.waitForTimeout(1200);
  comprobar((await textoPie(p)) === "Ya fuiste a 1 · Ver" && !(await aLaVista(p)).includes(conCuenta.vista[1]), `al recargar sigue quitada (la guardó la cuenta): ${await textoPie(p)}`);
  comprobar((await p.evaluate(() => localStorage.getItem("somosnosotros:respuestas-evento"))) === null, "con cuenta nada se guarda en el teléfono");
  await llevarA(p, bloque(p), 150);
  await foto(p, "08-con-cuenta-tras-recargar");
  await cerrar(p, "Inicio con cuenta");

  // ---------- La ficha de una exposición que ya abrió ----------
  for (const ancho of [390, 320]) {
    console.log(`\nFicha de exposición, con cuenta, ${ancho}`);
    p = await abrir("/eventos/un-mundo-para-mi", { sesion: true, ancho });
    const pastillas = () => p.locator("[data-flotantes] > *").evaluateAll((xs) => xs.map((x) => ({ texto: x.innerText.trim(), x: Math.round(x.getBoundingClientRect().x), y: Math.round(x.getBoundingClientRect().y), ancho: Math.round(x.getBoundingClientRect().width), alto: Math.round(x.getBoundingClientRect().height) })));
    // Lo contestado en Inicio con esta cuenta llega a la ficha: «Un mundo para mí» ya dice «Ya fuiste». Se quita con otro toque, sin aviso.
    if (ancho === 390) {
      const marcada = p.getByRole("button", { name: "Ya fuiste", exact: true });
      comprobar((await marcada.count()) === 1 && (await marcada.getAttribute("aria-pressed")) === "true", "lo que se contestó en Inicio llega marcado a la ficha («Ya fuiste»)");
      await tocar(p, marcada, { centrar: false });
      await p.getByRole("button", { name: "Ya fui", exact: true }).waitFor();
      comprobar((await p.getByRole("status").count()) === 0, "quitarlo no saca aviso: la pastilla ya lo dice");
    }
    let cajas = await pastillas();
    console.log("  ", JSON.stringify(cajas));
    comprobar(cajas.map((c) => c.texto).join("|") === "Ya fui|Me interesa" && cajas[0].y === cajas[1].y && cajas.every((c) => c.alto >= 44 && c.x >= 12 && c.x + c.ancho <= ancho - 12), "«Ya fui» a la izquierda de «Me interesa», en una línea y con aire a los lados");
    comprobar(Math.abs((cajas[0].x + cajas[1].x + cajas[1].ancho) / 2 - ancho / 2) <= 1, "las dos, centradas");
    await foto(p, "09-ficha-exposicion");
    await tocar(p, p.getByRole("button", { name: "Ya fui", exact: true }), { centrar: false });
    await p.getByRole("button", { name: "Ya fuiste", exact: true }).waitFor();
    const aviso = p.getByRole("status").filter({ hasText: "Ya fuiste a" });
    await aviso.waitFor();
    await p.waitForTimeout(600);
    cajas = await pastillas();
    const cajaAviso = await aviso.boundingBox();
    comprobar(cajas.map((c) => c.texto).join("|") === "Ya fuiste|Me interesa" && cajas[0].y === cajas[1].y, `marcada dice «Ya fuiste», en la misma línea: ${cajas.map((c) => c.texto).join(" | ")}`);
    comprobar(cajaAviso.y + cajaAviso.height <= cajas[0].y && cajaAviso.x >= 0 && cajaAviso.x + cajaAviso.width <= ancho, `el aviso flota sobre las pastillas sin taparlas: ${JSON.stringify(cajaAviso)}`);
    await foto(p, "10-ficha-exposicion-ya-fuiste");
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForTimeout(1200);
    comprobar((await p.getByRole("button", { name: "Ya fuiste", exact: true }).count()) === 1, "al recargar la ficha sigue marcada (la guardó la cuenta)");
    // Se deja como estaba para la siguiente vuelta.
    await tocar(p, p.getByRole("button", { name: "Ya fuiste", exact: true }), { centrar: false });
    await p.getByRole("button", { name: "Ya fui", exact: true }).waitFor();
    await cerrar(p, `ficha de exposición ${ancho}`);
  }

  // Sin cuenta: «Ya fui» es un botón (se guarda en el teléfono) y «Me interesa» sigue llevando a entrar.
  console.log("\nFicha de exposición, sin cuenta, 390");
  p = await abrir("/eventos/un-mundo-para-mi");
  comprobar((await p.locator("[data-flotantes] > button").count()) === 1 && (await p.locator("[data-flotantes] > a").count()) === 1, "sin cuenta: «Ya fui» es botón y «Me interesa» lleva a entrar");
  await tocar(p, p.getByRole("button", { name: "Ya fui", exact: true }), { centrar: false });
  await p.getByRole("button", { name: "Ya fuiste", exact: true }).waitFor();
  comprobar(p.url().includes("/eventos/") && (await p.evaluate(() => localStorage.getItem("somosnosotros:respuestas-evento"))) !== null, "sin cuenta: se guarda en el teléfono, sin pedir entrar");
  await p.goto(base + "/", { waitUntil: "networkidle" });
  await p.waitForTimeout(1200);
  comprobar((await textoPie(p)) === "Ya fuiste a 1 · Ver" && !(await aLaVista(p)).includes("Un mundo para mí"), `y en Inicio ya no sale: ${await textoPie(p)}`);
  await cerrar(p, "ficha de exposición sin cuenta");

  // Una exposición que todavía no abre y un concierto no llevan «Ya fui».
  p = await abrir("/", { sesion: true });
  const deHoy = await p.locator("main section", { has: p.getByRole("heading", { name: "Hoy", exact: true }) }).locator("a[href^='/eventos/']").first().getAttribute("href");
  await p.goto(base + deHoy, { waitUntil: "networkidle" });
  await p.waitForTimeout(1200);
  comprobar((await p.getByRole("button", { name: /^Ya fui/ }).count()) === 0 && (await p.locator("[data-flotantes] > *").count()) === 2, `un evento de un solo día no lleva «Ya fui» (${deHoy})`);
  await cerrar(p, "ficha de concierto");

  // ---------- La ficha de un taller: antes de empezar y ya empezado ----------
  p = await abrir("/eventos/taller-de-grabado-en-linoleo", { sesion: true });
  comprobar((await p.getByRole("button", { name: /^Ya fui/ }).count()) === 0, "un taller que todavía no empieza no lleva «Ya fui»");
  await cerrar(p, "ficha de taller sin empezar");
  for (const ancho of [390, 320]) {
    console.log(`\nFicha de taller que ya empezó, con cuenta, ${ancho}`);
    p = await abrir("/eventos/taller-de-grabado-en-linoleo", { sesion: true, ancho, viernes: true });
    const pastillas = () => p.locator("[data-flotantes] > *").evaluateAll((xs) => xs.map((x) => ({ texto: x.innerText.trim(), x: Math.round(x.getBoundingClientRect().x), y: Math.round(x.getBoundingClientRect().y), ancho: Math.round(x.getBoundingClientRect().width), alto: Math.round(x.getBoundingClientRect().height) })));
    let cajas = await pastillas();
    console.log("  ", JSON.stringify(cajas));
    const lineas = [new Set(cajas.map((c) => c.y)).size];
    // A esta cuenta le interesa el taller (así viene en el respaldo): «Te interesa» marcado.
    comprobar(cajas.map((c) => c.texto).join("|") === "Ya fui|Te interesa|Voy" && cajas.every((c) => c.alto >= 44 && c.x >= 6 && c.x + c.ancho <= ancho - 6), `tres pastillas enteras: ${cajas.map((c) => c.texto).join(" | ")}`);
    comprobar((await p.locator("[data-flotantes] > :first-child svg").count()) === 0, "«Ya fui» va sin palomita junto a «Voy», que lleva la suya");
    await foto(p, "11-ficha-taller");
    await tocar(p, p.getByRole("button", { name: "Ya fui", exact: true }), { centrar: false });
    await p.getByRole("button", { name: "Ya fuiste", exact: true }).waitFor();
    const aviso = p.getByRole("status").filter({ hasText: "Ya fuiste a" });
    await aviso.waitFor();
    await p.waitForTimeout(600);
    cajas = await pastillas();
    lineas.push(new Set(cajas.map((c) => c.y)).size);
    const cajaAviso = await aviso.boundingBox();
    comprobar(lineas[0] === 1 && lineas[1] === 1, `en una línea, marcadas o sin marcar (${lineas.join(" → ")})`);
    comprobar(cajas.map((c) => c.texto).join("|") === "Ya fuiste|Me interesa|Voy" && cajas.every((c) => c.x >= 0 && c.x + c.ancho <= ancho), `al decir «Ya fui» se va su «Te interesa»: ${cajas.map((c) => c.texto).join(" | ")} ${JSON.stringify(cajas.map((c) => [c.x, c.ancho]))}`);
    comprobar(cajaAviso.y + cajaAviso.height <= Math.min(...cajas.map((c) => c.y)), "el aviso flota sobre las pastillas sin taparlas");
    console.log("   aire a los lados con «Ya fuiste · Me interesa · Voy»:", cajas[0].x, "y", ancho - cajas[2].x - cajas[2].ancho);
    await foto(p, "12-ficha-taller-ya-fuiste");
    await tocar(p, aviso.getByRole("button", { name: "Deshacer" }), { centrar: false });
    await p.getByRole("button", { name: "Ya fui", exact: true }).waitFor();
    await p.getByRole("button", { name: "Te interesa", exact: true }).waitFor();
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForTimeout(1200);
    comprobar((await pastillas()).map((c) => c.texto).join("|") === "Ya fui|Te interesa|Voy", "«Deshacer» repone «Ya fui» sin marcar y su «Te interesa», y así sigue al recargar");
    await cerrar(p, `ficha de taller ${ancho}`);
  }

  // ---------- Un taller en los días de Inicio ----------
  // Founder, 2026-12-22, a cómo se dice «Ya fui» a un taller dentro de Inicio: «“···” en sus renglones». El viernes 9 a las 19:00 el taller ya
  // empezó: su renglón de cada día lleva «···» a la izquierda de «Voy», la hoja trae las dos respuestas y al contestar salen todas sus sesiones.
  const TALLER = "Taller de grabado en linóleo";
  const enlacesTaller = (p) => p.locator('main a[href*="taller-de-grabado-en-linoleo"]');
  // Abre los días plegados que traen el taller, para que sus renglones se vean.
  async function abrirDiasDelTaller(p) {
    // (Por atributo y no por rol: lo que hay dentro de un día plegado está oculto y la búsqueda por rol no lo ve.)
    const plegados = p.locator("main details:not([open])").filter({ has: p.locator(`button[aria-label="Más acciones — ${TALLER}"]`) });
    for (let n = await plegados.count(); n > 0; n = await plegados.count()) await tocar(p, plegados.first().locator("summary"));
  }
  for (const ancho of [390, 320]) {
    console.log(`\nInicio con un taller que ya empezó, sin cuenta, ${ancho}`);
    p = await abrir("/", { ancho, viernes: true });
    await abrirDiasDelTaller(p);
    const cuantos = await masDe(p, TALLER).count();
    const antes = await enlacesTaller(p).count();
    comprobar(cuantos >= 1 && antes >= cuantos, `el taller sale ${antes} veces en Inicio y ${cuantos} de sus renglones llevan «···»`);
    const fila = p.locator("main li").filter({ has: masDe(p, TALLER) }).first();
    await llevarA(p, fila, 300);
    const medida = await fila.evaluate((li) => {
      const caja = (x) => x.getBoundingClientRect();
      const botones = [...li.querySelectorAll(":scope > button")].map((b) => ({ nombre: b.getAttribute("aria-label"), izq: Math.round(caja(b).left), der: Math.round(caja(b).right), arriba: Math.round(caja(b).top), abajo: Math.round(caja(b).bottom), ancho: Math.round(caja(b).width), alto: Math.round(caja(b).height) }));
      const titulo = li.querySelector("a b");
      return { botones, enlaceDer: Math.round(caja(li.querySelector("a")).right), tituloAncho: Math.round(caja(titulo).width), tituloEntero: titulo.scrollHeight <= titulo.clientHeight + 1, meta: li.querySelector("a small").innerText.replace(/\s+/g, " ").trim() };
    });
    console.log("  ", JSON.stringify(medida));
    comprobar(medida.botones.length === 2 && medida.botones[0].nombre === `Más acciones — ${TALLER}` && /^Voy/.test(medida.botones[1].nombre), "«···» y «Voy», en ese orden");
    // Lado a lado y pegados; en un teléfono angosto (360 o menos), uno sobre otro (OL-548).
    const [mas, voy] = medida.botones;
    comprobar(medida.botones.every((b) => b.ancho >= 44 && b.alto >= 44) && (ancho > 360 ? mas.der === voy.izq : mas.izq === voy.izq && mas.abajo <= voy.arriba), ancho > 360 ? "de 44 cada uno y pegados" : "de 44 cada uno, «···» sobre «Voy»");
    comprobar(medida.botones[1].der === ancho - 20 && medida.enlaceDer <= medida.botones[0].izq, `«Voy» sigue en el borde (termina en ${medida.botones[1].der}) y el enlace no pisa los botones`);
    // A 320 el título de este taller no cabe en sus dos líneas y termina en «…» (lo que cuesta el segundo botón); a 390, entero.
    if (ancho === 390) comprobar(medida.tituloEntero, `el título cabe en sus dos líneas (${medida.tituloAncho} px de ancho)`);
    else console.log(`   a ${ancho} al título le quedan ${medida.tituloAncho} px: ${medida.tituloEntero ? "cabe" : "se corta con «…»"}`);
    const lineas = await fila.locator("a small > span").evaluateAll((ss) => ss.map((x) => ({ texto: x.innerText.replace(/\s+/g, " ").trim(), cortada: [...x.children].some((h) => h.scrollWidth > h.clientWidth + 1) })));
    console.log("  ", JSON.stringify(lineas));
    // La sesión y el precio van en la línea del cuándo, tras la hora, y bajan enteros si no caben a su lado (OL-562).
    comprobar(lineas.length === 2 && /Sesión \d de \d\s+\$300$/.test(lineas[0].texto) && !lineas[0].cortada, `la sesión y el precio se leen enteros: «${lineas[0]?.texto}»`);
    const toque = await medidaToque(masDe(p, TALLER).first());
    comprobar(toque.arriba && toque.abajo && toque.izquierda && toque.derecha, "todo el «···» responde al toque");
    await foto(p, "15-taller-con-mas");
    await tocar(p, masDe(p, TALLER).first(), { centrar: false });
    await hojaMas(p).waitFor();
    comprobar((await hojaMas(p).locator("ul button b").allInnerTexts()).join("|") === "Ya fui|No me interesa" && (await hojaMas(p).getByRole("heading").innerText()) === TALLER, "la hoja lleva el título del taller y las dos respuestas");
    await foto(p, "16-hoja-de-taller");
    await tocar(p, hojaMas(p).getByRole("button", { name: /^Ya fui/ }), { centrar: false });
    await hojaMas(p).waitFor({ state: "detached" });
    await p.waitForTimeout(400);
    comprobar((await enlacesTaller(p).count()) === 0, "tras «Ya fui» el taller ya no sale en Inicio: ni en Hoy ni en ningún día");
    comprobar((await textoPie(p)) === "Ya fuiste a 1 · Ver", `el pie lo cuenta: ${await textoPie(p)}`);
    const aviso = p.getByRole("status").filter({ hasText: "Ya fuiste a" });
    comprobar((await aviso.count()) === 1, "aviso con «Deshacer»");
    await llevarA(p, pie(p), 420);
    await foto(p, "17-taller-tras-ya-fui");
    await tocar(p, aviso.getByRole("button", { name: "Deshacer" }), { centrar: false });
    await p.waitForTimeout(400);
    await abrirDiasDelTaller(p);
    comprobar((await enlacesTaller(p).count()) === antes && (await textoPie(p)) === null, "«Deshacer» devuelve todas sus sesiones y quita el pie");
    await cerrar(p, `taller en Inicio ${ancho}`);
  }
  // El miércoles 7 el taller todavía no empieza: no se puede haber ido. La hoja ofrece solo «No me interesa».
  console.log("\nInicio con un taller que no ha empezado, 390");
  p = await abrir("/");
  await abrirDiasDelTaller(p);
  comprobar((await masDe(p, TALLER).count()) >= 1, "su renglón lleva «···»");
  await tocar(p, masDe(p, TALLER).first());
  await hojaMas(p).waitFor();
  comprobar((await hojaMas(p).locator("ul button b").allInnerTexts()).join("|") === "No me interesa", "la hoja trae solo «No me interesa»");
  await foto(p, "18-hoja-de-taller-sin-empezar");
  await cerrar(p, "taller sin empezar");

  // ---------- Con la letra del iPhone ----------
  // En iPhone la letra de fábrica es de 17 (aquí, 16): todo el texto sale un 6 % más grande y el «···» le quita sitio al cuándo. La nota larga
  // («Últimos días · hasta el sáb 10 de oct») no se recorta: parte renglón. A 390 y a 375 (el iPhone más angosto).
  for (const ancho of [390, 375]) {
    console.log(`\nInicio con la letra del iPhone (17), ${ancho}`);
    p = await abrir("/", { ancho });
    await p.addStyleTag({ content: "html { font-size: 17px !important; }" });
    await p.waitForTimeout(600);
    await bloque(p).waitFor();
    const notas = await bloque(p).locator("li a small > span:first-child").evaluateAll((ss) =>
      ss.map((s) => {
        const b = s.querySelector("b");
        const caja = b.getBoundingClientRect();
        const icono = s.querySelector("svg").getBoundingClientRect();
        return { texto: b.innerText.replace(/\s+/g, " ").trim(), recortado: b.scrollWidth > b.clientWidth + 1 || caja.right > s.getBoundingClientRect().right + 1, renglones: b.getClientRects().length > 1 ? b.getClientRects().length : Math.round(caja.height / parseFloat(getComputedStyle(b).lineHeight)), iconoArriba: Math.round(icono.top - caja.top), derecha: Math.round(caja.right), boton: Math.round(s.closest("li").querySelector("button").getBoundingClientRect().left) };
      }),
    );
    console.log("  ", JSON.stringify(notas));
    comprobar(notas.length === 3 && notas.every((n) => !n.recortado && n.derecha <= n.boton), "ningún cuándo se recorta ni pisa el «···»");
    comprobar(notas.every((n) => n.iconoArriba >= 0 && n.iconoArriba <= 5), "el icono va a la altura del primer renglón");
    // Solo parte renglón el cuándo que no cabe: los cortos siguen en una línea.
    comprobar(notas[1].renglones === 1 && notas[2].renglones === 1, `«${notas[1].texto}» y «${notas[2].texto}» siguen en una línea`);
    await llevarA(p, bloque(p), 150);
    await foto(p, "14-letra-de-iphone");
    await cerrar(p, `letra del iPhone ${ancho}`);
  }

  // ---------- Privacidad ----------
  p = await abrir("/privacidad");
  const linea = p.locator("li", { hasText: "Lo que contestas para ordenar tu Inicio" });
  comprobar((await linea.count()) === 1, "privacidad dice que se guarda lo contestado");
  await llevarA(p, linea, 300);
  await foto(p, "13-privacidad");
  await cerrar(p, "privacidad");
} catch (e) {
  console.error(e);
  fallos.push(String(e));
} finally {
  await browser?.close();
  for (const h of hijos) h.kill();
}
console.log(fallos.length ? `\n${fallos.length} comprobaciones fallaron:\n- ${fallos.join("\n- ")}` : "\ntodas las comprobaciones pasaron");
process.exit(fallos.length ? 1 : 0);
