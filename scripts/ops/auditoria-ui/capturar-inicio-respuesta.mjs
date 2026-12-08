// Capturas del prototipo «Inicio que responde» (OL-520, bitácora 554), con toques reales dentro del teléfono (el ratón toca el centro de cada
// control; nunca `element.click()`). El teléfono es el `iframe` del prototipo, 390 × 844 a 2×; las «enteras» lo estiran al alto de su contenido.
// Las capturas salen sin comprimir; al repo van con comprimir.mjs (`docs/rediseno/capturas-554/`), y `medidas.json` se copia tal cual.
//
//   node scripts/ops/auditoria-ui/capturar-inicio-respuesta.mjs <carpeta-de-salida>
//   node scripts/ops/auditoria-ui/comprimir.mjs docs/rediseno/capturas-554 <carpeta-de-salida>/*.png
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
if (!process.argv[2]) { console.error("Falta la carpeta de salida (fuera del repo: las capturas salen sin comprimir)."); process.exit(1); }
const SALIDA = path.resolve(process.argv[2]);
fs.mkdirSync(SALIDA, { recursive: true });
const navegador = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const pagina = await (await navegador.newContext({ viewport: { width: 1360, height: 1000 }, deviceScaleFactor: 2 })).newPage();
const errores = [];
pagina.on("pageerror", (e) => errores.push(String(e)));
await pagina.goto("file://" + path.join(RAIZ, "docs/rediseno/prototipos/inicio-respuesta.html"));
const tel = pagina.locator("#tel");
const f = pagina.frameLocator("#tel");
const medidas = {};
const ir = async (cambio) => { await pagina.evaluate((x) => window.prototipo.ir(x).then(() => null), cambio); await pagina.waitForTimeout(400); };
async function foto(nombre, entera = false) {
  await pagina.mouse.move(4, 4);
  await pagina.waitForTimeout(250);
  if (entera) {
    const alto = await pagina.evaluate(() => document.getElementById("tel").contentDocument.documentElement.scrollHeight);
    await pagina.evaluate((a) => { const t = document.getElementById("tel"); t.style.height = a + "px"; t.style.borderRadius = "0"; }, alto);
    await pagina.waitForTimeout(250);
    await tel.screenshot({ path: path.join(SALIDA, nombre + ".png") });
    await pagina.evaluate(() => { const t = document.getElementById("tel"); t.style.height = ""; t.style.borderRadius = ""; });
  } else await tel.screenshot({ path: path.join(SALIDA, nombre + ".png") });
  medidas[nombre] = await pagina.evaluate(() => window.prototipo.medir());
}
const P = (persona) => ({ version: "propuesta", persona, pantalla: "inicio" });

await ir({ version: "hoy", persona: "nueva", pantalla: "inicio" });
await foto("01-hoy-inicio");
await foto("02-hoy-inicio-entera", true);

await ir(P("nueva"));
await foto("03-primera-visita");
await foto("04-primera-visita-entera", true);
await f.getByRole("button", { name: "Música", exact: true }).click();
await f.getByRole("button", { name: "Teatro", exact: true }).click();
await foto("05-gustos-elegidos");
await f.getByRole("button", { name: "Listo" }).click();
await pagina.waitForTimeout(500);
await f.locator("[data-p-gustos]").scrollIntoViewIfNeeded();
await foto("06-gustos-puestos");

await ir(P("sinplan"));
await foto("07-sin-plan");
await foto("08-sin-plan-entera", true);
await f.getByRole("button", { name: "Voy — Ricardo Arjona" }).click();
await pagina.waitForTimeout(300);
await foto("09-voy-en-la-tarjeta");
await f.getByRole("button", { name: /Más acciones — Dos Siglos/ }).scrollIntoViewIfNeeded();
await f.getByRole("button", { name: /Más acciones — Dos Siglos/ }).click();
await pagina.waitForTimeout(300);
await foto("10-menu-de-una-exposicion");
await f.getByRole("button", { name: /Ya fui/ }).click();
await pagina.waitForTimeout(300);
await foto("11-ya-fui");
await pagina.waitForTimeout(7200);
await f.locator("details[aria-label='Siguen abiertas'] > summary").click();
await pagina.waitForTimeout(300);
await foto("12-siguen-abiertas");
await f.locator("details[aria-label='Siguen abiertas'] > summary").click();
await f.locator("details[aria-label='jue 10 de dic'] > summary").scrollIntoViewIfNeeded();
await f.locator("details[aria-label='jue 10 de dic'] > summary").click();
await pagina.waitForTimeout(300);
await f.locator("details[aria-label='jue 10 de dic'] > ul > li").nth(3).scrollIntoViewIfNeeded();
await foto("13-un-dia-abierto");
await f.locator("details[aria-label='jue 10 de dic'] [data-p='festival']").first().scrollIntoViewIfNeeded();
await f.locator("details[aria-label='jue 10 de dic'] [data-p='festival']").first().click();
await pagina.waitForTimeout(300);
await foto("14-festival-abierto");

await ir(P("conplan"));
await foto("15-con-plan");
await ir(P("foro"));
await foto("16-tiene-un-foro");
await ir(P("visto"));
await foto("17-ya-lo-vio-todo-entera", true);
await f.getByRole("link", { name: "Lugares" }).click();
await pagina.waitForTimeout(500);
await foto("18-lugares-tres-destinos");
await ir(P("sinplan"));
await pagina.mouse.move(4, 4);
await pagina.screenshot({ path: path.join(SALIDA, "19-armazon.png") });

fs.writeFileSync(path.join(SALIDA, "medidas.json"), JSON.stringify({ base: await pagina.evaluate(() => window.prototipo.base), ...medidas }, null, 1) + "\n");
for (const [k, v] of Object.entries(medidas)) console.log(k, JSON.stringify(v));
if (errores.length) { console.log("ERRORES", errores.slice(0, 6)); process.exitCode = 1; }
await navegador.close();
