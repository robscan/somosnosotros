// Capturas de la bitácora 564 (OL-530): ligar cada evento a sus artistas. La app compilada contra el respaldo local (RESPALDO_SIN_ARTISTA=1:
// las fichas de Jaime Galán, Franco Méndez Calvillo, Grupo ABBACO y «Luz», y cinco eventos próximos sin artista) con la sesión de la cuenta de
// administración del respaldo. Chrome real (playwright-core, channel: 'chrome'), 390×844 a 2×, toques reales (`tap` sobre el elemento).
//   1 · el alta de un evento que nombra a Jaime Galán: «Quién» lo propone listo para agregar;
//   2 · tras el toque: Jaime Galán elegido, con su ✕, y la propuesta se va;
//   3 · «Revisa» con «Quién: Jaime Galán»;
//   4 · Administración › Eventos sin artista: las sugerencias con «Ligar» y, sin sugerencia, el nombre del título o nada;
//   5 · tras «Ligar»: la línea «Ligado a …»;
//   6 · la portada de Administración: «Eventos sin artista» en Herramientas.
// node scripts/ops/auditoria-ui/capturar-ligar-artistas.mjs <raíz del árbol> <carpeta de salida>
// Compila `.next` contra el respaldo (SIN_BUILD=1 usa el `.next` que ya hay). Correrlo en un árbol SIN `.env`.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const [RAIZ, SALIDA] = process.argv.slice(2).map((p) => path.resolve(p));
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: la app cargaría llaves reales. Córrelo en un árbol sin .env"); process.exit(1); }
const { chromium } = await import(path.join(RAIZ, "node_modules/playwright-core/index.mjs"));
const { ADMIN, cookieDe } = await import(path.join(RAIZ, "scripts/ops/auditoria-ui/respaldo-local/fixture.mjs"));
const NEXT = path.join(RAIZ, "node_modules/next/dist/bin/next");
const AQUI = path.join(RAIZ, "scripts/ops/auditoria-ui");
const AHORA = "2026-12-09T16:00:00Z"; // miércoles 9 de diciembre, 10:00 en San Luis Potosí: «Este viernes» es el 11
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
fs.mkdirSync(SALIDA, { recursive: true });

const hijos = [];
process.on("exit", () => hijos.forEach((h) => h.exitCode === null && h.kill()));
const lanzar = (args, env) => {
  const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let salida = "";
  h.stdout.on("data", (d) => (salida += d));
  h.stderr.on("data", (d) => (salida += d));
  h.registro = () => salida.slice(-3000);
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

const [pr, pa] = [await puertoLibre(), await puertoLibre()];
const respaldo = `http://127.0.0.1:${pr}`;
const base = `http://127.0.0.1:${pa}`;
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `--require=${path.join(AQUI, "reloj-fijo.cjs")}` };
const app = { NEXT_PUBLIC_SUPABASE_URL: respaldo, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", SUPABASE_SERVICE_ROLE_KEY: "llave-servicio-inventada" };
const r = lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(pr)], { ...reloj, RESPALDO_SIN_ARTISTA: "1" });
await esperar(`${respaldo}/rest/v1/eventos?select=id&limit=1`, r);
if (!process.env.SIN_BUILD) {
  process.stdout.write("compilando… ");
  const b = spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
  if (b.status !== 0) throw new Error((b.stdout + b.stderr).slice(-3000));
  console.log("listo");
}
const s = lanzar([NEXT, "start", "-p", String(pa)], { ...app, ...reloj });
await esperar(`${base}/entrar`, s);

const IMAGEN = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#b9b4a8"/></svg>';
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--hide-scrollbars"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, locale: "es-MX", timezoneId: "America/Mexico_City" });
await ctx.clock.setFixedTime(new Date(AHORA));
await ctx.addCookies([{ name: "sb-127-auth-token", value: cookieDe(ADMIN), url: base }]);
await ctx.route("**/_vercel/**", (q) => q.fulfill({ contentType: "text/javascript", body: "" }));
await ctx.route((u) => u.hostname !== "127.0.0.1", (q) => (q.request().resourceType() === "image" ? q.fulfill({ contentType: "image/svg+xml", body: IMAGEN }) : q.abort()));
const page = await ctx.newPage();
const errores = [];
page.on("pageerror", (e) => errores.push(String(e.message).slice(0, 200)));
page.on("console", (m) => m.type() === "error" && errores.push(`consola: ${m.text().slice(0, 200)}`));

const quieto = async (ms = 700) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
};
const foto = async (nombre) => {
  await quieto();
  await page.screenshot({ path: path.join(SALIDA, `${nombre}.png`) });
  console.log("  ", nombre);
};
const ancho = () => page.evaluate(() => document.documentElement.scrollWidth);

try {
  // 1 · El alta sin cartel hasta «Revisa» y «Agregar artistas, descripción o enlace»: «Quién» propone a Jaime Galán.
  await page.goto(`${base}/nuevo/evento`, { waitUntil: "load" });
  await page.getByRole("button", { name: "No tengo cartel" }).tap();
  await page.getByRole("textbox", { name: "Nombre del evento" }).fill("Concierto navideño con Jaime Galán");
  await page.getByRole("button", { name: "Siguiente", exact: true }).tap();
  await page.getByRole("button", { name: /^Este viernes/ }).tap();
  await page.getByRole("group", { name: "Empieza" }).getByRole("button", { name: /^7:00/ }).tap();
  await page.getByRole("group", { name: "¿Cuánto dura?" }).getByRole("button", { name: "2 horas" }).tap();
  await page.getByLabel("Buscar el lugar").fill("teatro");
  await page.getByRole("option", { name: /Teatro de la Paz/ }).tap();
  await page.getByRole("button", { name: /^Gratis/ }).tap();
  await page.getByRole("heading", { name: "Concierto navideño con Jaime Galán" }).waitFor();
  await page.getByRole("button", { name: /Agregar artistas, descripción o enlace/ }).tap();
  const propuesta = page.getByRole("list", { name: "Fichas que nombra el evento" });
  await propuesta.waitFor();
  await foto("01-alta-quien-propone");
  console.log("     propuesta:", JSON.stringify(await propuesta.getByRole("button").allInnerTexts()), "ancho:", await ancho());
  // 2 · Un toque la agrega: queda elegida con su ✕ y la propuesta se va.
  await page.getByRole("button", { name: "Agregar a Jaime Galán" }).tap();
  await page.getByLabel("Quitar a Jaime Galán").waitFor();
  await propuesta.waitFor({ state: "detached" });
  await foto("02-alta-quien-agregado");
  // 3 · «Listo» vuelve a «Revisa», con «Quién: Jaime Galán».
  await page.getByRole("button", { name: "Listo", exact: true }).tap();
  await page.getByRole("heading", { name: "Concierto navideño con Jaime Galán" }).waitFor();
  await page.getByText("Jaime Galán", { exact: true }).waitFor();
  await foto("03-alta-revisa-quien");

  // 4 · Administración › Eventos sin artista.
  await page.goto(`${base}/admin/sin-artista?ciudad=todas`, { waitUntil: "load" });
  await page.getByRole("heading", { name: "Eventos sin artista" }).waitFor();
  await page.getByRole("button", { name: /^Ligar a Jaime Galán/ }).waitFor();
  await foto("04-admin-sin-artista");
  console.log("     renglones:", JSON.stringify(await page.locator("main section li").allInnerTexts()), "ancho:", await ancho());
  // 5 · «Ligar» a Jaime Galán: la línea lo confirma y el botón se va.
  await page.getByRole("button", { name: /^Ligar a Jaime Galán/ }).tap();
  await page.getByRole("status").filter({ hasText: "Ligado a Jaime Galán" }).waitFor();
  await foto("05-admin-ligado");
  // 6 · La portada de Administración, en Herramientas.
  await page.goto(`${base}/admin`, { waitUntil: "load" });
  await page.getByRole("link", { name: /Eventos sin artista/ }).waitFor();
  await page.getByRole("heading", { name: "Herramientas" }).evaluate((h) => h.scrollIntoView({ block: "start" }));
  await page.mouse.wheel(0, -60);
  await foto("06-admin-portada-herramientas");
  console.log("errores de página y consola:", errores.length ? errores : "ninguno");
} finally {
  await browser.close();
}
process.exit(0);
