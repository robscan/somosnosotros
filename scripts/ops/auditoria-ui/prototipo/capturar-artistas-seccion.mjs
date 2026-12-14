// Capturas del prototipo «Artistas vuelve a la barra» (OL-528, bitácora 562): cada caso a 390×844 (el teléfono del prototipo, entero en la
// ventana) y la pantalla entera de cada caso (el documento de dentro, desplegado). Sin red: el prototipo lo trae todo.
//
//   node scripts/ops/auditoria-ui/prototipo/capturar-artistas-seccion.mjs <carpeta> [escala]
import fs from "node:fs";
import path from "node:path";

const { chromium } = (await import(process.env.PLAYWRIGHT ?? "playwright")).default ?? (await import(process.env.PLAYWRIGHT ?? "playwright"));
const AQUI = path.dirname(new URL(import.meta.url).pathname);
const PROTOTIPO = path.resolve(AQUI, "../../../../docs/rediseno/prototipos/artistas-seccion.html");
const [SALIDA, ESCALA = "2"] = process.argv.slice(2);
if (!SALIDA) { console.error("uso: capturar-artistas-seccion.mjs <carpeta> [escala]"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });
const CASOS = ["propuesta", "sin-destacados", "ligados", "redondo", "hoy"];
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(ESCALA), isMobile: true, hasTouch: true, locale: "es-MX" });
const pagina = await contexto.newPage();
await pagina.goto("file://" + PROTOTIPO);
await pagina.waitForFunction(() => document.getElementById("telefono").contentDocument?.body?.innerHTML.length > 1000);
let n = 1;
for (const caso of CASOS) {
  await pagina.click(`[data-caso="${caso}"]`);
  await pagina.waitForTimeout(500);
  const marco = pagina.locator("#telefono");
  await marco.scrollIntoViewIfNeeded();
  const nombre = String(n++).padStart(2, "0") + "-" + caso;
  await marco.screenshot({ path: path.join(SALIDA, nombre + ".png") });
  // La pantalla entera: el documento de dentro, a 390 de ancho y tan alto como sea.
  const html = await pagina.evaluate(() => "<!doctype html>" + document.getElementById("telefono").contentDocument.documentElement.outerHTML);
  const entera = await contexto.newPage();
  await entera.setContent(html);
  await entera.waitForTimeout(300);
  await entera.screenshot({ path: path.join(SALIDA, nombre + "-entera.png"), fullPage: true });
  await entera.close();
  console.log(nombre);
}
// Plegado abierto en la propuesta.
await pagina.click('[data-caso="propuesta"]');
await pagina.waitForTimeout(300);
const marco = pagina.frameLocator("#telefono");
await marco.locator("details summary").first().click();
await marco.locator("details summary").first().evaluate((s) => s.scrollIntoView({ block: "start" }));
await pagina.evaluate(() => document.getElementById("telefono").contentDocument.scrollingElement.scrollBy(0, -260));
await pagina.waitForTimeout(400);
await pagina.locator("#telefono").screenshot({ path: path.join(SALIDA, String(n).padStart(2, "0") + "-siguen-en-exposicion.png") });
await navegador.close();
