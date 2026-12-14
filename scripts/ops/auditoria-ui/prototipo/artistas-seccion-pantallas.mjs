// Prototipo «Artistas en la barra» (OL-528, bitácora 562, números por confirmar con el gestor): guarda Inicio, Artistas y Lugares PÚBLICOS de
// producción como HTML autónomo, con el serializador de `inicio-respuesta-pantallas.mjs` (OL-520): el CSS que se sirvió, las imágenes como data
// URI y ningún script. Sin sesión y solo lectura. Lo usa `artistas-seccion.py`.
//
//   node scripts/ops/auditoria-ui/prototipo/artistas-seccion-pantallas.mjs <carpeta-de-salida> [--solo=artistas]
//
// Playwright: el del proyecto, o el que diga PLAYWRIGHT (ruta a su index.js); el navegador, el de Playwright o el que diga CHROME.
import fs from "node:fs";
import path from "node:path";
const { chromium } = (await import(process.env.PLAYWRIGHT ?? "playwright")).default ?? (await import(process.env.PLAYWRIGHT ?? "playwright"));

const SALIDA = process.argv[2];
if (!SALIDA) { console.error("uso: inicio-respuesta-pantallas.mjs <carpeta-de-salida>"); process.exit(1); }
fs.mkdirSync(SALIDA, { recursive: true });
const BASE = process.env.BASE ?? "https://somosnosotros.org";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const PANTALLAS = [
  ["inicio", "/"],
  ["artistas", "/artistas"],
  ["lugares", "/lugares"],
];

const SOLO = process.argv.find((x) => x.startsWith("--solo="))?.slice(7).split(",");
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const [id, ruta] of PANTALLAS.filter(([id]) => !SOLO || SOLO.includes(id))) {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, userAgent: UA, isMobile: true, hasTouch: true, locale: "es-MX", timezoneId: "America/Mexico_City" });
  const pagina = await contexto.newPage();
  await pagina.goto(BASE + ruta, { waitUntil: "networkidle", timeout: 90000 });
  // La Agenda llega por tandas: pedir las siguientes para tener la semana entera (domingo incluido).
  if (id === "agenda") for (let i = 0; i < 2; i++) {
    const mas = pagina.getByRole("button", { name: "Ver más" });
    if (!(await mas.count())) break;
    await mas.first().click();
    await pagina.waitForLoadState("networkidle").catch(() => {});
    await pagina.waitForTimeout(600);
  }
  // Las imágenes perezosas: bajar y subir para que todas carguen antes de guardarlas.
  await pagina.evaluate(async () => {
    const alto = document.documentElement.scrollHeight;
    for (let y = 0; y < alto; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    for (const caja of document.querySelectorAll("*")) if (caja.scrollWidth > caja.clientWidth + 40 && getComputedStyle(caja).overflowX !== "visible") { caja.scrollLeft = caja.scrollWidth; await new Promise((r) => setTimeout(r, 60)); caja.scrollLeft = 0; }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 400));
  });
  await pagina.waitForLoadState("networkidle").catch(() => {});
  await pagina.screenshot({ path: path.join(SALIDA, id + ".png"), fullPage: true });
  // El mapa es un lienzo (WebGL) y un HTML guardado no lo trae: se fotografía solo (lo demás, oculto un instante) y entra como imagen en su sitio.
  for (const lienzo of await pagina.locator("canvas").all()) {
    if (!(await lienzo.isVisible())) continue;
    await pagina.addStyleTag({ content: "body *{visibility:hidden!important}canvas{visibility:visible!important}" }).then(async (estilo) => {
      const foto = await lienzo.screenshot({ type: "jpeg", quality: 70 });
      await estilo.evaluate((e) => e.remove());
      await lienzo.evaluate((c, uri) => { const img = document.createElement("img"); img.src = uri; img.alt = ""; img.className = c.className; img.setAttribute("style", (c.getAttribute("style") ?? "") + ";display:block;width:100%;height:100%;object-fit:cover"); c.replaceWith(img); }, "data:image/jpeg;base64," + foto.toString("base64"));
    });
  }
  const html = await pagina.evaluate(async () => {
    const aDataUri = async (url) => { try { const b = await (await fetch(url)).blob(); return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); } catch { return url; } };
    let css = "";
    for (const hoja of document.styleSheets) {
      let texto;
      try { texto = hoja.href ? await (await fetch(hoja.href)).text() : [...hoja.cssRules].map((x) => x.cssText).join("\n"); } catch { continue; }
      // Lo que la hoja cita (la letra, algún fondo): relativo a la hoja, como lo resuelve el navegador.
      for (const u of new Set([...texto.matchAll(/url\((["']?)([^)"']+)\1\)/g)].map((m) => m[2]).filter((u) => !u.startsWith("data:") && !u.startsWith("#")))) texto = texto.split(u).join(await aDataUri(new URL(u, hoja.href ?? location.href).href));
      css += `\n/* ${hoja.href ? new URL(hoja.href).pathname : "inline"} */\n${texto}`;
    }
    for (const img of document.images) {
      const src = img.currentSrc || img.src;
      if (src && !src.startsWith("data:")) { img.setAttribute("src", await aDataUri(src)); img.removeAttribute("srcset"); img.removeAttribute("sizes"); img.removeAttribute("loading"); }
    }
    for (const el of document.querySelectorAll("[style*='url(']")) {
      const estilo = el.getAttribute("style");
      const m = estilo.match(/url\((["']?)([^)"']+)\1\)/);
      if (m && !m[2].startsWith("data:")) el.setAttribute("style", estilo.replace(m[2], await aDataUri(m[2])));
    }
    for (const el of document.querySelectorAll("script, link, noscript, next-route-announcer, iframe")) el.remove();
    const tag = document.documentElement.outerHTML.match(/^<html[^>]*>/)[0];
    return `<!doctype html>${tag}<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>${css}</style></head>${document.body.outerHTML}</html>`;
  });
  fs.writeFileSync(path.join(SALIDA, id + ".html"), html.replace(/access_token=[A-Za-z0-9_.-]+/g, "access_token="));
  const imagenes = (html.match(/data:image\//g) ?? []).length;
  console.log(`${id}: ${Math.round(html.length / 1024)} KB · ${imagenes} imágenes · ${await pagina.evaluate(() => document.title)}`);
  await contexto.close();
}
await navegador.close();
