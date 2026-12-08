import { extraerNumero } from "./eventos";
import { normalizarNombre } from "./lugares";

/**
 * El costo como lo escribe una agenda (OL-441, sobre OL-429): una sola regla para la rutina (`precioDeAgenda`, lo que queda en la propuesta) y
 * para publicar el evento aceptado (`publicarEvento`). En este orden:
 *   · «Cooperación voluntaria», «Donativo», «Aportación voluntaria», «A voluntad» → cooperación (su casilla), aunque sugiera una cifra.
 *   · Una cifra («$150», «150», «150 pesos») → ese precio; con más texto («$150 general, $100 niños», «Desde $150»), el primero. Un número sin
 *     «$», sin «pesos» y con más palabras («Mayores de 18», «General 150») no se toma por precio: no se inventa un costo.
 *   · «Entrada libre», «Gratis», «Sin costo» → gratis; también con algo más («Gratis con boleto», «Entrada libre, cupo limitado»).
 *   · «Costo de recuperación» (o «cuota») sin cifra → cooperación.
 *   · «Por confirmar», «Por definir» → «Por confirmar».
 *   · Cualquier otro texto («Entrada con acceso al museo», «Incluida en el boleto», «Consultar») → «Por confirmar», sea cual sea la clase: el
 *     evento aceptado nunca se queda sin publicar por el precio (el founder, 2026-10-21: «si no tiene precio que ponga por confirmar»).
 *   · Sin texto: «Por confirmar» donde el costo es opcional (`opcional`: festival, exposición, taller y lo que cuelga de ellos, OL-411) y gratis
 *     en un evento suelto (la agenda de Cultura calla el costo cuando es gratis).
 * `nota`: el texto de la agenda cuando dice más de lo que cabe en el costo, para que no se pierda (`conNotaDeCosto` lo pone al final de la
 * descripción como «Costo: …»). Lo que ya es solo el costo («Entrada libre», «$150», «Cooperación voluntaria») no deja nota.
 *
 * OL-522 (lo que se aprueba es lo que se publica; antes se publicaba «$300» por «$300 a $700» y «Cooperación solidaria» por «Donativo de $400
 * a $800»): dos casos guardan el costo entero en `precio` (`texto`), donde se lee el costo (ficha, renglón, tarjeta), sin nota repetida:
 *   · Un rango de cifras («$300 a $700», «$300 - $700», «$300–$700», «de $300 a $700», «entre 300 y 700 pesos», también con «Boletos:» o
 *     «Entrada» delante) → `precio`, guardado como «$300 a $700». Sigue siendo «con costo» en los filtros (`claseDeCosto`). Si dice algo
 *     más («$300 a $700, preventa hasta el 20», «Boletos de $300 a $700 en taquilla»), se guarda el rango y el texto queda además como nota.
 *   · Una cooperación con cifras («Donativo de $400 a $800», «Cooperación voluntaria, sugerida $50») → `cooperacion`, guardada como
 *     «Cooperación: $400 a $800» o «Cooperación sugerida: $50» (empieza por «Cooperación»: sigue siendo cooperación en los filtros). Si dice
 *     algo más que la cooperación y sus cifras, el texto de la agenda queda además como nota.
 * Una lista de precios distintos («$150 general, $100 niños») sigue como antes: el primero, con su nota.
 */
export type CostoDeAgenda = {
  costo: "gratis" | "cooperacion" | "precio" | "por_confirmar";
  /** La cifra del precio, sin «$» («150»); vacío si no es `precio`. */
  precio: string;
  nota: string | null;
  /** OL-522: lo que se guarda tal cual en `precio` (un rango, una cooperación con cifras); sin él, lo de siempre. */
  texto?: string;
};

const VOLUNTARIA = /^(?:(?:entrada|acceso|ingreso) )?(?:con )?(?:cooperacion|donativo|donacion|aportacion|a voluntad|cuota voluntaria)\b/;
const SOLO_VOLUNTARIA = /^(?:cooperacion(?: (?:voluntaria|solidaria|libre))?|donativo(?: voluntario)?|aportacion voluntaria|a voluntad|(?:costo|cuota) de recuperacion)$/;
const RECUPERACION = /\b(?:costo|cuota) de recuperacion\b/;
const GRATIS_AL_INICIO = /^(?:(?:entrada|acceso|evento|ingreso|admision) )?(?:libre|gratis|gratuit[oa]s?|sin costo|sin cargo)\b/;
const SOLO_GRATIS = /^(?:(?:entrada|acceso|evento|ingreso|admision) )?(?:libre|gratis|gratuit[oa]|sin costo)(?: (?:entrada|acceso))?$/;
const SOLO_POR_CONFIRMAR = /^(?:(?:costo|precio) )?por (?:confirmar|definir|anunciar)$/;
const SOLO_CIFRA = /^\$?\s*\d[\d.,]*\s*(?:pesos|mxn|m\.?\s?n\.?)?$/i;

/** La primera cifra que es un precio, sin «$»: con «$» delante, con «pesos» o «MXN» detrás, o sola en su trozo («150, 100»). */
function cifraDePrecio(t: string): string | null {
  // Por trozos («$150 general, $100 niños»): la coma de los miles («$1,500») no lleva espacio detrás.
  for (const trozo of t.split(/[;|·/]|,\s|\sy\s/)) {
    const m = /\$\s*(\d[\d.,]*)/.exec(trozo) ?? /(\d[\d.,]*)\s*(?:pesos|mxn|m\.?\s?n\.?)(?![a-z])/i.exec(trozo) ?? /^\s*(\d[\d.,]*)\s*$/.exec(trozo);
    const numero = m ? extraerNumero(m[1]) : "";
    if (/^\d{1,6}$/.test(numero)) return String(Number(numero));
  }
  return null;
}

const CIFRA = String.raw`\d[\d.,]*`;
const MONEDA = String.raw`(?:pesos|mxn|m\.?\s?n\.?)`;
/** «$300 a $700», «$300 - $700», «$300–$700», «de $300 a $700», «entre 300 y 700 pesos» (con «$» o «pesos» en alguna de las dos cifras). */
const RANGO = new RegExp(String.raw`(?:\b(de|desde|entre)\s+)?(\$\s*)?(${CIFRA})\s*(${MONEDA})?(?:\s*[-–—]\s*|\s+(a|al|hasta|y)\s+)(\$\s*)?(${CIFRA})\s*(${MONEDA})?(?!\d)`, "i");
/** Lo que puede ir delante de un rango sin decir más que el costo («Boletos: $300 a $700», «Entrada general $300 a $700»). */
const ANTES_DEL_RANGO = /^(?:(?:costo|precio|precios|boletos?|entradas?|acceso|admision|cover|general)\s*)*$/;
/** Las palabras de una cooperación que no dicen nada más que la cooperación y sus cifras («Donativo de $400 a $800»). */
const DE_LA_COOPERACION = new Set([
  "entrada", "acceso", "ingreso", "con", "cooperacion", "donativo", "donacion", "aportacion", "a", "voluntad", "cuota", "voluntaria", "voluntario",
  "solidaria", "libre", "sugerida", "sugerido", "minima", "minimo", "de", "desde", "entre", "y", "al", "hasta", "pesos", "mxn", "m", "n", "mn",
]);

/** Un rango de precios en el texto: sus dos cifras (sin «$») y si el texto no dice nada más que el rango (`entero`). Null si no hay. */
export function rangoDePrecio(t: string): { desde: string; hasta: string; entero: boolean } | null {
  const m = RANGO.exec(t);
  if (!m) return null;
  const [, prefijo, signo1, c1, moneda1, separador, signo2, c2, moneda2] = m;
  if (!(signo1 || signo2 || moneda1 || moneda2)) return null;
  if (separador?.toLowerCase() === "y" && prefijo?.toLowerCase() !== "entre") return null;
  const desde = extraerNumero(c1);
  const hasta = extraerNumero(c2);
  if (!/^\d{1,6}$/.test(desde) || !/^\d{1,6}$/.test(hasta) || Number(desde) >= Number(hasta)) return null;
  const antes = normalizarNombre(t.slice(0, m.index));
  const despues = t.slice(m.index + m[0].length).replace(/[\s.;:]+/g, "");
  return { desde: String(Number(desde)), hasta: String(Number(hasta)), entero: ANTES_DEL_RANGO.test(antes) && !despues };
}

/** Las cifras de una cooperación como se dicen: «$400 a $800», «$50»; null si no dice ninguna. */
function cifrasDeCooperacion(t: string): string | null {
  const rango = rangoDePrecio(t);
  if (rango) return `$${rango.desde} a $${rango.hasta}`;
  const cifra = cifraDePrecio(t);
  return cifra && cifra !== "0" ? `$${cifra}` : null;
}

export function costoDeAgenda(texto: string | null | undefined, opcional: boolean): CostoDeAgenda {
  const t = (texto ?? "").replace(/\s+/g, " ").trim();
  if (!t) return { costo: opcional ? "por_confirmar" : "gratis", precio: "", nota: null };
  const n = normalizarNombre(t);
  if (SOLO_POR_CONFIRMAR.test(n)) return { costo: "por_confirmar", precio: "", nota: null };
  if (VOLUNTARIA.test(n)) {
    const cifras = cifrasDeCooperacion(t);
    if (!cifras) return { costo: "cooperacion", precio: "", nota: SOLO_VOLUNTARIA.test(n) ? null : t };
    const como = /\bsugerid[oa]\b/.test(n) ? " sugerida" : /\bminim[oa]\b/.test(n) ? " mínima" : "";
    const solo = n.split(" ").every((w) => DE_LA_COOPERACION.has(w) || /^\d+$/.test(w));
    return { costo: "cooperacion", precio: "", nota: solo ? null : t, texto: `Cooperación${como}: ${cifras}` };
  }
  const rango = rangoDePrecio(t);
  if (rango) return { costo: "precio", precio: rango.desde, nota: rango.entero ? null : t, texto: `$${rango.desde} a $${rango.hasta}` };
  const cifra = cifraDePrecio(t);
  if (cifra === "0") return { costo: "gratis", precio: "", nota: SOLO_CIFRA.test(t) ? null : t };
  if (cifra) return { costo: "precio", precio: cifra, nota: SOLO_CIFRA.test(t) ? null : t };
  if (GRATIS_AL_INICIO.test(n)) return { costo: "gratis", precio: "", nota: SOLO_GRATIS.test(n) ? null : t };
  if (RECUPERACION.test(n)) return { costo: "cooperacion", precio: "", nota: SOLO_VOLUNTARIA.test(n) ? null : t };
  return { costo: "por_confirmar", precio: "", nota: t };
}

/**
 * La descripción con el costo de la agenda al final («… Costo: Entrada con acceso al museo.»), dentro de su tope (se recorta la descripción, no
 * la nota). Si la descripción ya lo dice, tal cual.
 */
export function conNotaDeCosto(descripcion: string, nota: string | null, tope: number): string {
  const d = descripcion.replace(/\s+/g, " ").trim();
  if (!nota || normalizarNombre(d).includes(normalizarNombre(nota))) return d;
  const linea = `Costo: ${nota}${/[.!?…]$/.test(nota) ? "" : "."}`;
  if (!d) return linea.slice(0, tope);
  const separador = /[.!?…»")\]]$/.test(d) ? " " : ". ";
  const cabe = tope - linea.length - separador.length;
  if (cabe < 1) return linea.slice(0, tope);
  return d.length <= cabe ? `${d}${separador}${linea}` : `${d.slice(0, cabe - 1).trimEnd()}… ${linea}`;
}
