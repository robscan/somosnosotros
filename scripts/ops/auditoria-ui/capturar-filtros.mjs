// Evidencia de los filtros de un toque (OL-550, bitácora 585) en Inicio, Agenda, Lugares, Artistas y Administración. La app real compilada contra el
// respaldo local, con el Chrome de la Mac a 2× y el reloj fijo en el jueves 8 de octubre de 2026 a las 7:05 pm de la ciudad. En cada pantalla, con toques
// reales (clic por coordenadas, nunca `element.click()`):
//   - cada opción de la hoja da lo que promete: se toca, se lee cuántos hay y se quita con su ✕, de un toque; la que no da ninguno no se puede tocar;
//   - lo puesto sigue a la vista al bajar, sin apilar historial; «Quitar todo» y «Deshacer»; y si nada cumple, qué filtro quitar y cuánto aparece.
// Nunca toca producción ni un `.env`.
//   node scripts/ops/auditoria-ui/capturar-filtros.mjs <carpeta> [inicio,agenda,lugares,artistas,admin,showcase,anchos]
//   (SIN_COMPILAR=1 reutiliza la compilación anterior)
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { ADMIN, ANA, cookieDe, LLAVE_SERVICIO } from "./respaldo-local/fixture.mjs";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
const requerir = createRequire(path.join(RAIZ, "package.json"));
const { chromium } = requerir("playwright-core");
const NEXT = requerir.resolve("next/dist/bin/next");
const [SALIDA, partes] = process.argv.slice(2);
const FIXTURE = "2026-10-07T16:00:00Z"; // el día del respaldo: sus fechas se cuentan desde aquí
const JUEVES = "2026-10-09T01:05:00Z";
if (!SALIDA) { console.error("uso: capturar-filtros.mjs <carpeta> [inicio,agenda,lugares,artistas,admin,showcase,anchos]"); process.exit(1); }
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: córrelo en un árbol sin .env"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });

const puertoLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const hijos = [];
const lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: "ignore" }); hijos.push(h); return h; };
const esperar = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error("no arranca " + url); };
const fallos = [];
const comprobar = (si, texto) => { console.log(si ? "  ok" : "  FALLA", texto); if (!si) fallos.push(texto); };

const [puertoRespaldo, puerto] = [Number(process.env.PUERTO_RESPALDO ?? 8898), await puertoLibre()];
const RESPALDO = `http://127.0.0.1:${puertoRespaldo}`;
const ORIGEN = `http://127.0.0.1:${puerto}`;
const app = { NEXT_PUBLIC_SUPABASE_URL: RESPALDO, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", SUPABASE_SERVICE_ROLE_KEY: LLAVE_SERVICIO };
const reloj = (iso) => ({ RELOJ_FIJO: iso, TZ: "America/Mexico_City", NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${path.join(AQUI, "reloj-fijo.cjs")}` });
let browser;
try {
  // Con 60 artistas de más hay letras, Filtros y varias páginas; 14 llevan foto.
  lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(puertoRespaldo)], { ...reloj(FIXTURE), RESPALDO_FICHAS: "1", RESPALDO_ARTISTAS_ESCALA: "60", RESPALDO_ARTISTAS_FOTOS: "14", RESPALDO_URL: RESPALDO });
  await esperar(`${RESPALDO}/rest/v1/eventos?select=id&limit=1`);
  if (process.env.SIN_COMPILAR !== "1") {
    const compilar = () => spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
    let r = compilar();
    if (r.status !== 0 && /SecurityFatalError/.test(r.stdout + r.stderr)) r = compilar(); // el aviso de seguridad de Next corta solo la primera
    if (r.status !== 0) throw new Error(`next build falló\n${(r.stdout + r.stderr).slice(-3000)}`);
  }
  fs.rmSync(path.join(RAIZ, ".next/cache/fetch-cache"), { recursive: true, force: true }); // lo que guardó otra corrida
  lanzar([NEXT, "start", "-p", String(puerto)], { ...app, ...reloj(JUEVES) });
  await esperar(ORIGEN + "/entrar");
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  async function abrir(url, { ancho = 390, alto = 844, cuenta = ANA } = {}) {
    const telefono = ancho < 700;
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, isMobile: telefono, hasTouch: telefono, locale: "es-MX", timezoneId: "America/Mexico_City" });
    await ctx.clock.install({ time: new Date(JUEVES) }); // el reloj corre: la barra que se fue al bajar espera un momento para volver
    await ctx.addCookies([{ name: "sb-127-auth-token", value: cookieDe(cuenta), url: ORIGEN }]);
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.errores = [];
    p.on("pageerror", (e) => p.errores.push(e.message));
    p.medida = alto === 844 ? String(ancho) : `${ancho}x${alto}`;
    p.toques = 0;
    await p.goto(ORIGEN + url, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(900);
    return p;
  }
  /** La pantalla quieta: sin hoja abierta ni lista por llegar. */
  const quieta = async (p) => {
    const pendiente = () => document.querySelector("[role=dialog], [data-cambiando], main [aria-busy=true]")?.outerHTML.slice(0, 160) ?? "";
    await p.waitForFunction(`!(${pendiente})()`).catch(async () => { throw new Error(`${new URL(p.url()).pathname}: no se queda quieta: ${await p.evaluate(pendiente)}`); });
    await p.waitForTimeout(250);
  };
  /** Un toque de verdad, en el centro de lo que se ve; si es un chip de una fila que se desliza, la desliza antes, como haría el dedo. */
  async function tocar(p, loc) {
    await loc.evaluate((e) => { const fila = e.parentElement; const [c, f] = [e.getBoundingClientRect(), fila.getBoundingClientRect()]; if (c.right > f.right || c.left < f.left) fila.scrollBy({ left: c.left - f.left - 16, behavior: "instant" }); e.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" }); });
    await p.waitForTimeout(120);
    const c = await loc.boundingBox();
    const [x, y] = [c.x + c.width / 2, c.y + c.height / 2];
    if (!(await loc.evaluate((e, [px, py]) => { const t = document.elementFromPoint(px, py); return !!t && (e === t || e.contains(t)); }, [x, y]))) comprobar(false, `algo tapa el control en (${Math.round(x)}, ${Math.round(y)}): ${loc}`);
    await p.mouse.click(x, y);
    p.toques++;
  }
  const foto = async (p, nombre) => { await p.mouse.move(0, 0); await p.waitForTimeout(500); await p.screenshot({ path: path.join(SALIDA, `${nombre}-${p.medida}.png`) }); };
  const cerrar = async (p, nombre) => {
    comprobar(p.errores.length === 0, `${nombre}: sin errores en la página ${p.errores.join(" | ")}`);
    comprobar(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nombre}: no se desborda a lo ancho`);
    await p.context().close();
  };
  const limpio = (t) => t.replace(/\s+/g, " ").trim();
  const numero = (t) => Number(/[\d,]+/.exec(t)?.[0].replace(/,/g, "") ?? NaN);
  const direccion = (p) => { const u = new URL(p.url()); return u.pathname + u.search; };
  const historial = (p) => p.evaluate(() => history.length);

  // ---------- la cabecera y la hoja, iguales en todas ----------
  const cabecera = (p) => p.locator("main header").filter({ has: p.locator("button", { hasText: "Filtros" }) });
  const abre = (p, nombre) => cabecera(p).getByRole("button", { name: nombre, exact: true });
  const hoja = (p) => p.getByRole("dialog");
  const puestos = async (p) => (await cabecera(p).locator('button[aria-label^="Quitar "]').allInnerTexts()).map(limpio);
  /** Un chip blanco de la segunda fila: «Gratis 9». */
  const blanco = (p, nombre) => cabecera(p).locator("button:not([aria-label], [aria-haspopup])").filter({ hasText: nombre });
  const OPCION = "section [role=group] button";
  async function elegir(p, cual, opcion) {
    await tocar(p, abre(p, cual));
    await hoja(p).waitFor();
    await p.waitForTimeout(350);
    const o = hoja(p).locator(OPCION).and(p.locator(":enabled")).filter({ hasText: opcion }).first();
    const promete = numero((await o.locator("span").allInnerTexts()).at(-1) ?? "");
    await tocar(p, o);
    await quieta(p);
    return promete;
  }
  const quitar = async (p, nombre) => { await tocar(p, cabecera(p).getByRole("button", { name: nombre ? `Quitar ${nombre}` : /^Quitar / }).first()); await p.waitForTimeout(450); await quieta(p); };
  const bajar = async (p, hasta) => { for (const y of [hasta / 2, hasta]) { await p.evaluate((a) => window.scrollTo(0, a), y); await p.waitForTimeout(400); } };
  const subir = async (p) => { await p.evaluate(() => window.scrollBy(0, -60)); await p.waitForTimeout(500); };
  /** Al bajar: hasta dónde llega lo que se queda fijo, y qué chips siguen ahí. */
  const fijo = (p) => cabecera(p).evaluate((c) => ({ hasta: Math.round(c.getBoundingClientRect().bottom), chips: [...c.querySelectorAll("button")].filter((b) => getComputedStyle(b).visibility === "visible" && getComputedStyle(b.parentElement).visibility === "visible").map((b) => b.innerText.replace(/\s+/g, " ").trim()) }));

  /** Cada opción de una hoja da lo que promete: se toca, se lee cuántos hay y se quita de un toque. */
  async function cadaOpcion(p, donde, cual, cuantos) {
    await tocar(p, abre(p, cual));
    await hoja(p).waitFor();
    await p.waitForTimeout(350);
    const mas = hoja(p).getByRole("button", { name: /^Más filtros/ }); // en Showcase, los de menos uso
    if (await mas.count()) { await tocar(p, mas); await p.waitForTimeout(300); }
    const opciones = await hoja(p).locator(OPCION).evaluateAll((bs) => bs.flatMap((b) => { const n = b.querySelector("span"); return n ? [{ bloque: b.parentElement.getAttribute("aria-label"), nombre: b.firstChild.textContent, n: Number(n.textContent), apagada: b.disabled }] : []; }));
    await p.keyboard.press("Escape");
    await quieta(p);
    const mal = opciones.filter((o) => o.apagada !== (o.n === 0)).map((o) => `${o.nombre} ${o.n} ${o.apagada ? "apagada" : "encendida"}`);
    for (const { bloque, nombre, n } of opciones.filter((o) => !o.apagada)) {
      await tocar(p, abre(p, cual));
      await hoja(p).waitFor();
      if ((await mas.count()) && (await mas.getAttribute("aria-expanded")) === "false") { await tocar(p, mas); await p.waitForTimeout(250); }
      await tocar(p, hoja(p).getByRole("group", { name: bloque, exact: true }).locator("button").filter({ hasText: new RegExp(`^${nombre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*${n}$`) }));
      await quieta(p);
      const da = await cuantos(p);
      if (da !== n) mal.push(`${nombre} promete ${n} y da ${da}`);
      await quitar(p);
      if ((await puestos(p)).length) mal.push(`${nombre} no se quitó de un toque: ${await puestos(p)}`);
    }
    const dichas = opciones.map((o) => `${o.nombre} ${o.n}`).join(", ");
    comprobar(opciones.length > 0 && mal.length === 0, mal.length ? `${donde} › ${cual}: ${mal.join("; ")}` : `${donde} › ${cual}: ${opciones.filter((o) => !o.apagada).length} opciones dan lo que prometen y se quitan de un toque (${dichas})`);
  }
  /** Sin ninguno: lo que dice la pantalla y sus salidas; la primera da lo que promete. */
  async function sinNinguno(p, donde, cuantos, nombre) {
    const salidas = p.locator("main").getByRole("button", { name: /^Quitar .+ · [\d,]+ / });
    const dichas = (await salidas.allInnerTexts()).map(limpio);
    comprobar(dichas.length > 0, `${donde}, sin ninguno: ${limpio((await p.locator("main h2").allInnerTexts())[0] ?? "")} → ${dichas.join(" | ")}`);
    await foto(p, nombre);
    await tocar(p, salidas.first());
    await quieta(p);
    comprobar((await cuantos(p)) === numero(dichas[0].split(" · ").at(-1)), `${donde}: «${dichas[0]}» da lo que promete`);
  }

  // ---------- cada pantalla ----------
  const resultados = async (p) => numero(await p.getByRole("status").filter({ hasText: /^[\d,]+ resultados?$/ }).innerText());

  async function inicio() {
    const p = await abrir("/");
    const de = await historial(p);
    await tocar(p, abre(p, "Cuándo"));
    await hoja(p).waitFor();
    await foto(p, "01-inicio-hoja-cuando");
    await p.keyboard.press("Escape");
    await quieta(p);
    p.toques = 0;
    const promete = await elegir(p, "Cuándo", /^Fin de semana/);
    comprobar(p.toques === 2 && direccion(p) === "/?desde=2026-10-09&hasta=2026-10-11" && (await resultados(p)) === promete, `Inicio: «Fin de semana» se pone con 2 toques y da los ${promete} que prometía`);
    await foto(p, "02-inicio-fin-de-semana");
    await tocar(p, abre(p, "Filtros"));
    await hoja(p).waitFor();
    await foto(p, "03-inicio-hoja-filtros");
    await p.keyboard.press("Escape");
    await quieta(p);
    p.toques = 2;
    for (const cual of ["Eventos", "Gratis"]) { const n = numero(await blanco(p, cual).innerText()); await tocar(p, blanco(p, cual)); await quieta(p); comprobar((await resultados(p)) === n, `Inicio: «${cual} ${n}», blanco junto a lo puesto, se pone de un toque y da ${n}`); }
    comprobar(p.toques === 4 && (await puestos(p)).join() === "Fin de semana,Eventos,Gratis", `Inicio: tres filtros con 4 toques: ${(await puestos(p)).join(", ")}`);
    await foto(p, "04-inicio-tres-filtros");
    const tres = direccion(p);
    await tocar(p, p.locator("main").getByRole("button", { name: "Quitar todo", exact: true }));
    await quieta(p);
    comprobar(direccion(p) === "/" && (await puestos(p)).length === 0, "Inicio: «Quitar todo» quita los tres de un toque");
    await foto(p, "05-inicio-quitar-todo");
    await tocar(p, p.getByRole("button", { name: "Deshacer" }));
    await quieta(p);
    comprobar(direccion(p) === tres, "Inicio: «Deshacer» los repone");
    await quitar(p, "Eventos");
    await quitar(p, "Gratis");
    await bajar(p, 700);
    const f = await fijo(p);
    comprobar(f.hasta === 56 && f.chips[0] === "Fin de semana", `Inicio, al bajar: una sola fila fija de ${f.hasta} px con lo puesto (${f.chips.join(", ")})`);
    await foto(p, "06-inicio-al-bajar");
    await subir(p);
    comprobar((await fijo(p)).chips.includes("Cuándo"), "Inicio, al subir un poco: vuelven la ciudad, «Cuándo» y «Filtros»");
    await tocar(p, p.locator("nav[aria-label=Secciones]").getByRole("link", { name: "Inicio" }));
    await quieta(p);
    comprobar(direccion(p) === "/" && (await historial(p)) === de, "Inicio: la pestaña quita lo puesto; nada de esto apiló historial");
    p.toques = 0;
    await tocar(p, abre(p, "Cuándo"));
    await hoja(p).waitFor();
    await p.waitForTimeout(350);
    await tocar(p, hoja(p).getByRole("gridcell", { name: /^\S+ 10 de / }));
    await p.waitForTimeout(350);
    const ver = hoja(p).getByRole("button", { name: /^Ver \d+ resultados?$/ });
    const deEse = numero(await ver.innerText());
    await tocar(p, ver);
    await quieta(p);
    comprobar(p.toques === 3 && direccion(p) === "/?desde=2026-10-10" && (await resultados(p)) === deEse, `Inicio: un solo día con 3 toques: «${(await puestos(p)).join()}», ${deEse}`);
    await quitar(p);
    await cadaOpcion(p, "Inicio", "Filtros", resultados);
    await cadaOpcion(p, "Inicio", "Cuándo", resultados);
    await cerrar(p, "Inicio");
    const q = await abrir("/?desde=2026-12-01&hasta=2026-12-01&que=talleres");
    await sinNinguno(q, "Inicio", resultados, "07-inicio-sin-resultados");
    await cerrar(q, "Inicio sin resultados");
  }

  async function agenda() {
    const p = await abrir("/agenda");
    const de = await historial(p);
    await elegir(p, "Cuándo", /^Fin de semana/);
    await elegir(p, "Filtros", /^Gratis/);
    comprobar((await puestos(p)).join() === "Fin de semana,Gratis" && (await p.getByRole("tab", { name: "Todos" }).count()) === 1, `Agenda: ${direccion(p)}`);
    await foto(p, "08-agenda-dos-filtros");
    await bajar(p, 700);
    const f = await fijo(p);
    comprobar(f.hasta === 56 && !f.chips.includes("Todos"), `Agenda, al bajar: las pestañas se van con la barra y queda una fila de ${f.hasta} px (${f.chips.join(", ")})`);
    await foto(p, "09-agenda-al-bajar");
    await bajar(p, 0);
    await tocar(p, p.getByRole("tab", { name: "Nuevos" }));
    await quieta(p);
    comprobar((await puestos(p)).length === 2 && (await historial(p)) === de, `Agenda: cambiar de pestaña conserva lo puesto y no apila historial: ${direccion(p)}`);
    await tocar(p, p.getByRole("tab", { name: "Todos" }));
    await quieta(p);
    await quitar(p);
    await quitar(p);
    await cadaOpcion(p, "Agenda", "Filtros", resultados);
    await cerrar(p, "Agenda");
  }

  async function lugares() {
    const cuantos = async (p) => numero(await p.locator("[data-hoja] h2").first().innerText());
    const p = await abrir("/lugares");
    await tocar(p, abre(p, "Filtros"));
    await hoja(p).waitFor();
    await foto(p, "10-lugares-hoja-filtros");
    await p.keyboard.press("Escape");
    await quieta(p);
    await elegir(p, "Filtros", /^Museo/);
    await foto(p, "11-lugares-un-filtro");
    const otra = blanco(p, /\d$/).first();
    const n = numero(await otra.innerText());
    await tocar(p, otra);
    await quieta(p);
    comprobar((await puestos(p)).length === 2 && (await cuantos(p)) === n, `Lugares: dos filtros, ${(await puestos(p)).join(" y ")}: ${n}`);
    await foto(p, "12-lugares-dos-filtros");
    await quitar(p);
    await quitar(p);
    await cadaOpcion(p, "Lugares", "Filtros", cuantos);
    await cerrar(p, "Lugares");
    const q = await abrir("/lugares?tipo=museo&eventos=hoy&filtro=siguiendo");
    await sinNinguno(q, "Lugares", cuantos, "13-lugares-sin-ninguno");
    await cerrar(q, "Lugares sin ninguno");
  }

  async function artistas() {
    const cuantos = async (p) => numero(await p.locator("#todos-los-artistas span").innerText());
    const p = await abrir("/artistas");
    const de = await historial(p);
    await elegir(p, "Filtros", /^Música/);
    const detalle = blanco(p, /\d$/).first();
    const n = numero(await detalle.innerText());
    await tocar(p, detalle);
    await quieta(p);
    comprobar((await puestos(p)).length === 2 && (await cuantos(p)) === n, `Artistas: disciplina y detalle, ${(await puestos(p)).join(" y ")}: ${n}`);
    await foto(p, "14-artistas-dos-filtros");
    await quitar(p, "Música");
    comprobar(direccion(p) === "/artistas" && (await historial(p)) === de, "Artistas: quitar la disciplina se lleva su detalle; nada apiló historial");
    await cadaOpcion(p, "Artistas", "Filtros", cuantos);
    await cerrar(p, "Artistas");
  }

  async function admin() {
    const cuantos = async (p) => { const t = p.locator("main").getByText(/^[\d,]+ (lugar|evento|artista|persona)(es|s)?( sin artista)?$/); return numero(await t.innerText()); };
    const p = await abrir("/admin/lugares", { cuenta: ADMIN });
    await tocar(p, abre(p, "Filtros"));
    await hoja(p).waitFor();
    await foto(p, "15-admin-hoja-filtros");
    await p.keyboard.press("Escape");
    await quieta(p);
    const n = await elegir(p, "Filtros", /\d$/);
    const [puesto] = await puestos(p);
    comprobar((await cuantos(p)) === n, `Administración › Lugares: «${puesto}» se pone y da ${n}`);
    await foto(p, "16-admin-lugares");
    await cerrar(p, "Administración › Lugares");
    await Promise.all(["lugares", "eventos", "artistas", "personas", "sin-artista"].map(async (seccion) => {
      const q = await abrir(`/admin/${seccion}`, { cuenta: ADMIN });
      await cadaOpcion(q, `Administración › ${seccion}`, "Filtros", cuantos);
      await cerrar(q, `Administración › ${seccion}`);
    }));
  }

  async function showcase() {
    // «4 de 71 artistas»: con algo puesto, la línea de cifras empieza por cuántos quedan.
    const cuantos = async (p) => numero(await p.locator("main").getByText(/^[\d,]+ de [\d,]+/).first().innerText());
    const p = await abrir("/admin/showcase", { cuenta: ADMIN });
    await elegir(p, "Filtros", /^3 o más/);
    await tocar(p, p.getByRole("group", { name: "Filtrar por disciplina" }).getByRole("button", { name: /^Música/ }));
    await quieta(p);
    comprobar((await puestos(p)).length === 2, `Showcase: ${(await puestos(p)).join(" y ")}, ${await cuantos(p)}`);
    await foto(p, "17-showcase-dos-filtros");
    await bajar(p, 700);
    const f = await fijo(p);
    comprobar(f.chips.at(-1) === "Guardar como grupo" && !f.chips.includes("Filtros"), `Showcase, al bajar: bajo la barra queda solo lo puesto (${f.chips.join(", ")})`);
    await foto(p, "18-showcase-al-bajar");
    await subir(p);
    comprobar((await fijo(p)).chips.includes("Filtros"), "Showcase, al subir un poco: vuelve «Filtros»");
    await bajar(p, 0);
    await tocar(p, cabecera(p).getByRole("button", { name: "Quitar todo" }));
    await quieta(p);
    comprobar((await puestos(p)).length === 0, "Showcase: «Quitar todo» quita los dos de un toque");
    await cadaOpcion(p, "Showcase", "Filtros", cuantos);
    await cerrar(p, "Showcase");
  }

  async function anchos() {
    await Promise.all([
      ["/?desde=2026-10-09&hasta=2026-10-11&cuanto=gratis", "19-angosto-inicio", { ancho: 320, alto: 568 }],
      ["/agenda?desde=2026-10-09&hasta=2026-10-11&cuanto=gratis", "20-angosto-agenda", { ancho: 320, alto: 568 }],
      ["/lugares?tipo=museo&eventos=semana", "21-angosto-lugares", { ancho: 320, alto: 568 }],
      ["/?desde=2026-10-09&hasta=2026-10-11&cuanto=gratis", "22-escritorio-inicio", { ancho: 1440, alto: 900 }],
      ["/lugares?tipo=museo&eventos=semana", "23-escritorio-lugares", { ancho: 1440, alto: 900 }],
      ["/admin/showcase?puntaje=3&disciplina=musica", "24-escritorio-showcase", { ancho: 1440, alto: 900, cuenta: ADMIN }],
    ].map(async ([ruta, nombre, donde]) => {
      const p = await abrir(ruta, donde);
      await quieta(p);
      comprobar((await puestos(p)).length === 2, `${nombre}: ${(await puestos(p)).join(" y ")}`);
      await foto(p, nombre);
      await cerrar(p, nombre);
    }));
  }

  // Ana recibe el aviso y alguien más va a dos cosas del fin de semana: con eso Inicio lleva su bloque, como en lo firmado.
  const anotar = (tabla, fila) => fetch(`${RESPALDO}/rest/v1/${tabla}`, { method: "POST", headers: { "content-type": "application/json", prefer: "resolution=ignore-duplicates" }, body: JSON.stringify(fila) });
  await anotar("avisos_preferencias", { usuario_id: ANA, mi_fin_de_semana: true });
  for (const n of ["04", "05"]) await anotar("asistencias", { usuario_id: "99999999-0000-4000-8000-000000000009", evento_id: `bbbb0001-0000-4000-8000-0000000000${n}`, estado: "voy" });
  const PARTES = { inicio, agenda, lugares, artistas, admin, showcase, anchos };
  const elegidas = partes ? partes.split(",") : Object.keys(PARTES);
  // A la vez: cada una con su navegador y sin escribir nada en el respaldo.
  await Promise.all(elegidas.map((n) => PARTES[n]().catch((e) => comprobar(false, `${n}: ${String(e.message).split("\n")[0]}`))));
} catch (e) {
  console.error(e);
  fallos.push(String(e));
} finally {
  await browser?.close();
  for (const h of hijos) h.kill();
}
console.log(fallos.length ? `\n${fallos.length} comprobaciones fallaron:\n- ${fallos.join("\n- ")}` : "\ntodas las comprobaciones pasaron");
process.exit(fallos.length ? 1 : 0);
