/**
 * Los artistas que nombra un texto (OL-530, bitácora 564): dado el título (y, si se quiere, la descripción) de un evento y las fichas visibles de
 * artista, las que el texto nombra. Sin API ni modelo (regla OL-529): la misma respuesta para el mismo texto, siempre.
 *
 *   · Se compara sin acentos ni mayúsculas y por palabras completas: «Jaime Galán» está en «Concierto de JAIME GALAN», no en «Jaimes Galanes».
 *   · Solo los nombres que se pueden buscar (`nombreBuscable`): dos palabras o más que no sean de relleno («de», «la», «y»…), o una sola de 6 letras
 *     o más. Así «Luz», «Mar», «La Luz» o «Hutch» no se ligan por aparecer en una frase; y un nombre hecho solo de palabras de cartel («Coro
 *     Infantil», «Orquesta Sinfónica», «Mariachi») tampoco: lo dicen cien carteles que no son de esa ficha.
 *   · Sin dobles: si un nombre contiene a otro («Franco Méndez» y «Franco Méndez Calvillo»), gana el más largo.
 *   · Dos fichas con el mismo nombre (de dos ciudades): la de la ciudad del evento; si no hay una sola ahí, ninguna (no se adivina).
 *   · La cercanía ordena, no limita: primero las de la ciudad del evento y luego las de otra, cada grupo en el orden en que el texto las nombra.
 *
 * Sin importaciones (ni de tipos de otros archivos): el guion `scripts/ops/ligar-artistas-eventos.mjs` lo importa con Node quitando los tipos.
 */

/** Lo mínimo de una ficha para buscarla: su id, su nombre y su ciudad. Quien llama puede pasar más campos y le vuelven tal cual. */
export type FichaNombrable = { id: string; nombre: string; ciudad?: string | null };

/** Palabras de relleno: no cuentan para que un nombre tenga «dos palabras». */
const ENLACES = new Set(["a", "al", "con", "da", "de", "del", "des", "di", "do", "e", "el", "en", "la", "las", "le", "les", "lo", "los", "o", "of", "por", "para", "sin", "su", "sus", "the", "and", "u", "un", "una", "y"]);

/**
 * Palabras de cartel: un nombre hecho solo de ellas (y de relleno) no se busca, ni una de ellas sola. Sin acentos, como quedan al normalizar.
 */
const DE_CARTEL = new Set([
  "academia", "arte", "artes", "baile", "ballet", "banda", "bandas", "blues", "camara", "casa", "centro", "charla", "cine", "ciclo", "clase", "colectiva",
  "colectivo", "compania", "concierto", "conciertos", "conferencia", "coro", "coros", "cuarteto", "cuento", "cuentos", "cultura", "cultural", "cumbia",
  "curso", "danza", "dia", "duo", "ensamble", "escuela", "estatal", "exposicion", "exposiciones", "expo", "feria", "festival", "filarmonica", "foro",
  "funcion", "galeria", "gran", "grupo", "grupos", "homenaje", "infantil", "jazz", "juvenil", "lectura", "literatura", "mariachi", "mercado", "mesa",
  "muestra", "municipal", "museo", "musica", "musical", "nacional", "navidad", "navidena", "navideno", "noche", "obra", "obras", "orquesta", "pastorela",
  "poesia", "popular", "posada", "presentacion", "quinteto", "recital", "recitales", "rock", "rondalla", "salsa", "show", "sinfonica", "sinfonico",
  "son", "tarde", "taller", "talleres", "teatro", "temporada", "tradicional", "tributo", "trio", "trova", "universitaria", "universitario", "vivo",
]);

/** Igual que `normalizarNombre` (lib/lugares) y que `normalizar_nombre` de la base: sin acentos, en minúsculas, solo letras y números. */
export function normalizarTexto(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const palabrasDe = (t: string): string[] => {
  const n = normalizarTexto(t);
  return n ? n.split(" ") : [];
};

/** ¿Se puede buscar este nombre en un texto sin ligar por casualidad? (ver arriba) */
export function nombreBuscable(nombre: string): boolean {
  const propias = palabrasDe(nombre).filter((p) => !ENLACES.has(p));
  if (!propias.length || propias.every((p) => DE_CARTEL.has(p))) return false;
  return propias.length >= 2 || propias[0].length >= 6;
}

type Entrada<T> = { palabras: string[]; clave: string; fichas: T[] };

/** Las fichas listas para buscarlas en muchos textos (la lista de Administración, el guion): por la primera palabra de cada nombre. */
export type IndiceArtistas<T extends FichaNombrable> = { porPrimera: Map<string, Entrada<T>[]> };

export function indiceDeArtistas<T extends FichaNombrable>(fichas: readonly T[]): IndiceArtistas<T> {
  const porClave = new Map<string, Entrada<T>>();
  for (const f of fichas) {
    if (!nombreBuscable(f.nombre)) continue;
    const palabras = palabrasDe(f.nombre);
    const clave = palabras.join(" ");
    const hay = porClave.get(clave);
    if (hay) hay.fichas.push(f);
    else porClave.set(clave, { palabras, clave, fichas: [f] });
  }
  const porPrimera = new Map<string, Entrada<T>[]>();
  for (const e of porClave.values()) {
    const lista = porPrimera.get(e.palabras[0]);
    if (lista) lista.push(e);
    else porPrimera.set(e.palabras[0], [e]);
  }
  return { porPrimera };
}

const esIndice = <T extends FichaNombrable>(x: readonly T[] | IndiceArtistas<T>): x is IndiceArtistas<T> => !Array.isArray(x);

/** `ciudades`: la del evento y sus otros nombres («San Luis Potosí», «Soledad de Graciano Sánchez»). */
export type OpcionesNombrados = { ciudades?: readonly (string | null | undefined)[] | string | null };

/** ¿`corto` está entero, palabra por palabra y seguido, dentro de `largo`? */
function contenido(corto: string[], largo: string[]): boolean {
  if (corto.length >= largo.length) return false;
  for (let i = 0; i + corto.length <= largo.length; i++) if (corto.every((p, j) => largo[i + j] === p)) return true;
  return false;
}

/**
 * Las fichas que nombra `texto`, una por nombre y sin dobles, primero las de la ciudad del evento (ver arriba). `fichas` puede ser la lista o su
 * índice (`indiceDeArtistas`), que conviene cuando se buscan muchos textos con las mismas fichas.
 */
export function artistasEnTexto<T extends FichaNombrable>(texto: string, fichas: readonly T[] | IndiceArtistas<T>, opciones: OpcionesNombrados = {}): T[] {
  const indice = esIndice(fichas) ? fichas : indiceDeArtistas(fichas);
  const palabras = palabrasDe(texto);
  if (!palabras.length) return [];
  // Cada aparición: dónde empieza y acaba en el texto y de qué nombre es.
  const apariciones: { desde: number; hasta: number; entrada: Entrada<T> }[] = [];
  palabras.forEach((p, i) => {
    for (const e of indice.porPrimera.get(p) ?? []) {
      if (i + e.palabras.length <= palabras.length && e.palabras.every((q, j) => palabras[i + j] === q)) apariciones.push({ desde: i, hasta: i + e.palabras.length, entrada: e });
    }
  });
  // Sin dobles: primero los nombres más largos; uno que se monta en otro ya tomado (o que cabe dentro de un nombre ya tomado) se queda fuera.
  apariciones.sort((a, b) => b.hasta - b.desde - (a.hasta - a.desde) || a.desde - b.desde);
  const tomadas: typeof apariciones = [];
  for (const a of apariciones) {
    if (tomadas.some((t) => a.desde < t.hasta && t.desde < a.hasta)) continue;
    if (tomadas.some((t) => t.entrada.clave === a.entrada.clave || contenido(a.entrada.palabras, t.entrada.palabras))) continue;
    tomadas.push(a);
  }
  const ciudades = new Set((typeof opciones.ciudades === "string" ? [opciones.ciudades] : (opciones.ciudades ?? [])).filter((c): c is string => !!c).map(normalizarTexto));
  const deAqui = (f: T) => !!f.ciudad && ciudades.has(normalizarTexto(f.ciudad));
  const elegidas: { ficha: T; desde: number; aqui: boolean }[] = [];
  for (const t of tomadas) {
    const aqui = t.entrada.fichas.filter(deAqui);
    // Homónimos: la única de la ciudad del evento; si no hay ninguna ahí, la única que hay. Si quedan dos, ninguna.
    const ficha = aqui.length === 1 ? aqui[0] : !aqui.length && t.entrada.fichas.length === 1 ? t.entrada.fichas[0] : null;
    if (ficha) elegidas.push({ ficha, desde: t.desde, aqui: deAqui(ficha) });
  }
  elegidas.sort((a, b) => Number(b.aqui) - Number(a.aqui) || a.desde - b.desde);
  return elegidas.map((e) => e.ficha);
}

/** Dónde nombra el evento a una ficha: lo dicen la propuesta de «Quién» («Se nombra en el título») y la lista de Administración. */
export type Donde = "titulo" | "descripcion";

/**
 * Las fichas que nombran el título y la descripción de un evento, una vez cada una y sin las de `fuera` (ids): primero las del título y, en cada
 * texto, primero las de la ciudad del evento. Hasta `tope`.
 */
export function nombradasEnEvento<T extends FichaNombrable>(indice: IndiceArtistas<T>, titulo: string, descripcion: string, ciudad: string | null, tope = 8, fuera: readonly string[] = []): (T & { donde: Donde })[] {
  const vistas = new Set(fuera);
  const salida: (T & { donde: Donde })[] = [];
  for (const [donde, texto] of [["titulo", titulo], ["descripcion", descripcion]] as const) {
    for (const f of artistasEnTexto(texto, indice, { ciudades: ciudad })) {
      if (vistas.has(f.id)) continue;
      vistas.add(f.id);
      salida.push({ ...f, donde });
    }
  }
  return salida.slice(0, tope);
}

/** Lo que suele ir antes del nombre de quien se presenta en un título: «con», «feat.», «presenta», «invitado». */
const ANTES_DEL_NOMBRE = new Set(["con", "feat", "ft", "featuring", "presenta", "presentan", "invitado", "invitada", "invitados", "invitadas"]);
/** Las palabras de relleno que caben dentro de un nombre («Los Ángeles de Charly», «Banda la Chacota»). */
const DENTRO_DEL_NOMBRE = new Set(["de", "del", "la", "las", "los", "el", "y"]);
const MAYUSCULA = /^\p{Lu}/u;

/**
 * El nombre de quien se presenta cuando no tiene ficha (la lista «Eventos sin artista» lo enseña como pista, sin botón): las palabras con
 * mayúscula que siguen a «con», «feat.» o «presenta» en el título («Noche de blues con Ed Barb» → «Ed Barb»). Hasta cinco palabras, sin las de
 * relleno al final; si no es un nombre que se pueda buscar (`nombreBuscable`: «con Luz», «con la Orquesta Sinfónica»), nada. Sin modelo: es una
 * pista, y se equivoca a favor de no decir nada.
 */
export function nombreSinFicha(titulo: string): string | null {
  const palabras = titulo.split(/[\s,;:()[\]«»"“”!?¡¿|·–—/]+/u).filter(Boolean);
  for (let i = 0; i < palabras.length - 1; i++) {
    if (!ANTES_DEL_NOMBRE.has(normalizarTexto(palabras[i]))) continue;
    const nombre: string[] = [];
    for (const p of palabras.slice(i + 1)) {
      const n = normalizarTexto(p);
      if (DENTRO_DEL_NOMBRE.has(n) && nombre.length) nombre.push(p);
      else if (MAYUSCULA.test(p) && (!ENLACES.has(n) || DENTRO_DEL_NOMBRE.has(n))) nombre.push(p);
      else break;
      if (nombre.length >= 5) break;
    }
    while (nombre.length && DENTRO_DEL_NOMBRE.has(normalizarTexto(nombre[nombre.length - 1]))) nombre.pop();
    const texto = nombre.join(" ").replace(/\.+$/, "");
    if (texto && nombreBuscable(texto)) return texto;
  }
  return null;
}
