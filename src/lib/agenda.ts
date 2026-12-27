import { abreEnRango, entraEnQue, esExposicion, marcosDe, paraVisitarEseDia, porCierre, queDe, QUES, type Que } from "./agendaPorClase";
import { ocupaRango } from "./calendario";
import type { Agenda } from "./cargarAgenda";
import { cuandoDeUrl, etiquetaCuando, type Cuando } from "./cuando";
import type { Clase, EventoResumen } from "./eventos";
import type { Franja } from "./horarioLugar";
import { costoOpcional, costoSabido, nombreSitio, type ClaseDeCosto } from "./eventos";
import { diaCorto, diaLocal, localAIso, ZONA_INICIAL } from "./fechas";
import type { Puesto } from "./filtros";
import { compararNombres, normalizarNombre } from "./lugares";
import { ocurrenciasDeLista, type DatosOcurrencia } from "./ocurrencias";
import { agruparSeries, cabezaDe, type Pieza } from "./series";
import type { SesionGuardada } from "./sesionesEvento";

/** Lo que la agenda del inicio necesita de cada evento, además del resumen. */
export type EventoAgenda = EventoResumen & {
  creado_en: string;
  /** Cuántas personas dijeron "Voy"; null si el recuento no está disponible. */
  van: number | null;
  /** Su horario por día (`eventos_sesiones`, OL-311), solo si lo tiene y todavía vale (`sesionesVigentes`): la agenda lo reparte en sus días (`lib/ocurrencias`). */
  sesiones?: SesionGuardada[];
  /** Solo en lo que sale de repartir un evento en sus días (OL-320): el evento visto ese día, con el `inicio` y el `fin` de ese día. */
  ocurrencia?: DatosOcurrencia;
  /** Cómo ocurre (OL-321): sin ella, como hasta ahora, un evento (`puntual`). La agenda la usa para ponerlo donde va (OL-322, `lib/agendaPorClase`). */
  clase?: Clase;
  /** El festival del que es parte (un acto de su programa), si lo es. */
  evento_padre_id?: string | null;
  /** Solo en una exposición: el acto puntual que la inaugura (OL-379). La fila «Ahora» busca su hora entre los eventos cargados. */
  inaugura_id?: string | null;
  /** Es el acto que inaugura una exposición de la misma lista: su costo se puede dejar vacío, y entonces no se sabe (`costoOpcional`). */
  inauguracion?: boolean;
  /** Solo en una exposición: el horario que vale (el suyo o, sin él, el de su lugar; `horarioEfectivo`). Vacío es «Horario por confirmar»; sin la
   *  propiedad, no se cargó y no se dice nada del horario. */
  horario?: Franja[];
  /** Solo en el marco de un festival: cuántos actos tiene publicados (`registrados`, «Programa registrado: N») y, en el carril «Esta semana», cuántos
   *  caen en la semana. */
  programa?: { registrados: number };
};

export type Grupo<T> = { clave: string; titulo: string; eventos: T[] };

type Ordenable = Pick<EventoAgenda, "id" | "titulo" | "inicio">;
/** Lo que hace falta para ordenar por publicación (Nuevos): lo de agenda y cuándo se publicó. */
type Publicable = Ordenable & Pick<EventoAgenda, "creado_en">;
/** Lo que hace falta para agrupar por día: el orden y la zona del evento. */
type Agrupable = Ordenable & Pick<EventoAgenda, "zona">;

/** Los instantes se comparan como instantes: una hora que llega de la base («…+00:00») y una calculada aquí («…Z») son la misma. */
function porInstante(a: string, b: string): number {
  const x = Date.parse(a);
  const y = Date.parse(b);
  return Number.isFinite(x) && Number.isFinite(y) ? x - y : a.localeCompare(b);
}

/**
 * Orden de agenda: por hora y, a la misma hora, por título (alfabético, como Lugares y Artistas) y por id. La base no
 * garantiza el orden de los empates: sin desempate, dos cargas traían en otro orden los eventos de las 19:00 y la
 * memoria de pantalla reponía el scroll sobre otro evento (bitácora 062).
 */
export function compararEventos(a: Ordenable, b: Ordenable): number {
  return porInstante(a.inicio, b.inicio) || compararNombres(a.titulo, b.titulo) || a.id.localeCompare(b.id);
}

/**
 * Agrupa por día, cada evento en el día de su zona: "Hoy", "Mañana" y luego cada día con eventos, en orden.
 * Dentro de cada día van en orden de agenda. Con `desde` (el primer día de un Cuándo), un evento que empezó antes y sigue
 * en curso va en ese primer día, no en el que ya pasó fuera del rango.
 */
export function agruparPorDia<T extends Agrupable>(eventos: T[], ahora: Date = new Date(), desde = ""): Grupo<T>[] {
  const grupos = new Map<string, Grupo<T>>();
  for (const e of [...eventos].sort(compararEventos)) {
    const propio = diaLocal(new Date(e.inicio), e.zona);
    const clave = propio < desde ? desde : propio;
    let g = grupos.get(clave);
    if (!g) {
      g = { clave, titulo: diaCorto(clave === propio ? e.inicio : (localAIso(`${clave}T12:00`, e.zona) ?? e.inicio), ahora, e.zona), eventos: [] };
      grupos.set(clave, g);
    }
    g.eventos.push(e);
  }
  return [...grupos.values()].sort((a, b) => a.clave.localeCompare(b.clave));
}

/** Lo más atrás que Nuevos mira, aunque la última visita sea más vieja (founder, 2026-09-17: «un tope máximo de 7 días»). */
export const DIAS_NUEVOS = 7;
/** Cuántos eventos enseña la pestaña Nuevos: es un resumen de lo último, no una segunda agenda (founder, 2026-09-18). */
export const LIMITE_NUEVOS = 20;

/**
 * Desde cuándo cuenta como nuevo: lo publicado desde la última vez que se miró Nuevos, con el tope de `DIAS_NUEVOS` (founder, 2026-09-17:
 * «mostrar nuevos desde la ultima vez que entraste, pero con un tome máximo de 7 días»). Sin marca, ilegible, o en el futuro porque el
 * teléfono tiene el reloj mal puesto, vale el tope: así un dato roto nunca deja la pestaña vacía.
 */
export function corteNuevos(ultimaVisita: string | number | null | undefined, ahora: Date = new Date()): number {
  const tope = ahora.getTime() - DIAS_NUEVOS * 86400000;
  const visita = ultimaVisita == null || ultimaVisita === "" ? NaN : typeof ultimaVisita === "number" ? ultimaVisita : new Date(ultimaVisita).getTime();
  if (!Number.isFinite(visita) || visita > ahora.getTime()) return tope;
  return Math.max(tope, visita);
}

/** Lo último publicado primero y, a igual publicación, en orden de agenda: dos cargas no lo traen distinto (bitácora 062). */
const porPublicacion = (a: Publicable, b: Publicable) => b.creado_en.localeCompare(a.creado_en) || compararEventos(a, b);

/**
 * Lo nuevo: lo publicado desde `corte` (`corteNuevos`), lo más reciente primero. Es la única definición de «nuevo»: la pestaña Nuevos de
 * Agenda y el carril «Nuevos eventos» de Inicio parten de aquí.
 */
export function eventosNuevos<T extends Publicable>(eventos: T[], corte: number): T[] {
  return eventos.filter((e) => new Date(e.creado_en).getTime() >= corte).toSorted(porPublicacion);
}

/** La zona del teléfono, que es la que decide si algo se publicó «hoy» o «ayer» para quien mira. */
function zonaDelEntorno(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ZONA_INICIAL;
  } catch {
    return ZONA_INICIAL;
  }
}

/**
 * El título del grupo según cuándo se publicó, contado en la zona de quien mira (no en la de la ciudad ni en la del evento): el rótulo
 * habla de cuándo lo viste tú. Son tres y con el tope de 7 días no puede haber un cuarto. El primero no lleva fecha porque no siempre es
 * de hoy: quien vuelve tras tres días ve arriba lo de anteayer (founder, 2026-09-17: «Lo mas nuevo, Publicado ayer, etc»).
 */
export function tituloPublicacion(creadoEn: string, ahora: Date = new Date(), zona: string = zonaDelEntorno()): string {
  const hoy = diaLocal(ahora, zona);
  const dia = diaLocal(new Date(creadoEn), zona);
  // Con el reloj del teléfono atrasado algo puede venir «del futuro»: es lo más reciente, así que va con lo de hoy.
  if (dia >= hoy) return "Lo más nuevo";
  if (dia === diaLocal(new Date(ahora.getTime() - 86400000), zona)) return "Publicado ayer";
  return "Esta semana";
}

/**
 * Nuevos, agrupado por cuándo se publicó y de lo más reciente hacia atrás (el patrón de `/novedades`, con los rótulos que eligió el founder):
 * como se recorre en ese orden, los grupos salen ya en el suyo. `agruparPorDia` no sirve aquí: agrupa y ordena por el día del evento, que es
 * justo el eje que esta pestaña no usa.
 */
export function agruparPorPublicacion<T extends Publicable>(eventos: T[], ahora: Date = new Date(), zona: string = zonaDelEntorno()): Grupo<T>[] {
  const grupos = new Map<string, Grupo<T>>();
  for (const e of eventos.toSorted(porPublicacion)) {
    const titulo = tituloPublicacion(e.creado_en, ahora, zona);
    let g = grupos.get(titulo);
    if (!g) {
      g = { clave: titulo, titulo, eventos: [] };
      grupos.set(titulo, g);
    }
    g.eventos.push(e);
  }
  return [...grupos.values()];
}

/**
 * La pestaña Nuevos por piezas (OL-385, `lib/series`), agrupada como `agruparPorPublicacion`: cada pieza va con lo más reciente de los suyos (`primero`:
 * la lista llega por publicación), así un festival viejo con actos nuevos va donde van sus actos, no donde fue publicado él.
 */
export function agruparPiezasPorPublicacion<T extends Publicable>(piezas: readonly Pieza<T>[], ahora: Date = new Date(), zona: string = zonaDelEntorno()): Grupo<Pieza<T>>[] {
  const grupos = new Map<string, Grupo<Pieza<T>>>();
  for (const p of piezas) {
    const titulo = tituloPublicacion(p.primero.creado_en, ahora, zona);
    let g = grupos.get(titulo);
    if (!g) {
      g = { clave: titulo, titulo, eventos: [] };
      grupos.set(titulo, g);
    }
    g.eventos.push(p);
  }
  return [...grupos.values()];
}

/** "a 600 m" · "a 2.4 km" · "a 12 km". */
export function textoDistancia(km: number): string {
  if (km < 1) return `a ${Math.max(50, Math.round(km * 1000 / 50) * 50)} m`;
  return `a ${km < 10 ? km.toFixed(1).replace(".0", "") : Math.round(km)} km`;
}

/** Cuánto cuesta (la hoja Filtros). Lo que nadie dijo cuánto cuesta no entra en ninguna (`costoSabido`): sale sin este filtro. */
export type Cuanto = ClaseDeCosto;
export const CUANTOS: { clave: Cuanto; etiqueta: string }[] = [
  { clave: "gratis", etiqueta: "Gratis" },
  { clave: "cooperacion", etiqueta: "Cooperación" },
  { clave: "costo", etiqueta: "Con costo" },
];
function cuesta(e: Pick<EventoAgenda, "precio" | "clase" | "evento_padre_id" | "inauguracion">, cuanto: readonly Cuanto[] = []): boolean {
  const clase = costoSabido(e.precio, costoOpcional(e));
  return cuanto.length === 0 || (clase !== null && cuanto.includes(clase));
}

/**
 * Lo que la persona puso en la fila de contexto de Agenda (y de Inicio): Cuándo, Cuánto, si solo lo que sigue y «Qué» (OL-322: eventos,
 * exposiciones, talleres o festivales; sin él, o «todo», lo de siempre).
 */
export type FiltrosAgenda = { cuando: Cuando | null; cuanto: Cuanto[]; siguiendo: boolean; que?: Que };
/** Los valores que acepta `?filtro=` en Agenda (hoy uno: solo lo que sigue); lo demás se ignora. */
export const FILTROS_DE_URL = ["siguiendo"] as const;
export const SIN_FILTROS: FiltrosAgenda = { cuando: null, cuanto: [], siguiendo: false };

/** El «Qué» puesto, «todo» si no hay. */
export const queDeFiltros = (f: Pick<FiltrosAgenda, "que">): Que => f.que ?? "todo";

/** «Solo lo que sigo» existe solo con sesión: sin ella, un valor que llegue en la URL no cuenta y la lista lo enseña todo. */
export const sinSeguirSinSesion = (f: FiltrosAgenda, conSesion: boolean): FiltrosAgenda => (conSesion || !f.siguiendo ? f : { ...f, siguiendo: false });

/**
 * A Agenda con esos filtros, y en su pestaña Nuevos si se pide (`?ver=nuevos`: sin el parámetro, Todos). Los filtros y la pestaña viven en la
 * dirección, que se reemplaza sin apilar historial.
 */
export function hrefAgenda(f: FiltrosAgenda, ciudad?: string | null, nuevos = false): string {
  const consulta = consultaDeFiltros(f, ciudad, nuevos);
  return consulta ? `/agenda?${consulta}` : "/agenda";
}

/**
 * Inicio con esos filtros (OL-521): Cuándo y Filtros filtran Inicio mismo, sin mandar a Agenda; la dirección se reemplaza sin apilar historial y es
 * la misma consulta que entiende Agenda (`filtrosDeUrl`), así un enlace viejo `/agenda?...` y uno nuevo `/?...` dicen lo mismo.
 */
export function hrefInicio(f: FiltrosAgenda, ciudad?: string | null): string {
  const consulta = consultaDeFiltros(f, ciudad);
  return consulta ? `/?${consulta}` : "/";
}

function consultaDeFiltros(f: FiltrosAgenda, ciudad?: string | null, nuevos = false): string {
  const p = new URLSearchParams();
  if (ciudad) p.set("ciudad", ciudad);
  if (nuevos) p.set("ver", "nuevos");
  if (f.cuando) {
    p.set("desde", f.cuando.desde);
    if (f.cuando.hasta !== f.cuando.desde) p.set("hasta", f.cuando.hasta);
  }
  if (f.cuanto.length > 0) p.set("cuanto", f.cuanto.join(","));
  if (f.siguiendo) p.set("filtro", FILTROS_DE_URL[0]);
  if (queDeFiltros(f) !== "todo") p.set("que", queDeFiltros(f));
  return p.toString();
}

/** Los filtros que llegan en la URL de Inicio o de Agenda; lo que no se reconoce (un enlace viejo, `?filtro=cercanos`) se ignora. */
export function filtrosDeUrl(p: { desde?: string; hasta?: string; cuanto?: string; filtro?: string; que?: string }): FiltrosAgenda {
  const cuantos = (p.cuanto ?? "").split(",");
  return ponerQue({ cuando: cuandoDeUrl(p.desde, p.hasta), cuanto: CUANTOS.map((c) => c.clave).filter((c) => cuantos.includes(c)), siguiendo: p.filtro === FILTROS_DE_URL[0] }, p.que);
}

/** Los filtros con ese «Qué» (lo que no se reconoce es «todo»): con «todo», sin la propiedad, así los filtros de siempre quedan como estaban. */
export function ponerQue(f: FiltrosAgenda, que: unknown): FiltrosAgenda {
  const elegido = queDe(que);
  const resto: FiltrosAgenda = { cuando: f.cuando, cuanto: f.cuanto, siguiendo: f.siguiendo };
  return elegido === "todo" ? resto : { ...resto, que: elegido };
}

/** Todo lo puesto, una cosa por chip y la fecha primero: lo que lleva su ✕ en la segunda fila de `ui/Cabecera` (OL-548). */
export function puestosDe(f: FiltrosAgenda, hoy: string, zona: string): Puesto<FiltrosAgenda>[] {
  const que = QUES.find((q) => q.clave === queDeFiltros(f) && q.clave !== "todo");
  return [
    ...(f.cuando ? [{ clave: "cuando", etiqueta: etiquetaCuando(f.cuando, hoy, zona), sin: { ...f, cuando: null } }] : []),
    ...(que ? [{ clave: que.clave, etiqueta: que.etiqueta, sin: ponerQue(f, "todo") }] : []),
    ...CUANTOS.filter((c) => f.cuanto.includes(c.clave)).map((c) => ({ clave: c.clave, etiqueta: c.etiqueta, sin: { ...f, cuanto: f.cuanto.filter((x) => x !== c.clave) } })),
    ...(f.siguiendo ? [{ clave: "siguiendo", etiqueta: "Solo lo que sigo", sin: { ...f, siguiendo: false } }] : []),
  ];
}

/** Lo que decide qué eventos entran a la lista de Agenda (y a «Tus favoritos» de Inicio). */
export type ContextoFiltro = {
  /** Solo lo que sigue la persona: los eventos de sus lugares y los de los artistas que sigue. */
  siguiendo: boolean;
  /** Lugares que sigue; null si no hay sesión. */
  seguidos: string[] | null;
  /** Eventos en los que se presenta un artista que sigue (Artistas, decisión 10). */
  eventosSeguidos?: string[];
  /** Los días elegidos con Cuándo, o null: un evento cuenta en cada día que ocupa, en la zona del propio evento. */
  cuando: Cuando | null;
  /** Las clases de costo elegidas (gratis, cooperación, con costo); vacío o sin él, cualquier precio. */
  cuanto?: readonly Cuanto[];
  /** La pestaña Nuevos: solo lo publicado desde ese instante (`corteNuevos`), lo más reciente primero, una pieza por serie (`piezasNuevas`) y con el
   *  tope de `LIMITE_NUEVOS`; sin él, toda la agenda. */
  nuevosDesde?: number;
  /** En Nuevos, los festivales cargados (aunque no sean nuevos ni pasen los filtros): el de un acto nuevo se busca aquí. Sin él, los de la lista. */
  marcos?: ReadonlyMap<string, EventoAgenda>;
};

/**
 * Aplica los filtros de Agenda. La lista va en orden de agenda sin importar cómo llegue de la base (con un día elegido se
 * pinta tal cual); en Nuevos (`nuevosDesde`), en orden de publicación: los filtros valen igual en las dos pestañas y el tope se aplica
 * después de ellos.
 */
export function filtrarAgenda<T extends EventoAgenda>(eventos: T[], ctx: ContextoFiltro): T[] {
  // Un evento de varios días cuenta en cada día que ocupa (OL-218, `ocupaRango`): sin esto, el calendario podía marcar
  // un día como "disponible" (por un evento que lo ocupa sin empezar ahí) y, al elegirlo, la lista salía vacía —
  // confirmado con un evento de ejemplo del 6 al 8 de octubre, bitácora 247.
  let lista = eventos.filter((e) => (!ctx.cuando || ocupaRango(e, ctx.cuando.desde, ctx.cuando.hasta)) && cuesta(e, ctx.cuanto)).sort(compararEventos);
  if (ctx.siguiendo) lista = lista.filter(loSigue(ctx));
  // En Nuevos, lo que se cuenta y se enseña son piezas (OL-385): cada una por lo que la representa (`cabezaDe`).
  return ctx.nuevosDesde === undefined ? lista : piezasNuevas(lista, ctx.nuevosDesde, ctx.marcos as ReadonlyMap<string, T> | undefined).map(cabezaDe);
}

/**
 * Nuevos por piezas (OL-385): lo publicado desde `desde`, lo más reciente primero, juntado con `agruparSeries` después de saber qué es nuevo y antes
 * del tope (el tope cuenta piezas). Los actos de un festival van en la pieza de su festival, sea nuevo el festival (antes, OL-322, `plegarActos`) o
 * no (lo buscado en `marcos`); las funciones de lo mismo, en una serie.
 */
export function piezasNuevas<T extends EventoAgenda>(lista: T[], desde: number, marcos: ReadonlyMap<string, T> = marcosDe(lista)): Pieza<T>[] {
  return agruparSeries(eventosNuevos(lista, desde), marcos).slice(0, LIMITE_NUEVOS);
}

/** «Solo lo que sigo»: los eventos de sus lugares y aquellos en los que se presenta un artista que sigue. */
function loSigue(ctx: Pick<ContextoFiltro, "seguidos" | "eventosSeguidos">) {
  const lugares = new Set(ctx.seguidos ?? []);
  const porArtista = new Set(ctx.eventosSeguidos ?? []);
  return (e: Pick<EventoAgenda, "id" | "lugar_id">) => (!!e.lugar_id && lugares.has(e.lugar_id)) || porArtista.has(e.id);
}

/** Un evento y los nombres de los artistas que se presentan: el buscador único (`app/accionesBuscar.ts`) busca también por ellos. */
export type EventoBuscable = EventoAgenda & { artistas: string[] };

/**
 * Buscador de los eventos (pedido del founder, 2026-09-15; hoy lo usa el buscador único, `app/accionesBuscar.ts`): por título,
 * sitio o artista, escrito a medias, sin importar acentos ni mayúsculas; cada palabra escrita tiene que estar («jazz museo» halla
 * el jazz del museo).
 */
export function buscarEventos<T extends Pick<EventoBuscable, "titulo" | "lugar" | "sitio_texto" | "sitio_direccion" | "sitio_reservado" | "artistas" | "sedes">>(eventos: T[], busqueda: string): T[] {
  const palabras = normalizarNombre(busqueda).split(" ").filter(Boolean);
  if (palabras.length === 0) return eventos;
  return eventos.filter((e) => {
    // Un festival se halla por cualquiera de sus sedes (OL-339), no por «Varias sedes».
    const sitio = e.sedes?.length ? e.sedes.map((s) => s.nombre).join(" ") : nombreSitio(e);
    const texto = normalizarNombre(`${e.titulo} ${sitio} ${e.artistas.join(" ")}`);
    return palabras.every((p) => texto.includes(p));
  });
}

/**
 * Lo que Agenda lista con esos filtros, en orden de agenda (o, en Nuevos, `nuevosDesde`, lo último publicado primero). La lista y el número de
 * cada opción de las hojas salen de aquí (`lib/filtrosAgenda`): lo que dice la opción es lo que se ve al tocarla, en la pestaña que se está viendo.
 *
 * Todos lista cada día en que pasa algo (OL-320, `lib/ocurrencias`): un evento con horario por día, o de varios días, sale en cada uno, con su
 * hora de ese día, y el que ya pasó no sale; el número cuenta esos renglones. Nuevos, en cambio, lista eventos (cada uno
 * una vez, por cuándo se publicó), aunque el filtro de Cuándo sí mira los días que ocupa cada uno.
 *
 * Por clase (OL-322): en Todos, una exposición no es un renglón (va aparte: `exposicionesEnAgenda`) y el
 * marco de un festival tampoco (es la cabecera del bloque de sus actos, `componerDia`); las sesiones de un taller y los actos sí. En Nuevos, la
 * exposición y el marco son un evento más y los actos de un festival nuevo se pliegan en él. «Qué» elige la clase (`entraEnQue`).
 */
export function listarAgenda(agenda: DatosAgenda, filtros: FiltrosAgenda, nuevosDesde?: number, ahora: Date = new Date()): EventoAgenda[] {
  if (nuevosDesde !== undefined) return listarNuevos(agenda, filtros, nuevosDesde).map(cabezaDe);
  const que = queDeFiltros(filtros);
  return filtrarAgenda(ocurrenciasDeLista(agenda.eventos, ahora).filter((e) => entraEnQue(e, que)), { siguiendo: filtros.siguiendo, seguidos: agenda.seguidos, eventosSeguidos: agenda.eventosSeguidos, cuando: filtros.cuando, cuanto: filtros.cuanto });
}

/**
 * La pestaña Nuevos por piezas (OL-385): lo que pinta (`AgendaNuevos`) y lo que cuentan las opciones de sus hojas (`listarAgenda`, que da la cabeza de
 * cada una). Los mismos filtros de Todos; el festival de un acto nuevo se busca entre todo lo cargado, aunque no sea nuevo ni pase los filtros.
 */
export function listarNuevos(agenda: DatosAgenda, filtros: FiltrosAgenda, nuevosDesde: number): Pieza<EventoAgenda>[] {
  const que = queDeFiltros(filtros);
  const lista = filtrarAgenda(agenda.eventos.filter((e) => entraEnQue(e, que)), { siguiendo: filtros.siguiendo, seguidos: agenda.seguidos, eventosSeguidos: agenda.eventosSeguidos, cuando: filtros.cuando, cuanto: filtros.cuanto });
  return piezasNuevas(lista, nuevosDesde, marcosDe(agenda.eventos));
}

/** Lo que hace falta para filtrar la agenda y para contarla. */
export type DatosAgenda = Pick<Agenda, "eventos" | "seguidos" | "eventosSeguidos">;

/**
 * Las exposiciones que cumplen los filtros (con «Festivales», las que son parte de uno). Las de un solo día, como en «Exposiciones para visitar hoy»
 * (`paraVisitarEseDia`, OL-381): primero las que abren según su horario y luego las que no lo tienen. Sin fecha, todas las que no han cerrado, y con
 * varios días, las que abren alguno; la que cierra antes, primero. Las que ya cerraron las quita la base (`termina`).
 */
export function exposicionesEnAgenda(agenda: DatosAgenda, filtros: FiltrosAgenda): EventoAgenda[] {
  const { cuando, cuanto, siguiendo } = filtros;
  const sigue = loSigue(agenda);
  const cumplen = agenda.eventos.filter((e) => esExposicion(e) && entraEnQue(e, queDeFiltros(filtros)) && cuesta(e, cuanto) && (!siguiendo || sigue(e)));
  if (cuando?.desde && cuando.desde === cuando.hasta) return paraVisitarEseDia(cumplen, cuando.desde);
  return cumplen.filter((e) => !cuando || abreEnRango(e, cuando.desde, cuando.hasta)).toSorted(porCierre);
}

/** ¿Cumple lo puesto este evento, en su función de ese día? Una exposición, si se puede visitar alguno de los días elegidos, aunque no abra el primero. */
export function cumpleFiltros(agenda: DatosAgenda, evento: EventoAgenda, dia: string, filtros: FiltrosAgenda, ahora: Date = new Date()): boolean {
  const solo = { ...agenda, eventos: [evento] };
  if (esExposicion(evento)) return exposicionesEnAgenda(solo, filtros).length > 0;
  return listarAgenda(solo, filtros, undefined, ahora).some((o) => o.ocurrencia?.dia === dia);
}
