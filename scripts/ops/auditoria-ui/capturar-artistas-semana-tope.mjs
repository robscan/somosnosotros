// Evidencia del tope de «Con eventos esta semana» (OL-528, bitácora 571) en la app real compilada contra el respaldo local, con el Chrome de la Mac
// a 390×844 (2×) y el reloj fijo: sábado 12 de diciembre de 2026, 12:00 en la ciudad. Dos escalas, las medidas en producción el 14 de diciembre:
// 177 artistas en la semana con 2 fotos (Ciudad de México) y 32 con 9 fotos (San Luis Potosí), inventados (`RESPALDO_ARTISTAS_ESCALA`,
// `RESPALDO_ARTISTAS_FOTOS`, `fixture.mjs`). Toques de verdad: clic por coordenadas en el centro del control, nunca `element.click()`. Nunca toca
// producción ni un `.env`.
//   node scripts/ops/auditoria-ui/capturar-artistas-semana-tope.mjs <carpeta>
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
const requerir = createRequire(path.join(RAIZ, "package.json"));
const { chromium } = requerir("playwright-core");
// Donde Node encuentre `next` (en un árbol de trabajo sin node_modules propio, el de la carpeta de arriba).
const NEXT = path.join(path.dirname(requerir.resolve("next/package.json")), "dist/bin/next");
const SALIDA = process.argv[2];
const AHORA = "2026-12-12T18:00:00Z";
if (!SALIDA) { console.error("uso: capturar-artistas-semana-tope.mjs <carpeta>"); process.exit(1); }
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: córrelo en un árbol sin .env"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });

const puertoLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const hijos = [];
const lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: "ignore" }); hijos.push(h); return h; };
const esperar = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error("no arranca " + url); };
const fallos = [];
const comprobar = (si, texto) => { console.log(si ? "  ok" : "  FALLA", texto); if (!si) fallos.push(texto); };

const [puertoRespaldo, puertoApp] = [Number(process.env.PUERTO_RESPALDO ?? 8897), await puertoLibre()];
const app = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${puertoRespaldo}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado" };
const servicio = { SUPABASE_SERVICE_ROLE_KEY: "llave-servicio-inventada" };
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${path.join(AQUI, "reloj-fijo.cjs")}` };
let browser;
let respaldo;
const arrancarRespaldo = async (escala, fotos, elenco) => {
  if (respaldo) { respaldo.kill(); await new Promise((r) => setTimeout(r, 600)); }
  respaldo = lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(puertoRespaldo)], { ...reloj, RESPALDO_URL: `http://127.0.0.1:${puertoRespaldo}`, RESPALDO_ARTISTAS_ESCALA: String(escala), RESPALDO_ARTISTAS_FOTOS: String(fotos), RESPALDO_ARTISTAS_ELENCO: String(elenco) });
  await esperar(`http://127.0.0.1:${puertoRespaldo}/rest/v1/eventos?select=id&limit=1`);
};
try {
  await arrancarRespaldo(177, 2, 15);
  if (process.env.SIN_COMPILAR !== "1") {
    const r = spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
    if (r.status !== 0) throw new Error(`next build falló\n${(r.stdout + r.stderr).slice(-3000)}`);
  }
  lanzar([NEXT, "start", "-p", String(puertoApp)], { ...app, ...servicio, ...reloj });
  const base = `http://127.0.0.1:${puertoApp}`;
  await esperar(base + "/entrar");
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  async function abrir(url) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-MX" });
    await ctx.clock.setFixedTime(new Date(AHORA));
    const page = await ctx.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.errores = errores;
    await page.goto(base + url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    return page;
  }
  const foto = async (p, nombre) => { await p.mouse.move(0, 0); return p.screenshot({ path: path.join(SALIDA, nombre) }); };
  const llevarA = async (p, loc, arriba) => { await loc.evaluate((e, a) => window.scrollBy(0, e.getBoundingClientRect().top - a), arriba); await p.waitForTimeout(1200); };
  const cerrar = async (p, nombre) => { comprobar(p.errores.length === 0, `${nombre}: sin errores en la página ${p.errores.join(" | ")}`); await p.context().close(); };
  const grupoSemana = (p) => p.locator("main section", { has: p.getByRole("heading", { name: /^Con eventos esta semana/ }) });
  /** Los renglones de la semana: el número del artista inventado (va por fecha) y si lleva foto. */
  const renglones = (p) => grupoSemana(p).locator(":scope > ul > li").evaluateAll((lis) => lis.map((li) => ({ n: Number(li.querySelector("b")?.textContent.match(/(\d{3}) \(demo\)/)?.[1] ?? NaN), foto: !/sin-foto/.test(decodeURIComponent(li.querySelector("img")?.getAttribute("src") ?? "sin-foto")), texto: li.innerText.replace(/\s+/g, " ") })));
  const verMas = (p) => p.locator("main button", { hasText: /^Ver \d+ más$/ });

  async function escala({ total, fotos, elenco, prefijo }) {
    console.log(`\n${total} artistas, ${fotos} con foto`);
    let p = await abrir("/artistas");
    const titulo = (await grupoSemana(p).locator("h2").first().textContent()).replace(/\s+/g, " ").trim();
    comprobar(titulo === `Con eventos esta semana· ${total}` || titulo === `Con eventos esta semana · ${total}`, `la cuenta del título es el total: «${titulo}»`);
    const primeros = await renglones(p);
    console.log("  a la vista:", primeros.map((r) => `${r.n}${r.foto ? "📷" : ""}`).join(" "));
    comprobar(primeros.length === 8, `a la vista, 8 renglones: ${primeros.length}`);
    comprobar(primeros.filter((r) => !r.foto && /Temporada en curso/.test(r.texto)).length <= 1, "a la vista, el elenco de la temporada no se repite (un artista por evento antes de repetir)");
    comprobar(primeros.filter((r) => r.foto).length === Math.min(8, fotos), `con foto primero: ${primeros.filter((r) => r.foto).length} con foto de ${Math.min(8, fotos)}`);
    comprobar(primeros.every((r, i) => i === 0 || r.n > primeros[i - 1].n), "los elegidos, en orden de fecha");
    comprobar((await verMas(p).innerText()) === `Ver ${total - 8} más`, `el control dice «Ver ${total - 8} más»: «${await verMas(p).innerText()}»`);
    const orden = await p.evaluate(() => [...document.querySelectorAll("main h2")].filter((h) => h.offsetParent).map((h) => h.firstChild?.textContent?.trim()));
    console.log("  títulos:", orden.join(" · "));
    comprobar(orden[0] === "Con eventos esta semana" && orden.includes("Todos los artistas"), "la semana primero y el directorio debajo");
    await foto(p, `${prefijo}-plegada.png`);
    // «Ver N más» a la vista, con lo que sigue debajo (los destacados o el directorio).
    await llevarA(p, verMas(p), 420);
    await foto(p, `${prefijo}-ver-mas.png`);

    // El toque: se despliega todo en la misma pantalla, sin navegar ni apilar Atrás.
    const historia = await p.evaluate(() => history.length);
    const url = p.url();
    const yAntes = await p.evaluate(() => scrollY);
    const c = await verMas(p).boundingBox();
    const t0 = Date.now();
    await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
    await grupoSemana(p).locator(":scope > ul > li").nth(total - 1).waitFor();
    const ms = Date.now() - t0;
    await p.waitForTimeout(600);
    const todos = await renglones(p);
    comprobar(todos.length === total, `desplegada: ${todos.length} renglones de ${total} (en ${ms} ms desde el toque)`);
    comprobar(todos.every((r, i) => i === 0 || r.n > todos[i - 1].n), "desplegada, todo en orden de fecha (la temporada en curso al final)");
    const deLaTemporada = todos.filter((r) => /Temporada en curso/.test(r.texto));
    if (deLaTemporada.length) console.log("  la temporada dice:", deLaTemporada[0].texto);
    comprobar(deLaTemporada.length === elenco && deLaTemporada.every((r) => /Hasta el mar 15 de dic/.test(r.texto) && !/oct|sep|nov/.test(r.texto)), `la temporada en curso (elenco de ${elenco}) dice hasta cuándo sigue, no su arranque`);
    comprobar((await verMas(p).count()) === 0, "sin control tras desplegar");
    comprobar((await p.evaluate(() => history.length)) === historia && p.url() === url, "desplegar no navega ni apila Atrás");
    const yDespues = await p.evaluate(() => scrollY);
    // No se exige que la página se quede quieta: los que esperaban se intercalan por fecha entre los que ya se veían, y Chrome mantiene a la vista
    // el renglón que tenía delante (el anclaje de desplazamiento del navegador): si entran renglones encima de él, la página baja con ellos.
    console.log(`  desplazamiento al desplegar: ${Math.round(yAntes)} → ${Math.round(yDespues)}`);
    await foto(p, `${prefijo}-desplegada.png`);

    // La temporada en curso, al final de lo desplegado: dice hasta cuándo sigue.
    if (elenco) {
      await llevarA(p, grupoSemana(p).locator(":scope > ul > li", { hasText: "Temporada en curso" }).first(), 360);
      await foto(p, `${prefijo}-temporada.png`);
    }

    // Memoria: a una ficha de lo desplegado y Atrás repone lo desplegado y el scroll.
    const ficha = grupoSemana(p).locator(":scope > ul > li").nth(Math.min(total - 1, 20)).locator("a").first();
    await llevarA(p, ficha, 400);
    const y = await p.evaluate(() => scrollY);
    const cf = await ficha.boundingBox();
    await p.mouse.click(cf.x + 60, cf.y + cf.height / 2);
    await p.waitForURL(/\/artistas\/.+/);
    await p.locator("main h1").first().waitFor();
    await p.waitForTimeout(800);
    await p.goBack({ waitUntil: "networkidle" });
    await p.waitForTimeout(1500);
    const repuesto = { renglones: (await renglones(p)).length, y: await p.evaluate(() => scrollY) };
    comprobar(repuesto.renglones === total && Math.abs(repuesto.y - y) < 120, `Atrás repone lo desplegado y el scroll: ${JSON.stringify(repuesto)} contra ${Math.round(y)}`);
    await cerrar(p, `${total} artistas`);
  }

  await escala({ total: 177, fotos: 2, elenco: 15, prefijo: "01-cdmx-177" });
  await arrancarRespaldo(32, 9, 0);
  await escala({ total: 32, fotos: 9, elenco: 0, prefijo: "02-slp-32" });
} finally {
  await browser?.close();
  for (const h of hijos) h.kill();
}
console.log(fallos.length ? `\n${fallos.length} FALLAS` : "\ntodo bien");
process.exit(fallos.length ? 1 : 0);
