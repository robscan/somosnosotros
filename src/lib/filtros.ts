/**
 * Un filtro se pone con un toque y se quita con un toque, igual en todas las pantallas (OL-550; prototipo firmado, bitácora 583). Lo común a Inicio,
 * Agenda, Lugares, Artistas y las listas de Administración, sin DOM: cada una dice qué hay puesto, qué se puede poner y cuántos resultados da, y las
 * piezas compartidas lo pintan (`ui/Cabecera`, `ui/HojaFiltros`, `Resultados`). `F` es cómo guarda cada una sus filtros.
 */

/** Algo puesto: lo que dice su chip y cómo queda lo demás al quitarlo. */
export type Puesto<F> = { clave: string; etiqueta: string; sin: F };

/** Una opción para tocar: cómo quedan los filtros (puesta, tocarla la quita) y cuántos resultados da; null si todavía no se sabe. */
export type Opcion<F> = { clave: string; etiqueta: string; puesta: boolean; alTocar: F; n: number | null };

/** Los filtros de una pantalla, como se los pasa a sus piezas: los de ahora, cómo quedan sin nada, lo puesto y cómo cambiarlos. Si la lista la filtra el
 *  servidor, lo recién tocado ya está puesto y su lista viene en camino (`cambiando`); lo que se ve sigue siendo de lo de antes (`deLaLista`). */
export type Filtros<F> = { valor: F; vacio: F; puestos: readonly Puesto<F>[]; onCambiar: (f: F) => void; cambiando?: boolean; deLaLista?: readonly Puesto<F>[] };

/** Las opciones de una misma cosa («Qué», «Cuánto») en una hoja. */
export type Bloque<F> = { rotulo: string; opciones: readonly Opcion<F>[] };

/** Las que todavía acortan una lista de `total`: ni las puestas, ni las que no dan nada, ni las que la dejarían igual. */
export const queAcortan = <F>(opciones: readonly Opcion<F>[], total: number): Opcion<F>[] => opciones.filter((o) => !o.puesta && o.n !== null && o.n > 0 && o.n < total);

/** Con la lista vacía: qué se puede quitar y cuánto aparece al quitarlo, lo que más da primero. */
export const salidasDe = <F>(puestos: readonly Puesto<F>[], contar: (f: F) => number): (Puesto<F> & { n: number })[] =>
  puestos
    .map((p) => ({ ...p, n: contar(p.sin) }))
    .filter((p) => p.n > 0)
    .toSorted((a, b) => b.n - a.n);

/** Cómo se llama una cosa de una lista, y cómo varias. */
export type Nombres = readonly [una: string, varias: string];
export const RESULTADOS: Nombres = ["resultado", "resultados"];
/** «1 resultado», «22 resultados»; con sus nombres, «12 lugares». */
export const contarCon = (n: number, nombres: Nombres = RESULTADOS): string => `${n.toLocaleString("es-MX")} ${nombres[n === 1 ? 0 : 1]}`;
