/**
 * La regla con la que «Buscar carteles» casa una publicación del Instagram del lugar con un evento suyo sin cartel (OL-519), sin modelo. Pura,
 * para probarla con títulos reales.
 *
 * Una publicación es candidata a cartel de un evento si:
 *   · es una imagen o un carrusel (no un video) con su imagen y su enlace,
 *   · se publicó hace 60 días o menos,
 *   · y su texto menciona el TÍTULO del evento o su FECHA.
 * El título se menciona si salen al menos dos de sus palabras «fuertes» (cuatro letras o más, sin tildes ni mayúsculas, que no sean meses,
 * días ni palabras de relleno, y que no sean del nombre del lugar: un post que solo dice el nombre del lugar no casa). Si al título le queda
 * una sola palabra fuerte (o es de una sola palabra), tiene que salir el título entero. La fecha se menciona si sale el día y el mes del
 * inicio en la zona de la ciudad en una forma habitual: «5 de diciembre», «5 dic», «5 y 6 de diciembre», «del 4 al 6 de diciembre», «05/12»
 * o «sábado 5». Si varias casan, la más reciente.
 */

export type PublicacionLugar = { id: string; tipo: string; imagen: string | null; texto: string; enlace: string | null; fecha: string | null };
export type EventoACasar = { titulo: string; inicio: string };

export const DIAS_PUBLICACION = 60;

const MESES: readonly (readonly string[])[] = [
  ["enero", "ene"],
  ["febrero", "feb"],
  ["marzo", "mar"],
  ["abril", "abr"],
  ["mayo", "may"],
  ["junio", "jun"],
  ["julio", "jul"],
  ["agosto", "ago"],
  ["septiembre", "setiembre", "sept", "sep", "set"],
  ["octubre", "oct"],
  ["noviembre", "nov"],
  ["diciembre", "dic"],
];
/** Del domingo (0) al sábado (6), como `getDay`. */
const DIAS: readonly (readonly string[])[] = [
  ["domingo", "dom"],
  ["lunes", "lun"],
  ["martes", "mar"],
  ["miercoles", "mie"],
  ["jueves", "jue"],
  ["viernes", "vie"],
  ["sabado", "sab"],
];
/** Palabras de cuatro letras o más que no distinguen un evento de otro. */
const RELLENO = new Set([
  ...MESES.flat(),
  ...DIAS.flat(),
  "para",
  "desde",
  "entre",
  "sobre",
  "como",
  "esta",
  "este",
  "estos",
  "estas",
  "todo",
  "todos",
  "todas",
  "nuestro",
  "nuestra",
  "presenta",
  "presentan",
  "evento",
  "eventos",
  "invita",
  "hasta",
  "cada",
  "mucho",
  "gran",
]);

/** Sin tildes, en minúscula, con letras, números y los signos de una fecha («/», «.», «-»); lo demás, espacio. */
function plano(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9/.\-–]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
/** Solo letras y números separados por un espacio: para comparar palabras. */
function palabras(t: string): string[] {
  return plano(t)
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}
const contiene = (texto: string[], frase: string[]) => {
  if (!frase.length) return false;
  for (let i = 0; i + frase.length <= texto.length; i++) if (frase.every((p, j) => texto[i + j] === p)) return true;
  return false;
};

/** Las palabras fuertes del título que no son del nombre del lugar. */
export function palabrasFuertes(titulo: string, lugar = ""): string[] {
  const delLugar = new Set(palabras(lugar));
  return [...new Set(palabras(titulo).filter((p) => p.length >= 4 && !/^\d+$/.test(p) && !RELLENO.has(p) && !delLugar.has(p)))];
}

/** ¿El texto menciona el título? */
export function mencionaTitulo(texto: string, titulo: string, lugar = ""): boolean {
  const t = palabras(texto);
  const fuertes = palabrasFuertes(titulo, lugar);
  if (fuertes.length >= 2) return fuertes.filter((p) => t.includes(p)).length >= 2;
  const entero = palabras(titulo);
  const delLugar = palabras(lugar);
  // Con una sola palabra fuerte (o un título de una sola palabra): el título entero, si no es el nombre del lugar.
  if ((fuertes.length === 1 || entero.length === 1) && !(delLugar.length && contiene(delLugar, entero))) return contiene(t, entero);
  return false;
}

/** El día, el mes (1 a 12) y el día de la semana (0 domingo) del inicio en la zona de la ciudad. */
export function diaDelEvento(inicio: string, zona: string): { dia: number; mes: number; semana: number } | null {
  const d = new Date(inicio);
  if (Number.isNaN(d.getTime())) return null;
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: zona, day: "numeric", month: "numeric", weekday: "short" }).formatToParts(d);
  const de = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  const semana = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(de("weekday"));
  return { dia: Number(de("day")), mes: Number(de("month")), semana };
}

const alternativas = (xs: readonly string[]) => [...xs].sort((a, b) => b.length - a.length).join("|");

/** Los días de una lista como «5», «5 y 6», «4, 5 y 6», «del 4 al 6», «4-6». */
function diasDeLista(lista: string): Set<number> {
  const dias = new Set<number>();
  const tokens = lista.match(/\d{1,2}|al|a|-|–|,|y/g) ?? [];
  let previo: number | null = null;
  let rango = false;
  for (const t of tokens) {
    if (/^\d/.test(t)) {
      const n = Number(t);
      if (rango && previo !== null && n > previo && n - previo <= 31) for (let i = previo; i <= n; i++) dias.add(i);
      dias.add(n);
      previo = n;
      rango = false;
    } else rango = t === "al" || t === "a" || t === "-" || t === "–";
  }
  return dias;
}

/** ¿El texto menciona el día del evento? */
export function mencionaFecha(texto: string, inicio: string, zona: string): boolean {
  const f = diaDelEvento(inicio, zona);
  if (!f || !f.dia || !f.mes) return false;
  const t = plano(texto);
  const mes = alternativas(MESES[f.mes - 1]);
  // «5 de diciembre», «5 dic», «5 y 6 de diciembre», «del 4 al 6 de diciembre», «4-6 dic».
  const conMes = new RegExp(`(?<![\\d/.])((?:\\d{1,2}\\s*(?:,|y|al|a|-|–)\\s*)*\\d{1,2})\\s*(?:de\\s+)?(?:${mes})(?![a-z])`, "g");
  for (const m of t.matchAll(conMes)) if (diasDeLista(m[1]).has(f.dia)) return true;
  // «05/12», «5/12», «05.12» (día y mes; con o sin año). Con guion no: «de 5-12 años» es una edad.
  if (new RegExp(`(?<![\\d/.])0?${f.dia}\\s*[/.]\\s*0?${f.mes}(?![\\d])`).test(t)) return true;
  // «sábado 5», «sab. 5».
  if (f.semana >= 0 && new RegExp(`(?<![a-z])(?:${alternativas(DIAS[f.semana])})\\.?\\s+0?${f.dia}(?![\\d])`).test(t)) return true;
  return false;
}

/** ¿Es una publicación que puede ser el cartel (imagen o carrusel, con imagen y enlace, de los últimos 60 días)? */
export function publicacionUtil(p: PublicacionLugar, ahora: Date): boolean {
  if (!p.imagen || !p.enlace || !p.fecha) return false;
  if (!["IMAGE", "CAROUSEL_ALBUM"].includes(p.tipo.toUpperCase())) return false;
  const edad = ahora.getTime() - Date.parse(p.fecha);
  return Number.isFinite(edad) && edad <= DIAS_PUBLICACION * 86_400_000 && edad >= -86_400_000;
}

/** ¿Casa esta publicación con este evento? */
export function casaConEvento(p: PublicacionLugar, e: EventoACasar, o: { lugar: string; zona: string; ahora: Date }): boolean {
  if (!publicacionUtil(p, o.ahora)) return false;
  return mencionaTitulo(p.texto, e.titulo, o.lugar) || mencionaFecha(p.texto, e.inicio, o.zona);
}

/** Las publicaciones que casan con el evento, de la más reciente a la más vieja (la primera es la que se propone). */
export function candidatasDe(pubs: readonly PublicacionLugar[], e: EventoACasar, o: { lugar: string; zona: string; ahora: Date }): PublicacionLugar[] {
  return pubs.filter((p) => casaConEvento(p, e, o)).sort((a, b) => Date.parse(b.fecha!) - Date.parse(a.fecha!));
}
