import { LIMITES_LUGAR } from "../limites";
import { TIPOS, type Tipo } from "../lugares";
import { enCorto, urlSegura } from "../propuestas";

/**
 * Un candidato a lugar, tal como lo deja una fuente de «Buscar lugares» (OL-428), y cómo se vuelve `propuestas.datos` con el contrato de
 * OL-427 (`src/lib/propuestas.ts`): { nombre, tipo, detalle?, direccion?, lat, lng, ciudad, redes, url, leida }.
 *
 * `ciudad` lleva el NOMBRE de la ciudad («San Luis Potosí»), no su slug: así lo lee `entradaDeLugar` al aceptar y así se guarda en
 * `lugares.ciudad`; el slug ya está en la corrida. `detalle` es una frase corta y propia (nunca copiada de la fuente) de hasta 60 caracteres:
 * en un lugar de tipo «Otro» es lo que dicen su ficha y las listas en vez de «Otro» (por eso el tope), en los demás tipos la ficha no la usa.
 */

export type ClaveFuente = "guias" | "sic" | "cultura" | "web";
export const CLAVES_FUENTE: readonly ClaveFuente[] = ["guias", "sic", "cultura", "web"];
export const esClaveFuente = (v: unknown): v is ClaveFuente => CLAVES_FUENTE.includes(v as ClaveFuente);

/** El nombre de cada fuente en la bandeja (`propuestas.fuente`): el mismo con el que se agrupan y se reconocen sus tandas aceptadas. */
export const NOMBRE_FUENTE: Record<ClaveFuente, string> = {
  guias: "Guías culturales",
  sic: "Sistema de Información Cultural",
  cultura: "Cultura del estado y del municipio",
  web: "Búsqueda web",
};

export type Candidato = {
  fuente: ClaveFuente;
  nombre: string;
  tipo: Tipo;
  detalle: string | null;
  direccion: string | null;
  /** El municipio que dice la fuente, para saber si es de la ciudad. */
  municipio: string | null;
  /** El punto que trae la fuente, si lo trae (el SIC sí; la búsqueda web no). */
  lat: number | null;
  lng: number | null;
  redes: string[];
  /** La página de donde salió. */
  url: string | null;
  /** El nombre con el que la bandeja agrupa lo que trajo una guía cultural («Time Out México»); sin él, el de su fuente (OL-429). */
  nombreFuente?: string;
};

const TIPOS_VALIDOS = new Set<string>(TIPOS.map((t) => t.valor));
const ENTIDADES: Record<string, string> = { amp: "&", nbsp: " ", quot: '"', apos: "'", lt: "<", gt: ">" };

/**
 * Un texto de una fuente, sin marcas (OL-429): el CSV del SIC trae nombres con etiquetas HTML («Centro Cultural Juan Ignacio <i>Juani </i>
 * Torres») y entidades («&amp;»); se quitan antes de cortar al tope. Sin caracteres de control.
 */
export function textoLimpio(v: unknown, tope: number): string {
  if (typeof v !== "string") return "";
  return v
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#\d{1,6}|#x[0-9a-f]{1,6}|[a-z]{2,6});/gi, (todo, e: string) => {
      const n = e[0] === "#" ? (e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : NaN;
      if (Number.isFinite(n)) return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : " ";
      return ENTIDADES[e.toLowerCase()] ?? todo;
    })
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, tope);
}
const texto = textoLimpio;

const CORREO = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
const URL_SUELTA = /\b(?:https?:\/\/|www\.)[^\s,;)]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|mx|org|net|info|gle|ly|link|store|shop)(?:\.mx)?\/[^\s,;)]*/gi;
/** Un número de teléfono: diez dígitos (o doce con el 52) con espacios, puntos, guiones o paréntesis entre ellos. */
const TELEFONO = /(?<![\d$])(?:\+?52[\s.-]*)?(?:\(\d{2,3}\)|\d{2,3})[\s.-]*\d{3,4}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)/g;
/** «informes al …», «reservaciones en …», «boletos: …», «inscripciones al …», «llama al …», «WhatsApp …»: hasta el punto (sin él). */
const FRASE_CONTACTO =
  /(?:^|(?<=[\s;,.:(¡!—–-]))(?:para\s+)?(?:m[aá]s\s+)?(?:informes|informaci[oó]n|info|reservaciones|reservas|boletos|venta\s+de\s+boletos|inscripciones|registro|contacto|whats\s?app|tel[eé]fonos?|tels?\.?|cel(?:ular)?\.?|ll[aá]manos|llam[ae]r?|marca|escr[ií]benos)\s*(?:y\s+\p{L}+\s*)?(?:al|a\s+los|en|por|:)(?=[\s:]|$)[^.!?¡¿\n]*/giu;

/**
 * Una descripción de evento sin datos de contacto (OL-509): el 2 de noviembre dos eventos publicaron un teléfono («…; inscripciones al 444 …»).
 * Quita correos, direcciones web sueltas, teléfonos (diez dígitos o más, con o sin separadores) y las frases «informes / reservaciones /
 * boletos / inscripciones al … / en … / : …» hasta el punto. Lo que queda, sin signos colgando, termina en punto si terminaba así.
 */
export function limpiarDescripcion(v: unknown): string {
  if (typeof v !== "string") return "";
  let t = v.replace(/\s+/g, " ").trim();
  if (!t) return "";
  // Primero lo que lleva puntos dentro (correos, direcciones web, teléfonos con puntos): así la frase de contacto termina en el punto de verdad.
  t = t.replace(CORREO, " ").replace(URL_SUELTA, " ");
  t = t.replace(TELEFONO, (m) => {
    const digitos = m.replace(/\D/g, "").replace(/^52(?=\d{10}$)/, "").length;
    return digitos === 10 ? " " : m;
  });
  t = t.replace(FRASE_CONTACTO, " ");
  // El rótulo que se quedó sin su número («(WhatsApp )», «Tel.:»).
  t = t.replace(/(?:^|(?<=[\s(;,]))(?:whats\s?app|tel[eé]fonos?|tels?|cel(?:ular)?)\.?\s*:?\s*(?=[).,;]|$)/giu, " ");
  t = t
    .replace(/\(\s*\)/g, " ")
    .replace(/\s+([,;:.!?])/g, "$1")
    .replace(/([,;:])(?=[.!?]|$)/g, "")
    .replace(/[,;:]\s*([.!?])/g, "$1")
    .replace(/([.!?])\s*[.,;:]+/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[\s,;:.\-–—]+/, "")
    .replace(/[\s,;:\-–—]+$/, "")
    .trim();
  return t;
}

/**
 * Una dirección sin el rótulo con el que la escriben algunas páginas de Cultura («Dirección:, Av. Carranza 1815» o «Domicilio: …») ni comas
 * sueltas al principio o al final (OL-429).
 */
export function limpiarDireccion(v: unknown, tope: number): string {
  let t = texto(v, tope * 2);
  for (let i = 0; i < 3; i++) {
    const antes = t;
    t = t.replace(/^(direcci[oó]n|domicilio|ubicaci[oó]n|sede)\s*:\s*/i, "").replace(/^[\s,;:.\-–—]+/, "").replace(/[\s,;:\-–—]+$/, "");
    if (t === antes) break;
  }
  return t.slice(0, tope).trim();
}
const coordenada = (v: unknown, limite: number): number | null => {
  const x = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(x) && x !== 0 && Math.abs(x) <= limite ? x : null;
};

/** Un enlace de redes o sitio: con o sin «https://», solo http(s) y con un dominio de verdad. */
export function enlaceSeguro(v: unknown): string | null {
  const t = texto(v, 300);
  if (!t || /\s/.test(t)) return null;
  const conProtocolo = /^https?:\/\//i.test(t) ? t : /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(t) ? `https://${t}` : "";
  const url = urlSegura(conProtocolo);
  if (!url) return null;
  const host = new URL(url).hostname;
  return host.includes(".") ? url : null;
}

/** Limpia lo que llega de una fuente: textos cortados a sus topes, tipo de los de la app (si no, «Otro»), enlaces seguros. Sin nombre, null. */
export function limpiarCandidato(c: {
  fuente: ClaveFuente;
  nombre?: unknown;
  tipo?: unknown;
  detalle?: unknown;
  direccion?: unknown;
  municipio?: unknown;
  lat?: unknown;
  lng?: unknown;
  redes?: unknown;
  url?: unknown;
}): Candidato | null {
  const nombre = texto(c.nombre, LIMITES_LUGAR.nombre);
  if (nombre.length < 3) return null;
  const tipo = typeof c.tipo === "string" && TIPOS_VALIDOS.has(c.tipo) ? (c.tipo as Tipo) : "otro";
  const lat = coordenada(c.lat, 90);
  const lng = coordenada(c.lng, 180);
  const redes = [...new Set((Array.isArray(c.redes) ? c.redes : []).map(enlaceSeguro).filter((u): u is string => !!u))].slice(0, 8);
  return {
    fuente: c.fuente,
    nombre,
    tipo,
    detalle: enCorto(texto(c.detalle, 300), LIMITES_LUGAR.detalle) || null,
    direccion: limpiarDireccion(c.direccion, LIMITES_LUGAR.direccion) || null,
    municipio: texto(c.municipio, 80) || null,
    lat: lat !== null && lng !== null ? lat : null,
    lng: lat !== null && lng !== null ? lng : null,
    redes,
    url: enlaceSeguro(c.url),
  };
}

/** `propuestas.datos` de un lugar ya ubicado. */
export function datosDePropuesta(c: Candidato, punto: { lat: number; lng: number }, ciudadNombre: string, leida: string): Record<string, unknown> {
  const datos: Record<string, unknown> = {
    nombre: c.nombre,
    tipo: c.tipo,
    lat: Math.round(punto.lat * 1e6) / 1e6,
    lng: Math.round(punto.lng * 1e6) / 1e6,
    ciudad: ciudadNombre,
    redes: c.redes,
    leida,
  };
  if (c.detalle) datos.detalle = c.detalle;
  if (c.direccion) datos.direccion = c.direccion;
  if (c.url) datos.url = c.url;
  return datos;
}
