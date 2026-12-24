// Capturas del prototipo «A tu medida: bienvenida y avisos» (OL-544, bitácora 579), con toques reales dentro del teléfono (el ratón toca el centro
// de cada control; nunca `element.click()`). El teléfono es el `iframe` del prototipo, 390 × 844 a 2×; las «enteras» lo estiran al alto de su
// contenido. Las capturas salen sin comprimir; al repo van con comprimir.mjs (`docs/rediseno/capturas-579/`), y `medidas.json` se copia tal cual.
//
//   node scripts/ops/auditoria-ui/capturar-bienvenida-y-avisos.mjs <carpeta-de-salida> [prototipo.html]
//   node scripts/ops/auditoria-ui/comprimir.mjs docs/rediseno/capturas-579 <carpeta-de-salida>/*.png
//
// Fuera de la Mac del founder, el navegador se dice con CHROME_EXECUTABLE (como en `maqueta-pantalla.mjs`).
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
if (!process.argv[2]) { console.error("Falta la carpeta de salida (fuera del repo: las capturas salen sin comprimir)."); process.exit(1); }
const SALIDA = path.resolve(process.argv[2]);
const PROTOTIPO = path.resolve(process.argv[3] ?? path.join(RAIZ, "docs/rediseno/prototipos/bienvenida-y-avisos.html"));
fs.mkdirSync(SALIDA, { recursive: true });
const MAC = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const navegador = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || (fs.existsSync(MAC) ? MAC : undefined), headless: true, args: ["--hide-scrollbars"] });
const pagina = await (await navegador.newContext({ viewport: { width: 1360, height: 1000 }, deviceScaleFactor: 2 })).newPage();
const errores = [];
pagina.on("pageerror", (e) => errores.push(String(e)));
await pagina.goto("file://" + PROTOTIPO);
await pagina.waitForFunction(() => document.documentElement.dataset.pintado);
const tel = pagina.locator("#tel");
const f = pagina.frameLocator("#tel");
const medidas = {};
const quieto = (ms = 400) => pagina.waitForTimeout(ms);
/** A una pantalla por los selectores: empieza de cero con su persona. */
const ir = async (id, version = "propuesta") => { await pagina.evaluate(([i, v]) => window.prototipo.ir(i, v).then(() => null), [id, version]); await quieto(); };
/** Espera a que un toque dentro del teléfono haya llevado a otra pantalla. */
const llega = async (id) => { await pagina.waitForFunction((x) => document.documentElement.dataset.pintado === "propuesta-" + x, id); await quieto(500); };
const toca = async (loc) => { await loc.scrollIntoViewIfNeeded(); await loc.click(); await quieto(350); };
const boton = (nombre, exacto = true) => f.getByRole("button", { name: nombre, exact: exacto });
async function foto(nombre, entera = false) {
  await pagina.mouse.move(4, 4);
  await quieto(250);
  if (entera) {
    const alto = await pagina.evaluate(() => document.getElementById("tel").contentDocument.documentElement.scrollHeight);
    await pagina.evaluate((a) => { const t = document.getElementById("tel"); t.style.height = a + "px"; t.style.borderRadius = "0"; }, alto);
    await quieto(250);
    await tel.screenshot({ path: path.join(SALIDA, nombre + ".png") });
    await pagina.evaluate(() => { const t = document.getElementById("tel"); t.style.height = ""; t.style.borderRadius = ""; });
  } else await tel.screenshot({ path: path.join(SALIDA, nombre + ".png") });
  medidas[nombre] = await pagina.evaluate(() => window.prototipo.medir());
}

// ---------- 1 · Bienvenida: de no saber nada a un Inicio a su medida, con toques ----------
await ir("b-donde", "hoy");
await foto("01-hoy-inicio");
await ir("b-donde");
await foto("02-donde-estas");
await toca(boton("Usar mi ubicación"));
await foto("03-donde-permiso-del-telefono");
await toca(boton("No permitir"));
await quieto(500);
await foto("04-donde-sin-permiso");
await toca(f.getByRole("searchbox", { name: "Escribe tu ciudad" }));
await foto("05-donde-ciudades");
await toca(f.getByRole("dialog").getByRole("button", { name: /San Luis Potosí/ }));
await llega("b-gustos");
await foto("06-que-te-mueve");
await toca(boton("Teatro"));
await toca(boton("Música"));
await foto("07-gustos-elegidos");
await toca(boton("Listo"));
await llega("b-medida");
await foto("08-inicio-a-tu-medida");
await foto("09-inicio-a-tu-medida-entera", true);
await toca(f.locator("details[aria-label='sáb 10 de oct'] > summary"));
await f.locator("details[aria-label='sáb 10 de oct'] > ul > li").first().scrollIntoViewIfNeeded();
await pagina.waitForTimeout(7200); // el aviso «Listo: primero verás…» se quita solo
await foto("10-un-dia-con-su-porque");
await toca(boton(/^Voy — Delirium Pollum/, false));
await llega("b-entrar");
await foto("11-entrar-dice-que-ganas");
await toca(boton("Mandarme el código"));
await llega("b-avisos");
await foto("12-cuando-te-avisamos");
await toca(boton("Activar avisos"));
await llega("b-permiso");
await foto("13-permiso-de-avisos");
await toca(boton("Permitir"));
await llega("b-listo");
await foto("14-listo");
await ir("b-safari");
await foto("15-en-safari-sin-la-app");

// ---------- 2 · Avisos: lo que llega hoy y lo que llegaría ----------
await ir("a-semana", "hoy");
await foto("16-hoy-la-semana");
await ir("a-semana");
await foto("17-la-semana-de-ana");
await ir("a-entre", "hoy");
await foto("18-hoy-entre-semana");
await ir("a-entre");
await foto("19-entre-semana");
await ir("a-finde-largo");
await foto("20-jueves-con-la-ciudad-se-corta");
await ir("a-finde");
await foto("21-jueves-tu-fin-de-semana");
await toca(f.locator(".s-aviso[data-abre]"));
await llega("a-finde-abre");
await foto("22-jueves-al-tocarlo");
await toca(f.getByRole("link", { name: /Delirium Pollum/ }));
await llega("a-ficha");
await toca(boton("Me interesa"));
await foto("23-me-interesa-recuerda");
await ir("a-hoy");
await foto("24-sabado-sugerencia");
await ir("a-planes", "hoy");
await foto("25-hoy-recordatorio");
await ir("a-planes");
await foto("26-tus-planes");

// ---------- 3 · Ajustes y 4 · Perfil ----------
await ir("j-lista", "hoy");
await foto("27-hoy-ajustes");
await ir("j-lista");
await toca(f.getByRole("switch", { name: "Sugerencia de hoy" }));
await foto("28-ajustes-avisos");
await toca(f.getByRole("switch", { name: "En el teléfono" }));
await llega("j-apagado");
await foto("29-ajustes-apagados");
await ir("p-sabemos", "hoy");
await foto("30-hoy-perfil");
await ir("p-sabemos");
await foto("31-lo-que-sabemos-de-ti");
await toca(f.getByRole("link", { name: /Te gusta/ }));
await llega("p-gustos");
await toca(boton("Danza"));
await foto("32-cambiar-gustos");

// ---------- 5 · Retoques ----------
await ir("r-filtros");
await toca(f.getByRole("dialog").getByRole("button", { name: "Teatro", exact: true }));
await foto("33-filtros-disciplina");
await ir("r-buscar");
await foto("34-buscar-atajos");
await ir("r-voy");
await foto("35-voy-con-su-palabra");
await ir("r-distancia");
await foto("36-distancia");

// ---------- El armazón: en el escritorio y como se ve en un teléfono de 390 ----------
await ir("b-medida");
await pagina.evaluate(() => scrollTo(0, 0));
await pagina.mouse.move(4, 4);
await pagina.screenshot({ path: path.join(SALIDA, "37-armazon.png") });
const movil = await (await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
movil.on("pageerror", (e) => errores.push("390: " + String(e)));
await movil.goto("file://" + PROTOTIPO);
await movil.waitForFunction(() => document.documentElement.dataset.pintado);
await movil.evaluate(() => window.prototipo.ir("b-gustos", "propuesta").then(() => null));
await movil.waitForTimeout(500);
await movil.screenshot({ path: path.join(SALIDA, "38-armazon-en-el-telefono.png") });
await movil.evaluate(() => document.querySelector(".barra").scrollIntoView());
await movil.waitForTimeout(300);
await movil.screenshot({ path: path.join(SALIDA, "39-armazon-en-el-telefono-bajando.png") });
medidas["39-armazon-en-el-telefono-bajando"] = await movil.evaluate(() => ({ ancho: innerWidth, alto: innerHeight, marco: document.getElementById("tel").getBoundingClientRect().height, seSale: document.documentElement.scrollWidth > innerWidth }));

fs.writeFileSync(path.join(SALIDA, "medidas.json"), JSON.stringify(medidas, null, 1) + "\n");
for (const [k, v] of Object.entries(medidas)) console.log(k, JSON.stringify(v));
if (errores.length) { console.log("ERRORES", errores.slice(0, 6)); process.exitCode = 1; }
await navegador.close();
