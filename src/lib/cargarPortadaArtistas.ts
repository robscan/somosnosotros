import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ArtistaResumen, FiltroLeido } from "./artistas";
import { sitioEnLista } from "./eventos";
import { leerNovedadesRecientes } from "./novedadesArtista";
import { PORTADA_ARTISTAS_VACIA, portadaDeArtistas, type AparicionSemana, type DestacadoArtista, type EventoSemana, type FichaSemana, type PortadaArtistas } from "./portadaArtistas";
import { clienteAdmin } from "./supabase/admin";

/**
 * Lo que lee la parte de arriba de Artistas (OL-528): la tira de destacados (`artistas_destacados_novedades`, migración 20261005090000, con cuándo se
 * eligió cada elegido) y los artistas ligados a un evento de esta semana en la ciudad. Recupera las lecturas que OL-521 quitó con Inicio
 * (`cargarArtistasDestacados` y `cargarEventosSemana`, commit 3cd1f09) con las reglas nuevas (`lib/portadaArtistas`): sin el respaldo por seguidores
 * (lo vacío no se ve) y sin limitar por la ciudad del artista en la semana (cuenta quien viene de fuera). Cada parte falla sola: sin ella, sin grupo;
 * el directorio sigue.
 */

const LOTE = 500;
/** Un atajo no puede competir con el directorio: hasta 1 000 ligas en dos lecturas y 750 ms en total (el presupuesto de antes, OL-253). */
export const PRESUPUESTO_SEMANAL = { filas: 1000, consultas: 2, esperaMs: 750 } as const;
type ConsultaAbortable<T> = { abortSignal: (signal: AbortSignal) => PromiseLike<T> };
type Respuesta<T> = { data: T[] | null; error: unknown };

/** El `race` libera la pantalla aunque un transporte ignore AbortSignal; `abortSignal` cancela la petición real. */
async function antesDelPlazo<T>(consulta: ConsultaAbortable<Respuesta<T>>, controlador: AbortController, esperaMs: number): Promise<Respuesta<T> | null> {
  if (esperaMs <= 0) {
    void Promise.resolve(consulta.abortSignal(controlador.signal)).catch(() => undefined);
    controlador.abort();
    return null;
  }
  let temporizador: ReturnType<typeof setTimeout> | null = null;
  const vencida = new Promise<null>((resolver) => {
    temporizador = setTimeout(() => {
      controlador.abort();
      resolver(null);
    }, esperaMs);
  });
  try {
    return await Promise.race([Promise.resolve(consulta.abortSignal(controlador.signal)).catch(() => null), vencida]);
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
}

type FilaEvento = Omit<EventoSemana, "sitio" | "lugar"> & { sitio_texto: string | null; sitio_direccion: string | null; sitio_reservado: boolean; lugar: { nombre: string; visible: boolean; privado: boolean | null } | { nombre: string; visible: boolean; privado: boolean | null }[] | null };
type FilaLiga = { artista: FichaSemana | FichaSemana[] | null; evento: FilaEvento | FilaEvento[] | null };
const uno = <T,>(x: T | T[] | null): T | null => (Array.isArray(x) ? (x[0] ?? null) : x);

/**
 * Los artistas visibles ligados a un evento visible de la ciudad que sigue vigente y empieza antes de hoy + 9 días (margen UTC; el corte exacto,
 * con la zona del evento, lo hace `semanaDeArtistas`). Por lotes, con orden total y presupuesto: si se pasa, no se ofrece un grupo incompleto.
 */
export async function leerSemanaDeArtistas(supabase: SupabaseClient, ciudad: string, ahora: Date): Promise<AparicionSemana[] | null> {
  const limite = new Date(ahora.getTime() + 9 * 86400000).toISOString();
  const apariciones: AparicionSemana[] = [];
  const controlador = new AbortController();
  const venceEn = Date.now() + PRESUPUESTO_SEMANAL.esperaMs;
  let filas = 0;
  for (let desde = 0, consultas = 0; ; desde += LOTE) {
    if (consultas >= PRESUPUESTO_SEMANAL.consultas || filas >= PRESUPUESTO_SEMANAL.filas) return null;
    const consulta = supabase
      .from("eventos_artistas")
      .select("artista_id, evento_id, artista:artistas!inner(id, slug, nombre, disciplina, detalle, tipo, foto, visible), evento:eventos!inner(id, titulo, inicio, fin, termina, zona, clase, creado_en, visible, lugar_id, sitio_texto, sitio_direccion, sitio_reservado, lugar:lugares(nombre, visible, privado))")
      .eq("artista.visible", true)
      .eq("evento.visible", true)
      .eq("evento.ciudad", ciudad)
      .gte("evento.termina", ahora.toISOString())
      .lt("evento.inicio", limite)
      .order("evento_id")
      .order("artista_id")
      .range(desde, desde + LOTE - 1);
    consultas += 1;
    const respuesta = await antesDelPlazo(consulta, controlador, venceEn - Date.now());
    if (!respuesta || respuesta.error || !Array.isArray(respuesta.data) || filas + respuesta.data.length > PRESUPUESTO_SEMANAL.filas) return null;
    filas += respuesta.data.length;
    for (const fila of respuesta.data as unknown as FilaLiga[]) {
      const artista = uno(fila.artista);
      const e = uno(fila.evento);
      if (!artista || !e) continue;
      const lugar = uno(e.lugar);
      const { sitio_texto, sitio_direccion, sitio_reservado, ...evento } = e;
      apariciones.push({ artista, evento: { ...evento, lugar: lugar ? { visible: lugar.visible, privado: !!lugar.privado } : null, sitio: sitioEnLista({ lugar: lugar ? { nombre: lugar.nombre, portada: null } : null, sitio_texto, sitio_direccion, sitio_reservado }) } });
    }
    if (respuesta.data.length < LOTE) break;
  }
  return apariciones;
}

/**
 * La tira de destacados de artistas de la ciudad y, de los elegidos, cuándo se eligieron: `artistas_destacados_novedades` no lo devuelve y la tabla
 * `destacados` solo la lee la administración, así que se lee con la llave de servicio en el servidor y solo para los ids que la tira ya hizo públicos
 * (lo mismo que hace Inicio con los eventos, `conFechaDeDestacados`; decisión 1 de la bitácora 555, sin migración). Sin llave o si falla, los elegidos
 * salen sin fecha y no se enseñan (no se sabe si caducaron).
 */
export async function leerDestacadosDeArtistas(supabase: SupabaseClient, ciudad: string, admin: SupabaseClient | null = clienteAdmin()): Promise<{ tira: DestacadoArtista[]; fichas: ArtistaResumen[] } | null> {
  const t = await supabase.rpc("artistas_destacados_novedades", { p_ciudad: ciudad });
  if (t.error || !Array.isArray(t.data)) return null;
  const tira = t.data as DestacadoArtista[];
  if (!tira.length) return { tira, fichas: [] };
  const elegidos = tira.filter((d) => d.motivo === "elegido").map((d) => d.id);
  const [fichas, fechas] = await Promise.all([
    supabase.from("artistas").select("id, slug, nombre, disciplina, detalle, tipo, foto").eq("visible", true).not("foto", "is", null).in("id", tira.map((d) => d.id)).limit(tira.length),
    elegidos.length && admin ? admin.from("destacados").select("artista_id, creado_en").in("artista_id", elegidos).eq("quitado", false).limit(elegidos.length) : Promise.resolve({ data: [], error: null }),
  ]);
  if (fichas.error || !Array.isArray(fichas.data)) return null;
  const desde = new Map(((fechas.error ? [] : fechas.data) ?? []).map((f: { artista_id: string; creado_en: string }) => [f.artista_id, f.creado_en]));
  return { tira: tira.map((d) => (d.motivo === "elegido" ? { ...d, desde: desde.get(d.id) ?? null } : d)), fichas: fichas.data as ArtistaResumen[] };
}

/** La parte de arriba de Artistas ya decidida (`portadaDeArtistas`); vacía sin base. */
export async function cargarPortadaArtistas(supabase: SupabaseClient | null, ciudad: string, filtro: Pick<FiltroLeido, "hace" | "que">, ahora: Date = new Date()): Promise<PortadaArtistas> {
  if (!supabase) return PORTADA_ARTISTAS_VACIA;
  const [destacados, semana] = await Promise.all([
    leerDestacadosDeArtistas(supabase, ciudad).catch(() => null),
    leerSemanaDeArtistas(supabase, ciudad, ahora).catch(() => null),
  ]);
  if (!destacados) console.warn("[artistas] destacados no disponibles");
  if (!semana) console.warn("[artistas] semana no disponible");
  // El sello «Nuevo video» o «Nuevo audio» de quien sale en la semana (los de la ciudad; la base lo lee por ciudad).
  const novedades = semana?.length ? await leerNovedadesRecientes(supabase, ciudad, semana.map((a) => a.artista.id)) : new Map();
  const apariciones = (semana ?? []).map((a) => ({ ...a, artista: { ...a.artista, novedad: novedades.get(a.artista.id) ?? null } }));
  return portadaDeArtistas({ tira: destacados?.tira ?? [], fichas: destacados?.fichas ?? [], apariciones, filtro, ahora });
}
