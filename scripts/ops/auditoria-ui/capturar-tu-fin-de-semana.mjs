// Evidencia de OL-547 (bitácora 581, «Tu fin de semana»): la app real compilada contra el respaldo local, con el Chrome de la Mac a 390×844 y 320×844
// (2×) y el reloj fijo en el jueves 8 de octubre de 2026 a las 19:05 de la ciudad (y una segunda app en el sábado 10 a las 13:00, para quien toca el
// aviso tarde). Recorre con toques reales (clic por coordenadas, nunca `element.click()`):
//   - Inicio abierto desde el aviso: los tres planes, contestar cada uno, «Ver todo el fin de semana» y la vuelta al Inicio de siempre por su pestaña.
//   - Ajustes › Avisos: todo encendido, una palanca apagada, la hoja de ciudades y «En el teléfono» apagado.
// «En el teléfono» encendido usa una suscripción inventada (el navegador sin ventana no tiene servicio de avisos). Nunca toca producción ni un `.env`.
//   node scripts/ops/auditoria-ui/capturar-tu-fin-de-semana.mjs <carpeta>     (SIN_COMPILAR=1 reutiliza la compilación anterior)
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
const FIXTURE = "2026-10-07T16:00:00Z"; // el día del respaldo: sus fechas se cuentan desde aquí
const JUEVES = "2026-10-09T01:05:00Z";
const SABADO = "2026-10-10T19:00:00Z";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36"; // un teléfono: con la de escritorio la fila diría «En esta computadora»
if (!SALIDA) { console.error("uso: capturar-tu-fin-de-semana.mjs <carpeta>"); process.exit(1); }
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: córrelo en un árbol sin .env"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });

const puertoLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const hijos = [];
const lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: "ignore" }); hijos.push(h); return h; };
const esperar = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error("no arranca " + url); };
const fallos = [];
const comprobar = (si, texto) => { console.log(si ? "  ok" : "  FALLA", texto); if (!si) fallos.push(texto); };

const [puertoRespaldo, puertoJueves, puertoSabado] = [Number(process.env.PUERTO_RESPALDO ?? 8898), await puertoLibre(), await puertoLibre()];
const llave = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString("base64url"); // inventada, con el formato de VAPID
const app = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${puertoRespaldo}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", NEXT_PUBLIC_VAPID_PUBLIC_KEY: llave };
const reloj = (iso) => ({ RELOJ_FIJO: iso, TZ: "America/Mexico_City", NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${path.join(AQUI, "reloj-fijo.cjs")}` });
let browser;
try {
  lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(puertoRespaldo)], { ...reloj(FIXTURE), RESPALDO_FICHAS: "1", RESPALDO_URL: `http://127.0.0.1:${puertoRespaldo}` });
  await esperar(`http://127.0.0.1:${puertoRespaldo}/rest/v1/eventos?select=id&limit=1`);
  if (process.env.SIN_COMPILAR !== "1") {
    const compilar = () => spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
    let r = compilar();
    if (r.status !== 0 && /SecurityFatalError/.test(r.stdout + r.stderr)) r = compilar(); // el aviso de seguridad de Next corta solo la primera
    if (r.status !== 0) throw new Error(`next build falló\n${(r.stdout + r.stderr).slice(-3000)}`);
  }
  lanzar([NEXT, "start", "-p", String(puertoJueves)], { ...app, ...reloj(JUEVES) });
  lanzar([NEXT, "start", "-p", String(puertoSabado)], { ...app, ...reloj(SABADO) });
  const base = { jueves: `http://127.0.0.1:${puertoJueves}`, sabado: `http://127.0.0.1:${puertoSabado}` };
  await esperar(base.jueves + "/entrar");
  await esperar(base.sabado + "/entrar");
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  async function abrir(url, { ancho = 390, dia = "jueves", push = false, sesion = true } = {}) {
    const origen = base[dia];
    const ctx = await browser.newContext({ viewport: { width: ancho, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: ANDROID, locale: "es-MX", timezoneId: "America/Mexico_City" });
    await ctx.clock.setFixedTime(new Date(dia === "jueves" ? JUEVES : SABADO));
    if (sesion) await ctx.addCookies([{ name: "sb-127-auth-token", value: cookie, url: origen }]);
    if (push) await ctx.grantPermissions(["notifications"], { origin: origen });
    await ctx.addInitScript((si) => {
      if (si) PushManager.prototype.getSubscription = async () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/navegador-inventado" });
      else Object.defineProperty(Notification, "permission", { get: () => "default" }); // sin preguntar todavía: apagado, no bloqueado
    }, push);
    const page = await ctx.newPage();
    page.errores = [];
    page.on("pageerror", (e) => page.errores.push(e.message));
    page.ancho = ancho;
    await page.goto(origen + url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    return page;
  }
  const tocar = async (p, loc, { centrar = true } = {}) => {
    if (centrar) { await loc.evaluate((e) => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(250); }
    const c = await loc.boundingBox();
    const [x, y] = [c.x + c.width / 2, c.y + c.height / 2];
    const libre = await loc.evaluate((e, [px, py]) => { const t = document.elementFromPoint(px, py); return !!t && (e === t || e.contains(t)); }, [x, y]);
    if (!libre) comprobar(false, `algo tapa el control en (${Math.round(x)}, ${Math.round(y)})`);
    await p.mouse.click(x, y);
    await p.waitForTimeout(700);
  };
  const foto = async (p, nombre) => { await p.mouse.move(0, 0); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SALIDA, `${nombre}-${p.ancho}.png`) }); };
  const cerrar = async (p, nombre) => {
    comprobar(p.errores.length === 0, `${nombre}: sin errores en la página ${p.errores.join(" | ")}`);
    comprobar(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nombre}: no se desborda a lo ancho`);
    await p.context().close();
  };
  const limpio = (t) => t.replace(/\s+/g, " ").trim();
  const DEL_AVISO = "/?ver=tu-fin-de-semana&desde=aviso&tipo=fin_de_semana";
  const bloque = (p) => p.locator("main section", { has: p.getByRole("heading", { name: /^Tu fin de semana/ }) });
  const renglones = (p) => bloque(p).locator("li").evaluateAll((ls) => ls.map((l) => ({
    texto: l.querySelector("a").innerText.replace(/\s+/g, " ").trim(),
    botones: [...l.querySelectorAll(":scope > button")].map((b) => ({ nombre: b.getAttribute("aria-label"), ancho: Math.round(b.getBoundingClientRect().width), alto: Math.round(b.getBoundingClientRect().height) })),
    recorta: [...l.querySelectorAll("a small > span > b, a small > span > span:first-child:last-child")].some((x) => x.getBoundingClientRect().right > l.querySelector("a").getBoundingClientRect().right + 1),
  })));

  // ---------- Inicio, abierto desde el aviso ----------
  for (const ancho of [390, 320]) {
    console.log(`\nInicio desde el aviso, jueves, ${ancho}`);
    const p = await abrir(DEL_AVISO, { ancho });
    await bloque(p).waitFor();
    comprobar(limpio(await bloque(p).getByRole("heading").innerText()) === "Tu fin de semana · 3", "el título: «Tu fin de semana · 3»");
    const rs = await renglones(p);
    for (const r of rs) console.log("  ", JSON.stringify(r));
    comprobar(rs.length === 3 && /Fellini Sigues este lugar vie 9 · 10:00 am/.test(rs[0].texto) && /Delirium.* sáb 10 · 6:00/.test(rs[1].texto) && /Reflejo.* hasta el/.test(rs[2].texto), "los tres planes del aviso, con su día, y el porqué solo en lo que sigue");
    comprobar(rs.every((r) => r.botones.length === 1 && r.botones[0].ancho >= 44 && r.botones[0].alto >= 44) && /^Voy/.test(rs[0].botones[0].nombre) && /^Más acciones/.test(rs[2].botones[0].nombre), "cada uno con su control, de 44 o más");
    comprobar(rs.every((r) => !r.recorta), "ningún cuándo se recorta");
    comprobar(!p.url().includes("desde=aviso") && p.url().includes("ver=tu-fin-de-semana"), `la dirección queda limpia y conserva los planes: ${new URL(p.url()).search}`);
    await foto(p, "01-inicio-desde-el-aviso");
    if (ancho === 390) {
      await tocar(p, bloque(p).getByRole("button", { name: /^Voy — Cine de barrio/ }), { centrar: false });
      await tocar(p, bloque(p).getByRole("button", { name: /^Más acciones — Reflejo/ }), { centrar: false });
      const hoja = p.getByRole("dialog", { name: "Más acciones" });
      await hoja.waitFor();
      await p.waitForTimeout(400);
      await tocar(p, hoja.getByRole("button", { name: /^No me interesa/ }), { centrar: false });
      await hoja.waitFor({ state: "detached" });
      const tras = await renglones(p);
      console.log("  ", JSON.stringify(tras));
      comprobar(tras.length === 3 && /No te interesa/.test(tras[2].texto) && /^Ya vas/.test(tras[0].botones[0].nombre), "lo contestado se queda en su sitio y lo dice");
      await foto(p, "02-inicio-contestado");
      await tocar(p, p.getByRole("status").getByRole("button", { name: "Deshacer" }), { centrar: false });
    }
    await tocar(p, p.getByRole("button", { name: "Ver todo el fin de semana" }));
    await p.getByRole("button", { name: /^Quitar|^Fin de semana/ }).first().waitFor();
    const dias = (await p.locator("main section h2").allInnerTexts()).map(limpio);
    comprobar(dias.length > 0 && !dias.some((d) => /^Tu fin de semana/.test(d)), `«Ver todo el fin de semana» abre la lista por días: ${dias.join(" | ")}`);
    comprobar(/desde=2026-10-09&hasta=2026-10-11/.test(p.url()), `de viernes a domingo: ${new URL(p.url()).search}`);
    await foto(p, "03-todo-el-fin-de-semana");
    await cerrar(p, `Inicio desde el aviso ${ancho}`);
  }
  console.log("\nLa salida al Inicio de siempre");
  let p = await abrir(DEL_AVISO);
  await tocar(p, bloque(p).locator("li a").first(), { centrar: false });
  await p.waitForURL(/\/eventos\//);
  await p.goBack({ waitUntil: "networkidle" });
  await p.waitForTimeout(1000);
  comprobar((await bloque(p).count()) === 1, "volver de una ficha repone los tres planes");
  await tocar(p, p.locator("nav[aria-label=Secciones]").getByRole("link", { name: "Inicio" }), { centrar: false });
  await p.waitForTimeout(1200);
  comprobar((await bloque(p).count()) === 0 && (await p.getByRole("heading", { name: /^Exposiciones/ }).count()) === 1, "la pestaña Inicio lleva al Inicio de siempre, con un toque");
  await cerrar(p, "salida");
  p = await abrir(DEL_AVISO, { sesion: false });
  comprobar((await bloque(p).count()) === 0 && (await p.getByRole("heading", { name: /^Exposiciones/ }).count()) === 1, "sin sesión, el mismo enlace abre el Inicio de siempre");
  await cerrar(p, "sin sesión");
  console.log("\nQuien lo toca el sábado");
  p = await abrir(DEL_AVISO, { dia: "sabado" });
  const sab = await renglones(p);
  for (const r of sab) console.log("  ", JSON.stringify(r));
  comprobar(sab.length === 3 && /Ya pasó · vie 9/.test(sab[0].texto) && sab[0].botones.length === 0 && /sáb 10 · 6:00/.test(sab[1].texto), "los mismos tres; el del viernes ya pasó y no ofrece «Voy»");
  await foto(p, "04-inicio-el-sabado");
  await cerrar(p, "sábado");

  // ---------- Ajustes › Avisos ----------
  const palanca = (q, nombre) => q.getByRole("switch", { name: nombre, exact: true });
  const estados = async (q) => Object.fromEntries(await Promise.all(["Avisos en el teléfono", "Mis planes", "Lo que sigo", "Mi fin de semana"].map(async (n) => [n, `${await palanca(q, n).getAttribute("aria-checked")}${(await palanca(q, n).isDisabled()) ? " (gris)" : ""}`])));
  const aAvisos = async (q) => { await q.getByRole("heading", { name: "Avisos" }).evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 150)); await q.waitForTimeout(700); };
  console.log("\nAjustes › Avisos, 390");
  p = await abrir("/ajustes", { push: true });
  await aAvisos(p);
  let e = await estados(p);
  console.log("  ", JSON.stringify(e));
  comprobar(e["Avisos en el teléfono"] === "true" && e["Mis planes"] === "true" && e["Lo que sigo"] === "true" && e["Mi fin de semana"] === "false", "de fábrica: «Mis planes» y «Lo que sigo» encendidas, «Mi fin de semana» apagada");
  comprobar((await p.getByText("Boletín por correo").count()) === 0 && (await p.getByText("Sugerencia de hoy").count()) === 0, "sin «Boletín por correo» ni «Sugerencia de hoy»");
  await foto(p, "05-ajustes-de-fabrica");
  await tocar(p, palanca(p, "Mi fin de semana"), { centrar: false });
  e = await estados(p);
  comprobar(Object.values(e).every((v) => v === "true"), `todo encendido: ${JSON.stringify(e)}`);
  await foto(p, "06-ajustes-todo-encendido");
  await tocar(p, palanca(p, "Lo que sigo"), { centrar: false });
  await p.reload({ waitUntil: "networkidle" });
  await p.waitForTimeout(1200);
  await aAvisos(p);
  e = await estados(p);
  comprobar(e["Lo que sigo"] === "false" && e["Mis planes"] === "true" && e["Mi fin de semana"] === "true", `al recargar sigue como se dejó: ${JSON.stringify(e)}`);
  await foto(p, "07-ajustes-una-apagada");
  await tocar(p, p.getByRole("button", { name: /^Ciudad/ }), { centrar: false });
  const hoja = p.getByRole("dialog");
  await hoja.waitFor();
  await p.waitForTimeout(500);
  await foto(p, "08-ajustes-ciudad");
  await tocar(p, hoja.locator("li button").filter({ hasNotText: "San Luis Potosí" }).first(), { centrar: false });
  await p.waitForTimeout(500);
  const ciudad = limpio(await p.getByRole("button", { name: /^Ciudad/ }).innerText());
  comprobar((await hoja.count()) === 0 && !/San Luis Potosí/.test(ciudad), `el renglón dice la ciudad elegida: ${ciudad}`);
  await cerrar(p, "Ajustes encendido");
  for (const ancho of [390, 320]) {
    p = await abrir("/ajustes", { ancho });
    await aAvisos(p);
    e = await estados(p);
    comprobar(e["Avisos en el teléfono"] === "false" && e["Mis planes"] === "true (gris)" && e["Mi fin de semana"] === "true (gris)" && e["Lo que sigo"] === "false (gris)", `${ancho}: con el teléfono apagado se conservan en gris: ${JSON.stringify(e)}`);
    comprobar((await p.getByText("Apagados en este teléfono: no llega ninguno. Lo que elegiste se conserva para cuando los enciendas.").count()) === 1, `${ancho}: y la nota lo dice`);
    await foto(p, "09-ajustes-telefono-apagado");
    await cerrar(p, `Ajustes apagado ${ancho}`);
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
