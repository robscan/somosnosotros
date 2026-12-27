import type { EventoAgenda } from "./agenda";
import { esExposicion, esMarcoConPrograma, paraVisitarEseDia, quedaPorVisitar, sinHorario } from "./agendaPorClase";
import { sumarDiasIso } from "./calendario";
import { visitaDeEvento } from "./claseEvento";
import { finDeSemanaDe, type Cuando } from "./cuando";
import { diaLocal, eventoPaso, horasDelEvento, localAIso } from "./fechas";
import { claveDe, ocurrenciaPaso, ocurrenciasDe, ocurrenciasDeLista, type ConOcurrencia } from "./ocurrencias";
import { cuandoDeExposicion, momentoDeExposicion } from "./portadaInicio";
import type { Respuestas } from "./respuestasEvento";

/**
 * «Tu fin de semana» (OL-547 y OL-548; prototipos firmados de las bitácoras 579 y 583): qué tres planes de viernes a domingo le tocan a una persona.
 * Se eligen el jueves a las 7 pm y no cambian después: son los del aviso y los del primer bloque de Inicio (`inicio/TuFinDeSemana`). Lógica pura, sin
 * base ni reloj: a quién le llega el aviso lo decide la base (`avisos_finde_personas`), su texto lo arma `avisoDeFinde` (`lib/avisos`) y lo que
 * necesita Inicio lo lee `finDeSemanaServidor`.
 */

// ---------- cuándo ----------

/** Cuándo se eligen los tres: el jueves a las 7 pm en la ciudad, la hora del aviso (`avisos_finde_momento`). `semana` es su viernes. */
export function momentoDeEleccion(semana: string, zona: string): Date {
  const jueves = `${sumarDiasIso(semana, -1)}T19:00`;
  return new Date(localAIso(jueves, zona) ?? `${jueves}:00Z`);
}

/** El viernes del fin de semana que Inicio enseña: del jueves a las 7 pm al domingo, en la hora de la ciudad; null los demás días. */
export function semanaDelBloque(ahora: Date, zona: string): string | null {
  const viernes = finDeSemanaDe(diaLocal(ahora, zona)).desde;
  return ahora.getTime() >= momentoDeEleccion(viernes, zona).getTime() ? viernes : null;
}

// ---------- la elección ----------

/** Por qué entra un plan. El orden de estas razones es el de `RAZONES`. */
export type Razon = "sigue" | "destacado" | "exposicion";
/** Lo que se guarda de cada plan (`avisos_fin_de_semana.planes`) y va en el aviso: `prefijo` abre su renglón («Vie», «Expo nueva»). */
export type PlanDeAviso = {
  evento_id: string;
  titulo: string;
  /** El inicio del evento tal como está guardado (no el de esa sesión): con el título, dice si el plan sigue siendo el mismo al mandarlo. */
  inicio: string;
  /** El día del plan, YYYY-MM-DD: el de esa función o sesión o, en una exposición, el primero de `diasDeVisita` en que abre. */
  dia: string;
  prefijo: string;
  /** Por qué le toca a esta persona, como lo da la base: `artista:<nombre>`, `lugar`, o null si no sigue nada de este plan. */
  motivo: string | null;
  razon: Razon;
};

/** Cuántos planes lleva el aviso. Con menos, ese jueves no sale nada. */
export const PLANES = 3;

export type EleccionFinde = {
  /** Los eventos visibles de la ciudad que tocan el fin de semana. */
  eventos: readonly EventoAgenda[];
  /** Viernes a domingo (`finDeSemanaDe`). */
  semana: Cuando;
  /** Lo destacado: lo eligió la administración o ya va gente. */
  destacados: ReadonlySet<string>;
  /** Lo de esta persona: qué eventos son de lo que sigue, y por qué. */
  motivos: Readonly<Record<string, string>>;
  /** Lo que nunca entra: lo que ya contestó («Voy», «Me interesa», «Ya fui», «No me interesa»), lo de quien bloqueó y lo que ya le llegó otra semana. */
  fuera: ReadonlySet<string>;
  ahora: Date;
};

type Candidato = { evento: EventoAgenda; dia: string; inicio: string; expo: "ultimos" | "nueva" | "abierta" | null; motivo: string | null; destacado: boolean };

/**
 * EL ORDEN DE LAS RAZONES, en un solo sitio: un plan entra por la primera que cumple, y todo lo de una razón va antes que lo de la siguiente. Los
 * gustos (pieza 4) y la disciplina (pieza 3) se añaden aquí como un renglón más. Una exposición abierta de un lugar que sigues también entra por
 * eso; que no sea la misma cada jueves lo cuida la memoria de lo ya enviado (`fuera`, de `avisos_finde_persona`).
 */
const RAZONES: readonly { razon: Razon; vale: (c: Candidato) => boolean }[] = [
  { razon: "sigue", vale: (c) => c.motivo !== null },
  { razon: "destacado", vale: (c) => c.destacado },
  { razon: "exposicion", vale: (c) => c.expo === "nueva" || c.expo === "ultimos" },
];
export const razonDe = (c: Candidato): Razon | null => RAZONES.find((r) => r.vale(c))?.razon ?? null;

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const PREFIJO_EXPO = { nueva: "Expo nueva", ultimos: "Últimos días", abierta: "Expo" } as const;
/**
 * Entre exposiciones de la misma razón: primero las que se sabe que abren (como en «Para visitar hoy», OL-381); luego la que está en sus últimos días, la
 * nueva, la abierta; a igualdad, la que cierra antes.
 */
const TURNO_EXPO = { ultimos: 0, nueva: 1, abierta: 2 } as const;
const cierra = ({ evento: e }: Candidato) => visitaDeEvento(e.inicio, e.fin, e.zona).hasta;
const antes = (a: Candidato, b: Candidato): number => (a.expo && b.expo
  ? Number(sinHorario(a.evento)) - Number(sinHorario(b.evento)) || TURNO_EXPO[a.expo] - TURNO_EXPO[b.expo] || cierra(a).localeCompare(cierra(b))
  : Number(!!a.expo) - Number(!!b.expo) || Date.parse(a.inicio) - Date.parse(b.inicio));
const prefijoDe = (c: Candidato): string => (c.expo ? PREFIJO_EXPO[c.expo] : DIAS[new Date(`${c.dia}T12:00:00Z`).getUTCDay()]);

/**
 * Los días en que una exposición es plan de fin de semana: el sábado y el domingo del que toca `dia`. El viernes es noche de salir, no día de visita: la
 * que solo abre entre semana no se recomienda aunque el viernes abra (founder, 2026-12-27, OL-552: «recomienda ir a una Expo en un lugar que cierra
 * sábado y domingo»).
 */
function diasDeVisita(dia: string): [sabado: string, domingo: string] {
  const { hasta } = finDeSemanaDe(dia);
  return [sumarDiasIso(hasta, -1), hasta];
}

/** Lo que se puede hacer ese fin de semana, cada evento una vez (en su primera función o sesión). */
function candidatos({ eventos, semana, destacados, motivos, fuera, ahora }: EleccionFinde): Candidato[] {
  const vistos = new Map<string, Candidato>();
  const libres = eventos.filter((e) => !fuera.has(e.id));
  const de = (e: EventoAgenda) => ({ motivo: motivos[e.id] ?? null, destacado: destacados.has(e.id) });
  for (const e of libres.filter(esExposicion)) {
    const dia = diasDeVisita(semana.desde).find((d) => paraVisitarEseDia([e], d).length > 0);
    if (dia) vistos.set(e.id, { evento: e, dia, inicio: `${dia}T00:00`, expo: momentoDeExposicion(e, ahora) ?? "abierta", ...de(e) });
  }
  // El marco de un festival con programa no es un plan: lo son sus actos.
  const conDia = ocurrenciasDeLista(libres.filter((e) => !esMarcoConPrograma(e)), ahora).toSorted((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  for (const o of conDia) {
    const { dia, parte } = o.ocurrencia!;
    if (dia < semana.desde || dia > semana.hasta || vistos.has(o.id)) continue;
    // Un taller que ya empezó no es un plan para quien no está en él.
    if (o.clase === "taller" && parte && parte.n > 1) continue;
    vistos.set(o.id, { evento: eventos.find((e) => e.id === o.id)!, dia, inicio: o.inicio, expo: null, ...de(o as EventoAgenda) });
  }
  return [...vistos.values()];
}

type Elegido = Candidato & { razon: Razon; orden: number };

/** Lo que cubre un plan: su día o, si es una exposición, el sitio de la exposición. */
const hueco = (c: { dia: string; expo: unknown }): string => (c.expo ? "expo" : c.dia);
/** El evento, el festival del que es parte y el acto que lo inaugura: de una misma familia sale uno solo. */
const familia = (e: EventoAgenda): string[] => [e.id, e.evento_padre_id, e.inaugura_id].filter((id): id is string => !!id);

/**
 * Los mejores de ese fin de semana, del primero al último y hasta `cuantos`. Se toman por razón (`RAZONES`) y, dentro de la misma, primero lo que cubre
 * un día que aún no sale (o la primera exposición) y luego lo más temprano; entre exposiciones, `antes`. De un mismo festival, uno; y no la exposición
 * junto con el acto que la inaugura.
 */
function mejores(datos: EleccionFinde, cuantos: number): Elegido[] {
  let quedan = candidatos(datos).flatMap((c): Elegido[] => {
    const razon = razonDe(c);
    return razon ? [{ ...c, razon, orden: RAZONES.findIndex((r) => r.razon === razon) }] : [];
  });
  const elegidos: Elegido[] = [];
  while (elegidos.length < cuantos && quedan.length) {
    const cubiertos = new Set(elegidos.map(hueco));
    const siguiente = quedan.toSorted((a, b) => a.orden - b.orden || Number(cubiertos.has(hueco(a))) - Number(cubiertos.has(hueco(b)))
      || antes(a, b) || a.evento.id.localeCompare(b.evento.id))[0];
    elegidos.push(siguiente);
    const usados = new Set(familia(siguiente.evento));
    quedan = quedan.filter((c) => !familia(c.evento).some((id) => usados.has(id)));
  }
  return elegidos;
}

const comoPlan = (c: Elegido): PlanDeAviso => ({ evento_id: c.evento.id, titulo: c.evento.titulo, inicio: c.evento.inicio, dia: c.dia, prefijo: prefijoDe(c), motivo: c.motivo, razon: c.razon });

/** Los tres planes de una persona, en el orden en que se leen (los días y, al final, las exposiciones), o null si no hay tres que valgan. */
export function elegirFinDeSemana(datos: EleccionFinde): PlanDeAviso[] | null {
  const elegidos = mejores(datos, PLANES);
  if (elegidos.length < PLANES) return null;
  return elegidos.toSorted((a, b) => Number(!!a.expo) - Number(!!b.expo) || (a.expo ? 0 : Date.parse(a.inicio) - Date.parse(b.inicio))).map(comoPlan);
}

/** Cuántos esperan por si se quita alguno de los tres: de sobra para un fin de semana. */
const SUPLENTES = 12;

/** Los que entran en Inicio si la persona quita alguno de los tres, del mejor al último: la misma elección, sin los tres ni nada de su familia. */
export function suplentesDe(datos: EleccionFinde, tres: readonly string[]): PlanDeAviso[] {
  const usados = new Set([...tres, ...datos.eventos.filter((e) => tres.includes(e.id)).flatMap(familia)]);
  const suyos = datos.eventos.filter((e) => familia(e).some((id) => usados.has(id))).map((e) => e.id);
  return mejores({ ...datos, fuera: new Set([...datos.fuera, ...suyos]) }, SUPLENTES).map(comoPlan);
}

// ---------- la pantalla ----------

/** El porqué de un plan, solo si hoy se puede decir de verdad: «Sigues a Luna Hermoso», «Sigues este lugar»; null en los demás. */
export function porqueDe({ motivo }: Pick<PlanDeAviso, "motivo">): string | null {
  if (motivo?.startsWith("artista:")) return `Sigues a ${motivo.slice("artista:".length).trim()}`;
  return motivo === "lugar" ? "Sigues este lugar" : null;
}

/** La marca de la dirección que abre un aviso de estos: `/?ciudad=…&ver=tu-fin-de-semana`. Es el Inicio de siempre, con su bloque. */
export const VER_FINDE = "tu-fin-de-semana";

/** «Hoy», «Mañana» o «sáb 12». */
function diaDelPlan(dia: string, ahora: Date, zona: string): string {
  const hoy = diaLocal(ahora, zona);
  if (dia === hoy) return "Hoy";
  if (dia === sumarDiasIso(hoy, 1)) return "Mañana";
  return `${DIAS[new Date(`${dia}T12:00:00Z`).getUTCDay()].toLowerCase()} ${Number(dia.slice(8))}`;
}

/**
 * El renglón de un plan con lo que el evento dice hoy: en su función de ese día, «Hoy · 8:00 pm», «sáb 10 · 10:00 am–12:00 pm»; una exposición, su nota
 * de Inicio («Nueva · hasta el dom 15 de nov»). Si cambió de fecha y ese día ya no tiene función, el evento entero y `cuando` null: quien lo pinta dice
 * su fecha de hoy, nunca la hora vieja. `paso`: esa función ya terminó o, en una exposición, ese fin de semana ya no queda rato para ir.
 */
export function renglonDelPlan({ dia }: Pick<PlanDeAviso, "dia">, evento: EventoAgenda, ahora: Date): { evento: EventoAgenda | ConOcurrencia<EventoAgenda>; cuando: string | null; paso: boolean } {
  const entero = { evento, paso: eventoPaso(evento.inicio, evento.fin, ahora, evento.zona) };
  if (esExposicion(evento)) {
    const momento = momentoDeExposicion(evento, ahora);
    return { ...entero, paso: entero.paso || !quedaPorVisitar(evento, ...diasDeVisita(dia), ahora), cuando: momento && cuandoDeExposicion(evento, momento, ahora) };
  }
  const o = ocurrenciasDe(evento).find((x) => x.ocurrencia?.dia === dia);
  if (!o) return { ...entero, cuando: null };
  return { evento: o, paso: ocurrenciaPaso(o, ahora), cuando: `${diaDelPlan(dia, ahora, o.zona)} · ${horasDelEvento(o.inicio, o.fin, o.zona)}` };
}

/** Lo que Inicio necesita de un plan: el evento ya está en la agenda de la pantalla. */
export type PlanDelBloque = Pick<PlanDeAviso, "evento_id" | "dia" | "motivo">;
/** Un plan en la pantalla: lo que se eligió el jueves y su evento de hoy. */
export type PlanVivo = { plan: PlanDelBloque; evento: EventoAgenda };

/**
 * Los planes que enseña el bloque ahora mismo. Los tres no se vuelven a elegir: lo que ya terminó, o la exposición a la que ya no se llega ese fin de
 * semana, se va y no trae a nadie; lo que la persona contesta («No me interesa», «Ya fui») deja su sitio a otro del mismo día o, si era una exposición, a
 * otra exposición, y si no hay, al mejor de los que quedan. Al deshacer vuelve el suyo. En el orden en que se leen: por hora y, al final, las exposiciones.
 */
export function vigentes(tres: readonly PlanVivo[], suplentes: readonly PlanVivo[], respuestas: Respuestas, ahora: Date): PlanVivo[] {
  const porVenir = (p: PlanVivo) => !renglonDelPlan(p.plan, p.evento, ahora).paso;
  const cubre = (p: PlanVivo) => hueco({ dia: p.plan.dia, expo: esExposicion(p.evento) });
  const libres = suplentes.filter((p) => !respuestas[p.evento.id] && porVenir(p));
  const quedan = tres.filter(porVenir).flatMap((p) => {
    if (!respuestas[p.evento.id]) return [p];
    const otro = libres.find((s) => cubre(s) === cubre(p)) ?? libres[0];
    if (!otro) return [];
    libres.splice(libres.indexOf(otro), 1);
    return [otro];
  });
  const hora = (p: PlanVivo) => (esExposicion(p.evento) ? Infinity : Date.parse(renglonDelPlan(p.plan, p.evento, ahora).evento.inicio));
  return quedan.map((p) => ({ p, hora: hora(p) })).toSorted((a, b) => (a.hora === b.hora ? 0 : a.hora - b.hora)).map((x) => x.p);
}

/** Lo que el bloque ya enseña, con la llave de las listas (`claveDe`): de un evento con varias funciones, solo la suya; las demás siguen en sus días. */
export const clavesDelBloque = (planes: readonly PlanVivo[], ahora: Date): ReadonlySet<string> => new Set(planes.map((p) => claveDe(renglonDelPlan(p.plan, p.evento, ahora).evento)));

const esTexto = (x: unknown): x is string => typeof x === "string";
/** Los planes guardados, sin fiarse de su forma: null si no son tres planes enteros. */
export function planesGuardados(dato: unknown): PlanDeAviso[] | null {
  if (!Array.isArray(dato) || dato.length !== PLANES) return null;
  const bien = dato.every((p) => p && esTexto(p.evento_id) && esTexto(p.titulo) && esTexto(p.dia) && esTexto(p.prefijo) && (p.motivo === null || esTexto(p.motivo)) && RAZONES.some((r) => r.razon === p.razon));
  return bien ? (dato as PlanDeAviso[]) : null;
}
