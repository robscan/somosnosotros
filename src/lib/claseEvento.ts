import { FIN_DEL_DIA } from "./calendario";
import type { Clase } from "./eventos";
import { diaConMesDe, diaLocal, esDeVariosDias, esUnaNoche, eventoPaso, fechaCortaDeFicha, horaDeReloj, horasDelEvento, localAIso, rangoCorto, rangoDeReloj, terminaDe, textoDePeriodo, ZONA_INICIAL } from "./fechas";
import { estructurar, textoRangos, type Dia, type Franja, type Rango } from "./horarioLugar";
import type { HorarioDia } from "./sesionesEvento";

/**
 * Las fechas y el horario de cada forma de ocurrir (OL-321; doc 55 §1 y §3), sin DOM: cómo se guarda y cómo se lee una exposición, un taller y
 * un festival con las columnas de siempre (`inicio`, `fin`), para que la agenda, las búsquedas y los avisos no cambien.
 *
 * - **Exposición**: `inicio` es su primer día de visita (00:00 en su zona) y `fin` el final del día de cierre (23:59, la regla de «acaba con su
 *   último día» de la app): pasa al terminar ese día. Su horario es el propio (`eventos_horarios`) o, sin él, el de su lugar
 *   (`lugares_horarios`); sin ninguno, «Horario por confirmar»: no se inventa.
 * - **Taller**: sus sesiones en días sueltos (`eventos_sesiones`); `inicio`/`fin` de la primera y la última.
 * - **Festival**: del primer al último acto registrado (la base lo recalcula al cambiar su programa).
 */

/** Los días que se puede visitar una exposición: el primero y el de cierre (YYYY-MM-DD, inclusivo). */
export type Visita = { desde: string; hasta: string };

/** El inicio y el fin de una exposición, «YYYY-MM-DDTHH:MM» en la hora del sitio: del primer minuto del primer día al último del de cierre. */
export const periodoDeVisita = ({ desde, hasta }: Visita): { inicio: string; fin: string } => ({ inicio: `${desde}T00:00`, fin: `${hasta}T${FIN_DEL_DIA}` });

/** Los días de visita de una exposición guardada: el de su inicio y el de su fin, en su zona (sin fin, uno solo). */
export function visitaDeEvento(inicio: string, fin: string | null, zona: string = ZONA_INICIAL): Visita {
  const desde = diaLocal(new Date(inicio), zona);
  return { desde, hasta: fin ? diaLocal(new Date(fin), zona) : desde };
}

/** Lo que dice una exposición de la que no se sabe el horario (la ficha, las tarjetas, la agenda): no se inventa. */
export const HORARIO_POR_CONFIRMAR = "Horario por confirmar";

/** De dónde sale el horario de una exposición: el suyo, el de su lugar o ninguno («Horario por confirmar»). */
export type OrigenHorario = "propio" | "lugar" | null;

/** Las franjas que valen: las propias si tiene alguna con días; si no, las del lugar; sin ninguna, vacío y sin origen. */
export function horarioEfectivo(propio: readonly Franja[] | null | undefined, delLugar: readonly Franja[] | null | undefined): { franjas: Franja[]; origen: OrigenHorario } {
  const conDias = (f: readonly Franja[] | null | undefined) => (f ?? []).filter((x) => x.dias.length > 0);
  if (conDias(propio).length) return { franjas: conDias(propio), origen: "propio" };
  if (conDias(delLugar).length) return { franjas: conDias(delLugar), origen: "lugar" };
  return { franjas: [], origen: null };
}

/** El día de la semana de un día de calendario: 1 = lunes … 7 = domingo, como en la base. */
export function diaDeSemana(dia: string): Dia {
  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
  return (semana === 0 ? 7 : semana) as Dia;
}

/** Las horas de un día de la semana según el horario ya estructurado (las franjas encimadas, unidas); vacío si ese día cierra o no hay horario. */
export function rangosDelDia(franjas: readonly Franja[], dia: Dia): Rango[] {
  return estructurar(franjas).grupos.find((g) => g.dias.includes(dia))?.rangos ?? [];
}

/** ¿La exposición se puede visitar ese día? Entre su primer día y el de cierre, ambos incluidos. */
export const enVisita = (visita: Visita, dia: string): boolean => dia >= visita.desde && dia <= visita.hasta;

/**
 * Lo que dice de hoy (la ficha, «Publicado»): «Abre hoy 10:00 am–6:00 pm», «Hoy cierra» o «Horario por confirmar»; null fuera del periodo
 * de visita (antes de abrir o ya cerrada), donde «hoy» no dice nada.
 */
export function textoHoy(visita: Visita, franjas: readonly Franja[], hoy: string): string | null {
  if (!enVisita(visita, hoy)) return null;
  if (!franjas.some((f) => f.dias.length)) return HORARIO_POR_CONFIRMAR;
  const rangos = rangosDelDia(franjas, diaDeSemana(hoy));
  return rangos.length ? `Abre hoy ${textoRangos(rangos)}` : "Hoy cierra";
}

/** «Hasta el dom 30 de nov» o, antes de abrir, «Del 6 al 30 de nov»: la regla de todo periodo (`textoDePeriodo`, OL-409 «U»). `hoy` es
 *  YYYY-MM-DD en la zona. */
export function textoVisita(visita: Visita, hoy: string, ahora: Date = new Date(), zona: string = ZONA_INICIAL): string {
  return textoDePeriodo(visita.desde, visita.hasta, ahora, zona, hoy);
}

/**
 * El cuándo de una exposición o del marco de un festival en todas las superficies (OL-409, firma del founder, «U»): en curso «Hasta el …», por
 * venir «Del … al …» (`textoDePeriodo`). La exposición, por sus días de visita (`visitaDeEvento`); el festival, de su primer acto al último
 * (`ultimoDiaDelPeriodo`: un fin a la medianoche es el final del día anterior); un festival de una noche que acaba de madrugada, ese día con sus
 * horas (`textoDeUnaNoche`, OL-418). Lo demás (un evento, un taller) no tiene periodo: su día y su hora.
 */
export function cuandoDePeriodo(e: { inicio: string; fin: string | null; zona: string; clase?: Clase | null }, ahora: Date = new Date()): string {
  const desde = diaLocal(new Date(e.inicio), e.zona);
  if (e.clase === "exposicion") return textoDePeriodo(desde, visitaDeEvento(e.inicio, e.fin, e.zona).hasta, ahora, e.zona);
  return textoDeUnaNoche(e.inicio, e.fin, e.zona, ahora) ?? textoDePeriodo(desde, ultimoDiaDelPeriodo(e.inicio, e.fin, e.zona), ahora, e.zona);
}

/**
 * La línea de una exposición (ficha, compartir, «Publicado»; doc 55 §3): «Hasta el dom 30 de nov · Abre hoy 10:00 am–6:00 pm», o con
 * «Horario por confirmar»; antes de abrir, sus días.
 */
export function lineaDeExposicion(evento: { inicio: string; fin: string | null; zona: string }, franjas: readonly Franja[], ahora: Date = new Date()): string {
  const visita = visitaDeEvento(evento.inicio, evento.fin, evento.zona);
  const hoy = diaLocal(ahora, evento.zona);
  return [textoVisita(visita, hoy, ahora, evento.zona), textoHoy(visita, franjas, hoy)].filter(Boolean).join(" · ");
}

/** Los números de la ficha de una exposición (`ui/Kpi`): «Hasta» con su día y «Hoy» con sus horas («10:00 am–6:00 pm», `rangoDeReloj`, OL-418),
 *  «Cerrado» o «Por confirmar»; fuera del periodo, sus días. Los días llevan su año si no es el actual (OL-541). */
export function kpisDeExposicion(evento: { inicio: string; fin: string | null; zona: string }, franjas: readonly Franja[], ahora: Date = new Date()): { hasta: string; hoy: { etiqueta: string; valor: string } } {
  const visita = visitaDeEvento(evento.inicio, evento.fin, evento.zona);
  const hoy = diaLocal(ahora, evento.zona);
  const hasta = fechaCortaDeFicha(localAIso(`${visita.hasta}T12:00`, evento.zona) ?? evento.inicio, ahora, evento.zona);
  if (hoy < visita.desde) return { hasta, hoy: { etiqueta: "Abre", valor: fechaCortaDeFicha(evento.inicio, ahora, evento.zona) } };
  if (!franjas.some((f) => f.dias.length)) return { hasta, hoy: { etiqueta: "Horario", valor: "Por confirmar" } };
  const rangos = rangosDelDia(franjas, diaDeSemana(hoy));
  return { hasta, hoy: { etiqueta: "Hoy", valor: rangos.length ? rangoDeReloj(rangos[0].abre, rangos[rangos.length - 1].cierra) : "Cerrado" } };
}

/** El horario de cada sesión de un taller: un día por sesión, en orden y sin repetir, con la misma hora de inicio y de fin (`fin` vacío es «Sin hora de fin»). */
export const horariosDeTaller = (dias: readonly string[], hora: string, fin: string): HorarioDia[] => [...new Set(dias)].sort().map((dia) => ({ dia, hora, fin }));

const semanaCorta = (dia: string): string => new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "short" }).format(new Date(`${dia}T12:00:00Z`)).replace(/[.,]/g, "");
const mesDe = (dia: string): string => new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", month: "short" }).format(new Date(`${dia}T12:00:00Z`)).replace(/[.,]/g, "");
const lista = new Intl.ListFormat("es", { type: "conjunction" });

/**
 * Las sesiones de un taller en una línea («Revisa», el paso de las sesiones): «3 sesiones · sáb 10, sáb 17 y sáb 24 de oct · 10:00 am»; con
 * horas distintas, «· horario por sesión». Los días de un mismo mes llevan el mes una vez, al final; el año solo si no es el de `hoy`.
 */
export function resumenTaller(horarios: readonly HorarioDia[], hoy: string): string {
  const dias = [...horarios].sort((a, b) => a.dia.localeCompare(b.dia));
  if (!dias.length) return "";
  const porMes: string[][] = [];
  let mes = "";
  for (const h of dias) {
    const clave = h.dia.slice(0, 7);
    if (clave !== mes) porMes.push([]);
    mes = clave;
    porMes[porMes.length - 1].push(h.dia);
  }
  const texto = lista.format(
    porMes.map((grupo) => {
      const ultimo = grupo[grupo.length - 1];
      const anio = ultimo.slice(0, 4) === hoy.slice(0, 4) ? "" : ` de ${ultimo.slice(0, 4)}`;
      return `${lista.format(grupo.map((d) => `${semanaCorta(d)} ${Number(d.slice(8, 10))}`))} de ${mesDe(ultimo)}${anio}`;
    }),
  );
  const iguales = dias.every((h) => h.hora === dias[0].hora && h.fin === dias[0].fin);
  const hora = iguales ? (dias[0].fin ? rangoDeReloj(dias[0].hora, dias[0].fin) : horaDeReloj(dias[0].hora)) : "horario por sesión";
  return `${dias.length} ${dias.length === 1 ? "sesión" : "sesiones"} · ${texto} · ${hora}`;
}

/**
 * La línea de un taller bajo su título en la cabecera oscura (OL-351): cuándo y dónde, lo que sus números («Sesiones · Costo · Van») no dicen.
 * En un día, ese día y sus horas («jue 8 de oct · 5:00–7:00 pm · Foro lunaria», `horasDelEvento`); en varios (varias sesiones o un taller de
 * corrido), sus días («Del 9 al 13 de oct · Foro lunaria»): las horas de cada sesión van en «Sesiones».
 */
export function lineaDeTaller(evento: { inicio: string; fin: string | null; zona: string }, sitio: string | null, ahora: Date = new Date()): string {
  const dia = diaLocal(new Date(evento.inicio), evento.zona);
  const cuando = ultimoDiaDelPeriodo(evento.inicio, evento.fin, evento.zona) > dia ? rangoDelPeriodo(evento.inicio, evento.fin, evento.zona, ahora) : `${diaConMesDe(dia, ahora, evento.zona)} · ${horasDelEvento(evento.inicio, evento.fin, evento.zona)}`;
  return [cuando, sitio].filter(Boolean).join(" · ");
}

/**
 * Hasta dónde cuenta un acto en el periodo de su festival (OL-362, founder 2026-10-09): con hora de fin, su fin, aunque cruce la medianoche;
 * sin ella, 3 h después de empezar (`terminaDe`) sin pasar de la medianoche que cierra su día, en su zona. Así un último acto a las 22:00 sin
 * fin no le suma un día al rango («Del 12 al 14 de nov»): la medianoche exacta es el final del día anterior (`ultimoDiaDelPeriodo`). La base
 * dice lo mismo en `fin_en_programa` (migración 20261009130000), que usa `recalcular_festival` para guardar el fin del marco.
 */
export function finEnPrograma(inicio: string, fin: string | null, zona: string = ZONA_INICIAL): string {
  if (fin) return new Date(fin).toISOString();
  const [a, m, d] = diaLocal(new Date(inicio), zona).split("-").map(Number);
  const siguiente = new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
  const medianoche = Date.parse(localAIso(`${siguiente}T00:00`, zona) as string);
  return new Date(Math.min(Date.parse(terminaDe(inicio, null, zona)), medianoche)).toISOString();
}

/** El periodo de un festival: del inicio de su primer acto al final del último (`finEnPrograma`). */
export function periodoDePrograma(actos: readonly { inicio: string; fin: string | null }[], zona: string = ZONA_INICIAL): { inicio: string; fin: string } | null {
  if (!actos.length) return null;
  const inicios = actos.map((a) => Date.parse(a.inicio));
  const fines = actos.map((a) => Date.parse(finEnPrograma(a.inicio, a.fin, zona)));
  return { inicio: new Date(Math.min(...inicios)).toISOString(), fin: new Date(Math.max(...fines)).toISOString() };
}

/**
 * El último día (YYYY-MM-DD, en la zona) de un periodo guardado. Un fin justo a la medianoche es el final del día anterior (así guarda la base el
 * fin de un acto sin hora de fin: `termina`), no un día más; sin fin, el día de inicio. La regla con la que la ficha lee un festival
 * (`rangoDelPeriodo`) y con la que el cartel escribe sus fechas (OL-336: «Ciclo Fellini» terminaba a las 00:00 del 15 y el cartel decía «15»).
 */
export function ultimoDiaDelPeriodo(inicio: string, fin: string | null, zona: string = ZONA_INICIAL): string {
  return fin ? diaLocal(new Date(Math.max(Date.parse(inicio), Date.parse(fin) - 60000)), zona) : diaLocal(new Date(inicio), zona);
}

/**
 * Una noche que acaba de madrugada se dice de una sola manera (OL-418; bitácora 446, UX 6): ese día con sus horas, «sáb 17 de oct · 8:00 pm–2:00 am»,
 * nunca «Del 17 al 18 de oct» ni «sáb 17 oct – dom 18 oct». Null si no es una noche (`esUnaNoche`) o si su fin cae justo a la medianoche, que es el
 * final de su día (`ultimoDiaDelPeriodo`) y se dice con el día solo.
 */
export function textoDeUnaNoche(inicio: string, fin: string | null, zona: string = ZONA_INICIAL, ahora: Date = new Date()): string | null {
  const desde = diaLocal(new Date(inicio), zona);
  if (!esUnaNoche(inicio, fin, zona) || ultimoDiaDelPeriodo(inicio, fin, zona) === desde) return null;
  return `${diaConMesDe(desde, ahora, zona)} · ${horasDelEvento(inicio, fin, zona)}`;
}

/** Los días de un periodo guardado (un festival): «Del 12 al 14 de nov», o un solo día («jue 12 de nov»), con su último día (`ultimoDiaDelPeriodo`);
 *  una noche que acaba de madrugada, ese día con sus horas (`textoDeUnaNoche`). */
export function rangoDelPeriodo(inicio: string, fin: string | null, zona: string = ZONA_INICIAL, ahora: Date = new Date()): string {
  const desde = diaLocal(new Date(inicio), zona);
  const hasta = ultimoDiaDelPeriodo(inicio, fin, zona);
  return textoDeUnaNoche(inicio, fin, zona, ahora) ?? (hasta > desde ? rangoCorto(desde, hasta, diaLocal(ahora, zona)) : diaConMesDe(desde, ahora, zona));
}

/** «Programa registrado: 3 actividades» (el modelo pide decir lo parcial: un festival registra lo que se sabe, no todo su programa). */
export const textoProgramaRegistrado = (n: number): string => `Programa registrado: ${n} ${n === 1 ? "actividad" : "actividades"}`;

/**
 * ¿Ya pasó? La misma regla para todas las clases porque cada una guarda su fin como corresponde (doc 55 §3, «Pasado»): la exposición al terminar
 * su día de cierre, el taller al terminar su última sesión y el festival al terminar su último acto registrado.
 */
export const yaPasoSegunClase = (e: { inicio: string; fin: string | null; zona: string; clase?: Clase }, ahora: Date = new Date()): boolean => eventoPaso(e.inicio, e.fin, ahora, e.zona);

/**
 * La línea bajo el título de un festival sin programa (OL-413): su día y sus horas, como un evento (una noche que cruza la medianoche es un día con
 * su rango, OL-418: «sáb 17 de oct · 8:00 pm–2:00 am · Foro lunaria», `horasDelEvento`), o sus días si dura varios, y su lugar.
 */
export function lineaDeFestivalSinPrograma(evento: { inicio: string; fin: string | null; zona: string }, sitio: string | null, ahora: Date = new Date()): string {
  const dia = diaLocal(new Date(evento.inicio), evento.zona);
  const cuando = esDeVariosDias(evento.inicio, evento.fin, evento.zona) ? rangoDelPeriodo(evento.inicio, evento.fin, evento.zona, ahora) : `${diaConMesDe(dia, ahora, evento.zona)} · ${horasDelEvento(evento.inicio, evento.fin, evento.zona)}`;
  return [cuando, sitio].filter(Boolean).join(" · ");
}

/** Hasta cuántos días un festival sin programa se lista como un evento: los del horario por día (OL-311). */
const DIAS_COMO_EVENTO = 31;

/**
 * ¿Es un festival sin programa que se lista como un evento? (OL-413; definición aprobada por el founder el 18 de octubre: «Festival = un nombre que
 * reúne varias presentaciones; el programa es opcional»). Un festival sin ningún acto publicado (`programa.registrados` 0: se sabe solo si se
 * contaron) de hasta 31 días: Cumbiachella, una noche en un lugar. En las listas va como un evento, en su día (o en cada uno), con su hora, su
 * lugar y su «Voy»; conserva lo de festival (la cabecera oscura, la portada del sistema, la etiqueta «Festival»). Uno más largo sin actos (un
 * festival de meses anunciado sin programa todavía) sigue como marco, con «Programa por confirmar». Sin contar sus actos, no se sabe: como marco.
 */
export function festivalComoEvento(e: { clase?: Clase | null; inicio: string; fin: string | null; zona: string; programa?: { registrados: number } | null }): boolean {
  if (e.clase !== "festival" || e.programa?.registrados !== 0) return false;
  const desde = diaLocal(new Date(e.inicio), e.zona);
  const hasta = ultimoDiaDelPeriodo(e.inicio, e.fin, e.zona);
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000) + 1 <= DIAS_COMO_EVENTO;
}

/**
 * «Me interesa» en vez de «Voy» para lo que no se vive un día concreto: una exposición o un festival (doc 55 §5, punto 2: no se inventa un día). Un
 * festival sin programa que va como evento (`comoEvento`, OL-413: `festivalComoEvento`) sí pasa un día a una hora: lleva «Voy».
 */
export const soloInteres = (clase: Clase | null | undefined, comoEvento = false): boolean => !comoEvento && (clase === "exposicion" || clase === "festival");
