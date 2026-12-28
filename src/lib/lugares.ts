import { diasActivosCalendario, sumarDiasIso } from "./calendario";
import { CIUDAD_INICIAL, ciudadCanonica, SIN_CIUDAD } from "./ciudad";
import { DIAS_ESTA_SEMANA } from "./cuando";
import { distanciaKm, type Punto } from "./geo";
import { limpiar } from "./formulario";
import { enlacesDesdeJson, type Enlace } from "./enlaces";
import { cuandoDePeriodo } from "./claseEvento";
import { cortoDeClase, type Clase } from "./eventos";
import { queAcortan, type Opcion, type Puesto } from "./filtros";
import { conMayuscula, diaConMesDe, diaLocal, diaPin, formatearCuando } from "./fechas";
import { imagenPermitida } from "./imagenes";
import type { Origen } from "./origen";
import { LIMITES_LUGAR } from "./limites";

export const TIPOS = [
  { valor: "casa_de_cultura", etiqueta: "Casa de cultura" },
  { valor: "museo", etiqueta: "Museo" },
  { valor: "foro", etiqueta: "Foro" },
  { valor: "galeria", etiqueta: "Galería" },
  { valor: "escuela", etiqueta: "Escuela" },
  { valor: "colectivo", etiqueta: "Colectivo" },
  { valor: "biblioteca", etiqueta: "Biblioteca" },
  // Los negocios entran al directorio con su tipo (decisión del founder, 2026-10-06; OL-314, bitácora 342).
  { valor: "cafe_bar", etiqueta: "Café, bar o restaurante" },
  { valor: "plaza", etiqueta: "Plaza, jardín o parque" },
  { valor: "otro", etiqueta: "Otro" },
] as const;
export type Tipo = (typeof TIPOS)[number]["valor"];


/** Lo que el mapa y la lista necesitan de un lugar. */
export type LugarResumen = {
  id: string;
  nombre: string;
  tipo: Tipo;
  /** Qué es, cuando el tipo es «Otro» (migración 0022): lo que dicen la ficha y las listas en vez de «Otro» (`queEsLugar`). */
  detalle?: string | null;
  direccion: string | null;
  lat: number;
  lng: number;
  portada: string | null;
  /** Mapeo personal de quien lo creó, para reutilizarlo en otro evento sin ficha pública (founder, 2026-09-24,
   *  OL-179: antes solo la administración lo podía marcar). Solo lo ve su autor y la administración; la base ya
   *  lo esconde a los demás (RLS) y ningún listado público debe depender solo de eso — aquí solo se señala. */
  privado?: boolean;
  /** Zona horaria del lugar (migración 0029): la de sus eventos. Solo llega donde se pide. */
  zona?: string;
  /** La dirección legible (/lugares/<slug>): se pone sola al crear el lugar y no cambia si cambia el nombre. Opcional
   *  porque no todas las consultas lo piden todavía; `hrefLugar` cae al UUID cuando falta. */
  slug?: string | null;
};

/**
 * La dirección de la ficha: el slug si ya lo trae (todas las filas desde la migración `20260922160000_lugares_slug`),
 * y el UUID solo como respaldo (una fila leída sin ese campo). Las rutas `/lugares/[id]` y `.../editar` resuelven
 * por slug o UUID y redirigen de forma permanente desde la dirección vieja (mismo criterio que `hrefArtista`).
 */
export function hrefLugar(l: { id: string; slug?: string | null }): string {
  return `/lugares/${l.slug || l.id}`;
}

/** Lo que se comparte de un lugar: su dirección en el sitio y «Nombre · Tipo · dirección». El mismo en la ficha y en «Publicado» (OL-315). */
export function compartirLugar(l: { id: string; slug?: string | null; nombre: string; tipo: string; detalle?: string | null; direccion: string | null }): { url: string; texto: string } {
  return { url: `https://somosnosotros.org${hrefLugar(l)}`, texto: `${l.nombre} · ${queEsLugar(l)}${l.direccion ? ` · ${l.direccion}` : ""}` };
}

/** El evento más cercano de un lugar: lo que dice si el lugar tiene vida. `fin` y `clase` (OL-398) dicen si es algo de varios días ya en curso. */
export type ProximoEvento = { id: string; inicio: string; zona: string; titulo: string; fin?: string | null; clase?: Clase | null };

/** Lo que el mapa y la lista enseñan de cada lugar. `proximo` es lo próximo con hora (un evento, una sesión, un acto; o una exposición
 *  o un festival por abrir) y `enCurso`, la exposición, el taller o el festival de varios días ya abierto (OL-400): el renglón dice
 *  las dos cosas. `enCurso` y `diasEvento` son opcionales: solo los traen las pantallas que los piden (Lugares, lo que sigue una
 *  persona); `diasEvento` solo lo necesitan los filtros de Lugares (Con eventos). */
export type LugarLista = LugarResumen & { proximo: ProximoEvento | null; enCurso?: ProximoEvento | null; diasEvento?: string[] };

/** Las clases de varios días: abiertas dicen «hasta el …» en vez de un «Próximo» que ya pasó (OL-398). */
const VARIOS_DIAS: readonly (Clase | null | undefined)[] = ["exposicion", "taller", "festival"];

/**
 * Una exposición, un taller o un festival ya abierto y sin cerrar (OL-400): ni es próximo ni tiene una hora que decir. Sin `fin` no se sabe
 * hasta cuándo y cuenta como cualquier evento.
 */
export function estaEnCurso(p: Pick<ProximoEvento, "inicio" | "fin" | "clase">, ahora: Date = new Date()): boolean {
  return !!p.fin && VARIOS_DIAS.includes(p.clase) && Date.parse(p.inicio) <= ahora.getTime() && Date.parse(p.fin) > ahora.getTime();
}

/** Lo que el lugar tiene, para quien solo puede decir una cosa (la tarjeta de Destacados): lo próximo con hora y, si no hay, lo que está abierto. */
export const vidaDeLugar = (l: { proximo?: ProximoEvento | null; enCurso?: ProximoEvento | null }): ProximoEvento | null => l.proximo ?? l.enCurso ?? null;

/**
 * Cómo se ordena la lista de Lugares (OL-400; founder, 13 de octubre: «O Con hora primero · D Cabecera «N lugares» · E Cercanos primero /
 * Próximos primero»): por cercanía, por lo próximo o por nombre. Se elige en el desplegable junto a «N lugares».
 */
export type OrdenLugares = "cerca" | "pronto" | "abc";
export const ORDENES_LUGARES: readonly { clave: OrdenLugares; etiqueta: string; corta?: string }[] = [
  { clave: "cerca", etiqueta: "Cercanos primero", corta: "Cercanos" },
  { clave: "pronto", etiqueta: "Próximos primero", corta: "Próximos" },
  { clave: "abc", etiqueta: "Alfabético" },
];
/** La línea bajo la cabecera cuando se pidió «Cercanos primero» y no hubo ubicación (negada, sin respuesta o ya negada de antes). */
export const SIN_CERCANOS = "Sin tu ubicación no hay cercanos: siguen los próximos primero.";

/** El orden que se aplica: el elegido o, sin elección, cercanos con ubicación y próximos sin ella. Sin ubicación no hay cercanos: próximos. */
export function ordenEfectivo(elegido: OrdenLugares | null, hayPunto: boolean): OrdenLugares {
  const orden = elegido ?? (hayPunto ? "cerca" : "pronto");
  return orden === "cerca" && !hayPunto ? "pronto" : orden;
}

export type Lugar = LugarResumen & {
  /** Autor y licencia de la portada, si no es de la ficha (OL-491; `lib/creditoFoto`). Solo llega donde se pide. */
  portada_credito?: string | null;
  descripcion: string | null;
  ciudad: string;
  /** Enlaces y redes reconocidos (lib/enlaces); en la base es JSON y puede venir en la forma vieja. */
  redes: Enlace[];
  creado_por: string | null;
  visible: boolean;
  /** De qué catálogo externo se trajo la ficha (por confirmar), o null si la registró alguien aquí. */
  origen: Origen | null;
};

/** La calle sin código postal, ciudad ni estado: "C. 5 de Mayo 1100, 78000 San Luis Potosí, S.L.P." → "C. 5 de Mayo 1100". */
export function calleCorta(direccion: string | null | undefined): string {
  if (!direccion) return "";
  const partes = direccion
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !/\b\d{5}\b/.test(p) && !/san luis potos[íi]|s\.?l\.?p\.?$|méxico$|mexico$/i.test(p));
  return partes[0] ?? direccion.trim();
}

/** Una dirección en dos: la calle («Manuel José Othón s/n esq. Chico Sein») y lo demás («Centro Histórico, 78000, San Luis Potosí»). */
export function partesDeDireccion(direccion: string | null | undefined): { calle: string; resto: string } {
  const [calle = "", ...resto] = (direccion ?? "").split(",").map((p) => p.trim());
  return { calle, resto: resto.join(", ") };
}

type Distancia = Punto;

/**
 * Orden de la lista: con ubicación, por distancia (y la distancia de cada uno); sin ella, alfabético (directorio con
 * índice lateral, bitácora 119).
 */
export function ordenarLugares<T extends LugarLista>(lugares: T[], punto: Distancia | null): { lista: T[]; km: Map<string, number> } {
  const km = new Map<string, number>();
  if (punto) {
    for (const l of lugares) km.set(l.id, distanciaKm(punto, l));
    return { lista: [...lugares].sort((a, b) => km.get(a.id)! - km.get(b.id)!), km };
  }
  const lista = [...lugares].sort((a, b) => compararNombres(a.nombre, b.nombre));
  return { lista, km };
}

/** Un grupo de la lista de la hoja de Lugares: su título (que va pegado) y sus lugares, ya en orden. */
export type GrupoLugares<T> = { clave: "con-eventos" | "sin-eventos"; titulo: string; lugares: T[] };

/**
 * El punto con el que Lugares ordena por cercanía (OL-255): el que la persona pidió con «Mi ubicación» o, con el permiso ya concedido, la
 * ubicación al día sin que toque nada; siempre el más reciente. Sin permiso y sin toque, ninguno: nada se ordena ni se lee hasta un toque.
 */
export function puntoDeCercania<P>(pedido: P | null, fresca: P | null, concedido: boolean): P | null {
  return pedido || concedido ? (fresca ?? pedido) : null;
}

/**
 * La lista de la hoja en dos grupos con su título (OL-249, ajuste 7; propuesta del gestor, ante el pedido del founder de ordenar primero los lugares con
 * eventos): «Con eventos», los que tienen algo próximo o abierto, y «Sin eventos próximos». Un orden mezclado y sin explicar desorienta en un directorio;
 * con los dos títulos se entiende solo, y lo que asoma en los dos renglones y medio de la hoja es lo más útil: adónde ir. Un grupo sin lugares no existe:
 * con filtros puestos pueden quedar uno o ninguno. Cada grupo va en el orden elegido (OL-400):
 * - «cerca» (con ubicación): por distancia, los dos grupos.
 * - «pronto» (y «cerca» sin ubicación): «Con eventos» en dos tandas, primero los que tienen algo con hora, por su fecha, y después los que solo tienen
 *   algo de varios días ya abierto, el que cierra antes primero (founder, 13 de octubre: «Los eventos van antes que las expos»); «Sin eventos
 *   próximos», por nombre.
 * - «abc»: los dos grupos por nombre, sin mezclarlos.
 * A igual instante o distancia, por nombre y por id. Con ubicación, los km de todos (el renglón los dice en cualquier orden).
 */
export function agruparLugares<T extends LugarLista>(lugares: T[], punto: Distancia | null, orden: OrdenLugares = "cerca"): { grupos: GrupoLugares<T>[]; km: Map<string, number> } {
  const modo = ordenEfectivo(orden, punto !== null);
  const km = new Map<string, number>();
  if (punto) for (const l of lugares) km.set(l.id, distanciaKm(punto, l));
  const porNombre = (a: T, b: T) => compararNombres(a.nombre, b.nombre) || a.id.localeCompare(b.id);
  const porDistancia = (a: T, b: T) => km.get(a.id)! - km.get(b.id)! || porNombre(a, b);
  // Lo con hora, por su inicio; lo solo abierto, por su cierre, y siempre después.
  const instante = (l: T) => (l.proximo ? Date.parse(l.proximo.inicio) : Date.parse(l.enCurso!.fin!));
  const porLoProximo = (a: T, b: T) => Number(!a.proximo) - Number(!b.proximo) || instante(a) - instante(b) || porNombre(a, b);
  const con = lugares.filter((l) => vidaDeLugar(l) !== null);
  const sin = lugares.filter((l) => vidaDeLugar(l) === null);
  const grupos: GrupoLugares<T>[] = [
    { clave: "con-eventos", titulo: "Con eventos", lugares: con.sort(modo === "cerca" ? porDistancia : modo === "pronto" ? porLoProximo : porNombre) },
    { clave: "sin-eventos", titulo: "Sin eventos próximos", lugares: sin.sort(modo === "cerca" ? porDistancia : porNombre) },
  ];
  return { grupos: grupos.filter((g) => g.lugares.length > 0), km };
}

/**
 * Los primeros `n` renglones de la lista, en sus grupos (la carga progresiva reparte en tandas cuánto se pinta): se llena el primer grupo y, si
 * sobra, el siguiente; un grupo que no llega a pintar ningún renglón no sale. Cada grupo conserva su `total`, para el número junto al título.
 */
export function primerosDeGrupos<T>(grupos: GrupoLugares<T>[], n: number): (GrupoLugares<T> & { total: number })[] {
  const salida: (GrupoLugares<T> & { total: number })[] = [];
  let resto = n;
  for (const g of grupos) {
    if (resto <= 0) break;
    salida.push({ ...g, lugares: g.lugares.slice(0, resto), total: g.lugares.length });
    resto -= g.lugares.length;
  }
  return salida;
}

/** Cuántos lugares como mínimo (si no, se completa con los cercanos) y como tope al completar, en el encuadre inicial del mapa. */
export const MIN_ENCUADRE_INICIAL = 3;
export const TOPE_ENCUADRE_INICIAL = 6;

/**
 * El encuadre del mapa al abrir, sin ubicación (docs/rediseno/35): los lugares con evento en los próximos siete
 * días ("esta semana": lo dice `diaPin`, no null) y los destacados. Si con eso quedan menos de tres, se completa
 * con los lugares más cercanos al centro de la ciudad hasta llegar a seis. El mapa no filtra nada con esto: solo
 * decide qué encuadrar al abrir (el contexto ordena, no limita).
 */
export function lugaresEncuadreInicial<T extends LugarLista>(lugares: T[], destacados: string[], centro: Punto, ahora: Date = new Date()): T[] {
  const idsDestacados = new Set(destacados);
  const candidatos = lugares.filter((l) => idsDestacados.has(l.id) || (l.proximo && diaPin(l.proximo.inicio, ahora, l.proximo.zona) !== null));
  if (candidatos.length >= MIN_ENCUADRE_INICIAL) return candidatos;
  const idsCandidatos = new Set(candidatos.map((l) => l.id));
  const { lista: cercanos } = ordenarLugares(lugares.filter((l) => !idsCandidatos.has(l.id)), centro);
  return [...candidatos, ...cercanos.slice(0, TOPE_ENCUADRE_INICIAL - candidatos.length)];
}

/**
 * Qué encuadra el botón «Encuadrar los lugares» cuando la persona movió el mapa y los perdió de vista (docs/rediseno/35): con una ficha abierta,
 * su lugar, como al abrirla; con filtros puestos, lo que dejan pasar, como al elegirlos; si no, lo mismo que al abrir el mapa
 * (`lugaresEncuadreInicial`).
 */
export function lugaresAEncuadrar<T extends LugarLista>(p: { ficha: T | null; hayFiltros: boolean; visibles: T[]; destacados: string[]; centro: Punto; ahora?: Date }): T[] {
  if (p.ficha) return [p.ficha];
  return p.hayFiltros ? p.visibles : lugaresEncuadreInicial(p.visibles, p.destacados, p.centro, p.ahora);
}

const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

/**
 * La línea de vida del renglón de un lugar: «Próximo: hoy · 7:30 pm» · «Próximo: mié 16 de sep · 7:00 pm», con la hora de la zona del evento.
 * Una exposición, un taller o un festival ya en curso no son «próximos» ni tienen una hora que decir (OL-398; founder, 2026-10-13: el MUNI
 * decía «Próximo: vie 2 de oct · 00:00» por su exposición abierta): dicen qué son y hasta cuándo, «Exposición hasta el dom 8 de nov». Una
 * exposición o un festival que todavía no abre dice sus días, «Exposición del 16 al 30 de oct»; un taller por empezar, su primera sesión como
 * cualquier evento. Lo puntual sigue igual (ya pasado no se consulta: `filtroSinPasar`).
 */
export function textoProximo(p: Pick<ProximoEvento, "inicio" | "zona" | "fin" | "clase">, ahora: Date = new Date()): string {
  const { clase, fin } = p;
  if (fin && clase && VARIOS_DIAS.includes(clase)) {
    const hasta = diaLocal(new Date(fin), p.zona);
    // Una exposición o un festival: la regla de todo periodo (OL-409, «U»: `cuandoDePeriodo`), la misma de las tarjetas y las fichas.
    if (clase !== "taller") return `${cortoDeClase(clase)} ${minuscula(cuandoDePeriodo({ inicio: p.inicio, fin, zona: p.zona, clase }, ahora))}`;
    if (Date.parse(p.inicio) <= ahora.getTime()) return `${cortoDeClase(clase)} hasta el ${diaConMesDe(hasta, ahora, p.zona)}`;
  }
  return `Próximo: ${minuscula(formatearCuando(p.inicio, null, ahora, p.zona))}`;
}

/**
 * Une lugares con lo que tienen (los eventos vienen ordenados por inicio): `proximo`, el primero que no esté abierto de antes (un evento, una sesión,
 * un acto, o una exposición o un festival por abrir), y `enCurso`, la exposición, el taller o el festival de varios días ya abierto, el que cierra
 * antes si hay varios (OL-400: el renglón dice las dos cosas). `fin` y `clase` viajan si la consulta los trajo (OL-398); sin ellos nada está en curso.
 */
export function conProximo<T extends { id: string }>(lugares: T[], eventos: (ProximoEvento & { lugar_id: string | null })[], ahora: Date = new Date()): (T & { proximo: ProximoEvento | null; enCurso: ProximoEvento | null })[] {
  const proximo = new Map<string, ProximoEvento>();
  const enCurso = new Map<string, ProximoEvento>();
  for (const e of eventos) {
    if (!e.lugar_id) continue;
    const p: ProximoEvento = { id: e.id, inicio: e.inicio, zona: e.zona, titulo: e.titulo, ...(e.fin !== undefined ? { fin: e.fin } : {}), ...(e.clase !== undefined ? { clase: e.clase } : {}) };
    if (estaEnCurso(p, ahora)) {
      const antes = enCurso.get(e.lugar_id);
      if (!antes || Date.parse(p.fin!) < Date.parse(antes.fin!)) enCurso.set(e.lugar_id, p);
    } else if (!proximo.has(e.lugar_id)) proximo.set(e.lugar_id, p);
  }
  return lugares.map((l) => ({ ...l, proximo: proximo.get(l.id) ?? null, enCurso: enCurso.get(l.id) ?? null }));
}

/**
 * Cada lugar con los días (YYYY-MM-DD, en la zona del propio evento) en que tiene al menos un evento próximo: lo que
 * «Con eventos» de los filtros de Lugares necesita para dejar pasar hoy o esta semana (docs/rediseno/45, OL-174). Los
 * mismos eventos que ya carga `cargar()` para el "próximo evento" de cada lugar (`conProximo`), sin otra consulta. Un
 * evento de varios días cuenta en cada día que ocupa (`diasActivosCalendario`, OL-218): el evento del 6 al 8 de octubre
 * hace que el lugar salga «con eventos» los tres días, bitácora 247.
 */
export function diasConEvento<T extends { id: string }>(lugares: T[], eventos: { inicio: string; fin?: string | null; zona: string; lugar_id: string | null }[]): (T & { diasEvento: string[] })[] {
  const porLugar = new Map<string, { inicio: string; fin: string | null; zona: string }[]>();
  for (const e of eventos) {
    if (!e.lugar_id) continue;
    const lista = porLugar.get(e.lugar_id) ?? [];
    lista.push({ inicio: e.inicio, fin: e.fin ?? null, zona: e.zona });
    porLugar.set(e.lugar_id, lista);
  }
  return lugares.map((l) => ({ ...l, diasEvento: [...diasActivosCalendario(porLugar.get(l.id) ?? []).keys()] }));
}

/** Los lugares con al menos un evento entre dos días (YYYY-MM-DD, los dos dentro): «Con eventos» de los filtros de Lugares. */
export function lugaresConEventoEn<T extends { diasEvento?: string[] }>(lugares: T[], desde: string, hasta: string): T[] {
  return lugares.filter((l) => l.diasEvento?.some((d) => d >= desde && d <= hasta));
}

/**
 * Lo que se elige en Filtros de Lugares (docs/rediseno/50, P5b): un tipo, con eventos hoy o esta semana (los próximos siete
 * días desde hoy, como el carril de Inicio) y solo lo que la persona sigue. Sin nada puesto salen todos los lugares.
 */
export type ConEventos = "hoy" | "semana";
export type EleccionLugares = { tipo: string | null; conEventos: ConEventos | null; soloSigo: boolean };
export const SIN_ELECCION: EleccionLugares = { tipo: null, conEventos: null, soloSigo: false };
/** Cómo se llama cada opción de «Con eventos»: en el bloque de la hoja y, ya puesta, en su chip de la fila. */
export const CON_EVENTOS: readonly { clave: ConEventos; etiqueta: string; puesto: string }[] = [
  { clave: "semana", etiqueta: "Esta semana", puesto: "Con eventos esta semana" },
  { clave: "hoy", etiqueta: "Hoy", puesto: "Con eventos hoy" },
];

/**
 * Los lugares que dejan pasar los filtros elegidos. `hoy` (YYYY-MM-DD en la ciudad) cuenta los eventos; `seguidos` son los
 * lugares que sigue la persona, null si no hay sesión (o aún no llegan): con «solo lo que sigo» entonces no sale ninguno.
 */
export function filtrarPorEleccion<T extends { id: string; tipo?: string; diasEvento?: string[] }>(lugares: T[], e: EleccionLugares, seguidos: string[] | null, hoy: string): T[] {
  const conEventos = e.conEventos ? lugaresConEventoEn(lugares, hoy, e.conEventos === "hoy" ? hoy : sumarDiasIso(hoy, DIAS_ESTA_SEMANA - 1)) : lugares;
  const sigue = new Set(seguidos ?? []);
  return conEventos.filter((l) => (!e.tipo || l.tipo === e.tipo) && (!e.soloSigo || sigue.has(l.id)));
}

/**
 * Lo elegido vive en la dirección, entero (OL-550; antes, solo el tipo): se comparte, vuelve al volver, y la pestaña Lugares lo quita. Lo que no se
 * reconoce no cuenta. `filtro=siguiendo` es el mismo de Inicio y Agenda.
 */
export function eleccionDeUrl(p: { get(nombre: string): string | null }): EleccionLugares {
  return {
    tipo: TIPOS.find((t) => t.valor === p.get("tipo"))?.valor ?? null,
    conEventos: CON_EVENTOS.find((c) => c.clave === p.get("eventos"))?.clave ?? null,
    soloSigo: p.get("filtro") === "siguiendo",
  };
}

/** Lugares con eso elegido; la ciudad inicial no se escribe. */
export function hrefLugares(ciudad: { slug: string }, e: EleccionLugares = SIN_ELECCION): string {
  const p = new URLSearchParams();
  if (ciudad.slug !== CIUDAD_INICIAL.slug) p.set("ciudad", ciudad.slug);
  if (e.tipo) p.set("tipo", e.tipo);
  if (e.conEventos) p.set("eventos", e.conEventos);
  if (e.soloSigo) p.set("filtro", "siguiendo");
  const consulta = p.toString();
  return consulta ? `/lugares?${consulta}` : "/lugares";
}

const SOLO_SIGO = "Solo lo que sigo";

/** Todo lo elegido, una cosa por chip: lo que lleva su ✕ en la segunda fila de `ui/Cabecera`. */
export function puestosDeLugares(e: EleccionLugares): Puesto<EleccionLugares>[] {
  const eventos = CON_EVENTOS.find((c) => c.clave === e.conEventos);
  return [
    ...(e.tipo ? [{ clave: "tipo", etiqueta: etiquetaTipo(e.tipo), sin: { ...e, tipo: null } }] : []),
    ...(eventos ? [{ clave: "eventos", etiqueta: eventos.puesto, sin: { ...e, conEventos: null } }] : []),
    ...(e.soloSigo ? [{ clave: "siguiendo", etiqueta: SOLO_SIGO, sin: { ...e, soloSigo: false } }] : []),
  ];
}

export type OpcionesLugares = Record<"tipo" | "eventos" | "siguiendo", Opcion<EleccionLugares>[]>;

/** Lo que ofrece la hoja de Filtros, con cuántos lugares da cada opción junto a lo demás que haya puesto: con «Solo lo que sigo», no se sabe hasta que
 *  lleguen los seguidos. Con un solo tipo no hay nada que elegir. */
export function opcionesDeLugares<T extends { id: string; tipo?: string; diasEvento?: string[] }>(lugares: T[], e: EleccionLugares, seguidos: string[] | null, hoy: string, conSesion: boolean): OpcionesLugares {
  const opcion = (clave: string, etiqueta: string, puesta: boolean, con: EleccionLugares, sin: EleccionLugares): Opcion<EleccionLugares> => ({ clave, etiqueta, puesta, alTocar: puesta ? sin : con, n: con.soloSigo && !seguidos ? null : filtrarPorEleccion(lugares, con, seguidos, hoy).length });
  const tipos = tiposPresentes(lugares);
  return {
    tipo: tipos.length > 1 ? tipos.map((t) => opcion(t.valor, t.etiqueta, e.tipo === t.valor, { ...e, tipo: t.valor }, { ...e, tipo: null })) : [],
    eventos: CON_EVENTOS.map((c) => opcion(c.clave, c.etiqueta, e.conEventos === c.clave, { ...e, conEventos: c.clave }, { ...e, conEventos: null })),
    siguiendo: conSesion ? [opcion("siguiendo", SOLO_SIGO, e.soloSigo, { ...e, soloSigo: true }, { ...e, soloSigo: false })] : [],
  };
}

/** Las opciones blancas de la fila mientras se filtra: lo que todavía acorta la lista, de cada cosa que no se haya elegido. Fuera de su bloque, «Hoy» dice de qué. */
export function porElegirLugares(o: OpcionesLugares, e: EleccionLugares, total: number): Opcion<EleccionLugares>[] {
  const eventos = o.eventos.map((x) => ({ ...x, etiqueta: CON_EVENTOS.find((c) => c.clave === x.clave)!.puesto }));
  return queAcortan([...(e.tipo ? [] : o.tipo), ...(e.conEventos ? [] : eventos), ...o.siguiendo], total);
}

export { LIMITES_LUGAR } from "./limites";

/**
 * Qué es un lugar, para quien lo busca: «Museo» y, en uno de tipo «Otro» que ya dijo qué es, eso mismo («Mercado público»). «Otro» es una casilla
 * del alta: a quien mira no le dice nada (OL-555: 53 lugares lo tenían escrito y solo enseñaban «Otro»). La dicen la ficha, la lista de Lugares,
 * Buscar y lo que se comparte; el alta y Administración, donde el tipo sí importa, siguen con `etiquetaLugar`.
 */
export function queEsLugar(l: { tipo: string; detalle?: string | null }): string {
  const detalle = l.tipo === "otro" ? l.detalle?.trim() : "";
  return detalle ? conMayuscula(detalle) : etiquetaTipo(l.tipo);
}

/** "Museo" · "Otro · Taller de cerámica": el tipo con el detalle cuando es Otro, para quien lo registra o lo revisa. */
export function etiquetaLugar(l: { tipo: string; detalle?: string | null }): string {
  return l.tipo === "otro" && l.detalle ? `Otro · ${l.detalle}` : etiquetaTipo(l.tipo);
}

export function etiquetaTipo(tipo: string): string {
  return TIPOS.find((t) => t.valor === tipo)?.etiqueta ?? "Otro";
}

/** Mismo criterio que normalizar_nombre() en la base: minúsculas, sin acentos, solo letras y números. */
/** Orden alfabético de verdad: sin acentos, mayúsculas ni signos ("¡Caracoles!" va en la C, no antes de la A). */
export function compararNombres(a: string, b: string): number {
  return normalizarNombre(a).localeCompare(normalizarNombre(b), "es") || a.localeCompare(b, "es");
}

export function normalizarNombre(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Umbral a partir del cual aparece el chip Filtros (tipo, con eventos, lo que sigo). */
export const UMBRAL_CHIPS_LUGARES = 8;

/** Los tipos con al menos un lugar y cuántos hay de cada uno, en el orden de la lista cerrada (Todos va aparte). */
export function tiposPresentes<T extends { tipo?: string }>(lugares: T[]): { valor: string; etiqueta: string; n: number }[] {
  const cuenta = new Map<string, number>();
  for (const l of lugares) if (l.tipo) cuenta.set(l.tipo, (cuenta.get(l.tipo) ?? 0) + 1);
  return TIPOS.filter((t) => cuenta.has(t.valor)).map((t) => ({ ...t, n: cuenta.get(t.valor)! }));
}

export type DatosLugar = {
  nombre: string;
  tipo: Tipo;
  direccion: string;
  lat: number;
  lng: number;
  descripcion: string;
  redes: Enlace[];
  portada: string | null;
  privado: boolean;
  detalle: string | null;
  /** Deducida por Mapbox al ubicar el lugar (o la de contexto si el punto cae cerca de su centro); vacía, no se publica. */
  ciudad: string;
};
export type ErroresLugar = Partial<Record<"nombre" | "tipo" | "direccion" | "ubicacion" | "descripcion" | "portada" | "credito" | "enlaces" | "detalle" | "ciudad" | "horario", string>>;


/** `esAdmin` viene siempre del rol real de la sesión (la acción de servidor lo comprueba); `portadaActual` es la
 *  que ya estaba guardada, para no romper una edición que reenvía sin tocarla la portada de una ficha importada
 *  de otro dominio (S-01, docs/rediseno/46). `actual` es el lugar que se edita: si el punto no cambió, conserva su
 *  ciudad tal cual (OL-299); solo un alta o un punto nuevo sin ciudad se rechaza. */
export type OpcionesValidarLugar = { esAdmin?: boolean; portadaActual?: string | null; actual?: { ciudad: string; lat: number; lng: number } | null };

export function validarLugar(
  entrada: Record<string, FormDataEntryValue | null | undefined>,
  opciones: OpcionesValidarLugar = {},
): { datos: DatosLugar; errores: ErroresLugar } {
  const lat = Number(limpiar(entrada.lat));
  const lng = Number(limpiar(entrada.lng));
  const tipo = limpiar(entrada.tipo) as Tipo;
  const redes = enlacesDesdeJson(entrada.enlaces);
  const { actual } = opciones;
  const mismoPunto = !!actual && Math.abs(lat - actual.lat) < 1e-9 && Math.abs(lng - actual.lng) < 1e-9;
  const datos: DatosLugar = {
    nombre: limpiar(entrada.nombre),
    tipo,
    direccion: limpiar(entrada.direccion),
    lat,
    lng,
    descripcion: limpiar(entrada.descripcion),
    redes,
    portada: limpiar(entrada.portada) || null,
    privado: limpiar(entrada.privado) === "1",
    detalle: tipo === "otro" ? limpiar(entrada.detalle) || null : null,
    ciudad: ciudadCanonica(limpiar(entrada.ciudad)).slice(0, 80) || (mismoPunto ? actual.ciudad : ""),
  };
  const errores: ErroresLugar = {};
  if (datos.detalle && datos.detalle.length > LIMITES_LUGAR.detalle) errores.detalle = `Máximo ${LIMITES_LUGAR.detalle} caracteres.`;
  if (!datos.nombre) errores.nombre = "Escribe el nombre del lugar.";
  else if (datos.nombre.length > LIMITES_LUGAR.nombre) errores.nombre = `Máximo ${LIMITES_LUGAR.nombre} caracteres.`;
  if (!TIPOS.some((t) => t.valor === tipo)) errores.tipo = "Elige qué tipo de lugar es.";
  if (datos.direccion.length > LIMITES_LUGAR.direccion) errores.direccion = `Máximo ${LIMITES_LUGAR.direccion} caracteres.`;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
    errores.ubicacion = "Falta la ubicación: busca la dirección o mueve el pin en el mapa.";
  if (!datos.ciudad && !mismoPunto) errores.ciudad = SIN_CIUDAD;
  if (datos.descripcion.length > LIMITES_LUGAR.descripcion) errores.descripcion = `Máximo ${LIMITES_LUGAR.descripcion} caracteres.`;
  if (datos.portada && !imagenPermitida(datos.portada, { esAdmin: !!opciones.esAdmin, actual: opciones.portadaActual })) errores.portada = "La foto no se subió bien. Intenta de nuevo.";
  if (redes.some((e) => e.url.length > 300)) errores.enlaces = "Hay un enlace demasiado largo.";
  return { datos, errores };
}
