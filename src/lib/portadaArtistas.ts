import type { ArtistaLista, ArtistaResumen, FiltroLeido } from "./artistas";
import { cuandoDeTarjeta, type Tarjeta } from "./destacados";
import { esExposicion } from "./agendaPorClase";
import { sumarDiasIso } from "./calendario";
import { cuandoDePeriodo, visitaDeEvento } from "./claseEvento";
import type { Clase } from "./eventos";
import { diaLocal, formatearCuando } from "./fechas";
import { compararNombres } from "./lugares";
import type { NovedadRecienteArtista, ProveedorNovedadArtista } from "./novedadesArtista";
import { cuandoDeExposicion, DIAS_DE_LA_SEMANA, exposicionesDeLaPortada, destacadoVigente } from "./portadaInicio";
import { tarjetaArtistaDeInicio } from "./tarjetaInicio";

/**
 * La parte de arriba de Artistas (OL-528; prototipo firmado «Artistas vuelve a la barra», bitácora 562): «Artistas destacadxs», «Con eventos esta
 * semana» y «Siguen en exposición», con los criterios del Inicio nuevo (OL-520, OL-521):
 * 1. **Nada se repite**: un artista sale una sola vez arriba; un destacado con fecha esta semana se queda en destacados con su fecha en la tarjeta.
 * 2. **Primero lo que pasa pronto**: la lista va por fecha y dice cuándo y dónde («Mañana · 6:00 pm», «Últimos días · hasta el mar 15 de dic»).
 * 3. **Lo que dura se pliega**: a la vista, las exposiciones que cierran en 7 días o menos o abrieron (o se publicaron) en los últimos 7; las demás,
 *    en «Siguen en exposición» (la regla de «Exposiciones» en Inicio, `exposicionesDeLaPortada`).
 * 4. **Los destacados caducan**: elegido por la administración hace 7 días o menos, novedad de los últimos 7 días o 3 personas o más que van; sin
 *    foto no entra; lo quitado no vuelve (la base ya no lo devuelve, `artistas_destacados_novedades`).
 * 5. **Lo vacío no se ve**: sin contenido no hay grupo.
 * Cuentan los artistas de otra ciudad cuyo evento es en la ciudad elegida (la cercanía ordena, no limita), con foto o sin ella (el símbolo SN).
 * «Con eventos esta semana» va primero si tiene 3 artistas o más; si no, van primero los destacados. Aquí solo lo que se prueba sin base ni
 * navegador: todo recibe `ahora`.
 */

/** Con 3 artistas o más esta semana, «Con eventos esta semana» va antes que los destacados. */
export const MINIMO_SEMANA_PRIMERO = 3;
/** Un destacado por asistentes necesita a 3 personas o más que van (D1, D2: personas, no «Voy»). */
export const MINIMO_VAN_DESTACADO = 3;
/** Una novedad hace destacado al artista durante 7 días. */
export const DIAS_NOVEDAD = 7;
const DIA_MS = 86400000;

/**
 * «Con eventos esta semana» enseña como mucho 8 renglones; el resto espera tras «Ver N más» (OL-528, founder 2026-12-14: «Sí, retira las imágenes y
 * encarga el tope»). Con datos reales la semana trae 177 artistas en Ciudad de México y 32 en San Luis Potosí, casi todos sin foto.
 */
export const TOPE_SEMANA = 8;
/** Un artista ligado a un evento, como lo lee `cargarPortadaArtistas` (de esta ciudad o de otra). */
export type FichaSemana = Pick<ArtistaResumen, "id" | "slug" | "nombre" | "disciplina" | "detalle" | "tipo" | "foto"> & { visible: boolean; novedad?: NovedadRecienteArtista | null };
/** El evento de esa liga, en la ciudad elegida, con el nombre del sitio ya resuelto (`sitioEnLista`). */
export type EventoSemana = {
  id: string;
  titulo: string;
  inicio: string;
  fin: string | null;
  /** `inicio + 3 h` o `fin` (columna generada, OL-358): hasta cuándo sigue. */
  termina: string;
  zona: string;
  clase?: Clase;
  creado_en: string;
  visible: boolean;
  lugar_id: string | null;
  lugar: { visible: boolean; privado: boolean } | null;
  sitio: string;
};
export type AparicionSemana = { artista: FichaSemana; evento: EventoSemana };

/**
 * Por qué sale un artista: una fecha esta semana, una temporada que empezó antes de hoy y sigue en cartelera (OL-528, gestor con datos reales:
 * «Los monólogos de la vagina» del 22 de oct al 17 de dic), una exposición en sus últimos días, una nueva, o una que sigue (plegada).
 */
export type MotivoCita = "fecha" | "temporada" | "ultimos" | "nueva" | "sigue";
/** Lo que dice el renglón de un artista: cuándo (violeta) y qué y dónde (gris), con el orden en que va. */
export type Cita = { evento: Pick<EventoSemana, "id" | "titulo" | "sitio">; cuando: string; motivo: MotivoCita; dia: string; hora: number };
export type RenglonSemana = { artista: FichaSemana; cita: Cita };

/** ¿Lo vigente de un evento cae esta semana? Hoy y los 6 días que siguen en la zona del evento (como la portada de Inicio), o en curso. */
export function eventoEstaSemana(e: Pick<EventoSemana, "inicio" | "termina" | "zona">, ahora: Date): boolean {
  if (!Number.isFinite(Date.parse(e.inicio)) || !(Date.parse(e.termina) >= ahora.getTime())) return false;
  const hoy = diaLocal(ahora, e.zona);
  return diaLocal(new Date(e.inicio), e.zona) <= sumarDiasIso(hoy, DIAS_DE_LA_SEMANA - 1);
}

/** Un evento que se puede enseñar: visible y, si tiene lugar, en uno visible y no privado. */
const publico = (e: EventoSemana) => e.visible && (!e.lugar_id || (!!e.lugar?.visible && !e.lugar.privado));

/** Las citas posibles de un artista con sus eventos de la semana (sin elegir todavía). */
export function citasDe(eventos: readonly EventoSemana[], ahora: Date): Cita[] {
  const vigentes = eventos.filter(publico);
  const citas: Cita[] = [];
  for (const e of vigentes.filter((x) => !esExposicion(x) && eventoEstaSemana(x, ahora))) {
    const hoy = diaLocal(ahora, e.zona);
    // Empezó antes de hoy y sigue: no dice su arranque (de hace semanas) sino hasta cuándo sigue, con la regla de todo periodo en curso
    // (`cuandoDePeriodo`: «Hasta el jue 17 de dic»; una noche que empezó ayer y acaba de madrugada, ese día con sus horas). Va después de todo lo que
    // tiene fecha propia esta semana: el último día de la semana, tras lo que tiene hora ese día.
    if (diaLocal(new Date(e.inicio), e.zona) < hoy) {
      citas.push({ evento: e, cuando: cuandoDePeriodo(e, ahora), motivo: "temporada", dia: sumarDiasIso(hoy, DIAS_DE_LA_SEMANA - 1), hora: Number.POSITIVE_INFINITY });
      continue;
    }
    citas.push({ evento: e, cuando: formatearCuando(e.inicio, null, ahora, e.zona), motivo: "fecha", dia: diaLocal(new Date(e.inicio), e.zona), hora: Date.parse(e.inicio) });
  }
  const expos = exposicionesDeLaPortada(vigentes.filter(esExposicion), ahora);
  for (const { evento: e, motivo } of expos.aLaVista) {
    const visita = visitaDeEvento(e.inicio, e.fin, e.zona);
    const hoy = diaLocal(ahora, e.zona);
    const dia = motivo === "ultimos" ? visita.hasta : visita.desde > hoy ? visita.desde : hoy;
    citas.push({ evento: e, cuando: cuandoDeExposicion(e, motivo, ahora) ?? cuandoDeTarjeta(e, ahora), motivo: motivo === "ultimos" ? "ultimos" : "nueva", dia, hora: Number.POSITIVE_INFINITY });
  }
  for (const e of expos.plegadas) citas.push({ evento: e, cuando: cuandoDeTarjeta(e, ahora), motivo: "sigue", dia: visitaDeEvento(e.inicio, e.fin, e.zona).hasta, hora: Number.POSITIVE_INFINITY });
  return citas;
}

/** El orden de la semana: primero lo que pasa antes (el día y la hora; las exposiciones, después de lo que tiene hora ese día). */
export function compararCitas(a: Cita, b: Cita): number {
  return a.dia.localeCompare(b.dia) || a.hora - b.hora || compararNombres(a.evento.titulo, b.evento.titulo) || a.evento.id.localeCompare(b.evento.id);
}

/** La cita de un artista: lo más pronto de lo que se ve; lo que sigue en exposición solo si no tiene nada más. */
export function mejorCita(citas: readonly Cita[]): Cita | null {
  const aLaVista = citas.filter((c) => c.motivo !== "sigue").toSorted(compararCitas);
  return aLaVista[0] ?? citas.toSorted(compararCitas)[0] ?? null;
}

/**
 * Los artistas de la semana, una vez cada uno, con su cita: a la vista (por fecha) y los que solo siguen en exposición (la que cierra antes primero).
 * Cuentan todos los artistas visibles ligados a un evento en la ciudad, sean de donde sean y tengan foto o no.
 */
export function semanaDeArtistas(apariciones: readonly AparicionSemana[], ahora: Date): { aLaVista: RenglonSemana[]; siguen: RenglonSemana[] } {
  const porArtista = new Map<string, { artista: FichaSemana; eventos: EventoSemana[] }>();
  for (const { artista, evento } of apariciones) {
    if (!artista.visible) continue;
    const previo = porArtista.get(artista.id);
    if (previo) previo.eventos.push(evento);
    else porArtista.set(artista.id, { artista, eventos: [evento] });
  }
  const renglones: RenglonSemana[] = [];
  for (const { artista, eventos } of porArtista.values()) {
    const cita = mejorCita(citasDe(eventos, ahora));
    if (cita) renglones.push({ artista, cita });
  }
  const orden = (a: RenglonSemana, b: RenglonSemana) => compararCitas(a.cita, b.cita) || compararNombres(a.artista.nombre, b.artista.nombre) || a.artista.id.localeCompare(b.artista.id);
  return { aLaVista: renglones.filter((r) => r.cita.motivo !== "sigue").toSorted(orden), siguen: renglones.filter((r) => r.cita.motivo === "sigue").toSorted(orden) };
}

/**
 * Los renglones de la semana que se ven sin tocar nada y los que esperan tras «Ver N más». Con `tope` o menos, todos a la vista. Con más, se eligen
 * `tope`: primero los que tienen foto; después, un artista por evento antes de repetir evento (por pasadas: el primero de cada evento, luego el
 * segundo…; el elenco de una sola obra no llena la vista, gestor con datos reales); y entre iguales, los que pasan antes (el orden de fecha en que ya
 * vienen). Los elegidos se pintan en ese mismo orden de fecha, y el resto también.
 */
export function topeDeSemana<T extends { artista: Pick<FichaSemana, "foto">; cita: { evento: { id: string } } }>(renglones: readonly T[], tope: number = TOPE_SEMANA): { vista: T[]; resto: T[] } {
  if (renglones.length <= tope) return { vista: [...renglones], resto: [] };
  // La pasada de cada renglón: cuántos del mismo evento (y con foto o sin ella igual que él) van antes en la fecha.
  const vistos = new Map<string, number>();
  const pasadas = renglones.map((r) => {
    const clave = `${r.artista.foto ? 1 : 0}:${r.cita.evento.id}`;
    const n = vistos.get(clave) ?? 0;
    vistos.set(clave, n + 1);
    return n;
  });
  const elegidos = new Set(
    renglones
      .map((r, i) => ({ i, foto: r.artista.foto ? 0 : 1, pasada: pasadas[i] }))
      .toSorted((a, b) => a.foto - b.foto || a.pasada - b.pasada || a.i - b.i)
      .slice(0, tope)
      .map((x) => x.i),
  );
  return { vista: renglones.filter((_, i) => elegidos.has(i)), resto: renglones.filter((_, i) => !elegidos.has(i)) };
}

/** Una fila de `artistas_destacados_novedades`, con cuándo se eligió (`desde`) si es un elegido y se pudo leer. */
export type DestacadoArtista = { id: string; motivo: "elegido" | "novedad" | "asistentes"; hasta: string | null; van: number; novedad_id: string | null; proveedor: ProveedorNovedadArtista | null; novedad_creado_en: string | null; desde?: string | null };

/**
 * ¿Un destacado sigue vigente en Artistas? Elegido por la administración hace 7 días o menos (y dentro de su `hasta`; sin la fecha de cuando se
 * eligió no se sabe si caducó y no sale), con una novedad de los últimos 7 días, o con 3 personas o más que van. Lo demás caducó.
 */
export function destacadoArtistaVigente(d: DestacadoArtista, ahora: Date): boolean {
  if (d.motivo === "elegido") return destacadoVigente({ id: d.id, motivo: "elegido", hasta: d.hasta, van: d.van, desde: d.desde ?? null }, ahora);
  if (d.motivo === "novedad") {
    const t = Date.parse(d.novedad_creado_en ?? "");
    return Number.isFinite(t) && t <= ahora.getTime() && ahora.getTime() - t < DIAS_NOVEDAD * DIA_MS;
  }
  return d.van >= MINIMO_VAN_DESTACADO;
}

/** ¿El artista cumple los filtros de la pantalla? La disciplina (`hace`) y, dentro, el detalle (`que`, sin distinguir mayúsculas, como `ilike`). */
export function cumpleFiltro(a: Pick<ArtistaResumen, "disciplina" | "detalle">, f: Pick<FiltroLeido, "hace" | "que">): boolean {
  if (f.hace && a.disciplina !== f.hace) return false;
  if (f.que && (a.detalle ?? "").trim().toLowerCase() !== f.que.trim().toLowerCase()) return false;
  return true;
}

/** Lo que pinta la parte de arriba de Artistas, ya decidido. */
export type PortadaArtistas = {
  destacados: Tarjeta[];
  semana: RenglonSemana[];
  siguen: RenglonSemana[];
  /** «Con eventos esta semana» va antes que «Artistas destacadxs». */
  semanaPrimero: boolean;
};

export const PORTADA_ARTISTAS_VACIA: PortadaArtistas = { destacados: [], semana: [], siguen: [], semanaPrimero: false };

/**
 * Junta todo con las reglas de arriba: los destacados vigentes con foto (en el orden de la tira), los filtros sobre los tres grupos, nada repetido
 * (el destacado se queda en destacados con su cita de la semana, si la tiene, en la tarjeta) y el orden de los bloques.
 */
export function portadaDeArtistas({ tira, fichas, apariciones, filtro, ahora }: { tira: readonly DestacadoArtista[]; fichas: readonly ArtistaResumen[]; apariciones: readonly AparicionSemana[]; filtro: Pick<FiltroLeido, "hace" | "que">; ahora: Date }): PortadaArtistas {
  const semana = semanaDeArtistas(apariciones.filter((a) => cumpleFiltro(a.artista, filtro)), ahora);
  const citas = new Map([...semana.aLaVista, ...semana.siguen].map((r) => [r.artista.id, r.cita]));
  const porId = new Map(fichas.map((f) => [f.id, f]));
  const vistos = new Set<string>();
  const destacados: Tarjeta[] = [];
  for (const d of tira) {
    const a = porId.get(d.id);
    if (!a || vistos.has(a.id) || !a.foto || !destacadoArtistaVigente(d, ahora) || !cumpleFiltro(a, filtro)) continue;
    vistos.add(a.id);
    const novedad = d.novedad_id && d.proveedor && d.novedad_creado_en ? { novedad_id: d.novedad_id, proveedor: d.proveedor, creado_en: d.novedad_creado_en } : null;
    const lista: ArtistaLista = { ...a, novedad, proxima: null };
    const tarjeta = tarjetaArtistaDeInicio(lista, ahora);
    const cita = citas.get(a.id);
    destacados.push(cita ? { ...tarjeta, detalle: cita.cuando, cuando: true } : tarjeta);
  }
  const fuera = (r: RenglonSemana) => !vistos.has(r.artista.id);
  const aLaVista = semana.aLaVista.filter(fuera);
  return { destacados, semana: aLaVista, siguen: semana.siguen.filter(fuera), semanaPrimero: aLaVista.length >= MINIMO_SEMANA_PRIMERO };
}

