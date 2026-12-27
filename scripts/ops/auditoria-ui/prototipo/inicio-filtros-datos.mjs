// Los datos del prototipo de OL-548 y OL-550 (bitácora 583): la agenda pública de San Luis Potosí vista en dos fines de semana, uno lleno (del 10 al
// 13 de diciembre de 2026) y uno tranquilo (el del 26). Es la misma lectura que hace Inicio para cualquier visita (`cargarAgenda`: las mismas columnas
// y `completarEventos`), con la llave pública del sitio y en solo lectura; lo único distinto es la fecha desde la que se mira, y que de cada una se
// quita lo que se publicó después.
//
// Solo lo público y solo lo que las listas pintan: sin direcciones y sin cuántas personas van (`van: 0`). Lo de cada persona del prototipo (qué
// sigue, qué está destacado) es inventado y vive en `inicio-filtros/personas.ts`.
//
//   node --env-file=<checkout principal>/.env scripts/ops/auditoria-ui/prototipo/inicio-filtros-datos.mjs <carpeta>
//
// Deja en <carpeta>: `agenda.json` (las dos agendas) y `fotos/` (cada cartel una vez, chico, como lo sirve el sitio).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../../../../", import.meta.url));
const requerir = createRequire(path.join(RAIZ, "package.json"));
const esbuild = requerir("esbuild");
const sharp = requerir("sharp");
const CARPETA = process.argv[2];
if (!CARPETA) throw new Error("uso: inicio-filtros-datos.mjs <carpeta>");
fs.mkdirSync(path.join(CARPETA, "fotos"), { recursive: true });

const CIUDAD = "San Luis Potosí";
const SITIO = "https://somosnosotros.org";
/** Desde cuándo se mira cada agenda y hasta qué día se guarda (lo que pasa después no sale en ninguna captura). */
const MOMENTOS = {
  llena: { ahora: "2026-12-10T18:30:00-06:00", hasta: "2027-01-10T23:59:00-06:00" },
  tranquila: { ahora: "2026-12-26T16:00:00-06:00", hasta: "2027-03-31T23:59:00-06:00" },
};

const { outputFiles } = await esbuild.build({
  stdin: {
    loader: "ts",
    resolveDir: RAIZ,
    contents: `
      import { createClient } from "@supabase/supabase-js";
      import { COLUMNAS_EVENTO_LISTA, completarEventos } from "./src/lib/cargarAgenda";
      import { filtroSinPasar } from "./src/lib/fechas";
      import { fotoDeEvento } from "./src/lib/eventos";
      export { fotoDeEvento };
      export async function agendaEn(url, llave, ciudad, momento, hasta) {
        const publica = createClient(url, llave, { auth: { persistSession: false } });
        const ahora = new Date(momento);
        const { data, error } = await publica.from("eventos").select(COLUMNAS_EVENTO_LISTA).eq("visible", true).eq("ciudad", ciudad).or(filtroSinPasar(ahora))
          .lte("creado_en", ahora.toISOString()).lte("inicio", new Date(hasta).toISOString()).order("inicio").order("titulo").order("id").limit(300);
        if (error) throw new Error("no se pudo leer la agenda");
        return completarEventos(publica, data, ahora);
      }`,
  },
  bundle: true, write: false, platform: "node", format: "cjs", logLevel: "error",
  alias: { "@": path.join(RAIZ, "src") },
  // Lo que `cargarAgenda` importa para la sesión y la administración no se usa aquí: se cambia por nada.
  plugins: [{ name: "solo-lo-publico", setup(b) {
    b.onResolve({ filter: /^(server-only|\.\/supabase\/(admin|servidor))$/ }, (a) => ({ path: a.path, namespace: "vacio" }));
    b.onLoad({ filter: /.*/, namespace: "vacio" }, () => ({ contents: "export const clienteAdmin = () => null; export const clienteServidor = async () => null;", loader: "js" }));
  } }],
});
const modulo = { exports: {} };
new Function("module", "exports", "require", outputFiles[0].text)(modulo, modulo.exports, requerir);
const { agendaEn, fotoDeEvento } = modulo.exports;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, llave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !llave) throw new Error("faltan la dirección y la llave pública del sitio (--env-file)");

const agendas = {}, fotos = new Map();
for (const [clave, { ahora, hasta }] of Object.entries(MOMENTOS)) {
  const eventos = await agendaEn(url, llave, CIUDAD, ahora, hasta);
  agendas[clave] = eventos.map((e) => ({ ...e, sitio_direccion: null, van: 0 }));
  for (const e of eventos) { const f = fotoDeEvento(e); if (f) fotos.set(f, null); }
  const expos = eventos.filter((e) => e.clase === "exposicion").length;
  console.log(`${clave}: ${eventos.length} (${expos} exposiciones) desde ${ahora.slice(0, 16)}`);
}

// Cada cartel una vez, por el optimizador del sitio (ya lo tiene guardado: no gasta tráfico del almacén), y más chico para que quepa en el archivo.
let bajadas = 0, kb = 0;
for (const foto of fotos.keys()) {
  const nombre = crypto.createHash("sha1").update(foto).digest("hex").slice(0, 12) + ".webp";
  const destino = path.join(CARPETA, "fotos", nombre);
  if (!fs.existsSync(destino)) {
    const r = await fetch(`${SITIO}/_next/image?url=${encodeURIComponent(foto)}&w=384&q=75`, { headers: { Accept: "image/webp" } });
    if (!r.ok) { console.warn("sin foto", r.status, nombre); fotos.delete(foto); continue; }
    await sharp(Buffer.from(await r.arrayBuffer())).resize({ width: 330, withoutEnlargement: true }).webp({ quality: 58 }).toFile(destino);
    bajadas++;
  }
  kb += fs.statSync(destino).size / 1024;
  fotos.set(foto, nombre);
}
fs.writeFileSync(path.join(CARPETA, "agenda.json"), JSON.stringify({ momentos: MOMENTOS, agendas, fotos: Object.fromEntries(fotos) }));
console.log(`${fotos.size} fotos (${bajadas} nuevas, ${Math.round(kb)} KB) · ${Math.round(fs.statSync(path.join(CARPETA, "agenda.json")).size / 1024)} KB de agenda`);
