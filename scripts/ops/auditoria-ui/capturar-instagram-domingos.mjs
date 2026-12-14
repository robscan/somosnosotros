// Capturas de la bitácora 573 (OL-539): la semana de Instagram también publica los domingos. La app compilada contra el respaldo local
// (`RESPALDO_HISTORIAL=1 RESPALDO_INSTAGRAM_SEMANA=1 RESPALDO_IG_MATERIAL=1`), el reloj fijo el JUEVES 8 de octubre a las 10:30 de San Luis Potosí
// y la sesión de la administración. Antes de abrir, guarda el domingo 11 de «Esta semana» como lo guardaba el código de antes (un descanso sin
// motivo, `instagram_semana_guardar`): así se ve qué pasa con el domingo de la semana en curso. Abre «La que viene» (se arma al abrirla con la regla
// nueva: el domingo, el evento del día a las 9:00 am), «Esta semana» (el domingo que descansaba trae su sugerencia) y lo programa con toques reales
// («Programar» en su hoja; la base de mentira ya no lo rechaza). Chrome real (playwright-core), 390×844 a 2×.
//   node scripts/ops/auditoria-ui/capturar-instagram-domingos.mjs <raíz del árbol> <carpeta de salida>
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
// El árbol de trabajo de un agente no siempre tiene su node_modules (Node lo busca hacia arriba): el primero que lo tenga.
let MODULOS = RAIZ;
while (!fs.existsSync(path.join(MODULOS, "node_modules/next/dist/bin/next")) && path.dirname(MODULOS) !== MODULOS) MODULOS = path.dirname(MODULOS);
const { chromium } = await import(path.join(MODULOS, "node_modules/playwright-core/index.mjs"));
const { ADMIN, cookieDe, sesionDe } = await import(path.join(RAIZ, "scripts/ops/auditoria-ui/respaldo-local/fixture.mjs"));
const NEXT = path.join(MODULOS, "node_modules/next/dist/bin/next");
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

const carpetaFotos = fs.mkdtempSync(path.join(os.tmpdir(), "ol539-fotos-"));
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
const domingo = (n) => page.locator("main li", { hasText: `Dom ${n}` }).first();
const linea = async (l) => (await l.innerText()).replace(/\s+/g, " ").trim();
const tocar = async (l) => {
  await l.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  const b = await l.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
};

try {
  // ---- 0. El domingo 11 de esta semana, guardado como lo guardaba el código de antes de OL-539 (un descanso sin motivo).
  const guardado = await fetch(`${respaldo}/rest/v1/rpc/instagram_semana_guardar`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${sesionDe(ADMIN).access_token}`, apikey: "llave-anon-inventada" },
    body: JSON.stringify({ p_ciudad: "san-luis-potosi", p_casillas: [{ fecha: "2026-10-11", tipo: "descanso", hora: null, motivo: null }] }),
  });
  comprobar(guardado.ok && (await guardado.json()) === 1, "el domingo 11 queda guardado como descanso, como antes de OL-539");

  // ---- 1. La que viene: se arma al abrirla con la regla nueva. El domingo 18 lleva el evento del día a las 9:00 am.
  await abrir(`${SEMANA}&semana=viene`);
  const resumen = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  comprobar(!/el domingo descansa/.test(resumen), "el resumen ya no dice «el domingo descansa»");
  const d18 = await linea(domingo(18));
  comprobar(/Dom 18 · 9:00 am · Evento del día/.test(d18) || /Dom 18 · 9:00 am · Evento del día[\s\S]*No hay eventos ese día/.test(d18), `el domingo 18: «${d18.slice(0, 140)}»`);
  comprobar(!/Descanso|La cuenta descansa/.test(d18), "el domingo 18 no descansa por regla");
  const renglones = await page.locator("main li", { hasText: /^(Lun|Mar|Mié|Jue|Vie|Sáb|Dom|Hoy) \d+|·/ }).count();
  comprobar(renglones >= 7, `siete renglones (${renglones})`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await foto("01-la-que-viene-390");
  await domingo(18).evaluate((e) => e.scrollIntoView({ block: "center" }));
  await foto("02-la-que-viene-domingo-390");

  // ---- 2. Esta semana (hoy jueves 8): el domingo 11 que descansaba trae su sugerencia («Sin programar: prográmalo»).
  await abrir(SEMANA);
  const d11 = await linea(domingo(11));
  comprobar(/Dom 11 · 9:00 am · Evento del día/.test(d11), `el domingo 11 (descansaba): «${d11.slice(0, 140)}»`);
  await domingo(11).evaluate((e) => e.scrollIntoView({ block: "center" }));
  await foto("03-esta-semana-domingo-sugerido-390");

  // ---- 3. Tocar el domingo: su hoja con «Programar», y programarlo.
  if (/Sin programar/.test(d11)) {
    await tocar(domingo(11).locator("a, button").first());
    const hoja = page.getByRole("dialog").last();
    await hoja.waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    comprobar(/9:00 am/.test(await hoja.innerText()), "la hoja dice cuándo sale: el domingo a las 9:00 am");
    await foto("04-hoja-domingo-programar-390");
    await tocar(hoja.getByRole("button", { name: "Programar" }));
    await page.waitForTimeout(2500);
    await abrir(SEMANA);
    const despues = await linea(domingo(11));
    comprobar(/Dom 11 · 9:00 am · Evento del día/.test(despues) && /Programado/.test(despues), `programado: «${despues.slice(0, 140)}»`);
    await domingo(11).evaluate((e) => e.scrollIntoView({ block: "center" }));
    await foto("05-esta-semana-domingo-programado-390");
  } else {
    comprobar(false, "el domingo 11 trae su sugerencia para programar");
  }

  comprobar(!errores.length, `sin errores de página ni de consola${errores.length ? `: ${errores.join(" | ")}` : ""}`);
} finally {
  fs.writeFileSync(path.join(SALIDA, "recorrido.txt"), recorrido.join("\n") + "\n");
  await browser.close();
}
console.log(fallas.length ? `\n${fallas.length} FALLAS` : "\ntodo bien");
process.exit(fallas.length ? 1 : 0);
