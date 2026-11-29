// Capturas de la bitácora 552 (OL-518): la semana de Instagram publica los eventos sin cartel con el cartel de la app. La app compilada contra el
// respaldo local (`RESPALDO_HISTORIAL=1 RESPALDO_INSTAGRAM_SEMANA=1 RESPALDO_IG_MATERIAL=1`; sus carteles del historial son direcciones del Storage
// de producción, que la app local no puede bajar: para la app son eventos SIN cartel, justo el caso de esta pieza), el reloj fijo el JUEVES 8 de
// octubre a las 10:30 de San Luis Potosí y la sesión de la administración. Abre «La que viene» (se arma al abrirla con `armarSemana`) y «Esta
// semana», mira que los días de evento ya no descansen («Ningún evento de ese día tiene cartel.» ya no existe) y que su renglón diga «con el cartel
// de la app», con la miniatura del cartel de la app; abre la hoja de uno. Chrome real (playwright-core), 390×844 a 2×.
//   node scripts/ops/auditoria-ui/capturar-semana-sin-cartel.mjs <raíz del árbol> <carpeta de salida>
// SIN_BUILD=1 usa el `.next` que ya hay. Correrlo en un árbol SIN `.env`.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const [RAIZ, SALIDA] = process.argv.slice(2).map((p) => path.resolve(p));
if (fs.existsSync(path.join(RAIZ, ".env"))) {
  console.error("hay un .env en el árbol: la app cargaría llaves reales. Córrelo en un árbol sin .env");
  process.exit(1);
}
const { chromium } = await import(path.join(RAIZ, "node_modules/playwright-core/index.mjs"));
const { ADMIN, cookieDe } = await import(path.join(RAIZ, "scripts/ops/auditoria-ui/respaldo-local/fixture.mjs"));
const NEXT = path.join(RAIZ, "node_modules/next/dist/bin/next");
const AQUI = path.join(RAIZ, "scripts/ops/auditoria-ui");
const AHORA = "2026-10-08T16:30:00Z"; // jueves 8 de octubre, 10:30 en San Luis Potosí
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
fs.mkdirSync(SALIDA, { recursive: true });

const hijos = [];
process.on("exit", () => hijos.forEach((h) => h.exitCode === null && h.kill()));
const lanzar = (args, env) => {
  const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let salida = "";
  h.stdout.on("data", (d) => (salida += d));
  h.stderr.on("data", (d) => (salida += d));
  h.registro = () => salida.slice(-6000);
  hijos.push(h);
  return h;
};
const puertoLibre = () => new Promise((ok) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });
async function esperar(url, h) {
  for (let i = 0; i < 300; i++) {
    if (h.exitCode !== null) throw new Error(`se cerró\n${h.registro()}`);
    try { if ((await fetch(url)).status < 500) return; } catch {}
    await new Promise((ok) => setTimeout(ok, 200));
  }
  throw new Error(`no respondió: ${url}\n${h.registro()}`);
}

const carpetaFotos = fs.mkdtempSync(path.join(os.tmpdir(), "ol518-fotos-"));
await (await import("./respaldo-local/fotos-historial.mjs")).dibujarFotosHistorial(carpetaFotos);
await (await import("./respaldo-local/fotos-instagram.mjs")).dibujarFotosInstagram(carpetaFotos);

const [pr, pa] = [await puertoLibre(), await puertoLibre()];
const respaldo = `http://127.0.0.1:${pr}`;
const base = `http://127.0.0.1:${pa}`;
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `--require=${path.join(AQUI, "reloj-fijo.cjs")}` };
const datos = { RESPALDO_HISTORIAL: "1", RESPALDO_INSTAGRAM_SEMANA: "1", RESPALDO_IG_MATERIAL: "1", RESPALDO_CARRUSEL_DIR: carpetaFotos, RESPALDO_URL: respaldo };
const app = { NEXT_PUBLIC_SUPABASE_URL: respaldo, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", SUPABASE_SERVICE_ROLE_KEY: "llave-servicio-inventada" };
const r = lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(pr)], { ...reloj, ...datos });
await esperar(`${respaldo}/rest/v1/eventos?select=id&limit=1`, r);
if (!process.env.SIN_BUILD) {
  process.stdout.write("compilando… ");
  const b = spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
  if (b.status !== 0) throw new Error((b.stdout + b.stderr).slice(-4000));
  console.log("listo");
}
const s = lanzar([NEXT, "start", "-p", String(pa)], { ...app, ...reloj });
await esperar(`${base}/entrar`, s);

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--hide-scrollbars"] });
const errores = [];
const fallas = [];
const recorrido = [];
const comprobar = (ok, que) => {
  console.log(`     ${ok ? "ok" : "FALLA"} · ${que}`);
  recorrido.push(`${ok ? "ok" : "FALLA"} · ${que}`);
  if (!ok) fallas.push(que);
};
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, locale: "es-MX", timezoneId: "America/Mexico_City" });
await ctx.clock.setFixedTime(new Date(AHORA));
await ctx.addCookies([{ name: "sb-127-auth-token", value: cookieDe(ADMIN), url: base }]);
await ctx.route("**/_vercel/**", (q) => q.fulfill({ contentType: "text/javascript", body: "" }));
const IMAGEN = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#b9b4a8"/></svg>';
await ctx.route((u) => u.hostname !== "127.0.0.1", (q) => (q.request().resourceType() === "image" ? q.fulfill({ contentType: "image/svg+xml", body: IMAGEN }) : q.fulfill({ status: 204, body: "" })));
const page = await ctx.newPage();
page.on("pageerror", (e) => errores.push(String(e.message).slice(0, 300)));
page.on("console", (m) => m.type() === "error" && !/Failed to load resource: the server responded with a status of 404/.test(m.text()) && errores.push(`consola: ${m.text().slice(0, 300)}`));

const foto = async (nombre) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  await page
    .waitForFunction(() => [...document.querySelectorAll("main img, [role=dialog] img")].filter((i) => i.loading !== "lazy" || i.getBoundingClientRect().top < innerHeight).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 45000 })
    .catch(() => comprobar(false, `${nombre}: las imágenes cargaron`));
  await page.screenshot({ path: path.join(SALIDA, `${nombre}.png`) });
  console.log("  ", nombre);
};
const SEMANA = `${base}/admin/instagram?ciudad=san-luis-potosi`;
const abrir = async (url) => {
  await page.goto(url, { waitUntil: "load" });
  await page.locator("main li").first().waitFor({ timeout: 45000 });
};
const conApp = () => page.locator("main li", { hasText: "con el cartel de la app" });

try {
  // ---- 1. La que viene: se arma al abrirla. Sus días de evento (los carteles del respaldo no se pueden bajar) salen con el cartel de la app.
  await abrir(`${SEMANA}&semana=viene`);
  const todo = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  comprobar(!/tiene cartel\./.test(todo), "ningún día descansa por falta de cartel («Ningún evento… tiene cartel.» ya no sale)");
  const n = await conApp().count();
  const lineas = await conApp().evaluateAll((ls) => ls.map((l) => l.innerText.replace(/\s+/g, " ").trim()));
  comprobar(n > 0, `${n} días dicen «con el cartel de la app»: ${lineas.map((l) => `«${l.slice(0, 90)}»`).join("; ")}`);
  const primero = conApp().first();
  await primero.evaluate((e) => e.scrollIntoView({ block: "center" }));
  const mini = await primero.locator("img").first().getAttribute("src");
  comprobar(/\/api\/instagram\//.test(decodeURIComponent(mini ?? "")), `su miniatura es el cartel de la app: ${decodeURIComponent(mini ?? "").slice(0, 90)}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await foto("03-semana-viene-390");
  await primero.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await foto("04-semana-viene-dia-con-cartel-de-la-app-390");

  // ---- 2. La hoja de ese día: la imagen que saldría (el cartel de la app) y por qué.
  const b = await primero.locator("a, button").first().boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  const hoja = page.getByRole("dialog").last();
  await hoja.waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  const tHoja = (await hoja.innerText()).replace(/\s+/g, " ");
  comprobar(/cartel de la app/.test(tHoja), `la hoja dice por qué: «${(tHoja.match(/[^.]*cartel de la app[^.]*\./) ?? [""])[0].trim()}»`);
  await foto("05-hoja-dia-con-cartel-de-la-app-390");

  // ---- 3. Esta semana (hoy jueves): lo que ya estaba armado no se toca.
  await abrir(SEMANA);
  await foto("06-semana-esta-390");

  comprobar(!errores.length, `sin errores de página ni de consola${errores.length ? `: ${errores.join(" | ")}` : ""}`);
} finally {
  fs.writeFileSync(path.join(SALIDA, "recorrido.txt"), recorrido.join("\n") + "\n");
  await browser.close();
}
console.log(fallas.length ? `\n${fallas.length} FALLAS` : "\ntodo bien");
process.exit(fallas.length ? 1 : 0);
