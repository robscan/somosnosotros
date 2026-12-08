// Evidencia de OL-521 (bitácora 555, Inicio por tiempo y barra de tres) y OL-525 (bitácora 559, «Hoy» sin el botón «Voy» sobre el cartel) en la app real compilada contra el respaldo local, con el Chrome de la Mac a
// 390×844 (2×) y el reloj fijo (el servidor con `reloj-fijo.cjs`, el navegador con `clock.setFixedTime`): miércoles 7 de octubre de 2026, 10:00 en la
// ciudad. Datos: el respaldo de siempre más `RESPALDO_VACIO=1` (Querétaro sin eventos) y `RESPALDO_FESTIVAL_IG=1` (un festival con tres actos el
// mismo día). Todos los toques, de verdad: clic por coordenadas en el centro del control, nunca `element.click()`. Nunca toca producción ni un `.env`.
//   RESPALDO_VACIO=1 RESPALDO_FESTIVAL_IG=1 node scripts/ops/auditoria-ui/capturar-inicio-por-tiempo.mjs <carpeta>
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
if (!SALIDA) { console.error("uso: capturar-inicio-por-tiempo.mjs <carpeta>"); process.exit(1); }
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: córrelo en un árbol sin .env"); process.exit(1); }
if (process.env.RESPALDO_VACIO !== "1" || process.env.RESPALDO_FESTIVAL_IG !== "1") { console.error("faltan RESPALDO_VACIO=1 y RESPALDO_FESTIVAL_IG=1"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });

const puertoLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const hijos = [];
const lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: "ignore" }); hijos.push(h); return h; };
const esperar = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error("no arranca " + url); };
const fallos = [];
const comprobar = (si, texto) => { console.log(si ? "  ok" : "  FALLA", texto); if (!si) fallos.push(texto); };

// El respaldo en un puerto fijo: la dirección va dentro de lo compilado, así `SIN_COMPILAR=1` vuelve a usar la compilación anterior.
const [puertoRespaldo, puertoApp] = [Number(process.env.PUERTO_RESPALDO ?? 8897), await puertoLibre()];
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
  lanzar([NEXT, "start", "-p", String(puertoApp)], { ...app, ...reloj });
  const base = `http://127.0.0.1:${puertoApp}`;
  await esperar(base + "/entrar");
  // La misma app y el mismo respaldo, con el reloj a las 23:30 del mismo miércoles: lo de hoy ya terminó y la portada empieza sin «Hoy».
  const NOCHE = "2026-10-08T05:30:00Z";
  const puertoNoche = await puertoLibre();
  lanzar([NEXT, "start", "-p", String(puertoNoche)], { ...app, ...reloj, RELOJ_FIJO: NOCHE });
  const baseNoche = `http://127.0.0.1:${puertoNoche}`;
  await esperar(baseNoche + "/entrar");
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  async function abrir(url, { sesion = false, ancho = 390, alto = 844, noche = false } = {}) {
    const movil = ancho < 1000;
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, isMobile: movil, hasTouch: movil, locale: "es-MX" });
    await ctx.clock.setFixedTime(new Date(noche ? NOCHE : AHORA));
    if (sesion) await ctx.addCookies([{ name: "sb-127-auth-token", value: cookie, url: base }]);
    const page = await ctx.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.errores = errores;
    await page.goto((noche ? baseNoche : base) + url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    return page;
  }
  // Al centro de la pantalla antes del toque: pegado abajo, el clic caería en la barra fija de navegación.
  const tocar = async (p, loc) => { await loc.evaluate((e) => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(200); const c = await loc.boundingBox(); await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2); await p.waitForTimeout(500); };
  // El ratón fuera de la pantalla antes de cada foto: si no, el último toque deja su renglón en estado «hover».
  const foto = async (p, nombre, entera = false) => { await p.mouse.move(0, 0); return p.screenshot({ path: path.join(SALIDA, nombre), fullPage: entera }); };
  // Desplaza el documento hasta dejar `loc` a `arriba` px del borde y espera a que la barra termine de recogerse (en el teléfono, bajar recoge la
  // barra de arriba y la de abajo con una transición: la foto en medio de ella sale con las dos barras cortadas).
  const llevarA = async (p, loc, arriba = 260) => { await loc.evaluate((e, a) => window.scrollBy(0, e.getBoundingClientRect().top - a), arriba); await p.waitForTimeout(1200); };
  // Dónde quedan la barra de arriba y la de abajo, y si el documento cabe en la ventana.
  const armazon = (p) => p.evaluate(() => { const h = document.querySelector("[data-vista] > header"), n = document.querySelector("nav[aria-label=Secciones]"); const rh = h?.getBoundingClientRect(), rn = n?.getBoundingClientRect(); return { scrollY: Math.round(scrollY), alto: innerHeight, documento: document.scrollingElement.scrollHeight, recogida: document.querySelector("[data-vista]")?.getAttribute("data-recogida"), arriba: rh && Math.round(rh.top), abajo: rn && Math.round(rn.bottom) }; });
  const titulos = (p) => p.evaluate(() => [...document.querySelectorAll("main h2")].filter((h) => h.offsetParent || h.closest("details")).map((h) => h.firstChild?.textContent?.trim()).filter(Boolean));
  const cerrar = async (p, nombre) => { comprobar(p.errores.length === 0, `${nombre}: sin errores en la página ${p.errores.join(" | ")}`); await p.context().close(); };

  // 01 y 02: Inicio de San Luis sin sesión, arriba y entero.
  let p = await abrir("/");
  const orden = await titulos(p);
  console.log("  títulos:", orden.join(" · "));
  for (const viejo of ["Destacados", "Tus planes", "Esta semana", "Festivales y expos", "Más adelante", "Lugares", "Artistas destacadxs", "Artistas"]) comprobar(!orden.includes(viejo), `sin «${viejo}» en Inicio`);
  comprobar(orden[0] === "Hoy", "Hoy, lo primero");
  comprobar(orden.includes("Exposiciones") && orden.includes("Siguen abiertas"), "Exposiciones y Siguen abiertas");
  const destinos = await p.locator("nav[aria-label=Secciones] a").evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute("aria-current")]));
  comprobar(JSON.stringify(destinos.map((d) => d[0])) === JSON.stringify(["Inicio", "Lugares", "Perfil"]) && destinos[0][1] === "page", `la barra de tres con Inicio encendido: ${JSON.stringify(destinos)}`);
  // OL-525: las tarjetas de «Hoy» son un solo enlace cada una, sin ningún botón encima del cartel.
  const hoyLi = p.locator("main section", { has: p.getByRole("heading", { name: "Hoy", exact: true }) }).locator("li");
  const botonesEnHoy = await hoyLi.evaluateAll((ls) => ls.map((l) => l.querySelectorAll("button").length));
  comprobar(botonesEnHoy.length >= 2 && botonesEnHoy.every((n) => n === 0), `«Hoy» sin botones en sus tarjetas: ${JSON.stringify(botonesEnHoy)}`);
  await foto(p, "01-inicio-arriba.png");
  await foto(p, "02-inicio-entero.png", true);

  // 03: «Siguen abiertas» abierto.
  const siguen = p.locator("main details").filter({ has: p.locator("summary h2", { hasText: "Siguen abiertas" }) });
  await tocar(p, siguen.locator("summary"));
  comprobar((await siguen.getAttribute("open")) !== null, "«Siguen abiertas» se abre con un toque");
  await siguen.scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, -120));
  await foto(p, "03-siguen-abiertas.png");

  // 04: un día plegado, abierto.
  const nombreDia = await p.locator("main details:not([open]) summary h2").filter({ hasNotText: "Siguen abiertas" }).first().innerText();
  const dia = p.locator("main details").filter({ has: p.locator("summary h2", { hasText: nombreDia }) });
  await tocar(p, dia.locator("summary"));
  comprobar((await dia.getAttribute("open")) !== null, `el día «${nombreDia}» se abre con un toque`);
  await p.evaluate(() => window.scrollBy(0, -80));
  await foto(p, "04-dia-abierto.png");

  // 05: un festival abierto en su sitio.
  const festival = p.locator("main button[aria-expanded]").first();
  if (await festival.count()) {
    const texto = (await festival.innerText()).replace(/\s+/g, " ");
    await tocar(p, festival);
    comprobar((await festival.getAttribute("aria-expanded")) === "true", `el festival se abre en su sitio: ${texto}`);
    await p.evaluate(() => window.scrollBy(0, -80));
    await foto(p, "05-festival-abierto.png");
  } else comprobar(false, "no hay festival plegado en la portada");

  // 06: «Ver N más» abierto, si algún día abierto lo trae.
  const verMas = p.getByRole("button", { name: /^Ver \d+ más$/ }).first();
  if (await verMas.count()) {
    const texto = await verMas.innerText();
    await tocar(p, verMas);
    comprobar((await p.getByRole("button", { name: texto }).count()) === 0, `«${texto}» enseña el resto en su sitio`);
    await foto(p, "06-ver-mas-abierto.png");
  } else console.log("  (ningún día abierto pasa de 5 piezas con estos datos: sin «Ver N más»)");

  // 07: tras «Ver más días».
  const url = p.url();
  const masDias = p.getByRole("button", { name: "Ver más días" });
  if (await masDias.count()) {
    const antes = await p.locator("main details").count();
    await tocar(p, masDias);
    const despues = await p.locator("main details").count();
    comprobar(despues > antes && p.url() === url, `«Ver más días» suma días plegados (${antes} → ${despues}) sin navegar`);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(300);
    await foto(p, "07-ver-mas-dias.png");
    // La memoria de pantalla: a una ficha y Atrás repone lo abierto y el scroll.
    const enlace = p.locator("main details[open] a[href^='/eventos/']").last();
    await enlace.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await p.waitForTimeout(300);
    const y = await p.evaluate(() => scrollY);
    await tocar(p, enlace);
    await p.waitForURL(/\/eventos\//);
    await p.goBack({ waitUntil: "networkidle" });
    await p.waitForTimeout(1200);
    const repuesto = { y: await p.evaluate(() => scrollY), detalles: await p.locator("main details").count() };
    comprobar(repuesto.detalles === despues && Math.abs(repuesto.y - y) < 200, `Atrás repone los días cargados y el scroll: ${JSON.stringify(repuesto)} contra ${despues} y ${Math.round(y)}`);
  } else comprobar(false, "no hay «Ver más días»");
  await cerrar(p, "inicio");

  // 08 (OL-525): con sesión, «Voy» marcado en un evento de hoy desde su renglón de la Agenda (la misma acción que tenía la tarjeta); de vuelta en
  // Inicio, su tarjeta de «Hoy» sigue sin botón (lo dice el nombre del enlace, «Vas») y no hay ningún botón en el bloque.
  p = await abrir("/", { sesion: true });
  const hoySesion = p.locator("main section", { has: p.getByRole("heading", { name: "Hoy", exact: true }) });
  comprobar((await hoySesion.getByRole("button").count()) === 0, "con sesión, «Hoy» sin botones antes de marcar");
  await p.goto(base + "/agenda", { waitUntil: "networkidle" });
  await p.waitForTimeout(1200);
  const voyAgenda = p.locator("main").getByRole("button", { name: /^Voy/ }).first();
  const fichaHoy = await voyAgenda.evaluate((b) => b.closest("li").querySelector("a").getAttribute("href"));
  await tocar(p, voyAgenda);
  await p.waitForTimeout(1200);
  const marcado = p.locator(`main li:has(a[href="${fichaHoy}"]) button`).first();
  comprobar((await marcado.getAttribute("aria-pressed")) === "true", `«Voy» marcado en la Agenda: ${await marcado.getAttribute("aria-label")}`);
  await foto(p, "08a-agenda-voy-marcado.png");
  // A Inicio con la barra, como la persona (un toque en «Inicio»).
  await p.waitForTimeout(1500);
  await tocar(p, p.locator("nav[aria-label=Secciones] a", { hasText: "Inicio" }));
  await p.waitForURL((u) => u.pathname === "/", { timeout: 10000 });
  await p.locator("main section", { has: p.getByRole("heading", { name: "Hoy", exact: true }) }).waitFor({ timeout: 10000 });
  await p.waitForTimeout(1200);
  console.log("  marcado:", fichaHoy);
  const hoyVuelta = p.locator("main section", { has: p.getByRole("heading", { name: "Hoy", exact: true }) });
  const nombreTarjeta = await hoyVuelta.locator(`li a[href="${fichaHoy}"]`).first().getAttribute("aria-label");
  comprobar(/Vas/.test(nombreTarjeta ?? ""), `la tarjeta marcada lo dice en su enlace: «${nombreTarjeta}»`);
  comprobar((await hoyVuelta.getByRole("button").count()) === 0, "con un evento de hoy marcado «Voy», «Hoy» sigue sin botones");
  await foto(p, "08-hoy-con-voy-marcado.png");
  await cerrar(p, "voy");

  // 09: con Cuándo puesto, la misma pantalla filtrada. La hoja Cuándo apunta su propia entrada (Atrás la cierra); filtrar no suma otra: el mismo
  // historial que el mismo recorrido en la Agenda de siempre.
  async function conCuando(ruta) {
    const q = await abrir(ruta);
    await tocar(q, q.getByRole("button", { name: /^Cuándo/ }).first());
    await q.waitForTimeout(600);
    const finde = q.getByRole("button", { name: /Este fin|Fin de semana/ }).first();
    if (await finde.count()) await tocar(q, finde);
    const ver = q.getByRole("button", { name: /^Ver \d+/ }).last();
    if (await ver.count()) await tocar(q, ver);
    await q.waitForTimeout(800);
    return q;
  }
  const enAgendaCuando = await conCuando("/agenda");
  const historiaAgenda = await enAgendaCuando.evaluate(() => history.length);
  await cerrar(enAgendaCuando, "cuándo en la agenda");
  p = await abrir("/");
  await p.context().close();
  p = await conCuando("/");
  comprobar(new URL(p.url()).pathname === "/" && new URL(p.url()).searchParams.has("desde"), `Cuándo filtra Inicio en su sitio: ${p.url().replace(base, "")}`);
  comprobar((await p.getByRole("heading", { name: "Hoy", exact: true }).count()) === 0, "con Cuándo no hay portada");
  const historia = await p.evaluate(() => history.length);
  comprobar(historia === historiaAgenda, `filtrar no apila historial: ${historia} entradas, como en la Agenda (${historiaAgenda})`);
  await foto(p, "09-con-cuando.png");
  await cerrar(p, "cuándo");

  // 10: una ciudad sin eventos.
  p = await abrir("/?ciudad=queretaro");
  comprobar((await p.getByRole("heading", { name: "¿Sabes de algo que pase en Querétaro?", exact: true }).count()) === 1, "Querétaro: el llamado a publicar");
  await foto(p, "10-ciudad-sin-eventos.png");
  await cerrar(p, "querétaro");

  // 11: Lugares con la barra de tres.
  p = await abrir("/lugares");
  const enLugares = await p.locator("nav[aria-label=Secciones] a").evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute("aria-current")]));
  comprobar(enLugares.length === 3 && enLugares[1][1] === "page", `Lugares encendido: ${JSON.stringify(enLugares)}`);
  await foto(p, "11-lugares-barra-de-tres.png");
  await cerrar(p, "lugares");

  // 12: la agenda sigue viva y enciende Inicio; el listado de artistas no enciende nada.
  p = await abrir("/agenda");
  const enAgenda = await p.locator("nav[aria-label=Secciones] a").evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute("aria-current")]));
  comprobar(enAgenda[0][1] === "page" && enAgenda.filter((d) => d[1]).length === 1, `/agenda enciende Inicio: ${JSON.stringify(enAgenda)}`);
  await foto(p, "12-agenda-inicio-encendido.png");
  await cerrar(p, "agenda");
  p = await abrir("/artistas");
  const enArtistas = await p.locator("nav[aria-label=Secciones] a").evaluateAll((as) => as.filter((a) => a.getAttribute("aria-current")).length);
  comprobar(enArtistas === 0, "/artistas no enciende ningún destino");
  await foto(p, "13-artistas-sin-destino.png");
  await cerrar(p, "artistas");

  // 14: escritorio.
  p = await abrir("/", { ancho: 1280, alto: 800 });
  await foto(p, "14-escritorio-1280.png");
  await cerrar(p, "escritorio");

  // 15 y 16: el título largo de las exposiciones de un día, a 390 y a 320 (cada página cargada ya a su ancho, desde cero): puede partirse,
  // nunca cortarse. Antes de mover nada, el armazón a 320 cabe en la ventana (comprobado también en Lugares, que esta pieza no toca).
  for (const ancho of [390, 320]) {
    for (const ruta of ["/lugares", "/?desde=2026-10-10"]) {
      const q = await abrir(ruta, { ancho });
      const m = await armazon(q);
      console.log(`  ${ancho} ${ruta} al cargar:`, JSON.stringify(m));
      comprobar(m.scrollY === 0 && m.arriba === 0 && m.abajo === m.alto, `${ancho} ${ruta}: al cargar, la barra de arriba en 0 y la de abajo al pie`);
      if (ruta === "/lugares") { await cerrar(q, `armazón ${ancho}`); continue; }
      const h = q.getByRole("heading", { name: /^Exposiciones para visitar/ }).first();
      if (await h.count()) {
        const t = await h.evaluate((e) => ({ texto: e.innerText.replace(/\s+/g, " "), corta: e.scrollWidth > e.clientWidth + 1, puntos: getComputedStyle(e).textOverflow, lineas: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || "30")) }));
        comprobar(!t.corta && t.puntos !== "ellipsis", `${ancho}: «${t.texto}» entero`);
        await llevarA(q, h.locator(".."));
        const tras = await armazon(q);
        console.log(`  ${ancho} tras bajar:`, JSON.stringify(tras));
        const caja = await h.boundingBox();
        comprobar(caja.y > 0 && caja.y + caja.height < tras.alto, `${ancho}: el título dentro de la pantalla (y = ${Math.round(caja.y)}, alto ${Math.round(caja.height)})`);
        await foto(q, `${ancho === 390 ? 15 : 16}-exposiciones-titulo-${ancho}.png`);
      } else comprobar(false, `${ancho}: no salió el título de las exposiciones del sábado`);
      await cerrar(q, `título ${ancho}`);
    }
  }

  // 17: Buscar sin texto, con la puerta nueva al directorio de artistas.
  p = await abrir("/buscar");
  const puerta = p.getByRole("link", { name: "Ver artistas", exact: true });
  const cajaPuerta = await puerta.boundingBox();
  comprobar(!!cajaPuerta && cajaPuerta.y + cajaPuerta.height < 844, `Buscar: «Ver artistas» a la vista (${cajaPuerta && Math.round(cajaPuerta.y)}) y lleva a ${await puerta.getAttribute("href")}`);
  await p.evaluate(() => document.activeElement?.blur());
  await foto(p, "17-buscar-puerta-artistas.png");
  await cerrar(p, "buscar");

  // 18: el banner cerrado con su ✕: «Hoy» y luego «Exposiciones», con el aire de entre dos bloques.
  p = await abrir("/");
  const separacion = (q) => q.evaluate(() => { const hs = [...document.querySelectorAll("main h2")]; const hoy = hs.find((h) => h.textContent.trim() === "Hoy")?.closest("section"); const expo = hs.find((h) => h.firstChild?.textContent?.trim() === "Exposiciones"); const banner = document.querySelector("main [aria-label='Comparte la app']"); const r = (e) => e?.getBoundingClientRect(); return { hoyBanner: banner && hoy ? Math.round(r(banner).top - r(hoy).bottom) : null, bannerExpo: banner && expo ? Math.round(r(expo).top - r(banner).bottom) : null, hoyExpo: !banner && hoy && expo ? Math.round(r(expo).top - r(hoy).bottom) : null }; });
  const conBanner = await separacion(p);
  console.log("  aire con banner:", JSON.stringify(conBanner));
  comprobar(conBanner.bannerExpo >= 32, `bajo el banner, el aire de entre bloques (${conBanner.bannerExpo} px)`);
  await tocar(p, p.getByRole("region", { name: "Comparte la app" }).getByRole("button", { name: "Cerrar", exact: true }));
  await p.waitForTimeout(600);
  const sinBanner = await separacion(p);
  console.log("  aire sin banner:", JSON.stringify(sinBanner));
  comprobar(sinBanner.hoyExpo !== null && sinBanner.hoyExpo >= 32, `banner cerrado: de «Hoy» a «Exposiciones», el aire de entre bloques (${sinBanner.hoyExpo} px)`);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.locator("main h2", { hasText: "Exposiciones" }).first().evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 420));
  await p.waitForTimeout(1200);
  await foto(p, "18-banner-cerrado.png");
  await cerrar(p, "banner cerrado");

  // 19: sin «Hoy» (a las 23:30 lo de hoy ya terminó): el banner arriba del todo y luego «Exposiciones».
  p = await abrir("/", { noche: true });
  const noche = await titulos(p);
  console.log("  a las 23:30:", noche.join(" · "));
  comprobar(!noche.includes("Hoy") && noche[0] === "Exposiciones", "a las 23:30, sin «Hoy»: lo primero es «Exposiciones», bajo el banner");
  const aireNoche = await separacion(p);
  comprobar(aireNoche.bannerExpo >= 32, `sin «Hoy», bajo el banner el aire de entre bloques (${aireNoche.bannerExpo} px)`);
  await foto(p, "19-sin-hoy-banner-arriba.png");
  await cerrar(p, "sin hoy");
} catch (e) {
  console.error(e);
  fallos.push(String(e));
} finally {
  await browser?.close();
  for (const h of hijos) h.kill();
}
console.log(fallos.length ? `\n${fallos.length} fallos` : "\ntodo bien");
process.exit(fallos.length ? 1 : 0);
