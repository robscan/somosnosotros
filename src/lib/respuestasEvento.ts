import { visitaDeEvento } from "./claseEvento";
import { recortar } from "./deslizar";
import { diaLocal } from "./fechas";

/**
 * «Ya fui» y «No me interesa» (OL-543; prototipo firmado «Inicio que responde», bitácora 554, y Y1, bitácora 408): lo que una persona contesta a un
 * evento para que salga de su Inicio. Founder, 2026-12-07: «las galerías activas […] siempre aparecen ahí, aunque no tenga interés o aunque ya las
 * haya visitado. No puedo declarar que ya las visité o quitarlas de ahí. […] Me parece que nada cambia.»
 *
 * Dónde se guarda: con cuenta, en la base (`respuestas_evento`, privada: cada quien solo lo suyo); sin cuenta, en el teléfono (`localStorage`,
 * nunca sale de ahí). Aquí lo que se prueba sin base ni navegador: a qué se le puede decir «Ya fui», lo guardado en el teléfono, y los textos del
 * aviso y del pie. Lo que el servidor de una página vieja todavía no sabe se corrige con `lib/decisionesVisita` (como «Voy» y «Seguir»).
 */
export type RespuestaEvento = "fui" | "no_me_interesa";
/** Lo contestado, por id de evento. */
export type Respuestas = Readonly<Record<string, RespuestaEvento>>;

export const esRespuesta = (x: unknown): x is RespuestaEvento => x === "fui" || x === "no_me_interesa";

// ---------- a qué se le puede decir «Ya fui» ----------

/**
 * ¿La ficha ofrece «Ya fui»? Una exposición que ya abrió (hoy es su primer día de visita o después) y un taller que ya empezó (founder,
 * 2026-10-12: «“Ya fui” es solo para galerías»; 2026-12-22: «a una exposición o taller»). A lo que todavía no abre o no empieza no se puede haber
 * ido; lo que tiene un solo día (un concierto) o varios actos (un festival) no lo lleva.
 */
export function puedeDecirYaFui(e: { clase?: string | null; inicio: string; fin: string | null; zona: string }, ahora: Date): boolean {
  if (e.clase === "exposicion") return visitaDeEvento(e.inicio, e.fin, e.zona).desde <= diaLocal(ahora, e.zona);
  if (e.clase === "taller") return Date.parse(e.inicio) <= ahora.getTime();
  return false;
}

// ---------- los textos ----------

/** El aviso tras contestar (con «Deshacer»), como en el prototipo: «Ya fuiste a «…»», «Quitaste «…» de tu Inicio». */
export function textoRespuesta(respuesta: RespuestaEvento, titulo: string): string {
  return respuesta === "fui" ? `Ya fuiste a «${recortar(titulo)}»` : `Quitaste «${recortar(titulo, 30)}» de tu Inicio`;
}

/** El aviso tras deshacer desde la lista de lo contestado. */
export const textoVuelve = (titulo: string): string => `«${recortar(titulo, 30)}» vuelve a tu Inicio`;

/** Cuántas de cada respuesta hay en una lista de lo contestado. */
export function contarRespuestas(lista: readonly { respuesta: RespuestaEvento }[]): { fui: number; quitadas: number } {
  const fui = lista.filter((x) => x.respuesta === "fui").length;
  return { fui, quitadas: lista.length - fui };
}

/** El pie bajo «Exposiciones»: «Ya fuiste a 1 · quitaste 2», «Ya fuiste a 1», «Quitaste 2»; null sin nada contestado. */
export function pieDeRespuestas(fui: number, quitadas: number): string | null {
  const partes = [fui > 0 ? `Ya fuiste a ${fui}` : "", quitadas > 0 ? `quitaste ${quitadas}` : ""].filter(Boolean);
  if (!partes.length) return null;
  const texto = partes.join(" · ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Lo que dice cada renglón de la lista de lo contestado. */
export const etiquetaRespuesta = (respuesta: RespuestaEvento): string => (respuesta === "fui" ? "Ya fuiste" : "No te interesa");

// ---------- el teléfono (sin cuenta) ----------

export type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const CLAVE = "somosnosotros:respuestas-evento";
/** Tope de lo que guarda el teléfono: al pasarlo se van las más viejas (ya cerraron hace mucho). */
export const TOPE_EN_TELEFONO = 300;

type Guardada = { r: RespuestaEvento; t: number };

function almacenDelNavegador(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // modo privado o almacenamiento bloqueado: sin memoria, sin romper nada
  }
}

/** Lo guardado, sin fiarse de su forma: lo que no se entiende, no cuenta. */
function entender(crudo: string | null): Record<string, Guardada> {
  if (!crudo) return {};
  try {
    const d = JSON.parse(crudo) as unknown;
    if (!d || typeof d !== "object" || Array.isArray(d)) return {};
    const limpio: Record<string, Guardada> = {};
    for (const [id, x] of Object.entries(d as Record<string, Partial<Guardada> | null>)) {
      if (x && esRespuesta(x.r)) limpio[id] = { r: x.r, t: typeof x.t === "number" ? x.t : 0 };
    }
    return limpio;
  } catch {
    return {};
  }
}

/** El texto crudo de lo guardado, para el `getSnapshot` de `useSyncExternalStore`; en el servidor, o sin almacén, "". */
export function crudoRespuestasTelefono(almacen: Almacen | null = almacenDelNavegador()): string {
  if (!almacen) return "";
  try {
    return almacen.getItem(CLAVE) ?? "";
  } catch {
    return "";
  }
}

/** Lo contestado que dice ese texto crudo (lo que devuelve `crudoRespuestasTelefono`). */
export function respuestasDeCrudo(crudo: string): Respuestas {
  return Object.fromEntries(Object.entries(entender(crudo)).map(([id, x]) => [id, x.r]));
}

/** Lo contestado en este teléfono. */
export const respuestasDelTelefono = (almacen: Almacen | null = almacenDelNavegador()): Respuestas => respuestasDeCrudo(crudoRespuestasTelefono(almacen));

/** Guarda (o quita, con `null`) una respuesta en el teléfono. Devuelve si quedó guardada: sin almacén o lleno, no. */
export function guardarRespuestaEnTelefono(eventoId: string, respuesta: RespuestaEvento | null, almacen: Almacen | null = almacenDelNavegador(), ahora: number = Date.now()): boolean {
  if (!almacen || !eventoId) return false;
  const datos = entender(crudoRespuestasTelefono(almacen));
  if (respuesta) datos[eventoId] = { r: respuesta, t: ahora };
  else delete datos[eventoId];
  const entradas = Object.entries(datos).toSorted((a, b) => b[1].t - a[1].t).slice(0, TOPE_EN_TELEFONO);
  try {
    if (entradas.length) almacen.setItem(CLAVE, JSON.stringify(Object.fromEntries(entradas)));
    else almacen.removeItem(CLAVE);
  } catch {
    return false;
  }
  escuchas.forEach((f) => f());
  return true;
}

type Escucha = () => void;
const escuchas = new Set<Escucha>();

/** Para leer con `useSyncExternalStore`: quien contesta en la ficha y quien pinta Inicio se enteran de cada cambio, también el de otra pestaña. */
export function suscribirseRespuestasTelefono(escucha: Escucha): () => void {
  escuchas.add(escucha);
  const deOtraPestana = (e: StorageEvent) => {
    if (e.key === CLAVE || e.key === null) escucha();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", deOtraPestana);
  return () => {
    escuchas.delete(escucha);
    if (typeof window !== "undefined") window.removeEventListener("storage", deOtraPestana);
  };
}
