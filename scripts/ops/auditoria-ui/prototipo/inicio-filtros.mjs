// Arma el prototipo de OL-548 y OL-550 (bitácora 583): «Tu fin de semana» dentro de Inicio y los filtros de un toque.
//
// Dentro del teléfono no hay pantallas guardadas ni dibujos: corre la app. «Hoy» es el `Inicio` de producción sin tocarlo, con la barra, la
// navegación y los estilos de siempre; «Propuesta» es `inicio-filtros/InicioPropuesta.tsx`, hecho con las mismas piezas. Los dos leen la agenda
// pública de San Luis Potosí de dos fines de semana (`inicio-filtros-datos.mjs`).
//
//   node --env-file=<checkout principal>/.env scripts/ops/auditoria-ui/prototipo/inicio-filtros-datos.mjs <carpeta>
//   node scripts/ops/auditoria-ui/prototipo/inicio-filtros.mjs <carpeta>
//
// Deja `docs/rediseno/prototipos/inicio-filtros.html`, un solo archivo sin nada de fuera. El que está ahí se armó en el commit 7cb285e3, antes de
// construir OL-548 (bitácora 584): desde entonces «Hoy» ya trae el bloque. Para volver a armarlo tal como se firmó, hace falta ese commit.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../../../../", import.meta.url));
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const esbuild = createRequire(path.join(RAIZ, "package.json"))("esbuild");
const CARPETA = process.argv[2];
if (!CARPETA) throw new Error("uso: inicio-filtros.mjs <carpeta de inicio-filtros-datos.mjs>");
const SALIDA = path.join(RAIZ, "docs/rediseno/prototipos/inicio-filtros.html");
const datos = JSON.parse(fs.readFileSync(path.join(CARPETA, "agenda.json"), "utf8"));

// 1. Las fotos: cada una con un nombre corto en vez de su dirección (la de verdad no hace falta y lleva la carpeta de quien la subió).
const uri = (archivo, tipo) => `data:${tipo};base64,${fs.readFileSync(archivo).toString("base64")}`;
const corta = (url) => `https://viesoxgrfvftkgpjbnml.supabase.co/storage/v1/object/public/fotos/prototipo/${crypto.createHash("sha1").update(url).digest("hex").slice(0, 8)}.webp`;
const FOTOS = Object.fromEntries(Object.entries(datos.fotos).map(([url, archivo]) => [corta(url), uri(path.join(CARPETA, "fotos", archivo), "image/webp")]));
for (const n of ["sin-foto", "sin-foto-ancha", "sin-foto-oscura", "sin-foto-redonda"]) FOTOS[`/${n}.png`] = uri(path.join(RAIZ, `public/${n}.png`), "image/png");
for (const n of ["logotipo", "logotipo-chico"]) FOTOS[`/${n}.svg`] = uri(path.join(RAIZ, `public/${n}.svg`), "image/svg+xml");
const AGENDAS = JSON.parse(JSON.stringify(datos.agendas), (_, x) => (typeof x === "string" && /^https?:/.test(x) ? (datos.fotos[x] ? corta(x) : null) : x));

// 2. La app del teléfono. Lo que en producción es del servidor de Next (enlaces, imágenes, la dirección) o escribe en la base se cambia por un
//    doble, como en las pruebas de componente; todo lo demás es el código de `src/`.
const NADA = "export default function Nada() { return null; }";
const DOBLES = {
  "next/image": `import React from "react"; export default function Image({ quality, preload, unoptimized, priority, src, ...p }) { return React.createElement("img", { ...p, src: window.__foto(src) }); }`,
  "next/link": `import React from "react"; export const useLinkStatus = () => ({ pending: false }); export default function Link({ replace, prefetch, scroll, ...p }) { return React.createElement("a", p); }`,
  "next/navigation": `import { useMemo, useSyncExternalStore } from "react";
    const { suscribir, ir } = window.__direcciones;
    const router = { push: ir, replace: ir, refresh() {}, back() {}, prefetch() {} };
    export const useRouter = () => router;
    export const usePathname = () => useSyncExternalStore(suscribir, () => window.__direccion.pathname);
    export const useSearchParams = () => { const s = useSyncExternalStore(suscribir, () => window.__direccion.search); return useMemo(() => new URLSearchParams(s), [s]); };`,
  "@/app/eventos/acciones": "export const cambiarAsistencia = async () => true; export const responderEvento = async () => true;",
  "./ConsentimientoAvisos": NADA,
};
const paquete = await esbuild.build({
  entryPoints: [path.join(AQUI, "inicio-filtros/telefono.tsx")],
  absWorkingDir: RAIZ, bundle: true, write: false, minify: true, outdir: path.join(RAIZ, "nada"), platform: "browser", format: "iife", target: ["es2022", "safari16.4"], jsx: "automatic", logLevel: "error",
  // La dirección y el historial del teléfono son suyos (los pone el arranque de abajo): el marco no tiene los de verdad.
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_MEDIR_DEPURAR": '""', "process.env.NEXT_PUBLIC_VERCEL_ENV": '""', "window.location": "__direccion", location: "__direccion", "window.history": "__historia", history: "__historia" },
  plugins: [{ name: "dobles", setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => (a.path in DOBLES ? { path: a.path, namespace: "doble" } : undefined));
    b.onLoad({ filter: /.*/, namespace: "doble" }, (a) => ({ contents: DOBLES[a.path], loader: "js", resolveDir: RAIZ }));
    b.onLoad({ filter: /src\/components\/ui\/Imagen\.tsx$/ }, () => ({ contents: `import React from "react"; export default function Imagen({ src, sizes, ...p }) { return React.createElement("img", { ...p, src: window.__foto(src), decoding: "async" }); }`, loader: "js", resolveDir: RAIZ }));
  } }],
});
const pieza = (ext) => paquete.outputFiles.find((f) => f.path.endsWith(ext)).text;

// 3. La letra: el corte latino de Bricolage que ya trae otro prototipo del repositorio.
const cara = [...fs.readFileSync(path.join(RAIZ, "docs/rediseno/prototipos/artistas-seccion.html"), "utf8").matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0]).find((c) => /U\+\?\?/.test(c));
const LETRA = cara?.match(/url\((data:font\/woff2;base64,[A-Za-z0-9+/=]+)\)/)?.[1];
if (!LETRA) throw new Error("no encontré la letra latina en artistas-seccion.html");

// 4. El arranque del teléfono, antes que la app: el reloj del momento elegido, una dirección y una memoria propias, las fotos y los avisos a la página.
const ARRANQUE = `
  const Real = Date; let desfase = 0;
  window.Date = class Date extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + desfase); } static now() { return Real.now() + desfase; } };
  window.__ponerAhora = (iso) => { desfase = Real.parse(iso) - Real.now(); };
  const almacen = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  const memorias = [almacen(), almacen()];
  ["sessionStorage", "localStorage"].forEach((n, i) => Object.defineProperty(window, n, { configurable: true, value: memorias[i] }));
  const oyentes = new Set(), ORIGEN = "https://somosnosotros.org";
  const direccion = window.__direccion = { origin: ORIGEN, protocol: "https:", host: "somosnosotros.org", hash: "", pathname: "/", search: "", href: ORIGEN + "/", assign: (u) => ir(u), replace: (u) => ir(u), reload() {} };
  const poner = (u) => { const x = new URL(u, direccion.href); Object.assign(direccion, { pathname: x.pathname, search: x.search, hash: x.hash, href: x.href }); oyentes.forEach((f) => f()); };
  window.__historia = { state: null, length: 1, replaceState: (_, __, u) => u != null && poner(u), pushState: (_, __, u) => u != null && poner(u), back() {}, forward() {}, go() {} };
  const decir = (tipo, mas) => parent.postMessage({ de: window.__clave, tipo, ...mas }, "*");
  /* Solo existe Inicio: lo que lleva a otra pantalla no se abre, se dice. */
  const FUERA = [[/^\\/entrar/, "Aquí pide entrar con tu cuenta."], [/^\\/eventos\\/nuevo/, "Aquí se publica un evento."], [/^\\/eventos\\//, "Aquí se abre la ficha del evento."], [/^\\/buscar/, "Aquí se abre Buscar."], [/^\\/lugares/, "Aquí se abre Lugares."], [/^\\/artistas/, "Aquí se abre Artistas."], [/^\\/(perfil|novedades)/, "Aquí se abre esa pantalla."]];
  const ir = (u) => { const x = new URL(u, direccion.href); if (x.origin === ORIGEN && x.pathname === "/") poner(u); else decir("fuera", { texto: FUERA.find(([p]) => p.test(x.pathname))?.[1] ?? "Aquí se abre otra pantalla." }); };
  window.__direcciones = { suscribir: (f) => { oyentes.add(f); return () => oyentes.delete(f); }, ir };
  window.__reiniciar = (u) => { memorias.forEach((m) => m.clear()); poner(u); window.scrollTo(0, 0); };
  window.__foto = (src) => window.__datos.fotos[src] ?? src;
  addEventListener("click", (e) => { if (e.isTrusted) decir("toque"); }, true);
  document.addEventListener("click", (e) => { const a = e.target.closest?.("a[href]"); if (a && !e.defaultPrevented) { e.preventDefault(); ir(a.getAttribute("href")); } });
  addEventListener("message", (e) => { if (e.data?.configurar) window.__configurar(e.data.configurar); });
  addEventListener("error", (e) => decir("error", { texto: String(e.message) }));
`;

const js = (x) => JSON.stringify(x).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, "");
const piezas = { css: pieza(".css"), app: pieza(".js"), arranque: ARRANQUE, letra: LETRA, datos: JSON.stringify({ agendas: AGENDAS, fotos: FOTOS }) };
// 5. La página. La tabla de toques y los altos salen de lo medido por `capturar-inicio-filtros.mjs`; la primera vez aún no están.
const MEDIDAS = path.join(RAIZ, "docs/rediseno/capturas-583/medidas.json");
const { toques = [], alto = "" } = fs.existsSync(MEDIDAS) ? JSON.parse(fs.readFileSync(MEDIDAS, "utf8")) : {};
const plantilla = fs.readFileSync(path.join(AQUI, "inicio-filtros.plantilla.html"), "utf8");
const pagina = plantilla
  .replace("/*@TOQUES*/", () => toques.map((t) => `<tr><td>${t.para}</td><td>${t.hoy}</td><td>${t.propuesta}</td></tr>`).join(""))
  .replace("/*@ALTO*/", () => alto)
  .replace("/*@PIEZAS*/null", () => js(piezas));
fs.writeFileSync(SALIDA, pagina);
for (const [k, v] of Object.entries(piezas)) console.log(k.padEnd(9), Math.round(v.length / 1024), "KB");
console.log(path.relative(RAIZ, SALIDA), (fs.statSync(SALIDA).size / 1048576).toFixed(2), "MB");
