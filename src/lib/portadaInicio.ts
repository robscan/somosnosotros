import { agruparPorDia, corteNuevos, eventosNuevos, type EventoAgenda, type Grupo } from "./agenda";
import { componerDia, esMarco, exposicionesVigentes, marcosDe, porCierre, type PiezaDelDia } from "./agendaPorClase";
import { sumarDiasIso } from "./calendario";
import { diaDeSemana, visitaDeEvento } from "./claseEvento";
import { finDeSemanaDe } from "./cuando";
import { nombreDeFestival, type Destacado, type TarjetaConFecha } from "./destacados";
import { grupoDe } from "./series";
import { tarjetaDeInicio } from "./tarjetaInicio";
import { diaConMesDe, diaLocal, horaCorta, rangoDeReloj, reloj24 } from "./fechas";
import { proximaOcurrencia } from "./ocurrencias";
import type { RespuestaEvento, Respuestas } from "./respuestasEvento";

/**
 * La portada de Inicio por tiempo (OL-521; prototipo firmado `docs/rediseno/prototipos/inicio-respuesta.html`, persona «1 · Primera visita», bitácora
 * 554): Hoy, las exposiciones, lo recién anunciado, el día siguiente con eventos abierto y el resto de la semana plegado, un renglón por día. Aquí solo
 * lo que se puede probar sin base ni navegador: qué exposiciones se ven y cuáles se pliegan, la ventana de la semana y «Ver más días», qué días van
 * abiertos, lo que dice el renglón de un día, cuándo un festival es un solo renglón, cuándo un día enseña «Ver N más», qué destacado sigue vigente y qué
 * entra en «Recién anunciado». Todo recibe `ahora` (o el día de hoy ya calculado): ninguna función lee el reloj.
 */

/** Días que enseña la portada de entrada: hoy y los seis que siguen (el prototipo: «hasta hoy + 6»). «Ver más días» suma otros tantos. */
export const DIAS_DE_LA_SEMANA = 7;
/** Una exposición está en sus «Últimos días» si cierra en 7 días o menos; es «Nueva» si abrió o se publicó en los últimos 7. */
export const DIAS_EXPOSICION = 7;
/** Un destacado elegido sube en Inicio durante 7 días desde que se eligió; después se queda en su sitio (founder, 2026-12-07: «lleva semanas ahí»). */
export const DIAS_DESTACADO = 7;
/** Un día abierto con más de 5 piezas enseña 4 y «Ver N más». */
export const TOPE_PIEZAS_DIA = 5;
export const PIEZAS_A_LA_VISTA = 4;
/** Un festival con 2 actos o más el mismo día es un solo renglón que se abre ahí mismo; con 1, sale el acto. */
export const MINIMO_ACTOS_BLOQUE = 2;
/** «Hoy» con 2 piezas o más es un carril de tarjetas; con 1, un renglón. */
export const MINIMO_HOY_CARRIL = 2;
/** «Recién anunciado» sale con 2 piezas o más. */
export const MINIMO_RECIEN = 2;

const DIA_MS = 86400000;

/** Días entre dos fechas de calendario (YYYY-MM-DD): `b - a`. */
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DIA_MS);
}

// ---------- destacados ----------

/** Un destacado de la tira (`tira_destacados`) con cuándo se eligió (`desde`), si se pudo leer. */
export type DestacadoConFecha = Destacado & { desde?: string | null };

/**
 * ¿Un destacado sube en Inicio? Solo lo elegido por la administración (la tira nunca trae lo quitado), dentro de su `hasta` si lo tiene, y con 7 días o
 * menos desde que se eligió. Sin la fecha de cuando se eligió no sube: no se sabe si caducó (lo que entra solo por asistentes o vistas no tiene fecha).
 * Solo vale para Inicio: lo que «destacado» significa en otras pantallas y en Instagram no cambia.
 */
export function destacadoVigente(d: DestacadoConFecha, ahora: Date): boolean {
  if (d.motivo !== "elegido" || !d.desde) return false;
  const t = ahora.getTime();
  if (d.hasta && Date.parse(d.hasta) <= t) return false;
  const desde = Date.parse(d.desde);
  return Number.isFinite(desde) && desde <= t && t - desde <= DIAS_DESTACADO * DIA_MS;
}

/** Los ids de los destacados que suben en Inicio. */
export const destacadosVigentes = (tira: readonly DestacadoConFecha[], ahora: Date): Set<string> => new Set(tira.filter((d) => destacadoVigente(d, ahora)).map((d) => d.id));

/** Lo destacado primero, sin cambiar el orden de lo demás ni el de los destacados entre sí. */
export function primeroLoDestacado<T>(lista: readonly T[], esDestacado: (x: T) => boolean): T[] {
  return [...lista.filter(esDestacado), ...lista.filter((x) => !esDestacado(x))];
}

/** ¿Una pieza de un día lleva un destacado? El renglón, el marco del festival o alguno de sus actos. */
export function piezaDestacada(p: PiezaDelDia<{ id: string }>, ids: ReadonlySet<string>): boolean {
  return p.tipo === "renglon" ? ids.has(p.evento.id) : ids.has(p.marco.id) || p.actos.some((a) => ids.has(a.id));
}

// ---------- los días ----------

/** Los días de la lista por día (los grupos de `agruparPorDia`): el de hoy aparte y los que siguen, en orden. */
export function diasDeLaPortada<T extends EventoAgenda>(lista: T[], hoy: string, ahora: Date): { hoy: Grupo<T> | null; siguientes: Grupo<T>[] } {
  const grupos = agruparPorDia(lista, ahora);
  return { hoy: grupos.find((g) => g.clave === hoy) ?? null, siguientes: grupos.filter((g) => g.clave > hoy) };
}

/**
 * Qué días enseña la portada. De entrada, los días con eventos de mañana a hoy + 6; si esa semana no tiene nada, los 7 días a partir del primero
 * que sí (sustituye al carril «Más adelante»). Cada «Ver más días» (`extra`) suma los 7 días a partir del siguiente día con eventos, así un toque
 * nunca añade nada vacío. `primerBloque`: el último día de lo que se ve de entrada (de ahí en adelante es «Recién anunciado»); `hayMas`: quedan días.
 */
export function ventanaDeDias(claves: readonly string[], hoy: string, extra = 0): { dias: string[]; primerBloque: string; hasta: string; hayMas: boolean } {
  const siguientes = claves.filter((c) => c > hoy).toSorted();
  const finSemana = sumarDiasIso(hoy, DIAS_DE_LA_SEMANA - 1);
  const primero = siguientes[0];
  const primerBloque = !primero || primero <= finSemana ? finSemana : sumarDiasIso(primero, DIAS_DE_LA_SEMANA - 1);
  let hasta = primerBloque;
  for (let i = 0; i < extra; i++) {
    const siguiente = siguientes.find((c) => c > hasta);
    if (!siguiente) break;
    hasta = sumarDiasIso(siguiente, DIAS_DE_LA_SEMANA - 1);
  }
  return { dias: siguientes.filter((c) => c <= hasta), primerBloque, hasta, hayMas: siguientes.some((c) => c > hasta) };
}

/**
 * ¿Un día va abierto? El primer día con eventos después de hoy («Mañana» o su fecha), y de jueves a domingo, los que falten del fin de
 * semana (viernes, sábado y domingo, `finDeSemanaDe`, OL-532; el domingo que cierra la semana de hoy; si hoy es domingo, ese es hoy). Los demás, plegados.
 */
export function diaAbierto(clave: string, hoy: string, primerDia: string | undefined): boolean {
  if (clave === primerDia) return true;
  if (diaDeSemana(hoy) < 4) return false;
  const { desde, hasta } = finDeSemanaDe(hoy);
  return clave > hoy && clave >= desde && clave <= hasta;
}

/** «9 eventos», «1 evento». */
export const textoEventos = (n: number): string => `${n} ${n === 1 ? "evento" : "eventos"}`;
/** «3 actividades», «1 actividad»: lo de dentro de un festival (OL-418). */
export const textoActividades = (n: number): string => `${n} ${n === 1 ? "actividad" : "actividades"}`;

/** De la primera a la última hora de inicio: «4:00–8:00 pm», «10:00 am–8:00 pm»; una sola hora si es la misma. Vacío sin eventos. */
export function rangoDeInicios(eventos: readonly Pick<EventoAgenda, "inicio" | "zona">[]): string {
  if (!eventos.length) return "";
  const orden = eventos.toSorted((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const primero = orden[0];
  const ultimo = orden[orden.length - 1];
  const a = reloj24(primero.inicio, primero.zona);
  const b = reloj24(ultimo.inicio, ultimo.zona);
  return a === b ? horaCorta(primero.inicio, primero.zona) : rangoDeReloj(a, b);
}

/**
 * Lo que dice el renglón de un día plegado: «9 eventos · 4:00–8:00 pm» (cuántos y de la primera a la última hora de inicio) y, si la persona va a algo
 * ese día, «· vas a 1» (por confirmar: no está en el prototipo).
 */
export function resumenDelDia(eventos: readonly Pick<EventoAgenda, "inicio" | "zona">[], vas = 0): string {
  return [textoEventos(eventos.length), rangoDeInicios(eventos), vas > 0 ? `vas a ${vas}` : ""].filter(Boolean).join(" · ");
}

/** «3 actividades · 5:00–7:00 pm»: la cabeza de un festival plegado en un día. */
export const resumenDeFestival = (actos: readonly Pick<EventoAgenda, "inicio" | "zona">[]): string => [textoActividades(actos.length), rangoDeInicios(actos)].filter(Boolean).join(" · ");

/**
 * Las piezas de un día como en Agenda (`componerDia`), con dos cambios: un festival con un solo acto ese día es el acto (un renglón), y lo destacado
 * vigente va primero (también dentro de los actos de su festival).
 */
export function piezasDelDia<T extends EventoAgenda>(eventos: readonly T[], marcos: ReadonlyMap<string, T>, destacados: ReadonlySet<string> = new Set()): PiezaDelDia<T>[] {
  const piezas = componerDia(eventos, marcos).map((p): PiezaDelDia<T> => {
    if (p.tipo !== "festival") return p;
    if (p.actos.length < MINIMO_ACTOS_BLOQUE) return { tipo: "renglon", evento: p.actos[0] };
    return { ...p, actos: primeroLoDestacado(p.actos, (a) => destacados.has(a.id)) };
  });
  return primeroLoDestacado(piezas, (p) => piezaDestacada(p, destacados));
}

/** Un día abierto con más de 5 piezas: se ven 4 y el resto espera tras «Ver N más». */
export function partirDia<T>(piezas: readonly T[]): { vista: T[]; resto: T[] } {
  return piezas.length > TOPE_PIEZAS_DIA ? { vista: piezas.slice(0, PIEZAS_A_LA_VISTA), resto: piezas.slice(PIEZAS_A_LA_VISTA) } : { vista: [...piezas], resto: [] };
}

// ---------- exposiciones ----------

type Expo = Pick<EventoAgenda, "id" | "titulo" | "inicio" | "fin" | "zona" | "clase" | "creado_en" | "horario">;

/**
 * ¿Una exposición está en sus últimos días (cierra en 7 días o menos) o es nueva (abrió o se publicó en los últimos 7)? Null si es una más de las
 * abiertas. La misma regla en la portada de Inicio y en «Tu fin de semana» (OL-547).
 */
export function momentoDeExposicion(e: Pick<Expo, "inicio" | "fin" | "zona" | "creado_en">, ahora: Date): "ultimos" | "nueva" | null {
  const hoy = diaLocal(ahora, e.zona);
  const visita = visitaDeEvento(e.inicio, e.fin, e.zona);
  const cierra = diasEntre(hoy, visita.hasta);
  if (cierra >= 0 && cierra <= DIAS_EXPOSICION) return "ultimos";
  const abrio = diasEntre(visita.desde, hoy);
  const publicada = ahora.getTime() - Date.parse(e.creado_en);
  return (abrio >= 0 && abrio <= DIAS_EXPOSICION) || (publicada >= 0 && publicada <= DIAS_EXPOSICION * DIA_MS) ? "nueva" : null;
}

/**
 * Por qué una exposición se ve sin abrir nada: cierra pronto, es nueva, la marcaste o está destacada. «cierraAntes» es la que sube para completar
 * el mínimo a la vista, sin cumplir nada de lo anterior (OL-542).
 */
export type MotivoALaVista = "ultimos" | "nueva" | "marcada" | "destacada" | "cierraAntes";
/** Inicio enseña siempre al menos 3 exposiciones a la vista (OL-542; founder, 2026-12-22: «Mínimo fijo de tres»). */
export const MINIMO_EXPOSICIONES_A_LA_VISTA = 3;

/**
 * Las exposiciones de la portada (el bloque «Exposiciones · N»; founder, 2026-12-07: «Dices para visitar. Me gustaría que aclararas que son galerías»).
 * N son todas las vigentes de la ciudad (`exposicionesVigentes`: abiertas o que abren en los próximos 7 días). A la vista, solo las que cierran en 7
 * días o menos («Últimos días»), las que abrieron o se publicaron en los últimos 7 («Nueva»), las que la persona marcó (Voy o Me interesa) y las
 * destacadas vigentes; la que cierra antes primero. Las demás, plegadas en «Siguen abiertas», también la que cierra antes primero.
 *
 * `minimo` (OL-542; founder, 2026-12-22: «para las exposiciones no tiene sentido que aparezca plegado, debemos mostrar aun que sea un poco de
 * contenido […] no es util de cara al usuario poner un elemento plegado»; y, entre subir tres solo cuando ninguna cumple o tener siempre tres:
 * «Mínimo fijo de tres»): si las que cumplen la regla son menos que `minimo`, suben a la vista las que faltan de entre las que siguen abiertas (las
 * que cierran antes), con el motivo «cierraAntes» y sin nota; a la vista siguen en orden de cierre. Inicio pide `MINIMO_EXPOSICIONES_A_LA_VISTA`;
 * con 0 (lo que usa Artistas) no sube ninguna.
 *
 * `respuestas` (OL-543; prototipo firmado, regla 4: «“···” en lo que dura, con “Ya fui” y “No me interesa”. Lo que se quita se va de tu Inicio, no
 * de la app»): la exposición que la persona contestó sale del bloque, la marque o no y esté destacada o no: no cuenta en N ni a la vista ni
 * plegada, y se devuelve aparte en `contestadas` (la que cierra antes primero) para el pie «Ya fuiste a 1 · quitaste 2 · Ver». Se quitan ANTES de
 * aplicar `minimo`: si al contestar quedan menos de tres a la vista, sube otra de las que siguen abiertas.
 */
export function exposicionesDeLaPortada<T extends Expo>(
  eventos: readonly T[],
  ahora: Date,
  marcada: (id: string) => boolean = () => false,
  destacadas: ReadonlySet<string> = new Set(),
  minimo = 0,
  respuestas: Respuestas = {},
): { total: number; aLaVista: { evento: T; motivo: MotivoALaVista }[]; plegadas: T[]; contestadas: { evento: T; respuesta: RespuestaEvento }[] } {
  const todas = exposicionesVigentes(eventos, ahora).toSorted(porCierre);
  const contestadas = todas.flatMap((evento) => (respuestas[evento.id] ? [{ evento, respuesta: respuestas[evento.id] }] : []));
  const vigentes = contestadas.length ? todas.filter((e) => !respuestas[e.id]) : todas;
  const aLaVista: { evento: T; motivo: MotivoALaVista }[] = [];
  const plegadas: T[] = [];
  for (const e of vigentes) {
    const motivo: MotivoALaVista | null = momentoDeExposicion(e, ahora) ?? (marcada(e.id) ? "marcada" : destacadas.has(e.id) ? "destacada" : null);
    if (motivo) aLaVista.push({ evento: e, motivo });
    else plegadas.push(e);
  }
  const suben = plegadas.splice(0, Math.max(0, minimo - aLaVista.length)).map((evento) => ({ evento, motivo: "cierraAntes" as const }));
  return { total: vigentes.length, aLaVista: suben.length > 0 ? [...aLaVista, ...suben].toSorted((a, b) => porCierre(a.evento, b.evento)) : aLaVista, plegadas, contestadas };
}

/**
 * Los días de la portada sin lo contestado (OL-543; founder, 2026-12-22, a cómo se dice «Ya fui» a un taller dentro de Inicio: «“···” en sus
 * renglones»). Un taller sale en Inicio por sesiones, una en cada día: al contestarle («Ya fui» o «No me interesa», en su renglón o en su ficha)
 * salen de «Hoy» y de los días todas las sesiones que le faltan. `lista` es la de la portada (una entrada por sesión); `contestadas` trae cada
 * evento contestado una sola vez, en el orden en que salía, para el pie «Ya fuiste a 1 · quitaste 2 · Ver» y su «Deshacer». Lo contestado que
 * ya no saldría (terminó) no está en `lista` y no cuenta.
 */
export function diasSinLoContestado<T extends { id: string }>(lista: readonly T[], respuestas: Respuestas = {}): { lista: T[]; contestadas: { evento: T; respuesta: RespuestaEvento }[] } {
  const contestadas = new Map<string, { evento: T; respuesta: RespuestaEvento }>();
  for (const evento of lista) if (respuestas[evento.id] && !contestadas.has(evento.id)) contestadas.set(evento.id, { evento, respuesta: respuestas[evento.id] });
  return { lista: lista.filter((e) => !contestadas.has(e.id)), contestadas: [...contestadas.values()] };
}

/**
 * La línea de cuándo de una exposición a la vista: «Últimos días · hasta el mié 9 de dic», «Nueva · hasta el jue 31 de dic»; null en las demás (su
 * renglón dice «Hasta el …», como en «Siguen abiertas»).
 */
export function cuandoDeExposicion(e: Pick<EventoAgenda, "inicio" | "fin" | "zona">, motivo: MotivoALaVista, ahora: Date): string | null {
  if (motivo !== "ultimos" && motivo !== "nueva") return null;
  const hasta = `hasta el ${diaConMesDe(visitaDeEvento(e.inicio, e.fin, e.zona).hasta, ahora, e.zona)}`;
  return `${motivo === "ultimos" ? "Últimos días" : "Nueva"} · ${hasta}`;
}

/** «14 exposiciones», «1 exposición». */
export const textoExposiciones = (n: number): string => `${n} ${n === 1 ? "exposición" : "exposiciones"}`;

// ---------- recién anunciado ----------

/**
 * «Recién anunciado»: lo nuevo del carril «Nuevos eventos» (lo publicado en los últimos 7 días; el teléfono quita lo que esa persona ya vio, `CarrilNuevos`),
 * pero solo lo que pasa después de `ultimoDia` (el último día de lo que enseña la portada de entrada), para no repetir lo de abajo. Sin festivales
 * (un festival no sale por ser nuevo, OL-347; sus actos sí, juntos en su tarjeta). Cada uno en su próximo día. El mínimo (2 piezas) lo cuenta el
 * teléfono, tras quitar lo visto.
 */
export function recienAnunciado(eventos: readonly EventoAgenda[], ultimoDia: string, ahora: Date): EventoAgenda[] {
  return eventosNuevos([...eventos], corteNuevos(null, ahora))
    .filter((e) => !esMarco(e) && diaLocal(new Date(e.inicio), e.zona) > ultimoDia)
    .map((e) => proximaOcurrencia(e, ahora));
}

/**
 * Las tarjetas de «Recién anunciado», como las armaba el carril «Nuevos eventos» (OL-385): cada una con cuándo se publicó y con quién va (`grupoDe`), y
 * aparte la tarjeta de cada festival con actos nuevos (aunque el festival no sea nuevo), que el teléfono junta tras quitar lo ya visto.
 */
export function tarjetasRecien(nuevos: readonly EventoAgenda[], todos: readonly EventoAgenda[], ahora: Date): { tarjetas: (TarjetaConFecha & { creado_en: string; grupo: string | null })[]; festivales: Record<string, TarjetaConFecha & { creado_en: string }> } {
  const marcos = marcosDe(todos);
  const festival = nombreDeFestival(todos);
  const tarjetas = nuevos.map((e) => ({ ...tarjetaDeInicio(e, ahora, festival(e)), creado_en: e.creado_en, grupo: grupoDe(e, marcos) }));
  const ids = [...new Set(nuevos.flatMap((e) => (e.evento_padre_id && marcos.has(e.evento_padre_id) ? [e.evento_padre_id] : [])))];
  const festivales = Object.fromEntries(ids.map((id) => [id, { ...tarjetaDeInicio(marcos.get(id)!, ahora), creado_en: marcos.get(id)!.creado_en }]));
  return { tarjetas, festivales };
}
