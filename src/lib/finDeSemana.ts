import type { EventoAgenda } from "./agenda";
import { esExposicion, esMarcoConPrograma, paraVisitarEseDia } from "./agendaPorClase";
import { sumarDiasIso } from "./calendario";
import { visitaDeEvento } from "./claseEvento";
import type { Cuando } from "./cuando";
import { eventoPaso, horasDelEvento } from "./fechas";
import { ocurrenciaPaso, ocurrenciasDe, ocurrenciasDeLista, type ConOcurrencia } from "./ocurrencias";
import { cuandoDeExposicion, momentoDeExposicion } from "./portadaInicio";

/**
 * «Tu fin de semana» (OL-547; prototipo firmado «A tu medida: bienvenida y avisos», bitácora 579): qué tres planes de viernes a domingo se le mandan a
 * una persona el jueves a las 7 pm. Lógica pura, sin base ni reloj: a quién le toca y cuándo lo decide la base (`avisos_finde_personas`), el texto lo
 * arma `avisoDeFinde` (`lib/avisos`) y la pantalla que abre es `inicio/TuFinDeSemana`.
 */

/** Por qué entra un plan. El orden de estas razones es el de `RAZONES`. */
export type Razon = "sigue" | "destacado" | "exposicion";
/** Lo que se guarda de cada plan (`avisos_fin_de_semana.planes`) y va en el aviso: `prefijo` abre su renglón («Vie», «Expo nueva»). */
export type PlanDeAviso = {
  evento_id: string;
  titulo: string;
  /** El inicio del evento tal como está guardado (no el de esa sesión): con el título, dice si el plan sigue siendo el mismo al mandarlo. */
  inicio: string;
  /** El día del plan, YYYY-MM-DD: el de esa función o sesión o, en una exposición, el primero del fin de semana en que abre. */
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
/** Entre exposiciones de la misma razón: la que está en sus últimos días, la nueva, la abierta; a igualdad, la que cierra antes. */
const TURNO_EXPO = { ultimos: 0, nueva: 1, abierta: 2 } as const;
const cierra = ({ evento: e }: Candidato) => visitaDeEvento(e.inicio, e.fin, e.zona).hasta;
const antes = (a: Candidato, b: Candidato): number => (a.expo && b.expo
  ? TURNO_EXPO[a.expo] - TURNO_EXPO[b.expo] || cierra(a).localeCompare(cierra(b))
  : Number(!!a.expo) - Number(!!b.expo) || Date.parse(a.inicio) - Date.parse(b.inicio));
const prefijoDe = (c: Candidato): string => (c.expo ? PREFIJO_EXPO[c.expo] : DIAS[new Date(`${c.dia}T12:00:00Z`).getUTCDay()]);

/** Lo que se puede hacer ese fin de semana, cada evento una vez (en su primera función o sesión). */
function candidatos({ eventos, semana, destacados, motivos, fuera, ahora }: EleccionFinde): Candidato[] {
  const vistos = new Map<string, Candidato>();
  const libres = eventos.filter((e) => !fuera.has(e.id));
  const de = (e: EventoAgenda) => ({ motivo: motivos[e.id] ?? null, destacado: destacados.has(e.id) });
  const dias = Array.from({ length: 3 }, (_, i) => sumarDiasIso(semana.desde, i));
  for (const e of libres.filter(esExposicion)) {
    const dia = dias.find((d) => paraVisitarEseDia([e], d).length > 0);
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

/**
 * Los tres planes de una persona, en el orden en que se leen (los días y, al final, las exposiciones), o null si no hay tres que valgan. Se toman por
 * razón (`RAZONES`) y, dentro de la misma, primero lo que cubre un día que aún no sale (o la primera exposición) y luego lo más temprano; entre exposiciones, `antes`. De un mismo
 * festival, uno; y no la exposición junto con el acto que la inaugura.
 */
export function elegirFinDeSemana(datos: EleccionFinde): PlanDeAviso[] | null {
  let quedan = candidatos(datos).flatMap((c) => {
    const razon = razonDe(c);
    return razon ? [{ ...c, razon, orden: RAZONES.findIndex((r) => r.razon === razon) }] : [];
  });
  const elegidos: typeof quedan = [];
  const hueco = (c: Candidato) => (c.expo ? "expo" : c.dia);
  const familia = (e: EventoAgenda) => [e.id, e.evento_padre_id, e.inaugura_id].filter(Boolean);
  while (elegidos.length < PLANES && quedan.length) {
    const cubiertos = new Set(elegidos.map(hueco));
    const siguiente = quedan.toSorted((a, b) => a.orden - b.orden || Number(cubiertos.has(hueco(a))) - Number(cubiertos.has(hueco(b)))
      || antes(a, b) || a.evento.id.localeCompare(b.evento.id))[0];
    elegidos.push(siguiente);
    const usados = new Set(familia(siguiente.evento));
    quedan = quedan.filter((c) => !familia(c.evento).some((id) => usados.has(id)));
  }
  if (elegidos.length < PLANES) return null;
  return elegidos
    .toSorted((a, b) => Number(!!a.expo) - Number(!!b.expo) || (a.expo ? 0 : Date.parse(a.inicio) - Date.parse(b.inicio)))
    .map((c) => ({ evento_id: c.evento.id, titulo: c.evento.titulo, inicio: c.evento.inicio, dia: c.dia, prefijo: prefijoDe(c), motivo: c.motivo, razon: c.razon }));
}

// ---------- la pantalla ----------

/** El porqué de un plan, solo si hoy se puede decir de verdad: «Sigues a Luna Hermoso», «Sigues este lugar»; null en los demás. */
export function porqueDe({ motivo }: Pick<PlanDeAviso, "motivo">): string | null {
  if (motivo?.startsWith("artista:")) return `Sigues a ${motivo.slice("artista:".length).trim()}`;
  return motivo === "lugar" ? "Sigues este lugar" : null;
}

const FRASE: Record<Razon, string> = { sigue: "lo que sigues", destacado: "lo más destacado de tu ciudad", exposicion: "las exposiciones de estos días" };
/** «Tres planes elegidos por lo que sigues y las exposiciones de estos días.»: solo las razones por las que entraron estos tres. */
export function fraseDeLosTres(planes: readonly Pick<PlanDeAviso, "razon">[]): string {
  const partes = RAZONES.filter((r) => planes.some((p) => p.razon === r.razon)).map((r) => FRASE[r.razon]);
  if (!partes.length) return "Tres planes de viernes a domingo.";
  return `Tres planes elegidos por ${partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0]}.`;
}

/** La marca de la dirección que abre un aviso de estos: `/?ciudad=…&ver=tu-fin-de-semana`. */
export const VER_FINDE = "tu-fin-de-semana";

/**
 * El renglón de un plan guardado con lo que el evento dice hoy: en su función de ese día, «vie 9 · 10:00 am–12:00 pm»; una exposición, su nota de Inicio
 * («Nueva · hasta el dom 15 de nov»). Si ya terminó, `paso` y «Ya pasó · vie 9». Si cambió de fecha y ese día ya no tiene función, el evento entero con
 * su fecha de hoy (`cuando` null): nunca la hora vieja.
 */
export function renglonDelPlan(plan: Pick<PlanDeAviso, "dia">, evento: EventoAgenda, ahora: Date): { evento: EventoAgenda | ConOcurrencia<EventoAgenda>; cuando: string | null; paso: boolean } {
  if (esExposicion(evento)) {
    const paso = eventoPaso(evento.inicio, evento.fin, ahora, evento.zona);
    const momento = momentoDeExposicion(evento, ahora);
    return { evento, cuando: paso ? "Ya pasó" : momento ? cuandoDeExposicion(evento, momento, ahora) : null, paso };
  }
  const o = ocurrenciasDe(evento).find((x) => x.ocurrencia?.dia === plan.dia);
  if (!o) {
    const paso = eventoPaso(evento.inicio, evento.fin, ahora, evento.zona);
    return { evento, cuando: paso ? "Ya pasó" : null, paso };
  }
  const paso = ocurrenciaPaso(o, ahora);
  const dia = `${DIAS[new Date(`${plan.dia}T12:00:00Z`).getUTCDay()].toLowerCase()} ${Number(plan.dia.slice(8))}`;
  return { evento: o, cuando: paso ? `Ya pasó · ${dia}` : `${dia} · ${horasDelEvento(o.inicio, o.fin, o.zona)}`, paso };
}

/** La frase al pie: por qué estos tres; si alguno dejó de estar publicado, eso. */
export function pieDelFinde(planes: readonly Pick<PlanDeAviso, "razon">[], aLaVista: number): string {
  const faltan = planes.length - aLaVista;
  if (faltan <= 0) return fraseDeLosTres(planes);
  return `${faltan === 1 ? "Uno" : "Dos"} de los tres ya no ${faltan === 1 ? "está publicado" : "están publicados"}.`;
}

const esTexto = (x: unknown): x is string => typeof x === "string";
/** Los planes guardados, sin fiarse de su forma: null si no son tres planes enteros. */
export function planesGuardados(dato: unknown): PlanDeAviso[] | null {
  if (!Array.isArray(dato) || dato.length !== PLANES) return null;
  const bien = dato.every((p) => p && esTexto(p.evento_id) && esTexto(p.titulo) && esTexto(p.dia) && esTexto(p.prefijo) && (p.motivo === null || esTexto(p.motivo)) && RAZONES.some((r) => r.razon === p.razon));
  return bien ? (dato as PlanDeAviso[]) : null;
}
