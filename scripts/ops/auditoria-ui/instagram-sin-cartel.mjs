// OL-518 (bitácora 552): la evidencia de lo que sale en Instagram para un evento sin cartel, con el CÓDIGO DE LA APP: `armarImagen` (el diseño 0
// de Crear cartel, `tipo-franja`, en 4:5 y en 9:16, como lo dibuja el trabajador de la cola) y la portada de «Esta semana» (`dibujarPortadaSemana`,
// «Repisa», firmada en OL-505) con uno de sus tres eventos sin cartel (en su barra, el símbolo SN). Datos reales de «Esta semana» del prototipo
// de OL-490 (`prototipo/instagram-estilo-propio.tercera.json`): el título, el lugar y la fecha; a «Merk Local edición Catrinas» se le quita el
// cartel. Los otros dos carteles se bajan del Storage público con `fetch` (nada de `.env`, ninguna base). Guarda en `docs/rediseno/capturas-552/`.
//
//   node scripts/ops/auditoria-ui/instagram-sin-cartel.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const RAIZ = path.resolve(AQUI, "../../..");
const requerir = createRequire(path.join(RAIZ, "package.json"));
const esbuild = requerir("esbuild");
const sharp = requerir("sharp");
const SALIDA = path.join(RAIZ, "docs/rediseno/capturas-552");
const CACHE = path.join(RAIZ, ".next/cache/instagram-repisa");
fs.mkdirSync(SALIDA, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });
process.chdir(RAIZ);

// 1. El código de la app, empaquetado (los `@/` y `server-only` vacío, como en vitest); se borra al terminar.
const paquete = path.join(AQUI, ".instagram-sin-cartel.tmp.mjs");
const vacio = path.join(path.dirname(requerir.resolve("server-only")), "empty.js");
await esbuild.build({
  stdin: {
    contents: `export { armarImagen } from "@/lib/instagram/imagen"; export { dibujarPortadaSemana } from "@/lib/carteles/dibujar";`,
    resolveDir: RAIZ,
    loader: "ts",
  },
  bundle: true, platform: "node", format: "esm", outfile: paquete, jsx: "automatic", packages: "external", logLevel: "error",
  plugins: [{ name: "alias", setup(b) {
    b.onResolve({ filter: /^server-only$/ }, () => ({ path: vacio }));
    b.onResolve({ filter: /^@\// }, (a) => {
      const base = path.join(RAIZ, "src", a.path.slice(2));
      const hallado = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((x) => base + x).find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
      return hallado ? { path: hallado } : undefined;
    });
  } }],
});
let A;
try {
  A = await import(paquete + "?v=" + Date.now());
} finally {
  fs.rmSync(paquete, { force: true });
}

const T = JSON.parse(fs.readFileSync(path.join(AQUI, "prototipo/instagram-estilo-propio.tercera.json"), "utf8"));
async function bajar(ruta) {
  if (!ruta) return null;
  const archivo = path.join(CACHE, ruta.replace(/[^a-z0-9.-]+/gi, "_"));
  if (fs.existsSync(archivo)) return fs.readFileSync(archivo);
  try {
    const r = await fetch(T.base + ruta);
    if (!r.ok) return null;
    const bytes = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(archivo, bytes);
    return bytes;
  } catch {
    return null;
  }
}
const guardar = async (nombre, bytes) => {
  const archivo = path.join(SALIDA, `${nombre}.jpg`);
  fs.writeFileSync(archivo, await sharp(bytes).jpeg({ quality: 86 }).toBuffer());
  const m = await sharp(bytes).metadata();
  console.log(`${nombre}.jpg ${m.width}×${m.height}`);
};

// 2. El evento puntual sin cartel: «Merk Local edición Catrinas» en el Museo Francisco Cossío, el sábado 31 de octubre a las 5:00 pm.
const [, merk] = T.semana.eventos;
const datos = {
  evento: {
    id: "a1f0c2e4-5180-4552-8000-000000000552",
    slug: "merk-local-edicion-catrinas",
    titulo: merk.titulo,
    inicio: "2026-10-31T23:00:00.000Z",
    fin: null,
    zona: "America/Mexico_City",
    precio: null,
    clase: "puntual",
    costoOpcional: true,
    conSesiones: false,
    sitio: "Museo Francisco Cossío",
    tipoLugar: "museo",
    lugarId: null,
    artistas: [],
  },
  gestiona: false,
  perfilId: "00000000-0000-0000-0000-000000000000",
  imagenes: [],
  memoria: null,
  datosEleccion: { conImagen: false, tipoLugar: "museo", disciplinas: [], artistas: 0, memoria: null },
};
for (const formato of ["4x5", "9x16"]) await guardar(`01-evento-sin-cartel-${formato}`, await A.armarImagen({ cartel: null, datos, formato, recorte: false, diseno: 0 }));

// 3. «Esta semana» con Merk Local sin cartel: la portada (su barra, con el símbolo SN) y su imagen del carrusel (el cartel de la app, a 4:5).
// Sin red (el sandbox del operador no llega al Storage), los dos con cartel llevan los carteles inventados del respaldo (`carteles-carrusel.mjs`).
let carteles = await Promise.all(T.semana.eventos.map((e) => (e === merk ? null : bajar(e.cartel))));
if (carteles.filter(Boolean).length < 2) {
  const { dibujarCartelesCarrusel } = await import("./respaldo-local/carteles-carrusel.mjs");
  const carpeta = fs.mkdtempSync(path.join(CACHE, "demo-"));
  await dibujarCartelesCarrusel(carpeta);
  const demo = (n) => fs.readFileSync(path.join(carpeta, `${n}.jpg`));
  carteles = [carteles[0] ?? demo("marco"), null, carteles[2] ?? demo("acto-3")];
  console.log("sin red: carteles inventados del respaldo para los dos con cartel");
}
const portada = await A.dibujarPortadaSemana({ ...T.semana, formato: "4x5", carteles, eventos: T.semana.eventos.map(({ cuando, titulo }) => ({ cuando, titulo })), dias: T.semana.eventos.map((e) => e.dia) });
await guardar("02-semana-portada-con-uno-sin-cartel-4x5", portada.imagen);
