/**
 * La pregunta al pie de «Tu fin de semana» (OL-548; prototipo firmado de la bitácora 583): «¿Te los mando los jueves a las 7 pm?» sale una sola vez. A
 * quien ya eligió «Mi fin de semana» no le llega (`cargarFindeDeInicio`); aquí el teléfono recuerda a qué cuenta y en qué fin de semana se le enseñó:
 * sigue ahí hasta el domingo y, si no contesta, no vuelve. Sin almacenamiento no sale: si no se puede recordar, no se insiste.
 */
export const LLAVE_PREGUNTA = "somosnosotros:pregunta-jueves";

/** `semana`, el viernes en que se le enseñó; null si ya contestó. */
type Marca = { cuenta: string; semana: string | null };
type Almacen = Pick<Storage, "getItem" | "setItem">;

function almacenLocal(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // almacenamiento bloqueado
  }
}

/** Lo guardado; con algo ilegible, como si no hubiera nada. */
function leer(almacen: Almacen): Marca | null {
  try {
    const x = JSON.parse(almacen.getItem(LLAVE_PREGUNTA) ?? "null") as Partial<Marca> | null;
    return typeof x?.cuenta === "string" ? { cuenta: x.cuenta, semana: x.semana ?? null } : null;
  } catch {
    return null;
  }
}

function anotar(marca: Marca, almacen: Almacen | null): boolean {
  try {
    almacen?.setItem(LLAVE_PREGUNTA, JSON.stringify(marca));
    return !!almacen;
  } catch {
    return false; // lleno o bloqueado
  }
}

/** ¿Sale para esta cuenta este fin de semana? La primera vez queda anotada. */
export function tocaPreguntar(cuenta: string, semana: string, almacen: Almacen | null = almacenLocal()): boolean {
  const marca = almacen && leer(almacen);
  return marca?.cuenta === cuenta ? marca.semana === semana : anotar({ cuenta, semana }, almacen);
}

/*
 * Si está a la vista en esta página, como un almacén externo (`useSyncExternalStore`, el patrón de `lib/visitasInicio`): lo decide el teléfono al
 * montarse el bloque. En el servidor y al hidratar no se ve.
 */
let aLaVista = false;
const escuchas = new Set<() => void>();

function fijar(si: boolean) {
  if (si === aLaVista) return;
  aLaVista = si;
  for (const escucha of escuchas) escucha();
}

export function suscribirsePregunta(escucha: () => void): () => void {
  escuchas.add(escucha);
  return () => escuchas.delete(escucha);
}

export const preguntaALaVista = (): boolean => aLaVista;

/** Se montó el bloque; `puede`, si a esta persona le pueden llegar avisos. */
export const abrirPregunta = (cuenta: string, semana: string, puede: boolean): void => fijar(puede && tocaPreguntar(cuenta, semana));

/** Contestó, sí o no: no vuelve a salir. */
export function contestarPregunta(cuenta: string, almacen: Almacen | null = almacenLocal()): void {
  anotar({ cuenta, semana: null }, almacen);
  fijar(false);
}

/** «Deshacer»: otra vez a la vista. */
export function reponerPregunta(cuenta: string, semana: string, almacen: Almacen | null = almacenLocal()): void {
  anotar({ cuenta, semana }, almacen);
  fijar(true);
}
