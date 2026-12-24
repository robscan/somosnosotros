// Arma el prototipo «A tu medida: bienvenida y avisos» (OL-544, bitácora 579) sobre las pantallas REALES de la app guardadas por
// `maqueta-pantalla.mjs` (las `bv-…`: Inicio sin sesión y con la de Ana, sus hojas de ciudades y de Filtros, Entrar, la ficha de un evento y la de
// un lugar, Buscar, Perfil, Ajustes, Novedades y Agenda): el CSS que se sirvió, el cuerpo de cada pantalla tal cual y, para la propuesta, las
// mismas piezas cambiadas de sitio. La composición ocurre en el navegador (la plantilla de al lado, `bienvenida-y-avisos.plantilla.html`): aquí
// solo se juntan el CSS, las pantallas, las imágenes, la clase del aviso `Hecho`, el icono de la app y la disciplina de cada evento.
//
//   MAQUETA_CARTELES=dibujados node scripts/ops/auditoria-ui/maqueta-pantalla.mjs <carpeta> --solo=bv-
//   node scripts/ops/auditoria-ui/prototipo/bienvenida-y-avisos.mjs <carpeta> [salida.html]
//
// Las pantallas salen del respaldo local (datos de prueba, reloj fijo en el miércoles 7 de octubre de 2026) y, donde la red no alcanza Storage,
// con los carteles dibujados (`respaldo-local/carteles-dibujados.mjs`). Nada de producción, ninguna llave y ningún correo entran al prototipo.
import fs from "node:fs";
import path from "node:path";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../../..");
const [MAQ, SALIDA = path.join(RAIZ, "docs/rediseno/prototipos/bienvenida-y-avisos.html")] = process.argv.slice(2);
if (!MAQ) { console.error("uso: bienvenida-y-avisos.mjs <carpeta-de-pantallas> [salida.html]"); process.exit(1); }
const HOY = "2026-10-07"; // el reloj fijo de `maqueta-pantalla.mjs` (`AHORA`), en la hora de la ciudad
const IDS = ["bv-inicio", "bv-inicio-sesion", "bv-hoja-ciudad", "bv-filtros", "bv-entrar", "bv-entrar-voy", "bv-evento-sin", "bv-evento", "bv-lugar", "bv-buscar", "bv-perfil", "bv-ajustes", "bv-novedades", "bv-agenda"];
// La llave del mapa viaja en los enlaces de Mapbox (aquí es inventada, «pk.inventado»); de todos modos no entra: el repo es público.
const leer = (id) => fs.readFileSync(path.join(MAQ, id + ".html"), "utf8").replace(/access_token=[A-Za-z0-9_.-]+/g, "access_token=");

// 1. CSS: cada hoja una sola vez (por su ruta). La letra se queda dentro (data URI) porque la página privada no trae nada de fuera; de sus cortes,
//    solo los latinos.
const hojas = new Map();
for (const id of IDS) {
  const html = leer(id);
  const css = html.slice(html.indexOf("<style>") + 7, html.indexOf("</style>"));
  const trozos = css.split(/\n\/\* ([^ ]+) \*\/\n/);
  for (let i = 1; i < trozos.length; i += 2) {
    const clave = trozos[i] === "inline" ? "inline:" + trozos[i + 1].length : trozos[i].replace(/^https?:\/\/[^/]+/, "");
    if (!hojas.has(clave)) hojas.set(clave, trozos[i + 1]);
  }
}
let CSS = "";
for (const [clave, texto] of hojas) CSS += `\n/* ${clave} */\n` + texto;
CSS = CSS.replace(/@font-face\s*\{[^}]*\}/g, (cara) => {
  const rango = cara.match(/unicode-range:\s*([^;}]+)/i)?.[1] ?? "";
  return !rango || /U\+0000-00FF/i.test(rango) || /U\+0100-0?2/i.test(rango) ? cara : "";
});
CSS = CSS.replace(/<\/style/gi, "<\\/style");

// 2. La única pieza de la app que ninguna pantalla guardada trae puesta: el aviso `Hecho` (el que dice «Vas a…» con Deshacer). Su clase de
//    producción se encuentra comparando los nombres de su módulo con los del CSS servido; falla si no está, así nunca se inventa. Las demás
//    clases (chips, hoja, renglones, palanca, ceja…) las lee la plantilla de las propias pantallas.
const porHash = new Map();
for (const m of CSS.matchAll(/\.([A-Za-z0-9_-]+)_([A-Za-z][A-Za-z0-9]*)(?![A-Za-z0-9_-])/g)) {
  if (!porHash.has(m[1])) porHash.set(m[1], new Set());
  porHash.get(m[1]).add(m[2]);
}
function clase(modulo, nombre) {
  const fuente = fs.readFileSync(path.join(RAIZ, "src", modulo + ".module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const nombres = new Set([...fuente.matchAll(/\.([A-Za-z][A-Za-z0-9]*)(?![A-Za-z0-9_-])/g)].map((m) => m[1]));
  let mejor = null, nota = 0;
  for (const [hash, suyos] of porHash) {
    const comunes = [...suyos].filter((n) => nombres.has(n)).length;
    const parecido = comunes / (suyos.size + nombres.size - comunes);
    if (parecido > nota) { nota = parecido; mejor = hash; }
  }
  if (!mejor || nota < 0.6) throw new Error(`no encontré el módulo ${modulo} en el CSS servido (${nota.toFixed(2)})`);
  if (!porHash.get(mejor).has(nombre)) throw new Error(`clase desconocida ${modulo}/${nombre}`);
  return `${mejor}_${nombre}`;
}
const K = { hecho: clase("components/Hecho", "hecho"), ceja: clase("components/inicio/TarjetaEvento", "ceja") };

// 3. Cuerpos tal cual y el <html> de Inicio con su clase de la letra. Las imágenes repetidas, una sola vez.
const cuerpo = (html) => html.slice(html.indexOf(">", html.indexOf("<body")) + 1, html.lastIndexOf("</body>"));
const HTML_TAG = leer("bv-inicio").match(/<html[^>]*>/)[0];
const PANTALLAS = {};
const IMAGENES = [];
const indice = new Map();
for (const id of IDS) {
  PANTALLAS[id] = cuerpo(leer(id)).replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g, (uri) => {
    if (!indice.has(uri)) { indice.set(uri, IMAGENES.length); IMAGENES.push(uri); }
    return `__IMG_${indice.get(uri)}__`;
  });
}

// 4. La disciplina de cada evento. Hoy la app solo la tiene si la traen sus artistas (pieza 3 de OL-520, sin construir): para poder enseñar el
//    orden por gusto y el «porque te gusta…», aquí va puesta A MANO en los eventos del respaldo, y el prototipo lo dice en sus notas. Los que no
//    están en la lista se quedan sin disciplina, como pasará en la app con lo que nadie clasifique.
const DISCIPLINA = {
  "concierto-de-la-orquesta-sinfonica-de-san-luis-potosi": "musica",
  "macario-xantolo-camino-al-mictlan": "teatro",
  "charla-san-luis-potosi-en-la-cristiada-con-joserra-ortiz": "letras",
  "cine-de-barrio-ciclo-fellini-2026-09-30": "cine",
  "taller-de-grabado-en-linoleo": "artes_visuales",
  "delirium-pollum-clown-y-pantomima-con-pimpolina": "teatro",
  "inauguracion-de-uno-de-uno-custom-art-toy-2026": "artes_visuales",
  "un-mundo-para-mi": "artes_visuales",
  "reflejo-atemporal-pintura-y-grafica": "artes_visuales",
  "master-class-9-festival-de-cine-uaslp": "cine",
  "leonora-in-the-morning-light": "cine",
  "feleal-un-viaje-por-el-mundo-en-acordeon": "musica",
};
const enlaces = new Set([...(PANTALLAS["bv-inicio"] + PANTALLAS["bv-agenda"]).matchAll(/href="\/eventos\/([^"?#]+)"/g)].map((m) => m[1]));
const sinEvento = Object.keys(DISCIPLINA).filter((s) => !enlaces.has(s));
const DATOS = { eventos: enlaces.size, conDisciplina: [...enlaces].filter((s) => DISCIPLINA[s]).length };

// 5. Lo que no es de la app y se dibuja: el icono de los avisos (el de la app, público) y un mapa quieto para la ficha (el de verdad es de Mapbox
//    y en la maqueta no se pinta).
const ICONO_APP = "data:image/png;base64," + fs.readFileSync(path.join(RAIZ, "public/icono-192.png")).toString("base64");
const base = fs.readFileSync(path.join(AQUI, "mapa-base.svg"), "utf8").replace(/<symbol[^>]*>/, "").replace(/<\/symbol>/, "").replace(/<g class="(calle-nombre|colonia)">[\s\S]*?<\/g>/g, "").replace(/<!--[\s\S]*?-->/g, "");
const MAPA = "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="150 330 340 190" preserveAspectRatio="xMidYMid slice">${base}<circle cx="320" cy="420" r="9" fill="#6d34c8" stroke="#fff" stroke-width="3"/></svg>`).toString("base64");

// 6. Al prototipo. Antes, una comprobación: nada con forma de llave o de correo real entra (el repo es público).
const js = (x) => JSON.stringify(x).replace(/<\//g, "<\\/").replace(/<!--/g, "<\\!--");
const plantilla = fs.readFileSync(path.join(AQUI, "bienvenida-y-avisos.plantilla.html"), "utf8");
const salida = plantilla
  .replace("/*@CSS*/", () => CSS)
  .replace("/*@DATOS*/", () => `const HOY = ${js(HOY)};\n  const HTML_TAG = ${js(HTML_TAG)};\n  const K = ${js(K)};\n  const DATOS = ${js(DATOS)};\n  const DISCIPLINA = ${js(DISCIPLINA)};\n  const ICONO_APP = ${js(ICONO_APP)};\n  const MAPA = ${js(MAPA)};\n  const IMAGENES = ${js(IMAGENES)};\n  const PANTALLAS = ${js(PANTALLAS)};`);
const sospechas = [...salida.matchAll(/(eyJ[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9_-]{16,}|pk\.[A-Za-z0-9_-]{20,}|sb_(secret|publishable)_[A-Za-z0-9_-]+|[A-Za-z0-9._%+-]+@(?!example\.com|correo\.com)[A-Za-z0-9.-]+\.[a-z]{2,})/g)].map((m) => m[0].slice(0, 40));
if (sospechas.length) throw new Error("algo con forma de llave o de correo entraría al prototipo: " + [...new Set(sospechas)].slice(0, 6).join(" · "));
fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
fs.writeFileSync(SALIDA, salida);
console.log(`hojas ${hojas.size} · CSS ${Math.round(CSS.length / 1024)} KB · pantallas ${IDS.length} · imágenes ${IMAGENES.length} · eventos ${DATOS.eventos} (${DATOS.conDisciplina} con disciplina puesta a mano) · prototipo ${Math.round(salida.length / 1024)} KB → ${path.relative(RAIZ, SALIDA)}`);
if (sinEvento.length) console.log("  disciplinas sin evento en pantalla:", sinEvento.join(", "));
console.log("  clases:", Object.values(K).join(" "));
