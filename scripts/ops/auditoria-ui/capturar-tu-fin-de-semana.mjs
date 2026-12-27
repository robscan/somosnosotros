// Evidencia de «Tu fin de semana»: el bloque de Inicio (OL-548, bitácora 584) y Ajustes › Avisos (OL-547, bitácora 581). La app real compilada contra el
// respaldo local, con el Chrome de la Mac a 2× y el reloj fijo en el jueves 8 de octubre de 2026 a las 7:05 pm de la ciudad (y una segunda app en el
// sábado 10 a la 1:00 pm). Recorre con toques reales (clic por coordenadas, nunca `element.click()`):
//   - `inicio`: quien abre la app (con la pregunta del pie, y su «Sí»), quien toca el aviso, «Ver todo» y la ✕ de la fecha, bajar por la lista, «No me
//     interesa», volver de una ficha, la pestaña Inicio, el sábado, sin cuenta, un iPhone sin instalar, un teléfono angosto, el escritorio y una exposición
//     cuyo lugar cierra sábado y domingo o no tiene horario (OL-552).
//   - `ajustes`: todo encendido, una palanca apagada, la hoja de ciudades y «En el teléfono» apagado.
// El teléfono que recibe avisos es inventado (el navegador sin ventana no tiene servicio de avisos). Nunca toca producción ni un `.env`.
//   node scripts/ops/auditoria-ui/capturar-tu-fin-de-semana.mjs <carpeta> [inicio|ajustes]     (SIN_COMPILAR=1 reutiliza la compilación anterior)
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { ANA, cookie, cookieDe, LLAVE_SERVICIO, MARCOS } from "./respaldo-local/fixture.mjs";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
const requerir = createRequire(path.join(RAIZ, "package.json"));
const { chromium } = requerir("playwright-core");
const NEXT = requerir.resolve("next/dist/bin/next");
const [SALIDA, PARTE] = process.argv.slice(2);
const FIXTURE = "2026-10-07T16:00:00Z"; // el día del respaldo: sus fechas se cuentan desde aquí
const JUEVES = "2026-10-09T01:05:00Z";
const SABADO = "2026-10-10T19:00:00Z";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36"; // un teléfono: con la de escritorio la fila diría «En esta computadora»
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
if (!SALIDA || ![undefined, "inicio", "ajustes"].includes(PARTE)) { console.error("uso: capturar-tu-fin-de-semana.mjs <carpeta> [inicio|ajustes]"); process.exit(1); }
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
const app = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${puertoRespaldo}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", NEXT_PUBLIC_VAPID_PUBLIC_KEY: llave, SUPABASE_SERVICE_ROLE_KEY: LLAVE_SERVICIO };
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
  fs.rmSync(path.join(RAIZ, ".next/cache/fetch-cache"), { recursive: true, force: true }); // lo que guardó otra corrida
  lanzar([NEXT, "start", "-p", String(puertoJueves)], { ...app, ...reloj(JUEVES) });
  lanzar([NEXT, "start", "-p", String(puertoSabado)], { ...app, ...reloj(SABADO) });
  const base = { jueves: `http://127.0.0.1:${puertoJueves}`, sabado: `http://127.0.0.1:${puertoSabado}` };
  await esperar(base.jueves + "/entrar");
  await esperar(base.sabado + "/entrar");
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  /** `cuenta`: Ana (le llegó el aviso), Marcos (tiene cuenta y nunca eligió) o null. `push`: "si", ya recibe avisos; "acepta", los concede al pedírselos. */
  async function abrir(url, { ancho = 390, alto = 844, dia = "jueves", push, cuenta = ANA, ua = ANDROID } = {}) {
    const origen = base[dia];
    const telefono = ancho < 700;
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, isMobile: telefono, hasTouch: telefono, userAgent: telefono ? ua : undefined, locale: "es-MX", timezoneId: "America/Mexico_City" });
    await ctx.clock.setFixedTime(new Date(dia === "jueves" ? JUEVES : SABADO));
    if (cuenta) await ctx.addCookies([{ name: "sb-127-auth-token", value: cuenta === ANA ? cookie : cookieDe(cuenta), url: origen }]);
    if (push === "si") await ctx.grantPermissions(["notifications"], { origin: origen });
    await ctx.addInitScript(([como, p256dh]) => {
      const alta = { endpoint: "https://fcm.googleapis.com/fcm/send/navegador-inventado", toJSON: () => ({ keys: { p256dh, auth: "BwcHBwcHBwcHBwcHBwcHBw" } }) };
      if (como === "si") return void (PushManager.prototype.getSubscription = async () => alta);
      let permiso = "default"; // sin preguntar todavía: apagado, no bloqueado
      Object.defineProperty(Notification, "permission", { get: () => permiso });
      if (como !== "acepta") return;
      Notification.requestPermission = async () => (permiso = "granted");
      PushManager.prototype.getSubscription = async () => null;
      PushManager.prototype.subscribe = async () => alta;
    }, [push, llave]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.errores = [];
    page.on("pageerror", (e) => page.errores.push(e.message));
    page.medida = alto === 844 ? String(ancho) : `${ancho}x${alto}`;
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
  const foto = async (p, nombre) => { await p.mouse.move(0, 0); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SALIDA, `${nombre}-${p.medida}.png`) }); };
  const cerrar = async (p, nombre) => {
    comprobar(p.errores.length === 0, `${nombre}: sin errores en la página ${p.errores.join(" | ")}`);
    comprobar(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nombre}: no se desborda a lo ancho`);
    await p.context().close();
  };
  const limpio = (t) => t.replace(/\s+/g, " ").trim();
  const DEL_AVISO = "/?ver=tu-fin-de-semana&desde=aviso&tipo=fin_de_semana";
  const bloque = (p) => p.locator("main section", { has: p.getByRole("heading", { name: /^Tu fin de semana/ }) });
  const verTodo = (p) => p.getByRole("button", { name: "Ver todo el fin de semana" });
  const laFecha = (p) => p.locator("main header").getByRole("button", { name: "Quitar Fin de semana" });
  const pregunta = (p) => p.getByText(/^¿Te los mando los jueves a las 7/);
  const status = (p, texto) => p.getByRole("status").filter({ hasText: texto });
  const titulos = async (p) => (await p.locator("main h2").allInnerTexts()).map(limpio);
  const renglones = (p) => bloque(p).locator("li").evaluateAll((ls) => ls.map((l) => ({
    titulo: l.querySelector("a b").innerText,
    dice: [...l.querySelectorAll("a small > span, a > span")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).filter(Boolean),
    botones: [...l.querySelectorAll("button")].map((b) => { const c = b.getBoundingClientRect(); return { nombre: b.getAttribute("aria-label").split(" — ")[0], mide: Math.round(Math.min(c.width, c.height)) }; }),
  })));
  /** Hasta dónde llega un título y dónde empieza la barra de abajo: si se ve sin bajar. */
  const seVe = (p, titulo) => p.evaluate((t) => { const h = [...document.querySelectorAll("main h2")].find((x) => x.textContent.startsWith(t)); return !!h && h.getBoundingClientRect().bottom <= document.querySelector("nav[aria-label=Secciones]").getBoundingClientRect().top; }, titulo);
  const direccion = (p) => new URL(p.url()).search;
  const decir = async (p) => { const r = await renglones(p); for (const x of r) console.log("  ", JSON.stringify(x)); return r; };

  async function quitar(p, titulo) {
    await tocar(p, bloque(p).getByRole("button", { name: `Más acciones — ${titulo}`, exact: true }), { centrar: false });
    const hoja = p.getByRole("dialog", { name: "Más acciones" });
    await hoja.waitFor();
    await p.waitForTimeout(400);
    await tocar(p, hoja.getByRole("button", { name: /^No me interesa/ }), { centrar: false });
    await hoja.waitFor({ state: "detached" });
  }
  /** Una fila más en la memoria del respaldo. */
  const anotar = (tabla, fila) => fetch(`http://127.0.0.1:${puertoRespaldo}/rest/v1/${tabla}`, { method: "POST", headers: { "content-type": "application/json", prefer: "resolution=ignore-duplicates" }, body: JSON.stringify(fila) });

  async function trasElAviso() {
    console.log("\nTocó el aviso, jueves 7:05 pm");
    const p = await abrir(DEL_AVISO);
    const tres = await decir(p);
    const nombres = tres.map((x) => x.titulo);
    comprobar(nombres.length === 3 && /Fellini/.test(nombres[0]) && /Delirium/.test(nombres[1]) && /Reflejo/.test(nombres[2]), "los tres del aviso, en su orden");
    comprobar(tres[0].dice[0] === "Sigues este lugar" && /^Mañana · 10:00 am–12:00 pm$/.test(tres[0].dice[1]) && /^sáb 10 · 6:00–8:00 pm ?· \$150$/.test(tres[1].dice[0]), "por qué, cuándo y cuánto");
    comprobar(tres.every((x) => x.botones.every((b) => b.mide >= 44)), "cada control, de 44 o más");
    comprobar((await titulos(p))[0] === "Tu fin de semana · 3" && (await seVe(p, "Hoy")), "es lo primero, y «Hoy» se ve sin bajar");
    comprobar(!/desde=aviso|tipo=/.test(direccion(p)) && (await pregunta(p).count()) === 0, `la dirección queda limpia y no se le pregunta: «${direccion(p)}»`);
    await foto(p, "02-tras-el-aviso");

    const historial = await p.evaluate(() => history.length);
    await tocar(p, verTodo(p));
    await laFecha(p).waitFor();
    comprobar(direccion(p) === "?desde=2026-10-09&hasta=2026-10-11", `«Ver todo» pone «Fin de semana»: ${direccion(p)}`);
    comprobar((await renglones(p)).length === 3 && (await titulos(p))[1].startsWith("Mañana"), `con los tres encima y los días debajo: ${(await titulos(p)).join(" | ")}`);
    await foto(p, "03-ver-todo");
    for (const y of [240, 480]) { await p.evaluate((a) => window.scrollTo(0, a), y); await p.waitForTimeout(400); }
    const pegado = await p.evaluate(() => { const c = document.querySelector("main > header, main header").getBoundingClientRect(); const h = [...document.querySelectorAll("main section > h2")].find((x) => x.getBoundingClientRect().top >= c.bottom - 2 && x.getBoundingClientRect().top <= c.bottom + 2); return { cabecera: Math.round(c.bottom), hasta: h ? Math.round(h.getBoundingClientRect().bottom) : null }; });
    comprobar(pegado.cabecera === 56 && pegado.hasta === 97, `al bajar quedan a la vista la fecha con su ✕ y el día: ${JSON.stringify(pegado)}`);
    await foto(p, "04-al-bajar");
    await tocar(p, laFecha(p), { centrar: false });
    await verTodo(p).waitFor();
    comprobar(direccion(p) === "" && (await renglones(p)).map((x) => x.titulo).join() === nombres.join() && (await p.evaluate(() => history.length)) === historial, "su ✕, desde ahí mismo y con un toque, devuelve los tres sin apilar historial");

    await tocar(p, bloque(p).locator("li a").first(), { centrar: false });
    await p.waitForURL(/\/eventos\//);
    await p.goBack({ waitUntil: "networkidle" });
    await p.waitForTimeout(900);
    comprobar((await renglones(p)).length === 3, "volver de una ficha repone el bloque");
    await tocar(p, verTodo(p));
    await laFecha(p).waitFor();
    await tocar(p, p.locator("nav[aria-label=Secciones]").getByRole("link", { name: "Inicio" }), { centrar: false });
    await verTodo(p).waitFor();
    comprobar(direccion(p) === "" && (await laFecha(p).count()) === 0 && (await renglones(p)).length === 3, "la pestaña Inicio también quita los filtros");

    // Ana ya va a lo del domingo y ya le interesa el taller: no queda otro que ofrecerle.
    await quitar(p, nombres[1]);
    comprobar((await renglones(p)).length === 2 && (await p.getByText(nombres[1], { exact: true }).count()) === 0, "«No me interesa» lo quita de toda la pantalla; sin otro con motivo, quedan dos");
    await tocar(p, status(p, "Quitaste").getByRole("button", { name: "Deshacer" }), { centrar: false });
    comprobar((await renglones(p)).map((x) => x.titulo).join() === nombres.join(), "«Deshacer» lo devuelve a su lugar");
    await cerrar(p, "tras el aviso");
  }

  /** Las dos piden una cuenta que todavía no haya elegido: van una tras otra, y el iPhone la deja como estaba. */
  async function conLaPregunta() {
    console.log("\nUn iPhone sin instalar");
    let p = await abrir("/", { cuenta: MARCOS, ua: IPHONE });
    await tocar(p, p.getByRole("button", { name: "Sí", exact: true }), { centrar: false });
    const hoja = p.getByRole("dialog");
    await hoja.waitFor();
    await p.waitForTimeout(500);
    await foto(p, "09-iphone-pasos");
    await tocar(p, hoja.getByRole("button", { name: "Cerrar" }), { centrar: false });
    await status(p, "Falta un paso").waitFor();
    comprobar((await pregunta(p).count()) === 0, "al cerrar los pasos dice lo que falta y dónde");
    await foto(p, "09-iphone-falta-un-paso");
    await cerrar(p, "iPhone");
    await anotar("avisos_preferencias", { usuario_id: MARCOS, mi_fin_de_semana: null });

    console.log("\nAbrió la app, con cuenta y sin haber elegido");
    p = await abrir("/", { cuenta: MARCOS, push: "acepta" });
    await decir(p);
    comprobar((await titulos(p))[0].startsWith("Tu fin de semana") && (await pregunta(p).count()) === 1 && (await seVe(p, "Hoy")), "el bloque, la pregunta al pie y «Hoy» sin bajar");
    await foto(p, "01-abrio-la-app");
    await tocar(p, p.getByRole("button", { name: "Sí", exact: true }), { centrar: false });
    await status(p, "Te llegan los jueves a las 7 pm").waitFor();
    comprobar((await pregunta(p).count()) === 0, "«Sí» da de alta el teléfono, enciende la palanca y lo dice");
    await foto(p, "06-te-llegan");
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForTimeout(900);
    comprobar((await renglones(p)).length === 3 && (await pregunta(p).count()) === 0, "al recargar, la pregunta no vuelve");
    await cerrar(p, "abrió la app");
  }

  async function elSabado() {
    console.log("\nEl sábado a la 1:00 pm");
    const p = await abrir(DEL_AVISO, { dia: "sabado" });
    const sabado = await decir(p);
    comprobar(sabado.length === 2 && /^Hoy · 6:00–8:00 pm/.test(sabado[0].dice[0]) && (await titulos(p))[0] === "Tu fin de semana · 2", "lo del viernes ya se fue y lo de hoy dice «Hoy»");
    await foto(p, "07-sabado");
    await cerrar(p, "sábado");
  }

  async function sinCuenta() {
    console.log("\nSin cuenta");
    const p = await abrir("/", { cuenta: null });
    const publico = await decir(p);
    comprobar(publico.length === 3 && (await pregunta(p).count()) === 0 && !publico.some((x) => x.dice.some((d) => /^Sigues/.test(d))), "tres de la ciudad, sin pregunta ni «Sigues»");
    await foto(p, "08-sin-cuenta");
    await quitar(p, publico[1].titulo);
    const con = (await decir(p)).map((x) => x.titulo);
    comprobar(con.length === 3 && !con.includes(publico[1].titulo) && (await p.getByText(publico[1].titulo, { exact: true }).count()) === 0, `«No me interesa» lo quita y entra otro: «${con.find((x) => !publico.some((y) => y.titulo === x))}»`);
    await foto(p, "05-no-me-interesa");
    await cerrar(p, "sin cuenta");
  }

  async function otrosAnchos() {
    console.log("\nTeléfono angosto, 320 × 568, y escritorio");
    let p = await abrir(DEL_AVISO, { ancho: 320, alto: 568 });
    comprobar((await renglones(p)).length === 3, "los tres");
    await foto(p, "10-angosto");
    await tocar(p, verTodo(p));
    await laFecha(p).waitFor();
    await foto(p, "11-angosto-filtros");
    await cerrar(p, "angosto");
    for (const ancho of [792, 1440]) {
      p = await abrir(DEL_AVISO, { ancho, alto: 900 });
      comprobar((await renglones(p)).length === 3, `${ancho}: los tres`);
      if (ancho === 1440) await foto(p, "12-escritorio");
      await tocar(p, verTodo(p));
      await laFecha(p).waitFor();
      await cerrar(p, `escritorio ${ancho}`);
    }
  }

  /** La exposición del aviso, si su lugar abre solo entre semana y si no se sabe su horario (OL-552). Va al final: cambia ese horario en el respaldo. */
  async function elLugarCierra() {
    const horario = `http://127.0.0.1:${puertoRespaldo}/rest/v1/lugares_horarios?id=eq.aaaa0002-0000-4000-8000-000000000001`;
    console.log("\nSu lugar abre de lunes a viernes");
    await fetch(horario, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ dias: [1, 2, 3, 4, 5] }) });
    let p = await abrir(DEL_AVISO);
    const quedan = await decir(p);
    comprobar(quedan.length === 2 && !quedan.some((x) => /Reflejo/.test(x.titulo)) && (await p.getByText(/^Reflejo atemporal/).count()) === 1, "no se recomienda aunque el aviso la traiga; sigue en «Exposiciones»");
    await foto(p, "13-su-lugar-cierra");
    await cerrar(p, "su lugar cierra");
    console.log("\nNo se sabe su horario");
    await fetch(horario, { method: "DELETE" });
    p = await abrir(DEL_AVISO);
    const reflejo = (await decir(p)).find((x) => /Reflejo/.test(x.titulo));
    comprobar(/Horario por confirmar/.test(reflejo?.dice.join(" ") ?? "") && (await seVe(p, "Hoy")), "se recomienda y lo dice; «Hoy» se sigue viendo sin bajar");
    await foto(p, "14-sin-horario");
    await cerrar(p, "sin horario");
  }

  async function inicio() {
    // Ana recibe el aviso: tiene encendida su palanca, y a ella no se le pregunta. Y alguien más va a lo del viernes y a lo del sábado: con lo que trae el
    // respaldo no hay tres cosas con un motivo para quien no recibió el aviso, y sin tres no hay bloque.
    await anotar("avisos_preferencias", { usuario_id: ANA, mi_fin_de_semana: true });
    for (const n of ["04", "05"]) await anotar("asistencias", { usuario_id: "99999999-0000-4000-8000-000000000009", evento_id: `bbbb0001-0000-4000-8000-0000000000${n}`, estado: "voy" });
    // A la vez, menos lo que cambia lo de la misma cuenta.
    await Promise.all([trasElAviso(), conLaPregunta(), sinCuenta()]);
    await Promise.all([elSabado(), otrosAnchos()]);
    await elLugarCierra();
  }

  // ---------- Ajustes › Avisos ----------
  const palanca = (q, nombre) => q.getByRole("switch", { name: nombre, exact: true });
  const estados = async (q) => Object.fromEntries(await Promise.all(["Avisos en el teléfono", "Mis planes", "Lo que sigo", "Mi fin de semana"].map(async (n) => [n, `${await palanca(q, n).getAttribute("aria-checked")}${(await palanca(q, n).isDisabled()) ? " (gris)" : ""}`])));
  const aAvisos = async (q) => { await q.getByRole("heading", { name: "Avisos" }).evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 150)); await q.waitForTimeout(700); };
  async function ajustes() {
    console.log("\nAjustes › Avisos, 390");
    let p = await abrir("/ajustes", { push: "si" });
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
  }

  if (PARTE !== "inicio") await ajustes();
  if (PARTE !== "ajustes") await inicio();
} catch (e) {
  console.error(e);
  fallos.push(String(e));
} finally {
  await browser?.close();
  for (const h of hijos) h.kill();
}
console.log(fallos.length ? `\n${fallos.length} comprobaciones fallaron:\n- ${fallos.join("\n- ")}` : "\ntodas las comprobaciones pasaron");
process.exit(fallos.length ? 1 : 0);
