// Capturas de la bitácora 561 (OL-527): la campaña «Tu año» de diciembre de punta a punta contra el respaldo local (la sesión de la
// administración; `RESPALDO_HISTORIAL=1 RESPALDO_INSTAGRAM_SEMANA=1`: el museo de demo con su historial), con la API de Instagram y la página de
// Facebook DE MENTIRA del respaldo y el trabajador de verdad (`/api/redes/correr`, con un CRON_SECRET inventado). Nunca se llama a Instagram ni a
// Facebook. El reloj del respaldo es el miércoles 7 de octubre: la campaña de prueba cae esa semana (el viernes 9 a las 12:00 pm).
//   1. el guion de siembra (`scripts/redes/campana-tu-anio.mjs`) con un calendario inventado: sin `--escribir` solo imprime; con él, guarda;
//   2. la pestaña «Semana» con el bloque de la campaña; la hoja del lugar; «Mover» al sábado 10 a las 4:00 pm; «Quitar»; «Volver a programar»;
//   3. su hora llega (se adelanta su trabajo en la cola) y el trabajador lo publica: su fila queda «Publicado».
// Chrome real (playwright-core), 390×844 a 2×, toques por coordenadas.
//   node scripts/ops/auditoria-ui/capturar-campana-tu-anio.mjs <raíz del árbol> <carpeta de salida>
// SIN_BUILD=1 usa el `.next` que ya hay (compilado contra http://127.0.0.1:8889). Correrlo en un árbol SIN `.env`.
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
const { ADMIN, cookieDe, LLAVE_SERVICIO, L_LEONORA } = await import(path.join(RAIZ, "scripts/ops/auditoria-ui/respaldo-local/fixture.mjs"));
const NEXT = path.join(RAIZ, "node_modules/next/dist/bin/next");
const AQUI = path.join(RAIZ, "scripts/ops/auditoria-ui");
const AHORA = "2026-10-07T16:00:00Z"; // miércoles 7 de octubre, 10:00 en San Luis Potosí (el reloj del respaldo)
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const CRON = "secreto-inventado-527";
fs.mkdirSync(SALIDA, { recursive: true });

const hijos = [];
process.on("exit", () => hijos.forEach((h) => h.exitCode === null && h.kill()));
const lanzar = (args, env) => {
  const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let salida = "";
  h.stdout.on("data", (d) => (salida += d));
  h.stderr.on("data", (d) => (salida += d));
  h.registro = () => salida.slice(-4000);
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

const carpetaFotos = fs.mkdtempSync(path.join(os.tmpdir(), "ol527-fotos-"));
await (await import("./respaldo-local/fotos-historial.mjs")).dibujarFotosHistorial(carpetaFotos);
await (await import("./respaldo-local/fotos-instagram.mjs")).dibujarFotosInstagram(carpetaFotos);

const [pr, pa] = [8889, await puertoLibre()];
const respaldo = `http://127.0.0.1:${pr}`;
const base = `http://127.0.0.1:${pa}`;
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `--require=${path.join(AQUI, "reloj-fijo.cjs")}` };
const datos = { RESPALDO_HISTORIAL: "1", RESPALDO_INSTAGRAM_SEMANA: "1", RESPALDO_CARRUSEL_DIR: carpetaFotos, RESPALDO_URL: respaldo };
const app = { NEXT_PUBLIC_SUPABASE_URL: respaldo, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", SUPABASE_SERVICE_ROLE_KEY: LLAVE_SERVICIO };
const instagram = { INSTAGRAM_API_URL: `${respaldo}/graph`, INSTAGRAM_TOKEN: "token-inventado", INSTAGRAM_USER_ID: "17841400000000458", FACEBOOK_PAGE_ID: "1374800000000461", CRON_SECRET: CRON };
const r = lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(pr)], { ...reloj, ...datos });
await esperar(`${respaldo}/rest/v1/eventos?select=id&limit=1`, r);
if (!process.env.SIN_BUILD) {
  process.stdout.write("compilando… ");
  const b = spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
  if (b.status !== 0) throw new Error((b.stdout + b.stderr).slice(-4000));
  console.log("listo");
}
const s = lanzar([NEXT, "start", "-p", String(pa)], { ...app, ...reloj, ...instagram });
await esperar(`${base}/entrar`, s);

const servicio = { apikey: LLAVE_SERVICIO, Authorization: `Bearer ${LLAVE_SERVICIO}` };
const leer = async (ruta) => (await fetch(`${respaldo}/rest/v1/${ruta}`, { headers: servicio })).json();
const fallas = [];
const errores = [];
const recorrido = [];
const comprobar = (ok, que) => {
  console.log(`     ${ok ? "ok" : "FALLA"} · ${que}`);
  if (!ok) fallas.push(que);
};

// 1 · El guion de siembra con un calendario inventado (el museo de demo el viernes 9 a las 12:00 pm y un lugar del respaldo con pocos eventos).
const lugares = await leer("lugares?select=id,slug,nombre");
const leonora = lugares.find((l) => l.id === L_LEONORA);
const otro = lugares.find((l) => l.id !== L_LEONORA && l.slug);
const csv = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ol527-csv-")), "calendario.csv");
fs.writeFileSync(csv, `dia,hora,nombre,slug,eventos_hoy,eventos_ese_dia\n2026-10-09,12:00,"${leonora.nombre}",${leonora.slug},9,9\n2026-10-09,16:00,"${otro.nombre}",${otro.slug},0,0\n2026-10-06,12:00,Ya pasó,${leonora.slug},9,9\n`);
const guion = (extra) => spawnSync(process.execPath, ["scripts/redes/campana-tu-anio.mjs", csv, "--ahora", AHORA, ...extra], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8" });
const simulado = guion([]);
console.log(simulado.stdout + simulado.stderr);
fs.writeFileSync(path.join(SALIDA, "guion-sin-escribir.txt"), simulado.stdout + simulado.stderr);
comprobar(simulado.status === 0 && /SIN ESCRIBIR/.test(simulado.stdout) && (await leer("instagram_campana?select=id")).length === 0, "sin --escribir solo imprime: no guarda nada");
comprobar(/entra\s+2026-10-09 12:00\s+Museo Leonora Carrington/.test(simulado.stdout), "el museo de demo entra");
comprobar(/FUERA\s+2026-10-06/.test(simulado.stdout), "un renglón en el pasado queda fuera");
const escrito = guion(["--escribir"]);
console.log(escrito.stdout + escrito.stderr);
fs.writeFileSync(path.join(SALIDA, "guion-escribir.txt"), escrito.stdout + escrito.stderr);
const filas = await leer("instagram_campana?select=id,lugar_id,estado,trabajo_id,programado_para");
const fila = filas.find((x) => x.lugar_id === L_LEONORA);
comprobar(escrito.status === 0 && !!fila && fila.estado === "programado" && fila.programado_para === "2026-10-09T18:00:00.000Z", "con --escribir queda programado el viernes 9 a las 12:00 pm (18:00 UTC)");
const trabajo = (await leer(`redes_trabajos?select=id,estado,siguiente_en,pedido&id=eq.${fila?.trabajo_id}`))[0];
comprobar(!!trabajo && trabajo.estado === "en_cola" && trabajo.siguiente_en === fila.programado_para && trabajo.pedido?.pieza === "tu-anio" && trabajo.pedido?.campana === fila.id, "su trabajo espera en la cola a su hora, con la pieza y la campaña");
const otraVez = guion(["--escribir"]);
comprobar(/0 programados · \d+ ya estaban/.test(otraVez.stdout) && (await leer("instagram_campana?select=id")).length === filas.length, "sembrar otra vez no duplica nada");

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--hide-scrollbars"] });
async function contexto() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, locale: "es-MX", timezoneId: "America/Mexico_City" });
  await ctx.clock.setFixedTime(new Date(AHORA));
  await ctx.addCookies([{ name: "sb-127-auth-token", value: cookieDe(ADMIN), url: base }]);
  await ctx.route("**/_vercel/**", (q) => q.fulfill({ contentType: "text/javascript", body: "" }));
  const IMAGEN = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#b9b4a8"/></svg>';
  await ctx.route((u) => u.hostname !== "127.0.0.1", (q) => (q.request().resourceType() === "image" ? q.fulfill({ contentType: "image/svg+xml", body: IMAGEN }) : q.fulfill({ status: 204, body: "" })));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errores.push(String(e.message).slice(0, 300)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource: the server responded with a status of 404/.test(m.text()) && errores.push(`consola: ${m.text().slice(0, 300)}`));
  return { ctx, page };
}
const quieto = async (page, ms = 700) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
};
async function tocar(page, loc, que) {
  await loc.first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = await loc.first().boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  const debajo = await page.evaluate(([px, py]) => { const e = document.elementFromPoint(px, py); return e ? (e.closest("a,button")?.textContent ?? e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60) : null; }, [x, y]);
  await page.mouse.click(x, y);
  recorrido.push(`${que} → ${debajo}`);
}
const foto = async (page, nombre) => {
  await quieto(page);
  await page.screenshot({ path: path.join(SALIDA, `${nombre}.png`) });
  console.log("  ", nombre);
};
const texto = async (l) => (await l.first().innerText()).replace(/\s+/g, " ").trim();
const semana = async (page) => {
  await page.goto(`${base}/admin/instagram?pestana=semana`, { waitUntil: "load" });
  const titulo = page.getByRole("heading", { name: /Campaña «Tu año»/ });
  await titulo.waitFor({ timeout: 30000 });
  await quieto(page);
  // Hasta el fondo: el bloque va al final de la pestaña.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await quieto(page, 400);
  return titulo;
};
const bloque = (page) => page.locator("section", { has: page.getByRole("heading", { name: /Campaña «Tu año»/ }) });
const abrir = async (page) => {
  await tocar(page, bloque(page).getByRole("link", { name: new RegExp(leonora.nombre.replace(/[()]/g, "\\$&")) }), "renglón del museo");
  const hoja = page.getByRole("dialog", { name: leonora.nombre });
  await hoja.waitFor();
  await quieto(page, 400);
  return hoja;
};
const filaAhora = async () => (await leer(`instagram_campana?select=id,estado,motivo,trabajo_id,programado_para&id=eq.${fila.id}`))[0];

try {
  const { ctx, page } = await contexto();
  // 2 · La pestaña «Semana» con el bloque, la hoja, Mover, Quitar y Volver a programar.
  await semana(page);
  const t = await texto(bloque(page));
  console.log("     bloque:", t);
  comprobar(/1 lugar el vie 9 de oct · 1 programado/.test(t), "el resumen de toda la campaña");
  const ultimo = await bloque(page).getByRole("link").last().boundingBox();
  console.log("     fondo:", JSON.stringify(await page.evaluate(() => ({ y: scrollY, alto: innerHeight, doc: document.documentElement.scrollHeight }))), JSON.stringify(ultimo));
  comprobar(!!ultimo && ultimo.y + ultimo.height <= 844, "al fondo de la pestaña, el renglón de la campaña cabe entero");
  comprobar(/Vie 9 · 12:00 pm · Tu año/.test(t) && /Programado/.test(t), "el renglón dice su día, su hora y «Programado»");
  await foto(page, "01-semana-con-campana");
  let hoja = await abrir(page);
  comprobar((await hoja.getByRole("button", { name: "Quitar" }).count()) === 1 && (await hoja.getByRole("button", { name: "Mover" }).count()) === 1, "la hoja trae «Quitar» y «Mover»");
  await tocar(page, hoja.getByRole("button", { name: "Sáb 10", exact: true }), "Sáb 10");
  await tocar(page, hoja.getByRole("button", { name: "4:00 pm", exact: true }), "4:00 pm");
  await foto(page, "02-hoja-mover");
  await tocar(page, hoja.getByRole("button", { name: "Mover" }), "Mover");
  await hoja.waitFor({ state: "detached", timeout: 15000 });
  let f = await filaAhora();
  const tr = (await leer(`redes_trabajos?select=id,siguiente_en&id=eq.${f.trabajo_id}`))[0];
  comprobar(f.programado_para === "2026-10-10T22:00:00.000Z" && tr?.id === fila.trabajo_id && tr.siguiente_en === f.programado_para, "«Mover»: el sábado 10 a las 4:00 pm, el mismo trabajo a la nueva hora");
  await semana(page);
  comprobar(/Sáb 10 · 4:00 pm · Tu año/.test(await texto(bloque(page))), "el renglón ya dice el sábado 10 a las 4:00 pm");
  hoja = await abrir(page);
  await tocar(page, hoja.getByRole("button", { name: "Quitar" }), "Quitar");
  await hoja.waitFor({ state: "detached", timeout: 15000 });
  f = await filaAhora();
  comprobar(f.estado === "quitado" && !f.trabajo_id && (await leer(`redes_trabajos?select=id&id=eq.${fila.trabajo_id}`)).length === 0, "«Quitar»: la fila queda quitada y su trabajo sale de la cola");
  await semana(page);
  comprobar(/Quitado/.test(await texto(bloque(page))) && /Ningún lugar programado · 1 quitado/.test(await texto(bloque(page))), "el renglón dice «Quitado» y el resumen, «Ningún lugar programado · 1 quitado»");
  await foto(page, "03-quitado");
  hoja = await abrir(page);
  comprobar((await hoja.getByRole("button", { name: "Volver a programar" }).count()) === 1, "quitado, la hoja ofrece «Volver a programar»");
  await tocar(page, hoja.getByRole("button", { name: "Volver a programar" }), "Volver a programar");
  await hoja.waitFor({ state: "detached", timeout: 15000 });
  f = await filaAhora();
  comprobar(f.estado === "programado" && !!f.trabajo_id, "«Volver a programar»: otra vez programado, con su trabajo");

  // 3 · Llega su hora (se adelanta su trabajo) y el trabajador lo publica en el Instagram de mentira.
  await fetch(`${respaldo}/rest/v1/redes_trabajos?id=eq.${f.trabajo_id}`, { method: "PATCH", headers: { ...servicio, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ siguiente_en: new Date(Date.parse(AHORA) - 1000).toISOString() }) });
  let estado = null;
  for (let i = 0; i < 40 && estado !== "publicado" && estado !== "fallido"; i++) {
    await fetch(`${base}/api/redes/correr`, { headers: { Authorization: `Bearer ${CRON}` } });
    estado = (await leer(`redes_trabajos?select=estado&id=eq.${f.trabajo_id}`))[0]?.estado;
    if (estado !== "publicado" && estado !== "fallido") await new Promise((ok) => setTimeout(ok, 500));
  }
  f = await filaAhora();
  comprobar(estado === "publicado" && f.estado === "publicado", `el trabajador lo publicó y su fila queda «Publicado» (${estado} · ${f.estado} · ${f.motivo ?? "sin motivo"})`);
  const pubs = await leer(`instagram_publicaciones?select=formato,estado,pieza&lugar_id=eq.${L_LEONORA}`);
  comprobar(pubs.filter((x) => x.pieza === "tu-anio" && x.estado === "publicada").map((x) => x.formato).sort().join() === "4x5,9x16", "salieron la felicitación 4:5 y su historia, anotadas como «Tu año»");
  await semana(page);
  comprobar(/Publicado/.test(await texto(bloque(page))) && /1 publicado/.test(await texto(bloque(page))), "el renglón y el resumen dicen «Publicado»");
  await foto(page, "04-publicado");
  hoja = await abrir(page);
  comprobar((await hoja.getByRole("button", { name: /Quitar|Mover/ }).count()) === 0 && /Ya salió en Instagram: ya no se cambia\./.test(await texto(hoja)), "publicado, la hoja ya no ofrece «Quitar» ni «Mover»");
  await ctx.close();
} finally {
  await browser.close();
  fs.writeFileSync(path.join(SALIDA, "recorrido.txt"), `${recorrido.join("\n")}\n\n${fallas.length ? `FALLAS:\n${fallas.join("\n")}` : "todo bien"}\n${errores.length ? `errores:\n${errores.join("\n")}` : "sin errores de página ni de consola"}\n`);
}
console.log(errores.length ? `errores de página: ${errores.length}` : "sin errores de página");
console.log(fallas.length ? `FALLAS: ${fallas.length}` : "todo bien");
process.exit(fallas.length ? 1 : 0);
