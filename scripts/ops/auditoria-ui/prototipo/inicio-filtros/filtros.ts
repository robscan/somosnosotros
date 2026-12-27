import { CUANTOS, exposicionesEnAgenda, filtrarAgenda, listarAgenda, ponerQue, queDeFiltros, type EventoAgenda, type FiltrosAgenda } from "@/lib/agenda";
import { entraEnQue, QUES, sinPuntoEnCalendario } from "@/lib/agendaPorClase";
import { diasActivosCalendario } from "@/lib/calendario";
import type { Agenda } from "@/lib/cargarAgenda";
import { atajosCuando, etiquetaCuando, mismoCuando } from "@/lib/cuando";

/**
 * Los filtros de la propuesta (OL-550). Una sola cuenta para todo: el número de cada opción, el de la línea de resultados y lo que la lista
 * enseña salen de `resultadoDe`, así que nunca se contradicen.
 */
export type Datos = Pick<Agenda, "eventos" | "seguidos" | "eventosSeguidos">;
export type Resultado = { eventos: EventoAgenda[]; expos: EventoAgenda[] };

export function resultadoDe(datos: Datos, f: FiltrosAgenda, ahora: Date): Resultado {
  const que = queDeFiltros(f);
  return { eventos: que === "exposiciones" ? [] : listarAgenda(datos, f, undefined, ahora), expos: que === "todo" || que === "exposiciones" ? exposicionesEnAgenda(datos, f) : [] };
}
export const cuantos = ({ eventos, expos }: Resultado): number => eventos.length + expos.length;

/** «22 resultados»: la misma palabra y el mismo número en la opción, la línea y los botones. */
export const textoDe = (r: Resultado): string => `${cuantos(r)} ${cuantos(r) === 1 ? "resultado" : "resultados"}`;

/** Algo puesto: su nombre y cómo quedan los filtros sin eso. */
export type Puesto = { clave: string; etiqueta: string; sin: FiltrosAgenda };
export function puestos(f: FiltrosAgenda, hoy: string, zona: string): Puesto[] {
  const que = queDeFiltros(f);
  return [
    ...(f.cuando ? [{ clave: "cuando", etiqueta: etiquetaCuando(f.cuando, hoy, zona), sin: { ...f, cuando: null } }] : []),
    ...QUES.filter((q) => q.clave === que && que !== "todo").map((q) => ({ clave: q.clave, etiqueta: q.etiqueta, sin: ponerQue(f, "todo") })),
    ...CUANTOS.filter((c) => f.cuanto.includes(c.clave)).map((c) => ({ clave: c.clave, etiqueta: c.etiqueta, sin: { ...f, cuanto: f.cuanto.filter((x) => x !== c.clave) } })),
    ...(f.siguiendo ? [{ clave: "siguiendo", etiqueta: "Solo lo que sigo", sin: { ...f, siguiendo: false } }] : []),
  ];
}

/** Una opción de las hojas o de la fila: cuántos da y cómo quedan los filtros al tocarla (puesta, tocarla la quita). */
export type Opcion = { clave: string; etiqueta: string; puesta: boolean; alTocar: FiltrosAgenda; n: number };
export type Opciones = Record<"cuando" | "que" | "cuanto" | "siguiendo", Opcion[]>;
export function opcionesDe(datos: Datos, f: FiltrosAgenda, hoy: string, conSesion: boolean, ahora: Date): Opciones {
  const que = queDeFiltros(f);
  const n = (x: FiltrosAgenda) => cuantos(resultadoDe(datos, x, ahora));
  const atajos = atajosCuando(hoy);
  return {
    // El domingo, «Fin de semana» es lo mismo que «Hoy»: sale una vez.
    cuando: atajos.filter((a, i) => atajos.findIndex((b) => mismoCuando(a.cuando, b.cuando)) === i).map(({ etiqueta, cuando }) => {
      const con = { ...f, cuando };
      const puesta = mismoCuando(cuando, f.cuando);
      return { clave: etiqueta, etiqueta, puesta, alTocar: puesta ? { ...f, cuando: null } : con, n: n(con) };
    }),
    que: QUES.filter((q) => q.clave !== "todo").map(({ clave, etiqueta }) => {
      const con = ponerQue(f, clave);
      return { clave, etiqueta, puesta: que === clave, alTocar: que === clave ? ponerQue(f, "todo") : con, n: n(con) };
    }),
    cuanto: CUANTOS.map(({ clave, etiqueta }) => {
      const puesta = f.cuanto.includes(clave);
      return { clave, etiqueta, puesta, alTocar: { ...f, cuanto: puesta ? f.cuanto.filter((c) => c !== clave) : [...f.cuanto, clave] }, n: n({ ...f, cuanto: [clave] }) };
    }),
    siguiendo: conSesion ? [{ clave: "siguiendo", etiqueta: "Solo lo que sigo", puesta: f.siguiendo, alTocar: { ...f, siguiendo: !f.siguiendo }, n: n({ ...f, siguiendo: true }) }] : [],
  };
}

/** Los atajos de la fila mientras se filtra: lo que todavía acorta la lista, de cada cosa que no se haya elegido. */
export function atajosDe(o: Opciones, f: FiltrosAgenda, total: number): Opcion[] {
  const acortan = (lista: Opcion[]) => lista.filter((x) => x.n > 0 && x.n < total);
  return [
    ...(f.cuando ? [] : acortan(o.cuando.filter((x) => x.clave === "Hoy" || x.clave === "Fin de semana"))),
    ...(f.cuanto.length ? [] : acortan(o.cuanto.filter((x) => x.clave === "gratis"))),
    ...(queDeFiltros(f) === "todo" ? acortan(o.que) : []),
    ...(f.siguiendo ? [] : acortan(o.siguiendo)),
  ];
}

/** Los días con algo, según lo demás que haya puesto: los puntos del calendario. */
export function diasCon(datos: Datos, f: FiltrosAgenda) {
  const eventos = datos.eventos.filter((e) => !sinPuntoEnCalendario(e) && entraEnQue(e, queDeFiltros(f)));
  return diasActivosCalendario(filtrarAgenda(eventos, { siguiendo: f.siguiendo, seguidos: datos.seguidos, eventosSeguidos: datos.eventosSeguidos, cuando: null, cuanto: f.cuanto }));
}
