import { etiquetaDisciplina } from "./artistas";
import { queAcortan, type Opcion, type Puesto } from "./filtros";

/**
 * Los filtros de Artistas (OL-550): qué hacen (la disciplina) y, dentro de una, qué en concreto (un género, una técnica). El servidor filtra y trae
 * contados la ciudad, sus disciplinas y los detalles de la elegida: de ahí salen cuántos da cada opción y qué aparece al quitar una.
 */
export type EleccionArtistas = { hace: string | null; que: string | null };
export const SIN_ELECCION_ARTISTAS: EleccionArtistas = { hace: null, que: null };

type Contada = { valor: string; etiqueta: string; n: number };
/** `detalles` son los de la disciplina elegida. */
export type ArtistasContados = { totalCiudad: number; disciplinas: readonly Contada[]; detalles: readonly Contada[] };

/** Lo puesto; quitar la disciplina se lleva su detalle, que sin ella no dice nada. Un detalle que ya no tiene nadie (de un enlace viejo) se dice como venga. */
export function puestosDeArtistas({ hace, que }: EleccionArtistas, detalles: readonly Contada[]): Puesto<EleccionArtistas>[] {
  if (!hace) return [];
  const disciplina = { clave: "hace", etiqueta: etiquetaDisciplina(hace), sin: SIN_ELECCION_ARTISTAS };
  if (!que) return [disciplina];
  const etiqueta = detalles.find((d) => d.valor === que)?.etiqueta ?? que.charAt(0).toUpperCase() + que.slice(1);
  return [disciplina, { clave: "que", etiqueta, sin: { hace, que: null } }];
}

export type OpcionesArtistas = Record<"hace" | "que", Opcion<EleccionArtistas>[]>;

/** Lo que ofrece la hoja Filtros: las disciplinas de la ciudad y, con una puesta, sus detalles. */
export function opcionesDeArtistas(e: EleccionArtistas, { disciplinas, detalles }: ArtistasContados): OpcionesArtistas {
  const { hace } = e;
  return {
    hace: disciplinas.map(({ valor, etiqueta, n }) => {
      const puesta = hace === valor;
      return { clave: valor, etiqueta, puesta, alTocar: puesta ? SIN_ELECCION_ARTISTAS : { hace: valor, que: null }, n };
    }),
    que: hace
      ? detalles.map(({ valor, etiqueta, n }) => {
          const puesta = e.que === valor;
          return { clave: valor, etiqueta, puesta, alTocar: { hace, que: puesta ? null : valor }, n };
        })
      : [],
  };
}

/** Las opciones blancas de la fila: con una disciplina puesta, los detalles que la acortan. */
export const porElegirArtistas = (o: OpcionesArtistas, e: EleccionArtistas, total: number): Opcion<EleccionArtistas>[] => (e.que ? [] : queAcortan(o.que, total));

/** Cuántos artistas hay con esa elección (sin lista que mostrar, cuánto aparece al quitar algo). */
export function cuantosArtistas(e: EleccionArtistas, { totalCiudad, disciplinas, detalles }: ArtistasContados): number {
  if (e.que) return detalles.find((d) => d.valor === e.que)?.n ?? 0;
  return e.hace ? (disciplinas.find((d) => d.valor === e.hace)?.n ?? 0) : totalCiudad;
}
