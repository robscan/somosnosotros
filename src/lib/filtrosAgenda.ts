import { CUANTOS, eventosNuevos, exposicionesEnAgenda, filtrarAgenda, listarAgenda, ponerQue, queDeFiltros, type DatosAgenda, type EventoAgenda, type FiltrosAgenda } from "./agenda";
import { entraEnQue, QUES, sinPuntoEnCalendario } from "./agendaPorClase";
import { diasActivosCalendario, type DiasActivos } from "./calendario";
import { atajosCuando, mismoCuando } from "./cuando";
import { queAcortan, type Opcion } from "./filtros";

/**
 * Los filtros de Inicio y de Agenda (OL-550; prototipo firmado, bitácora 583). Una sola cuenta: el número de cada opción, el de los resultados y lo
 * que la lista enseña salen de `resultadoDe`, así que nunca se contradicen.
 */
export type Resultado = { eventos: EventoAgenda[]; expos: EventoAgenda[] };

/** Lo que hay con esos filtros: lo que tiene día y, aparte, las exposiciones. En la pestaña Nuevos (`nuevosDesde`) van juntas, por cuándo se publicaron. */
export function resultadoDe(agenda: DatosAgenda, f: FiltrosAgenda, ahora: Date, nuevosDesde?: number): Resultado {
  return { eventos: listarAgenda(agenda, f, nuevosDesde, ahora), expos: nuevosDesde === undefined ? exposicionesEnAgenda(agenda, f) : [] };
}
export const cuantosHay = ({ eventos, expos }: Resultado): number => eventos.length + expos.length;

export type OpcionesAgenda = Record<"cuando" | "que" | "cuanto" | "siguiendo", Opcion<FiltrosAgenda>[]>;

/**
 * Lo que ofrecen las hojas de Cuándo y Filtros, con cuántos resultados da cada opción junto a lo demás que haya puesto; sin número mientras la agenda
 * no llega. Las de Cuánto se suman, y cada una cuenta lo suyo: «Gratis 20» son las gratis, haya o no otra puesta.
 */
export function opcionesDe(agenda: DatosAgenda | null, f: FiltrosAgenda, hoy: string, conSesion: boolean, ahora: Date, nuevosDesde?: number): OpcionesAgenda {
  const n = (x: FiltrosAgenda) => (agenda ? cuantosHay(resultadoDe(agenda, x, ahora, nuevosDesde)) : null);
  const que = queDeFiltros(f);
  const atajos = atajosCuando(hoy);
  return {
    // El domingo, «Fin de semana» es lo mismo que «Hoy»: sale una vez.
    cuando: atajos
      .filter((a, i) => atajos.findIndex((b) => mismoCuando(a.cuando, b.cuando)) === i)
      .map(({ etiqueta, cuando }) => {
        const con = { ...f, cuando };
        const puesta = mismoCuando(cuando, f.cuando);
        return { clave: etiqueta, etiqueta, puesta, alTocar: puesta ? { ...f, cuando: null } : con, n: n(con) };
      }),
    que: QUES.filter((q) => q.clave !== "todo").map(({ clave, etiqueta }) => {
      const con = ponerQue(f, clave);
      const puesta = que === clave;
      return { clave, etiqueta, puesta, alTocar: puesta ? ponerQue(f, "todo") : con, n: n(con) };
    }),
    cuanto: CUANTOS.map(({ clave, etiqueta }) => {
      const puesta = f.cuanto.includes(clave);
      return { clave, etiqueta, puesta, alTocar: { ...f, cuanto: puesta ? f.cuanto.filter((c) => c !== clave) : [...f.cuanto, clave] }, n: n({ ...f, cuanto: [clave] }) };
    }),
    siguiendo: conSesion ? [{ clave: "siguiendo", etiqueta: "Solo lo que sigo", puesta: f.siguiendo, alTocar: { ...f, siguiendo: !f.siguiendo }, n: n({ ...f, siguiendo: true }) }] : [],
  };
}

/** Las opciones blancas de la fila mientras se filtra: lo que todavía acorta la lista, de cada cosa que no se haya elegido. */
export function porElegir(o: OpcionesAgenda, f: FiltrosAgenda, total: number): Opcion<FiltrosAgenda>[] {
  const siguientes = [
    ...(f.cuando ? [] : o.cuando.filter((x) => x.clave === "Hoy" || x.clave === "Fin de semana")),
    ...(f.cuanto.length ? [] : o.cuanto.filter((x) => x.clave === "gratis")),
    ...(queDeFiltros(f) === "todo" ? o.que : []),
    ...o.siguiendo,
  ];
  return queAcortan(siguientes, total);
}

/** Los días con algo según lo demás que haya puesto: los puntos del calendario. Una exposición o el marco de un festival no son una fecha (OL-322). */
export function diasConAlgo(agenda: DatosAgenda, f: FiltrosAgenda, nuevosDesde?: number): DiasActivos {
  const eventos = (nuevosDesde === undefined ? agenda.eventos : eventosNuevos(agenda.eventos, nuevosDesde)).filter((e) => !sinPuntoEnCalendario(e) && entraEnQue(e, queDeFiltros(f)));
  return diasActivosCalendario(filtrarAgenda(eventos, { siguiendo: f.siguiendo, seguidos: agenda.seguidos, eventosSeguidos: agenda.eventosSeguidos, cuando: null, cuanto: f.cuanto }));
}

/** Lo que quitar un filtro no arregla: «Solo lo que sigo» de quien todavía no sigue nada. */
export const notaSinSeguir = (agenda: DatosAgenda, f: FiltrosAgenda): string | null =>
  f.siguiendo && !agenda.seguidos?.length && !agenda.eventosSeguidos.length ? "Todavía no sigues lugares ni artistas. En su ficha, toca Seguir y sus eventos aparecerán aquí." : null;
