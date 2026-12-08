// Arma el prototipo «Inicio que responde» (OL-520, bitácora 554) sobre las pantallas REALES de producción guardadas por
// `inicio-respuesta-pantallas.mjs` (Inicio, Agenda, la lista de exposiciones, Lugares y Perfil del lunes 7 de diciembre de 2026): el CSS que
// se sirvió, el cuerpo de cada pantalla tal cual y, para la propuesta, las mismas piezas cambiadas de sitio (tarjetas de Inicio, renglones y
// bloques de festival de Agenda, el banner, el botón Voy, «Ver más») más cuatro piezas de la app que esas pantallas no traían puestas y que se
// arman con su marcado y sus clases de producción: `ui/Plegado`, `ui/Hoja` con los renglones de un menú (`ui/Renglon`, piel `ajuste`), el aviso
// `Hecho` con Deshacer y el chip de filtro (`ui/Chip`). La composición ocurre en el navegador (la plantilla de al lado): aquí solo se juntan el
// CSS, las pantallas, las imágenes, las clases y los datos públicos de los eventos.
//
//   node scripts/ops/auditoria-ui/prototipo/inicio-respuesta-pantallas.mjs <carpeta>
//   node scripts/ops/auditoria-ui/prototipo/inicio-respuesta.mjs <carpeta> <eventos.json>
//
// `<eventos.json>` es una lectura (solo lectura) de los eventos próximos y visibles de la ciudad: slug, titulo, clase, inicio, fin, termina,
// creado, padre (slug del festival), lugar, disciplinas (las de sus artistas) y destacado. Solo campos que la app ya muestra en público.
import fs from "node:fs";
import path from "node:path";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../../..");
const [MAQ, EVENTOS_JSON] = process.argv.slice(2);
if (!MAQ || !EVENTOS_JSON) { console.error("uso: inicio-respuesta.mjs <carpeta-de-pantallas> <eventos.json>"); process.exit(1); }
const SALIDA = path.join(RAIZ, "docs/rediseno/prototipos/inicio-respuesta.html");
const HOY = process.env.HOY ?? "2026-12-07";
const IDS = ["inicio", "agenda", "agenda-expos", "lugares", "perfil"];
// La llave pública del mapa viaja en el enlace «Improve this map» de Mapbox: no entra al prototipo (el repo es público).
const leer = (id) => fs.readFileSync(path.join(MAQ, id + ".html"), "utf8").replace(/access_token=[A-Za-z0-9_.-]+/g, "access_token=");

// 1. CSS: cada hoja una sola vez (por su ruta). La letra se queda dentro (data URI) porque el visor de artefactos no trae nada de fuera;
//    de sus cortes solo los latinos.
const hojas = new Map();
for (const id of IDS) {
  const html = leer(id);
  const css = html.slice(html.indexOf("<style>") + 7, html.indexOf("</style>"));
  const trozos = css.split(/\n\/\* ([^ ]+) \*\/\n/);
  for (let i = 1; i < trozos.length; i += 2) {
    const clave = trozos[i] === "inline" ? "inline:" + trozos[i + 1].length : trozos[i];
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

// 2. Las clases de producción de las piezas que la propuesta arma (el build las nombra `<hash>_<nombre>`): el hash de cada módulo se
//    encuentra comparando sus nombres de clase con los del CSS servido. Falla si una no está: así nunca se inventa una.
const porHash = new Map();
for (const m of CSS.matchAll(/\.([A-Za-z0-9_-]+)_([A-Za-z][A-Za-z0-9]*)(?![A-Za-z0-9_-])/g)) {
  if (!porHash.has(m[1])) porHash.set(m[1], new Set());
  porHash.get(m[1]).add(m[2]);
}
function hashDe(modulo) {
  const fuente = fs.readFileSync(path.join(RAIZ, "src", modulo + ".module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const nombres = new Set([...fuente.matchAll(/\.([A-Za-z][A-Za-z0-9]*)(?![A-Za-z0-9_-])/g)].map((m) => m[1]));
  let mejor = null, nota = 0;
  for (const [hash, suyos] of porHash) {
    const comunes = [...suyos].filter((n) => nombres.has(n)).length;
    const parecido = comunes / (suyos.size + nombres.size - comunes);
    if (parecido > nota) { nota = parecido; mejor = hash; }
  }
  if (!mejor || nota < 0.6) throw new Error(`no encontré el módulo ${modulo} en el CSS servido (${nota.toFixed(2)})`);
  return mejor;
}
const clase = (modulo, nombre) => {
  const hash = hashDe(modulo);
  if (!porHash.get(hash).has(nombre)) throw new Error(`clase desconocida ${modulo}/${nombre}`);
  return `${hash}_${nombre}`;
};
const K = {
  plegado: clase("components/ui/Plegado", "plegado"),
  hecho: clase("components/Hecho", "hecho"),
  hojaFondo: clase("components/ui/Hoja", "fondo"),
  hoja: clase("components/ui/Hoja", "hoja"),
  hojaConCabecera: clase("components/ui/Hoja", "conCabecera"),
  hojaCuerpo: clase("components/ui/Hoja", "cuerpo"),
  hojaCerrar: clase("components/ui/Hoja", "cerrar"),
  ajuste: clase("components/ui/Renglon", "ajuste"),
  tarjeta: clase("components/ui/Renglon", "tarjeta"),
  chip: clase("components/ui/Chip", "chip"),
  chipToque: clase("components/ui/Chip", "toque"),
  chipActivo: clase("components/ui/Chip", "activo"),
  elevado: clase("components/ui/BotonIcono", "elevado"),
  decidido: clase("components/ui/BotonIcono", "decidido"),
};

// 3. Cuerpos tal cual y el <html> de Inicio con su clase de la letra y el alto de su cabecera.
const cuerpo = (html) => html.slice(html.indexOf(">", html.indexOf("<body")) + 1, html.lastIndexOf("</body>"));
const HTML_TAG = leer("inicio").match(/<html[^>]*>/)[0];
const PANTALLAS = {};
for (const id of IDS) PANTALLAS[id] = cuerpo(leer(id));
const IMAGENES = [];
const indice = new Map();
for (const id of IDS) {
  PANTALLAS[id] = PANTALLAS[id].replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g, (uri) => {
    if (!indice.has(uri)) { indice.set(uri, IMAGENES.length); IMAGENES.push(uri); }
    return `__IMG_${indice.get(uri)}__`;
  });
}

// 4. Los eventos (campos públicos). La disciplina de un evento hoy solo existe si la tienen sus artistas; para poder enseñar el orden por
//    gusto, el prototipo la deduce del título donde falta (`dd`: deducida) y lo dice en sus notas.
const llano = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const REGLAS = [
  ["artes_visuales", /exposicion|inauguracion|pintura|art & wine|artes visuales/],
  ["danza", /danza|danzon|baile|ballet|bellydance|folclor/],
  ["teatro", /pastorela|pastores|teatro|titeres|comicos|cabronas/],
  ["letras", /libro|novela|narraciones|cuenteros|poetic/],
  ["cine", /proyeccion|pelicula/],
  ["musica", /recital|concierto|jazz|coro|coral|cuarteto|quartet|piano|guitarra|violin|bateria|rock|tributo|musica|acustica|arjona|candlelight|carlos cuevas|michael|canto|sonidera|juan gabriel|canciones|avatar/],
];
const EVENTOS = {};
let conDato = 0, deducidas = 0;
for (const e of JSON.parse(fs.readFileSync(EVENTOS_JSON, "utf8"))) {
  let d = e.disciplinas?.[0] ?? null;
  let dd = false;
  if (d) conDato++;
  else if (e.clase === "exposicion") { d = "artes_visuales"; dd = true; }
  else if (e.clase !== "festival") { d = REGLAS.find(([, r]) => r.test(llano(e.titulo)))?.[0] ?? null; dd = !!d; }
  if (dd) deducidas++;
  EVENTOS[e.slug] = { t: e.titulo, c: e.clase, i: e.inicio, f: e.termina ?? e.fin ?? e.inicio, n: e.creado, p: e.padre ?? null, l: e.lugar ?? null, d, dd, x: !!e.destacado };
}
const total = Object.keys(EVENTOS).length;

// 5. Cuánto mide el Inicio de hoy (el alto de su captura entera, a 2×) y si cada enlace de las pantallas tiene su evento.
const png = fs.readFileSync(path.join(MAQ, "inicio.png"));
const ALTO_HOY = Math.round(png.readUInt32BE(20) / 2);
const enlaces = new Set([...(PANTALLAS.agenda + PANTALLAS["agenda-expos"]).matchAll(/href="\/eventos\/([^"]+)"/g)].map((m) => m[1]));
const sinEvento = [...enlaces].filter((s) => !EVENTOS[s]);

// 6. Al prototipo: la plantilla de al lado con el CSS, la etiqueta <html>, las imágenes, las pantallas, las clases y los eventos.
const js = (x) => JSON.stringify(x).replace(/<\//g, "<\\/").replace(/<!--/g, "<\\!--");
const plantilla = fs.readFileSync(path.join(AQUI, "inicio-respuesta.plantilla.html"), "utf8");
const DATOS = { total, conDato, deducidas, altoHoy: ALTO_HOY };
const salida = plantilla
  .replace("/*@CSS*/", () => CSS)
  .replace("/*@DATOS*/", () => `const HOY = ${js(HOY)};\n  const HTML_TAG = ${js(HTML_TAG)};\n  const K = ${js(K)};\n  const DATOS = ${js(DATOS)};\n  const EVENTOS = ${js(EVENTOS)};\n  const IMAGENES = ${js(IMAGENES)};\n  const PANTALLAS = ${js(PANTALLAS)};`);
fs.writeFileSync(SALIDA, salida);
console.log(`hojas ${hojas.size} · CSS ${Math.round(CSS.length / 1024)} KB · imágenes ${IMAGENES.length} · eventos ${total} (disciplina: ${conDato} con dato, ${deducidas} deducidas) · sin evento ${sinEvento.length} · Inicio de hoy ${ALTO_HOY} px · prototipo ${Math.round(salida.length / 1024)} KB`);
if (sinEvento.length) console.log("  enlaces sin evento:", sinEvento.slice(0, 8).join(", "));
console.log("  clases:", Object.values(K).join(" "));
