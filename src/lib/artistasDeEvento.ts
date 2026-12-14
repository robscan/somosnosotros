import { artistasEnTexto, indiceDeArtistas as indiceNombrables, nombreSinFicha, normalizarTexto, type IndiceArtistas as IndiceNombrables } from "./artistasEnTexto";
import { cruzarNombre, disciplinaDeEvento, fichaDelTitulo, indiceDeArtistas as indiceCruce, type ComoCruce, type FichaArtista, type IndiceArtistas as IndiceCruce } from "./cruceArtistas";
import { normalizarNombre } from "./lugares";

/**
 * OL-533 · El paso de artistas de toda carga de eventos, sin API (regla OL-529). Founder, 12 de diciembre de 2026: «Llamado de atención acerca
 * de eventos: Siempre se revisan artistas y se crean sus fichas.» Lo usan el cargador de propuestas desde JSON (`scripts/instituciones/proponer.ts`)
 * y la rutina de agendas (`src/lib/rutinas/agendas.ts`): con el mismo texto, la misma respuesta.
 *
 * Junta las dos piezas que ya había, sin cambiarlas:
 *   · el detector de OL-530 (`artistasEnTexto`): las fichas visibles que nombran el título o la descripción, por palabras enteras y sin homónimos
 *     dudosos; primero las de la ciudad del evento;
 *   · el cruce por nombre de OL-440 (`cruzarNombre`, `fichaDelTitulo`): un nombre escrito («Orquesta Sinfónica de San Luis», «Xiadani Robles
 *     Ugalde») contra las fichas de la ciudad, por niveles (igual, parte de un alias, apellidos de más, el mismo grupo, integrante); y la ficha que
 *     un tramo del título nombra, de la misma disciplina que el evento.
 * Y, para lo que no tiene ficha, la pista de OL-530 (`nombreSinFicha`): el nombre con mayúsculas que sigue a «con», «feat.» o «presenta».
 */

export type FichaParaLigar = FichaArtista & { ciudad?: string | null };

/** Las fichas listas para muchos eventos de una ciudad: el índice del detector (todas las visibles) y el del cruce (las de la ciudad). */
export type FichasParaLigar = {
  ciudades: string[];
  todas: IndiceNombrables<FichaParaLigar>;
  deLaCiudad: IndiceCruce;
  porId: ReadonlyMap<string, FichaParaLigar>;
};

/** `ciudad` y `alias`: la ciudad de la carga y sus otros nombres. Una ficha sin ciudad cuenta como de la ciudad (las pruebas, una lista corta). */
export function fichasParaLigar(fichas: readonly FichaParaLigar[], ciudad: string, alias: readonly string[] = []): FichasParaLigar {
  const visibles = fichas.filter((f) => f.visible !== false);
  const ciudades = [ciudad, ...alias];
  const claves = new Set(ciudades.map(normalizarNombre));
  const deAqui = visibles.filter((f) => !f.ciudad || claves.has(normalizarNombre(f.ciudad)));
  return {
    ciudades,
    // El detector compara la ciudad de la ficha con la del evento: una sin ciudad, la de la carga.
    todas: indiceNombrables(visibles.map((f) => (f.ciudad ? f : { ...f, ciudad }))),
    deLaCiudad: indiceCruce(deAqui, ciudad),
    porId: new Map(visibles.map((f) => [f.id, f])),
  };
}

/** Cómo se supo: `nombrado`, el detector de OL-530 (título o descripción); los demás, los niveles del cruce de OL-440. */
export type ComoLiga = ComoCruce | "nombrado" | "pista";
export type Ligada = { id: string; nombre: string; como: ComoLiga; donde?: "titulo" | "descripcion" };

export type NombreCruzado = { nombre: string; ficha: FichaParaLigar; como: ComoCruce } | { nombre: string; ficha: null; ambiguas: FichaParaLigar[] } | { nombre: string; ficha: null; ambiguas: null };

/** Un nombre escrito (en `artistas` de un evento) contra las fichas de la ciudad, por el cruce de OL-440. Varias personas, una por una. */
export function cruzarEscrito(nombre: string, f: FichasParaLigar): NombreCruzado[] {
  return cruzarNombre(nombre, f.deLaCiudad).map((u) =>
    u.ficha ? { nombre: u.nombre, ficha: u.ficha as FichaParaLigar, como: u.como } : { nombre: u.nombre, ficha: null, ambiguas: (u.ambiguas as FichaParaLigar[] | null) ?? null },
  );
}

/**
 * ¿El texto nombra a la ficha solo como homenaje («Tributo a Creedence Clearwater Revival con The Fortunate Sons», «Concierto Homenaje Soda
 * Stereo», «Homenaje a José Alfredo Jiménez»)? Entonces no se presenta: quien toca es otro. Mira las tres palabras de antes de cada aparición.
 */
export function esHomenaje(texto: string, nombre: string): boolean {
  const t = ` ${normalizarTexto(texto)} `;
  const n = ` ${normalizarTexto(nombre)} `;
  if (n.trim() === "") return false;
  let i = t.indexOf(n);
  if (i < 0) return false;
  for (; i >= 0; i = t.indexOf(n, i + 1)) {
    const antes = t.slice(0, i).trim().split(" ").slice(-3).join(" ");
    if (!/\b(tributo|tributos|homenaje|homenajes|tribute)( (a|al|de|del|to))?( (los|las|la|el|the))?$/.test(antes)) return false;
  }
  return true;
}

/**
 * Las fichas que el evento nombra sin que nadie las escriba (sin API): las del detector de OL-530 en el título y en la descripción, la del tramo
 * del título de OL-440 y la de la pista «con …» del título cruzada. Una vez cada una, sin las de `fuera` (ids ya ligados), en ese orden, y sin
 * las que el texto solo nombra como homenaje (`esHomenaje`).
 */
export function ligadasPorTexto(e: { titulo: string; descripcion?: string | null }, f: FichasParaLigar, fuera: readonly string[] = []): Ligada[] {
  const vistas = new Set(fuera);
  const salida: Ligada[] = [];
  const sumar = (ficha: FichaParaLigar | null | undefined, como: ComoLiga, donde?: Ligada["donde"]) => {
    if (!ficha || ficha.visible === false || vistas.has(ficha.id)) return;
    // Un homenaje nombra a quien no se presenta (las fichas de tributo, «The Fortunate Sons», sí).
    if (esHomenaje(donde === "descripcion" ? (e.descripcion ?? "") : e.titulo, ficha.nombre)) return;
    vistas.add(ficha.id);
    salida.push({ id: ficha.id, nombre: ficha.nombre, como, ...(donde ? { donde } : {}) });
  };
  for (const [donde, texto] of [["titulo", e.titulo], ["descripcion", e.descripcion ?? ""]] as const)
    for (const ficha of artistasEnTexto(texto, f.todas, { ciudades: f.ciudades })) sumar(ficha, "nombrado", donde);
  sumar(fichaDelTitulo(e.titulo, disciplinaDeEvento(e.titulo, e.descripcion), f.deLaCiudad) as FichaParaLigar | null, "titulo");
  const pista = nombreSinFicha(e.titulo);
  if (pista) for (const u of cruzarEscrito(pista, f)) if (u.ficha) sumar(u.ficha, "pista");
  return salida;
}

/** El nombre de quien se presenta según el título cuando no tiene ficha («Noche de blues con Ed Barb» → «Ed Barb»), o null. */
export function pistaSinFicha(titulo: string, f: FichasParaLigar): string | null {
  const pista = nombreSinFicha(titulo);
  if (!pista) return null;
  return cruzarEscrito(pista, f).some((u) => u.ficha || u.ambiguas) ? null : pista;
}
