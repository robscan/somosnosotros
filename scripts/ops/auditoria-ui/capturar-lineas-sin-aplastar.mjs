// Evidencia de OL-562 (bitácora 589): la línea del cuándo sin datos aplastados ni puntos colgando, el nombre de la ciudad entero en la cabecera y la
// lista de «Exposiciones» sin su cuenta repetida. La app real compilada contra el respaldo local, con el Chrome de la Mac a 2× y el reloj fijo en el
// miércoles 7 de octubre de 2026 a mediodía (antes del jueves a las 7 pm: Inicio sin «Tu fin de semana»). Mide cada pantalla a cuatro anchos de
// teléfono y captura a 390 y a 375. La cabecera es la misma en Administración: ahí, con la cuenta de administración del respaldo, se comprueba y
// se captura la primera fila (la ciudad entera, los chips sin icono). Nunca toca producción ni un `.env`.
//   node scripts/ops/auditoria-ui/capturar-lineas-sin-aplastar.mjs <carpeta>     (SIN_COMPILAR=1 reutiliza la compilación anterior)
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { ADMIN, cookieDe, LLAVE_SERVICIO } from "./respaldo-local/fixture.mjs";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
const requerir = createRequire(path.join(RAIZ, "package.json"));
const { chromium } = requerir("playwright-core");
const NEXT = requerir.resolve("next/dist/bin/next");
const [SALIDA] = process.argv.slice(2);
const AHORA = "2026-10-07T18:00:00Z";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
if (!SALIDA) { console.error("uso: capturar-lineas-sin-aplastar.mjs <carpeta>"); process.exit(1); }
if (fs.existsSync(path.join(RAIZ, ".env"))) { console.error("hay un .env en el árbol: córrelo en un árbol sin .env"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });

const puertoLibre = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const hijos = [];
const lanzar = (args, env) => { const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: "ignore" }); hijos.push(h); return h; };
const esperar = async (url) => { for (let i = 0; i < 80; i++) { try { if ((await fetch(url)).status < 500) return; } catch {} await new Promise((r) => setTimeout(r, 500)); } throw new Error("no arranca " + url); };
const fallos = [];
const comprobar = (si, texto) => { console.log(si ? "  ok" : "  FALLA", texto); if (!si) fallos.push(texto); };

const [puertoRespaldo, puerto] = [Number(process.env.PUERTO_RESPALDO ?? 8898), await puertoLibre()];
const app = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${puertoRespaldo}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", SUPABASE_SERVICE_ROLE_KEY: LLAVE_SERVICIO };
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${path.join(AQUI, "reloj-fijo.cjs")}` };
const PANTALLAS = [["inicio", "/"], ["exposiciones", "/?que=exposiciones"], ["agenda", "/agenda"], ["lugares", "/lugares"], ["artistas", "/artistas"]];
const DE_ADMIN = [["admin-lugares", "/admin/lugares"], ["admin-eventos", "/admin/eventos?ciudad=san-luis-potosi"], ["admin-instagram", "/admin/instagram?ciudad=san-luis-potosi&pestana=eventos"]];
let browser;
try {
  lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(puertoRespaldo)], { ...reloj, RESPALDO_URL: `http://127.0.0.1:${puertoRespaldo}` });
  await esperar(`http://127.0.0.1:${puertoRespaldo}/rest/v1/eventos?select=id&limit=1`);
  if (process.env.SIN_COMPILAR !== "1") {
    const compilar = () => spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
    let r = compilar();
    if (r.status !== 0 && /SecurityFatalError/.test(r.stdout + r.stderr)) r = compilar(); // el aviso de seguridad de Next corta solo la primera
    if (r.status !== 0) throw new Error(`next build falló\n${(r.stdout + r.stderr).slice(-3000)}`);
  }
  fs.rmSync(path.join(RAIZ, ".next/cache/fetch-cache"), { recursive: true, force: true }); // lo que guardó otra corrida
  lanzar([NEXT, "start", "-p", String(puerto)], { ...app, ...reloj });
  const origen = `http://127.0.0.1:${puerto}`;
  await esperar(origen + "/entrar");
  browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--hide-scrollbars"] });

  /** Cada línea del cuándo de la pantalla: qué se corta, qué punto queda al borde de un renglón y cuántos renglones ocupa. */
  const medir = (p) => p.evaluate(() => {
    const lineas = [...document.querySelectorAll("main li a > small > span")].filter((l) => l.querySelector(":scope > b"));
    const de = (l) => {
      const caja = l.getBoundingClientRect(), estilo = getComputedStyle(l), alto = parseFloat(estilo.lineHeight);
      const fila = (e) => Math.floor((e.getBoundingClientRect().top - caja.top + 2) / alto);
      const cabe = l.clientWidth - parseFloat(estilo.paddingLeft);
      const piezas = [...l.querySelectorAll(":scope > b, :scope > span:not([class])")];
      return {
        texto: l.textContent,
        renglones: Math.round(caja.height / alto),
        // Cortada sin motivo: mide menos que un renglón entero y aun así no se lee completa.
        cortadas: piezas.filter((x) => x.scrollWidth > x.clientWidth && x.scrollWidth <= Math.ceil(cabe)).map((x) => x.textContent),
        largas: piezas.filter((x) => x.scrollWidth > Math.ceil(cabe)).length,
        colgados: [...l.querySelectorAll(":scope > i")].filter((i) => (i.getBoundingClientRect().width > 0) !== (fila(i.previousElementSibling) === fila(i.nextElementSibling))).length,
      };
    };
    const ciudad = document.querySelector("main header > div > button[aria-haspopup] > span");
    return {
      lineas: lineas.map(de),
      ciudad: ciudad && { nombre: ciudad.textContent, entero: ciudad.scrollWidth <= ciudad.clientWidth },
      titulos: [...document.querySelectorAll("main h2")].map((h) => h.textContent.replace(/\s+/g, " ").trim()),
      resultados: document.querySelector("main [role=status]")?.textContent ?? null,
      desborda: document.documentElement.scrollWidth > innerWidth,
    };
  });

  for (const [ancho, alto] of [[430, 932], [390, 844], [375, 812], [360, 780], [320, 568]]) {
    console.log(`\nA ${ancho}`);
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: ANDROID, locale: "es-MX", timezoneId: "America/Mexico_City" });
    await ctx.clock.setFixedTime(new Date(AHORA));
    for (const [nombre, ruta] of PANTALLAS) {
      const p = await ctx.newPage();
      const errores = [];
      p.on("pageerror", (e) => errores.push(e.message));
      await p.goto(origen + ruta, { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(1000);
      const m = await medir(p);
      const cortadas = m.lineas.flatMap((l) => l.cortadas);
      comprobar(m.lineas.length > 0 && cortadas.length === 0, `${nombre}: ${m.lineas.length} líneas del cuándo, ningún dato cortado ${cortadas.join(" | ")}`);
      comprobar(m.lineas.every((l) => l.colgados === 0), `${nombre}: ningún punto al borde de un renglón`);
      comprobar(!m.desborda && errores.length === 0, `${nombre}: no se desborda a lo ancho y sin errores ${errores.join(" | ")}`);
      if (m.ciudad && ancho >= 360) comprobar(m.ciudad.entero, `${nombre}: «${m.ciudad.nombre}» se lee entero`);
      if (nombre === "exposiciones") comprobar(/^\d+ resultados?$/.test(m.resultados ?? "") && !m.titulos.some((t) => /^Exposiciones/.test(t)), `exposiciones: «${m.resultados}» y sin repetirlo en un título (${m.titulos.join(" / ") || "ninguno"})`);
      console.log(`     ${nombre}: ${m.lineas.reduce((n, l) => n + l.renglones, 0)} renglones en ${m.lineas.length} líneas; ${m.lineas.reduce((n, l) => n + l.largas, 0)} datos más largos que su renglón`);
      if (ancho === 390 || ancho === 375) await p.screenshot({ path: path.join(SALIDA, `app-${nombre}-${ancho}.png`) });
      await p.close();
    }
    // La cabecera de Administración: su primera fila sin iconos de delante hasta 440, con la ciudad entera y sin desbordar.
    await ctx.addCookies([{ name: "sb-127-auth-token", value: cookieDe(ADMIN), url: origen }]);
    for (const [nombre, ruta] of DE_ADMIN) {
      const p = await ctx.newPage();
      await p.goto(origen + ruta, { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(600);
      const c = await p.evaluate(() => {
        // Los chips con texto: el botón de la cuenta de Instagram, en la fila de las pestañas, es solo su icono.
        const chips = [...document.querySelectorAll("main header > div > [aria-haspopup]")].filter((b) => b.getBoundingClientRect().width > 0 && b.textContent.trim());
        const visible = (e) => !!e && getComputedStyle(e).display !== "none";
        return {
          chips: chips.map((b) => ({ texto: b.textContent.trim(), icono: visible(b.querySelector(":scope > svg:first-child")), entero: [...b.querySelectorAll("span")].every((t) => t.scrollWidth <= t.clientWidth) })),
          desborda: document.documentElement.scrollWidth > innerWidth,
        };
      });
      comprobar(c.chips.length > 0 && c.chips.every((x) => x.entero) && !c.desborda, `${nombre}: los chips de la cabecera se leen enteros (${c.chips.map((x) => x.texto).join(" · ")}) y nada se desborda`);
      if (ancho <= 440) comprobar(c.chips.every((x) => !x.icono), `${nombre}: los chips van sin el icono de delante`);
      if (ancho === 390 || ancho === 375) await p.screenshot({ path: path.join(SALIDA, `app-${nombre}-${ancho}.png`) });
      await p.close();
    }
    await ctx.close();
  }
} finally {
  await browser?.close();
  for (const h of hijos) h.kill();
}
console.log(fallos.length ? `\n${fallos.length} comprobaciones fallaron:\n- ${fallos.join("\n- ")}` : "\ntodas las comprobaciones pasaron");
process.exit(fallos.length ? 1 : 0);
