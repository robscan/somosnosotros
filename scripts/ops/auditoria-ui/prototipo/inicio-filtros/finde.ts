import type { EventoAgenda } from "@/lib/agenda";
import type { Agenda } from "@/lib/cargarAgenda";
import type { Cuando } from "@/lib/cuando";
import { elegirFinDeSemana, renglonDelPlan, type PlanDeAviso } from "@/lib/finDeSemana";
import type { Respuestas } from "@/lib/respuestasEvento";

/**
 * «Tu fin de semana» dentro de Inicio (OL-548): los tres del aviso, con lo que cambia después. Los tres no se vuelven a elegir. Lo que la persona
 * contesta («Ya fui», «No me interesa») deja su sitio al siguiente mejor; lo que ya terminó se va y no trae a nadie.
 */
export type PlanVivo = { plan: PlanDeAviso; evento: EventoAgenda };

type Eleccion = { agenda: Agenda; semana: Cuando; motivos: Record<string, string>; ahora: Date };

const familia = (e: EventoAgenda) => [e.id, e.evento_padre_id, e.inaugura_id].filter((x): x is string => !!x);

/** Dos exposiciones de mentira que siempre pierden: `elegirFinDeSemana` da tres o nada, y aquí hacen falta también los últimos dos. */
function relleno(ahora: Date): EventoAgenda[] {
  const inicio = new Date(ahora.getTime() - 86400000).toISOString();
  return ["zz-relleno-1", "zz-relleno-2"].map((id) => ({ id, slug: id, titulo: id, inicio, fin: "2099-12-31T18:00:00Z", zona: "America/Mexico_City", imagen: null, precio: null, lugar_id: null, lugar: null, sitio_texto: "", sitio_direccion: null, creado_en: inicio, clase: "exposicion", van: null }) as unknown as EventoAgenda);
}

/** Los que entrarían si alguno de los tres se quita, en su orden: la misma elección, sin lo que ya salió. */
export function suplentesDe({ agenda, semana, motivos, ahora }: Eleccion, tres: readonly PlanVivo[]): PlanVivo[] {
  const eventos = [...agenda.eventos, ...relleno(ahora)];
  const destacados = new Set(agenda.destacados.map((d) => d.id));
  const cola: PlanVivo[] = [];
  const usados = new Set(tres.flatMap(({ evento }) => familia(evento)));
  for (;;) {
    const fuera = new Set(eventos.filter((e) => familia(e).some((id) => usados.has(id))).map((e) => e.id));
    const tanda = elegirFinDeSemana({ eventos, semana, destacados, motivos, fuera, ahora }) ?? [];
    const nuevos = tanda.flatMap((plan) => agenda.eventos.filter((e) => e.id === plan.evento_id).map((evento) => ({ plan, evento })));
    if (!nuevos.length) return cola;
    const orden = { sigue: 0, destacado: 1, exposicion: 2 };
    cola.push(...nuevos.toSorted((a, b) => orden[a.plan.razon] - orden[b.plan.razon]));
    nuevos.forEach(({ evento }) => familia(evento).forEach((id) => usados.add(id)));
  }
}

/** Lo que enseña el bloque ahora mismo. */
export function vigentes(tres: readonly PlanVivo[], suplentes: readonly PlanVivo[], respuestas: Respuestas, ahora: Date): PlanVivo[] {
  const libres = suplentes.filter((s) => !respuestas[s.evento.id]);
  const hueco = (p: PlanVivo) => (p.evento.clase === "exposicion" ? "expo" : p.plan.dia);
  const quedan = tres.flatMap((p) => {
    if (!respuestas[p.evento.id]) return [p];
    // Dijo que no a ese plan, no a ese día: entra otro del mismo día (o, por una exposición, otra); si no hay, el mejor de los que quedan.
    const mejor = libres.find((s) => hueco(s) === hueco(p)) ?? libres[0];
    if (!mejor) return [];
    libres.splice(libres.indexOf(mejor), 1);
    return [mejor];
  });
  const expo = (p: PlanVivo) => Number(p.evento.clase === "exposicion");
  const hora = (p: PlanVivo) => Date.parse(renglonDelPlan(p.plan, p.evento, ahora).evento.inicio);
  return quedan.filter((p) => !renglonDelPlan(p.plan, p.evento, ahora).paso).toSorted((a, b) => expo(a) - expo(b) || (expo(a) ? 0 : hora(a) - hora(b)));
}
