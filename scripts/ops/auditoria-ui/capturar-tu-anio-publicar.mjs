// Capturas de la bitácora 558 (OL-524): «Publicar en Instagram» desde la pantalla «Tu año» de un lugar, de punta a punta, con la app compilada
// contra el respaldo local (la sesión de la cuenta de administración; `RESPALDO_HISTORIAL=1 RESPALDO_INSTAGRAM_SEMANA=1`: el museo de demo con su
// historial y sus fotos dibujadas), la API de Instagram y la página de Facebook DE MENTIRA del respaldo y el trabajador de verdad
// (`/api/redes/correr`, con un CRON_SECRET inventado: «Publicar ahora» lo pide en seguida con `after()`). Nunca se llama a Instagram ni a Facebook.
// Chrome real (playwright-core) con la letra de la app, 390×844 a 2×. Toques reales: clics por coordenadas. Guarda también la felicitación que
// dibuja el servidor (`felicitacion-*.jpg`) y la que recibió el Instagram de mentira (`recibida-*.jpg`).
//   node scripts/ops/auditoria-ui/capturar-tu-anio-publicar.mjs <raíz del árbol> <carpeta de salida>
// SIN_BUILD=1 usa el `.next` que ya hay (compilado contra http://127.0.0.1:8889). Correrlo en un árbol SIN `.env`.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const [RAIZ, SALIDA] = process.argv.slice(2).map((p) => path.resolve(p));
if (fs.existsSync(path.join(RAIZ, ".env"))) {
  console.error("hay un .env en el árbol: la app cargaría llaves reales. Córrelo en un árbol sin .env");
  process.exit(1);
}
const { chromium } = await import(path.join(RAIZ, "node_modules/playwright-core/index.mjs"));
const { ADMIN, cookieDe, LLAVE_SERVICIO } = await import(path.join(RAIZ, "scripts/ops/auditoria-ui/respaldo-local/fixture.mjs"));
const NEXT = path.join(RAIZ, "node_modules/next/dist/bin/next");
const AQUI = path.join(RAIZ, "scripts/ops/auditoria-ui");
const AHORA = "2026-10-07T16:00:00Z"; // miércoles 7 de octubre, 10:00 en San Luis Potosí (el reloj del respaldo)
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
fs.mkdirSync(SALIDA, { recursive: true });

const hijos = [];
process.on("exit", () => hijos.forEach((h) => h.exitCode === null && h.kill()));
const lanzar = (args, env) => {
  const h = spawn(process.execPath, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let salida = "";
  h.stdout.on("data", (d) => (salida += d));
  h.stderr.on("data", (d) => (salida += d));
  h.registro = () => salida.slice(-4000);
  hijos.push(h);
  return h;
};
const puertoLibre = () => new Promise((ok) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });
async function esperar(url, h) {
  for (let i = 0; i < 300; i++) {
    if (h.exitCode !== null) throw new Error(`se cerró\n${h.registro()}`);
    try { if ((await fetch(url)).status < 500) return; } catch {}
    await new Promise((ok) => setTimeout(ok, 200));
  }
  throw new Error(`no respondió: ${url}\n${h.registro()}`);
}

const carpetaFotos = fs.mkdtempSync(path.join(os.tmpdir(), "ol524-fotos-"));
await (await import("./respaldo-local/fotos-historial.mjs")).dibujarFotosHistorial(carpetaFotos);
await (await import("./respaldo-local/fotos-instagram.mjs")).dibujarFotosInstagram(carpetaFotos);

const [pr, pa] = [8889, await puertoLibre()];
const respaldo = `http://127.0.0.1:${pr}`;
const base = `http://127.0.0.1:${pa}`;
const reloj = { RELOJ_FIJO: AHORA, TZ: "America/Mexico_City", NODE_OPTIONS: `--require=${path.join(AQUI, "reloj-fijo.cjs")}` };
const datos = { RESPALDO_HISTORIAL: "1", RESPALDO_INSTAGRAM_SEMANA: "1", RESPALDO_CARRUSEL_DIR: carpetaFotos, RESPALDO_URL: respaldo };
const app = { NEXT_PUBLIC_SUPABASE_URL: respaldo, NEXT_PUBLIC_SUPABASE_ANON_KEY: "llave-anon-inventada", NEXT_PUBLIC_MAPBOX_TOKEN: "pk.inventado", SUPABASE_SERVICE_ROLE_KEY: LLAVE_SERVICIO };
const instagram = { INSTAGRAM_API_URL: `${respaldo}/graph`, INSTAGRAM_TOKEN: "token-inventado", INSTAGRAM_USER_ID: "17841400000000458", FACEBOOK_PAGE_ID: "1374800000000461", CRON_SECRET: "secreto-inventado-524" };
const r = lanzar([path.join(AQUI, "respaldo-local/server.mjs"), String(pr)], { ...reloj, ...datos });
await esperar(`${respaldo}/rest/v1/eventos?select=id&limit=1`, r);
if (!process.env.SIN_BUILD) {
  process.stdout.write("compilando… ");
  const b = spawnSync(process.execPath, [NEXT, "build"], { cwd: RAIZ, env: { ...process.env, ...app }, encoding: "utf8", maxBuffer: 1 << 26 });
  if (b.status !== 0) throw new Error((b.stdout + b.stderr).slice(-4000));
  console.log("listo");
}
const s = lanzar([NEXT, "start", "-p", String(pa)], { ...app, ...reloj, ...instagram });
await esperar(`${base}/entrar`, s);

/** Lo que guarda el respaldo (con la llave de servicio inventada): para comprobar el trabajo que quedó en la cola. */
const leer = async (ruta) => (await fetch(`${respaldo}/rest/v1/${ruta}`, { headers: { apikey: LLAVE_SERVICIO, Authorization: `Bearer ${LLAVE_SERVICIO}` } })).json();

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--hide-scrollbars"] });
const errores = [];
const fallas = [];
const comprobar = (ok, que) => {
  console.log(`     ${ok ? "ok" : "FALLA"} · ${que}`);
  if (!ok) fallas.push(que);
};
const recorrido = [];
/** Un `visualViewport` propio que `window.__teclado(px)` encoge, como `medir-pantallas.mjs` («area»): Chromium no saca el teclado de iOS. */
const simularVisualViewport = () => {
  const vv = new EventTarget();
  let tapado = 0;
  Object.defineProperties(vv, {
    height: { get: () => window.innerHeight - tapado },
    width: { value: window.innerWidth },
    offsetTop: { value: 0 },
    offsetLeft: { value: 0 },
    scale: { value: 1 },
    pageTop: { get: () => window.scrollY },
    pageLeft: { value: 0 },
  });
  Object.defineProperty(window, "visualViewport", { configurable: true, value: vv });
  window.__teclado = (px) => {
    tapado = px;
    vv.dispatchEvent(new Event("resize"));
  };
};
async function contexto() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, locale: "es-MX", timezoneId: "America/Mexico_City" });
  await ctx.clock.setFixedTime(new Date(AHORA));
  await ctx.addCookies([{ name: "sb-127-auth-token", value: cookieDe(ADMIN), url: base }]);
  await ctx.addInitScript(simularVisualViewport);
  await ctx.route("**/_vercel/**", (q) => q.fulfill({ contentType: "text/javascript", body: "" }));
  const IMAGEN = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#b9b4a8"/></svg>';
  await ctx.route((u) => u.hostname !== "127.0.0.1", (q) => (q.request().resourceType() === "image" ? q.fulfill({ contentType: "image/svg+xml", body: IMAGEN }) : q.fulfill({ status: 204, body: "" })));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errores.push(String(e.message).slice(0, 300)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource: the server responded with a status of 404/.test(m.text()) && errores.push(`consola: ${m.text().slice(0, 300)}`));
  return { ctx, page };
}
const quieto = async (page, ms = 700) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
};
const imagenesListas = (page, dentro = "main, [role=dialog]") =>
  page
    .waitForFunction((sel) => [...document.querySelectorAll(sel)].flatMap((x) => [...x.querySelectorAll("img")]).filter((i) => i.loading !== "lazy" || i.getBoundingClientRect().top < innerHeight).every((i) => i.complete && i.naturalWidth > 0), dentro, { timeout: 45000 })
    .catch(() => comprobar(false, "las imágenes cargaron"));
const foto = async (page, nombre, dentro) => {
  await quieto(page);
  await imagenesListas(page, dentro);
  await page.screenshot({ path: path.join(SALIDA, `${nombre}.png`) });
  console.log("  ", nombre);
};
async function tocar(page, loc, que) {
  await loc.first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = await loc.first().boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  const debajo = await page.evaluate(([px, py]) => { const e = document.elementFromPoint(px, py); return e ? (e.closest("a,button,[role=tab],[role=checkbox]")?.textContent ?? e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60) : null; }, [x, y]);
  await page.mouse.click(x, y);
  recorrido.push(`${que ?? "toque"} → ${debajo}`);
}
const texto = async (l) => (await l.first().innerText()).replace(/\s+/g, " ").trim();
const alFondo = (hoja) => hoja.locator("[class*=cuerpo]").first().evaluate((c) => c.scrollTo(0, c.scrollHeight));
const letraDeLaApp = async (page) => comprobar(await page.evaluate(() => [...document.fonts].some((f) => /Bricolage/i.test(f.family) && f.status === "loaded")), "la letra de la app (Bricolage) cargó");
const caja = (l) => l.first().boundingBox();
const guardarImagen = async (page, url, archivo) => {
  const b = await page.evaluate(async (u) => { const r = await fetch(u); return r.ok ? Array.from(new Uint8Array(await r.arrayBuffer())) : null; }, url);
  if (b) fs.writeFileSync(path.join(SALIDA, archivo), Buffer.from(b));
  return b ? b.length : 0;
};
/** Lo que llegó a las redes de mentira (el respaldo lo apunta): el texto, las etiquetas y la dirección de la imagen. */
const llegado = async (red) => (await (await fetch(`${respaldo}/__registro`)).json()).filter((l) => l.startsWith(`  ${red}: `)).map((l) => JSON.parse(l.slice(red.length + 4)));

const L_LEONORA = "aaaa0001-0000-4000-8000-000000000081";
const LUGAR = "/lugares/museo-leonora-carrington-demo";
const TU_ANIO = `${LUGAR}/tu-anio`;
const NOMBRE = "Museo Leonora Carrington (demo)";

const tuAnio = async (page, ruta = TU_ANIO) => {
  const r = await page.goto(`${base}${ruta}`, { waitUntil: "load" });
  if (r?.status() !== 200) return r?.status() ?? 0;
  await page.locator("main img").first().waitFor({ timeout: 30000 });
  await quieto(page);
  return 200;
};
async function abrirHoja(page) {
  await tocar(page, page.getByRole("button", { name: "Publicar en Instagram" }), "Publicar en Instagram");
  const hoja = page.getByRole("dialog", { name: "Publicar en Instagram" });
  await hoja.waitFor();
  await page.waitForFunction(() => !document.querySelector('[role=dialog] [aria-label="Preparando la vista previa"]'), null, { timeout: 30000 });
  await imagenesListas(page, "[role=dialog]");
  return hoja;
}

try {
  // 01 a 04 · La pantalla «Tu año» del lugar con la acción, la hoja (publicación e historia) y lo de abajo (etiqueta, ubicación, texto, Facebook).
  {
    const { ctx, page } = await contexto();
    comprobar((await tuAnio(page)) === 200, "la administración abre «Tu año» del lugar");
    await letraDeLaApp(page);
    const boton = page.getByRole("button", { name: "Publicar en Instagram" });
    comprobar((await boton.count()) === 1, "la administración ve «Publicar en Instagram»");
    const [b, compartir, guardar] = [await caja(boton), await caja(page.getByRole("button", { name: "Compartir" })), await caja(page.getByRole("link", { name: "Guardar" }))];
    comprobar(b && b.height >= 44 && b.y + b.height <= 844 && compartir && guardar && b.y >= compartir.y + compartir.height && b.y >= guardar.y + guardar.height, "el botón cabe en 844, mide 44 o más y va debajo de «Compartir» y «Guardar»");
    await foto(page, "01-tu-anio-con-publicar", "main");
    const hoja = await abrirHoja(page);
    const img = hoja.getByRole("img", { name: `Felicitación: el año de ${NOMBRE}` });
    const src = await img.getAttribute("src");
    comprobar(/pieza=tu-anio/.test(src ?? "") && /formato=4x5/.test(src ?? ""), "la vista previa es la felicitación de «Tu año» a 4:5");
    comprobar(await img.evaluate((i) => i.complete && i.naturalWidth === 720 && i.naturalHeight === 900), "el servidor la dibuja a 720 × 900");
    const t = await texto(hoja);
    comprobar(/Sale ahora en @smsnstrsapp, con su historia\./.test(t), "dice dónde sale, con su historia");
    await foto(page, "02-hoja-publicacion", "[role=dialog]");
    for (const f of ["4x5", "9x16"]) comprobar((await guardarImagen(page, `/api/instagram/ficha/${L_LEONORA}?tipo=lugar&formato=${f}&pieza=tu-anio`, `felicitacion-${f}.jpg`)) > 10_000, `el servidor dibuja la felicitación ${f}`);
    await tocar(page, hoja.getByRole("button", { name: "Historia 9:16" }), "Historia 9:16");
    const historia = hoja.getByRole("img", { name: `Historia: el año de ${NOMBRE}` });
    await historia.waitFor();
    await imagenesListas(page, "[role=dialog]");
    comprobar(await historia.evaluate((i) => i.complete && i.naturalWidth === 720 && i.naturalHeight === 1280), "la historia, a 720 × 1280");
    comprobar(/La historia sale con la publicación y dura 24 horas: no lleva texto\./.test(await texto(hoja)), "la historia: sale con la publicación y no lleva texto");
    await foto(page, "03-hoja-historia", "[role=dialog]");
    await tocar(page, hoja.getByRole("button", { name: "Publicación 4:5" }), "Publicación 4:5");
    await img.waitFor();
    await alFondo(hoja);
    comprobar((await hoja.getByRole("button", { name: "Quitar @museoleonoracarrington.demo" }).count()) === 1, "la etiqueta de su cuenta, con su ✕");
    comprobar(/Ubicación|Sin ubicación/.test(await texto(hoja)) && (await hoja.getByRole("checkbox", { name: /También en Facebook/ }).count()) === 1, "abajo: la ubicación, el texto y «También en Facebook»");
    const escrito = await texto(hoja.getByRole("button", { name: "Texto de la publicación" }));
    console.log("     texto:", escrito);
    comprobar(new RegExp(`Felicidades, ${NOMBRE.replace(/[()]/g, "\\$&")} \\(@museoleonoracarrington\\.demo\\)`).test(escrito), "el texto empieza con la felicitación y la mención");
    comprobar((await hoja.getByRole("list", { name: "Imágenes del carrusel" }).count()) === 0, "sin la tira de eventos de la semana: la felicitación sale sola");
    const pie = await caja(hoja.getByRole("button", { name: "Publicar ahora" }));
    comprobar(pie && pie.y + pie.height <= 844 && pie.height >= 44, "«Publicar ahora» en el pie, entero y de 44 o más");
    await foto(page, "04-hoja-abajo", "[role=dialog]");
    await ctx.close();
  }

  // 05 a 07 · De punta a punta con el respaldo: «Publicar ahora» guarda el trabajo por la función nueva de la base y el trabajador lo publica en el
  // Instagram y la página de Facebook de mentira; lo que les llegó se comprueba y se guarda.
  {
    const { ctx, page } = await contexto();
    await tuAnio(page);
    const hoja = await abrirHoja(page);
    await tocar(page, hoja.getByRole("button", { name: "Publicar ahora" }), "Publicar ahora");
    await page.waitForFunction(() => !document.querySelector('[role=dialog][aria-label="Publicar en Instagram"]'), null, { timeout: 15000 });
    const aviso = page.getByRole("status").filter({ hasText: "Publicación en camino" });
    comprobar((await aviso.count()) === 1, "al guardar, avisa «Publicación en camino»");
    await page.waitForTimeout(450); // ya entró del todo (dura 2,5 s)
    const [cajaAviso, cajaCompartir] = [await caja(aviso), await caja(page.getByRole("button", { name: "Compartir" }))];
    comprobar(cajaAviso && cajaCompartir && cajaAviso.y + cajaAviso.height <= cajaCompartir.y, "el aviso queda encima del pie: no tapa «Compartir» ni «Guardar»");
    await page.screenshot({ path: path.join(SALIDA, "05-en-camino.png") });
    console.log("   05-en-camino");
    const trabajo = (await leer(`redes_trabajos?select=id,lugar_id,evento_id,estado,pedido&lugar_id=eq.${L_LEONORA}`)).find((x) => x.pedido?.pieza === "tu-anio");
    console.log("     trabajo:", JSON.stringify(trabajo));
    comprobar(!!trabajo && trabajo.evento_id === null && JSON.stringify(Object.keys(trabajo.pedido).sort()) === JSON.stringify(["facebook", "pieza", "quitadas", "texto", "tipo"]), "el trabajo queda en la cola con la pieza «tu-anio», sin evento ni día de la semana");
    let estado = trabajo?.estado;
    for (let i = 0; i < 80 && estado !== "publicado" && estado !== "fallido"; i++) {
      await new Promise((ok) => setTimeout(ok, 500));
      estado = (await leer(`redes_trabajos?select=estado,error&id=eq.${trabajo?.id}`))[0]?.estado;
    }
    comprobar(estado === "publicado", `el trabajador lo publicó en el Instagram de mentira (${estado})`);
    const pubs = await leer(`instagram_publicaciones?select=formato,estado,pieza,etiquetas&lugar_id=eq.${L_LEONORA}`);
    console.log("     publicaciones:", JSON.stringify(pubs));
    const propias = pubs.filter((x) => x.pieza === "tu-anio" && x.estado === "publicada");
    comprobar(propias.map((x) => x.formato).sort().join() === "4x5,9x16", "salieron la publicación 4:5 y su historia, anotadas como «Tu año»");
    const ig = await llegado("instagram");
    const [post, story] = [ig.find((x) => x.caption), ig.find((x) => x.media_type === "STORIES")];
    console.log("     a Instagram:", JSON.stringify(post)?.slice(0, 900));
    console.log("     historia:", JSON.stringify(story)?.slice(0, 400));
    comprobar(!!post && post.caption.startsWith(`Felicidades, ${NOMBRE} (@museoleonoracarrington.demo).`) && /Tu 2026 en Somos Nosotrxs: \d+ eventos?/.test(post.caption), "a Instagram llegó el texto de la felicitación");
    comprobar(!!post && /museoleonoracarrington\.demo/.test(post.user_tags ?? ""), "con la cuenta del lugar etiquetada en la foto");
    comprobar(!!story && !story.caption, "y la historia, sin texto");
    for (const [x, nombre] of [[post, "recibida-4x5.jpg"], [story, "recibida-9x16.jpg"]]) {
      const r = x?.image_url ? await fetch(x.image_url) : null;
      const b = r?.ok ? Buffer.from(await r.arrayBuffer()) : null;
      if (b) fs.writeFileSync(path.join(SALIDA, nombre), b);
      comprobar(!!b && b.length > 10_000 && b[0] === 0xff && b[1] === 0xd8, `la imagen que recibió Instagram es un JPEG (${nombre})`);
    }
    const fb = await llegado("facebook");
    console.log("     a Facebook:", JSON.stringify(fb.at(-1))?.slice(0, 600));
    comprobar(fb.some((x) => typeof x.message === "string" && x.message.startsWith("Felicidades, ") && x.message.includes("/lugares/museo-leonora-carrington-demo")), "a la página de Facebook llegó la felicitación con el enlace a su ficha");
    // La felicitación no es la tarjeta del lugar: su ficha no dice «Salió en Instagram».
    await page.goto(`${base}${LUGAR}`, { waitUntil: "load" });
    await page.locator("main h1").first().waitFor({ timeout: 30000 });
    await quieto(page);
    await tocar(page, page.getByRole("button", { name: "Más acciones" }), "···");
    const menu = page.getByRole("dialog", { name: "Más acciones" });
    await menu.waitFor();
    const renglon = await texto(menu.getByRole("button", { name: /Publicar en Instagram/ }));
    console.log("     renglón de la ficha:", renglon);
    comprobar(!/Salió en Instagram/.test(renglon), "la ficha del lugar no dice «Salió en Instagram»: la felicitación no cuenta como su tarjeta");
    await foto(page, "06-ficha-menu-sin-salio", "[role=dialog]");
    // Otra vez desde «Tu año»: ya salió este año, así que pide confirmar.
    await tuAnio(page);
    const otra = await abrirHoja(page);
    comprobar(/Ya se publicó/.test(await texto(otra)) || (await otra.getByRole("button", { name: "Publicar otra vez" }).count()) === 1, "al volver, la hoja sabe que ya salió");
    await tocar(page, otra.getByRole("button", { name: "Publicar otra vez" }), "Publicar otra vez");
    const conf = page.getByRole("dialog", { name: new RegExp(`¿Publicar otra vez el año de ${NOMBRE.replace(/[()]/g, "\\$&")}`) });
    await conf.waitFor();
    comprobar((await conf.getByRole("button", { name: "Sí, publicar otra vez" }).count()) === 1 && (await conf.getByRole("button", { name: "Mejor no" }).count()) === 1, "«Sí, publicar otra vez» / «Mejor no»");
    await foto(page, "07-otra-vez", "[role=dialog]");
    await tocar(page, conf.getByRole("button", { name: "Mejor no" }), "Mejor no");
    comprobar((await leer(`redes_trabajos?select=id,pedido&lugar_id=eq.${L_LEONORA}`)).filter((x) => x.pedido?.pieza === "tu-anio").length === 1, "«Mejor no» no guarda otro trabajo");
    await ctx.close();
  }

  // 08 · Quien gestiona un lugar sin ser de la administración: su «Tu año» sigue igual, sin la acción.
  {
    const { ANA, MARCOS } = await import(path.join(RAIZ, "scripts/ops/auditoria-ui/respaldo-local/fixture.mjs"));
    const lugares = await leer("lugares?select=id,slug,creado_por");
    let visto = null;
    for (const quien of [ANA, MARCOS]) {
      for (const l of lugares.filter((x) => x.creado_por === quien)) {
        const { ctx, page } = await contexto();
        await ctx.clearCookies();
        await ctx.addCookies([{ name: "sb-127-auth-token", value: cookieDe(quien), url: base }]);
        if ((await tuAnio(page, `/lugares/${l.slug}/tu-anio`)) === 200) {
          visto = l.slug;
          comprobar((await page.getByRole("button", { name: "Publicar en Instagram" }).count()) === 0, `quien gestiona ${l.slug} sin ser de la administración no ve «Publicar en Instagram»`);
          comprobar((await page.getByRole("button", { name: "Compartir" }).count()) === 1 && (await page.getByRole("link", { name: "Guardar" }).count()) === 1, "y conserva «Compartir» y «Guardar»");
          await foto(page, "08-tu-anio-sin-accion", "main");
        }
        await ctx.close();
        if (visto) break;
      }
      if (visto) break;
    }
    if (!visto) console.log("     (el respaldo no tiene un lugar con «Tu año» de alguien que no sea de la administración: no se pudo comprobar aquí)");
  }
} finally {
  await browser.close();
  fs.writeFileSync(path.join(SALIDA, "recorrido.txt"), `${recorrido.join("\n")}\n\n${fallas.length ? `FALLAS:\n${fallas.join("\n")}` : "todo bien"}\n${errores.length ? `errores:\n${errores.join("\n")}` : "sin errores de página ni de consola"}\n`);
}
console.log(errores.length ? `errores de página: ${errores.length}` : "sin errores de página");
console.log(fallas.length ? `FALLAS: ${fallas.length}` : "todo bien");
process.exit(fallas.length ? 1 : 0);
