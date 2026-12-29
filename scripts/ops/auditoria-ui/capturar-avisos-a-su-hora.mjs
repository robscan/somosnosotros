// Evidencia de OL-549 (bitácora 582, «Los avisos de hoy, a su hora»): la app real compilada contra el respaldo local, con el Chrome de la Mac a 390×844 y
// 320×844 (2×) y el reloj fijo en el miércoles 7 de octubre de 2026 a las 9:05 de la mañana de la ciudad. Recorre con toques reales (clic por coordenadas):
//   - Novedades abierta desde el aviso «3 nuevos de lo que sigues»: esos tres, arriba y con su punto; lo demás por día; abrir uno, decir «Voy» y volver.
//   - Ajustes › Avisos: la nota de abajo con los avisos encendidos, y la de siempre con ellos apagados en este teléfono.
// «Encendido» usa una suscripción inventada (el navegador sin ventana no tiene servicio de avisos). Nunca toca producción ni un `.env`.
//   node scripts/ops/auditoria-ui/capturar-avisos-a-su-hora.mjs <carpeta>     (SIN_COMPILAR=1 reutiliza la compilación anterior)
//   ANTES=1 en una copia del código anterior: las mismas pantallas («hoy-…»), sin comprobar lo nuevo, para ponerlas lado a lado.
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
const ANTES = process.env.ANTES === "1";
const AHORA = "2026-10-07T15:05:00Z";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36"; // un teléfono: con la de escritorio la fila diría «En esta computadora»
const NOTA = "Nunca de 9 pm a 9 am. Máximo uno al día, sin contar los de tus planes.";
if (!SALIDA) { console.error("uso: capturar-avisos-a-su-hora.mjs <carpeta>"); process.exit(1); }
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: córrelo en un árbol sin .env"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });

const puertoLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const hijos = [];
const lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: "ignore" }); hijos.push(h); return h; };
const esperar = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error("no arranca " + url); };
const fallos = [];
const comprobar = (si, texto) => { console.log(si ? "  ok" : "  FALLA", texto); if (!si) fallos.push(texto); };

const puertoRespaldo = Number(process.env.PUERTO_RESPALDO ?? 8949);
const llave = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString("base64url"); // inventada, con el formato de VAPID
const app = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${puertoRespaldo}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", NEXT_PUBLIC_VAPID_PUBLIC_KEY: llave };
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${path.join(AQUI, "reloj-fijo.cjs")}` };
let browser;
try {
  if (process.env.SIN_COMPILAR !== "1") {
    const compilar = () => spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
    const respaldo = lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(puertoRespaldo)], reloj);
    await esperar(`http://127.0.0.1:${puertoRespaldo}/rest/v1/eventos?select=id&limit=1`);
    let r = compilar();
    if (r.status !== 0 && /SecurityFatalError/.test(r.stdout + r.stderr)) r = compilar(); // el aviso de seguridad de Next corta solo la primera
    if (r.status !== 0) throw new Error(`next build falló\n${(r.stdout + r.stderr).slice(-3000)}`);
    respaldo.kill();
    await new Promise((ok) => setTimeout(ok, 500));
  }
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  let origen;
  /** Cada recorrido empieza con el respaldo y la app recién arrancados: Novedades todavía sin abrir y nada en la memoria del servidor. */
  async function empezar() {
    for (const h of hijos.splice(0)) h.kill();
    await new Promise((ok) => setTimeout(ok, 500));
    lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(puertoRespaldo)], { ...reloj, RESPALDO_LO_NUEVO: "1" });
    await esperar(`http://127.0.0.1:${puertoRespaldo}/rest/v1/eventos?select=id&limit=1`);
    const puerto = await puertoLibre();
    lanzar([NEXT, "start", "-p", String(puerto)], { ...app, ...reloj });
    origen = `http://127.0.0.1:${puerto}`;
    await esperar(origen + "/entrar");
  }
  async function abrir(url, { ancho = 390, push = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: ANDROID, locale: "es-MX", timezoneId: "America/Mexico_City" });
    await ctx.clock.setFixedTime(new Date(AHORA));
    await ctx.addCookies([{ name: "sb-127-auth-token", value: cookie, url: origen }]);
    if (push) await ctx.grantPermissions(["notifications"], { origin: origen });
    await ctx.addInitScript((si) => {
      if (si) PushManager.prototype.getSubscription = async () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/navegador-inventado" });
      else Object.defineProperty(Notification, "permission", { get: () => "default" }); // sin preguntar todavía: apagado, no bloqueado
    }, push);
    const page = await ctx.newPage();
    page.errores = [];
    page.abiertos = [];
    page.on("pageerror", (e) => page.errores.push(e.message));
    page.on("request", (r) => { if (r.url().endsWith("/api/avisos/abierto")) page.abiertos.push(r.postData()); });
    page.ancho = ancho;
    await page.goto(origen + url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    return page;
  }
  const tocar = async (p, loc) => {
    const c = await loc.boundingBox();
    const [x, y] = [c.x + c.width / 2, c.y + c.height / 2];
    const libre = await loc.evaluate((e, [px, py]) => { const t = document.elementFromPoint(px, py); return !!t && (e === t || e.contains(t)); }, [x, y]);
    if (!libre) comprobar(false, `algo tapa el control en (${Math.round(x)}, ${Math.round(y)})`);
    await p.mouse.click(x, y);
    await p.waitForTimeout(700);
  };
  const foto = async (p, nombre) => { await p.mouse.move(0, 0); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SALIDA, `${ANTES ? "hoy-" : ""}${nombre}-${p.ancho}.png`) }); };
  const cerrar = async (p, nombre) => {
    comprobar(p.errores.length === 0, `${nombre}: sin errores en la página ${p.errores.join(" | ")}`);
    comprobar(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nombre}: no se desborda a lo ancho`);
    await p.context().close();
  };

  // ---------- Novedades, abierta desde el aviso ----------
  const grupos = (p) => p.locator("main section").evaluateAll((ss) => ss.map((s) => ({ titulo: s.querySelector("h2").innerText,
    filas: [...s.querySelectorAll("li > a")].map((a) => ({ texto: a.innerText.replace(/\s+/g, " ").trim(), punto: getComputedStyle(a, "::after").width === "9px", va: a.getAttribute("href") })) })));
  const decir = (gs) => { for (const g of gs) { console.log("  ", g.titulo); for (const f of g.filas) console.log("     ", f.punto ? "•" : " ", f.texto); } };
  for (const ancho of [390, 320]) {
    console.log(`\nNovedades desde el aviso, ${ancho}`);
    await empezar();
    const p = await abrir("/novedades?desde=aviso&tipo=resumen", { ancho });
    const gs = await grupos(p);
    decir(gs);
    await foto(p, "01-novedades-desde-el-aviso");
    if (!ANTES) {
      comprobar(gs[0].titulo === "Nuevo de lo que sigues" && gs[0].filas.length === 3 && gs[0].filas.every((f) => f.punto), "los tres que cuenta el aviso, arriba y con su punto");
      comprobar(/^Nuevo en Teatro de la Paz Noche de danzón vie 9 /.test(gs[0].filas[0].texto) && /Festival de Jazz/.test(gs[0].filas[1].texto) && /Barro y maíz/.test(gs[0].filas[2].texto), "en su orden: el que empieza antes, el festival y lo que ya abrió");
      const todo = gs.flatMap((g) => g.filas.map((f) => f.texto)).join(" | ");
      comprobar(!/Trío de cuerdas|Gran cierre/.test(todo), "los actos no van aparte de su festival");
      comprobar(!/encuadernación/.test(todo), "lo que publicó ella no es novedad para ella");
      comprobar(new URL(p.url()).pathname + new URL(p.url()).search === "/novedades", `la dirección queda limpia: ${p.url().replace(origen, "")}`);
      comprobar(p.abiertos.join() === '{"tipo":"resumen"}', `la apertura se cuenta una vez, sin decir quién: ${p.abiertos.join()}`);
      if (ancho === 390) {
        await tocar(p, p.locator("main section li > a").first());
        await p.waitForURL(/\/eventos\/noche-de-danzon/);
        await p.waitForTimeout(800);
        await tocar(p, p.getByRole("button", { name: /^Voy/ }).first());
        await p.waitForTimeout(1200);
        await p.goBack({ waitUntil: "networkidle" });
        await p.waitForTimeout(1200);
        const tras = await grupos(p);
        comprobar(JSON.stringify(tras) === JSON.stringify(gs), "abrir uno, decir «Voy» y volver: los tres siguen arriba, donde estaban");
        if (JSON.stringify(tras) !== JSON.stringify(gs)) decir(tras);
        await foto(p, "02-novedades-al-volver");
        await p.reload({ waitUntil: "networkidle" });
        await p.waitForTimeout(1200);
        comprobar(p.abiertos.length === 1 && !p.url().includes("desde="), "ni volver ni recargar cuentan otra apertura");
        await p.goto(origen + "/", { waitUntil: "networkidle" });
        const campana = p.getByRole("link", { name: /^Novedades/ }).first();
        comprobar((await campana.getAttribute("aria-label")) === "Novedades", "en Inicio la campana ya no lleva punto");
      }
    }
    await cerrar(p, `Novedades ${ancho}`);
  }
  console.log("\nUna ficha abierta desde un aviso");
  await empezar();
  const ficha = await abrir("/eventos/noche-de-danzon?desde=aviso&tipo=nuevo");
  await tocar(ficha, ficha.getByRole("button", { name: /^Voy/ }).first());
  await ficha.waitForTimeout(1500);
  const direccion = ficha.url().replace(origen, "");
  await ficha.reload({ waitUntil: "networkidle" });
  await ficha.waitForTimeout(1200);
  if (ANTES) console.log(`   tras «Voy»: ${direccion}; al recargar van ${ficha.abiertos.length} aperturas contadas`);
  else comprobar(direccion === "/eventos/noche-de-danzon" && ficha.abiertos.join() === '{"tipo":"nuevo"}', `tras decir «Voy» la dirección sigue limpia (${direccion}) y recargar no cuenta otra apertura`);
  await cerrar(ficha, "Ficha desde un aviso");

  // ---------- Ajustes › Avisos ----------
  await empezar();
  for (const [nombre, push] of [["encendido", true], ["apagado", false]]) for (const ancho of [390, 320]) {
    console.log(`\nAjustes › Avisos, ${nombre}, ${ancho}`);
    const p = await abrir("/ajustes", { ancho, push });
    if (push && ancho === 390) await tocar(p, p.getByRole("switch", { name: "Mi fin de semana", exact: true })); // como en la captura firmada: todo encendido
    const titulo = p.getByRole("heading", { name: "Avisos" });
    await titulo.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 190));
    await p.waitForTimeout(700);
    if (!ANTES) {
      const nota = p.getByText(push ? NOTA : /^Apagados en este teléfono: no llega ninguno\./);
      comprobar((await nota.count()) === 1 && (await p.getByText(NOTA).count()) === (push ? 1 : 0), `la nota: «${(await nota.first().innerText()).trim()}»`);
      const [n, ciudad, cuenta] = await Promise.all([nota.boundingBox(), p.getByRole("button", { name: /^Ciudad/ }).boundingBox(), p.getByRole("heading", { name: "Cuenta" }).boundingBox()]);
      comprobar(n.y >= ciudad.y + ciudad.height && n.y + n.height <= cuenta.y, "debajo de la tarjeta de Avisos y antes de «Cuenta»");
    }
    await foto(p, `${push ? "03" : "04"}-ajustes-${nombre}`);
    await cerrar(p, `Ajustes ${nombre} ${ancho}`);
  }
} catch (e) {
  console.error(e);
  fallos.push(String(e));
} finally {
  await browser?.close();
  for (const h of hijos) h.kill();
}
console.log(fallos.length ? `\n${fallos.length} comprobaciones fallaron:\n- ${fallos.join("\n- ")}` : "\ntodas las comprobaciones pasaron");
process.exit(fallos.length ? 1 : 0);
