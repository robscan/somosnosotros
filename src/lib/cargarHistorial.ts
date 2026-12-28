import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { filtroSinPasar } from "./fechas";
import { clienteServidor } from "./supabase/servidor";
import { TOPE_HISTORIAL, type ArtistaDelEvento, type EventoPasado, type Historial, type LugarDelEvento } from "./historialFichas";

/**
 * La lectura de lo que ya pasó en una ficha (OL-390): la «Trayectoria» de un artista y el «Historial» de un lugar. Una consulta aparte de la de
 * lo próximo, ordenada por `inicio` de lo más reciente a lo más viejo y con tope amplio (`TOPE_HISTORIAL`; si se llena, la cabecera lo dice).
 * Pasado es lo que ya terminó (`termina < ahora`, la misma regla que `eventoPaso` y `filtroSinPasar`); solo lo visible y no borrador. Un acto de
 * festival cuenta como evento propio; una exposición, una vez (por su inicio). Después, en paralelo: los artistas de esos eventos, el título de
 * sus festivales y cuántos dijeron «Voy» (una sola llamada a `van_por_evento`, la misma que el «Fueron» de la ficha del evento en pasado).
 * Memoizadas con `cache()` de React: los números y la sección las piden por separado, en `<Suspense>` distintos.
 */

/** Las columnas de un evento pasado y su lugar con ficha (también las lee «Tu año» de la persona, OL-394, por sus asistencias).
 * `cancelado` (OL-391): lo que se marcó «se canceló» viene igual (se queda en la lista, tachado) y las cuentas lo apartan (`realizados`).
 * `clase` y `evento_padre_id` (OL-396): el informe del lugar aparta el festival marco cuando cuenta sus actos y nombra los talleres.
 * El tipo, la calle y si es privado del lugar (OL-473): su renglón de Lugares en la hoja «Ver los N» de la trayectoria. */
export const COLUMNAS_PASADO = "id, slug, titulo, inicio, fin, zona, imagen, lugar_id, sitio_texto, sitio_direccion, sitio_reservado, cancelado, clase, evento_padre_id, lugar:lugares(id, slug, nombre, portada, tipo, detalle, direccion, privado)";
/** Cuántos ids van en un `in` por la URL (200 UUID pasan de los 7 000 caracteres). */
const TANDA = 100;

export type FilaPasado = Omit<EventoPasado, "lugar" | "festival" | "festivalId" | "artistas" | "van"> & {
  evento_padre_id: string | null;
  lugar: LugarDelEvento | LugarDelEvento[] | null;
  /** Solo en la trayectoria: el filtro por artista (no se usa). */
  eventos_artistas?: unknown;
};
type FilaArtista = { evento_id: string; orden: number | null; artista: ArtistaDelEvento | ArtistaDelEvento[] | null };

const uno = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

/** Lee en tandas lo que se pide con un `in` de ids y junta las filas. */
async function enTandas<T>(ids: string[], leer: (tanda: string[]) => PromiseLike<{ data: unknown }>): Promise<T[]> {
  const tandas: string[][] = [];
  for (let i = 0; i < ids.length; i += TANDA) tandas.push(ids.slice(i, i + TANDA));
  const respuestas = await Promise.all(tandas.map((t) => leer(t)));
  return respuestas.flatMap((r) => (r.data ?? []) as T[]);
}

/** Lo que falta de cada fila: sus artistas (con qué hacen, para su renglón en la hoja «Ver los N», OL-473), su festival y cuántos fueron
 * (también para «Tu año» de la persona, OL-394). */
export async function completar(supabase: SupabaseClient, filas: FilaPasado[]): Promise<EventoPasado[]> {
  if (filas.length === 0) return [];
  const ids = filas.map((f) => f.id);
  const padres = [...new Set(filas.map((f) => f.evento_padre_id).filter((x): x is string => !!x))];
  const [artistas, festivales, van] = await Promise.all([
    enTandas<FilaArtista>(ids, (t) => supabase.from("eventos_artistas").select("evento_id, orden, artista:artistas(id, slug, nombre, foto, disciplina, detalle, tipo)").in("evento_id", t).order("orden").limit(1000)),
    padres.length ? enTandas<{ id: string; titulo: string }>(padres, (t) => supabase.from("eventos").select("id, titulo").in("id", t).limit(t.length)) : Promise.resolve([]),
    supabase.rpc("van_por_evento", { ids }).then((r) => (r.data ?? []) as { evento_id: string; n: number }[]),
  ]);
  const porEvento = new Map<string, ArtistaDelEvento[]>();
  for (const f of [...artistas].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))) {
    const a = uno(f.artista);
    if (!a) continue; // un artista oculto no llega
    porEvento.set(f.evento_id, [...(porEvento.get(f.evento_id) ?? []), a]);
  }
  const titulos = new Map(festivales.map((f) => [f.id, f.titulo]));
  const cuantos = new Map(van.map((v) => [v.evento_id, Number(v.n)]));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- el filtro por artista no viaja al renglón
  return filas.map(({ evento_padre_id, lugar, eventos_artistas, ...f }) => ({
    ...f,
    cancelado: f.cancelado === true,
    clase: f.clase ?? null,
    lugar: uno(lugar),
    festival: evento_padre_id ? (titulos.get(evento_padre_id) ?? null) : null,
    festivalId: evento_padre_id ?? null,
    artistas: porEvento.get(f.id) ?? [],
    van: cuantos.get(f.id) ?? 0,
  }));
}

type Consulta = (supabase: SupabaseClient, ahora: string) => PromiseLike<{ data: unknown }>;

/** La lectura con el cliente que se le dé y a la hora que se le diga. */
async function leerCon(supabase: SupabaseClient, consulta: Consulta, ahora: string): Promise<Historial> {
  const { data } = await consulta(supabase, ahora);
  const filas = (data ?? []) as FilaPasado[];
  return { eventos: await completar(supabase, filas), lleno: filas.length >= TOPE_HISTORIAL };
}

async function leerHistorial(consulta: Consulta): Promise<Historial> {
  const supabase = await clienteServidor();
  if (!supabase) return { eventos: [], lleno: false };
  return leerCon(supabase, consulta, new Date().toISOString());
}

/** La trayectoria de un artista: sus fechas pasadas (por `eventos_artistas`). */
export const cargarTrayectoria = cache((artistaId: string) =>
  leerHistorial((supabase, ahora) =>
    supabase
      .from("eventos")
      .select(`${COLUMNAS_PASADO}, eventos_artistas!inner(artista_id)`)
      .eq("eventos_artistas.artista_id", artistaId)
      .eq("visible", true)
      .eq("borrador", false)
      .lt("termina", ahora)
      .order("inicio", { ascending: false })
      .order("id")
      .limit(TOPE_HISTORIAL),
  ),
);

const consultaDeLugar =
  (lugarId: string): Consulta =>
  (supabase, ahora) =>
    supabase.from("eventos").select(COLUMNAS_PASADO).eq("lugar_id", lugarId).eq("visible", true).eq("borrador", false).lt("termina", ahora).order("inicio", { ascending: false }).order("id").limit(TOPE_HISTORIAL);

/** El historial de un lugar: los eventos pasados con su `lugar_id`. */
export const cargarHistorialLugar = cache((lugarId: string) => leerHistorial(consultaDeLugar(lugarId)));

/**
 * El mismo historial con el cliente que se le dé (OL-524): la felicitación de «Tu año» que publica la cuenta de la marca la arma el trabajador de
 * la cola de redes, que no tiene sesión (llave de servicio), y su vista previa, con la sesión de la administración. La misma consulta y el mismo
 * tope que la ficha: la imagen que se publica dice lo que dice «Tu año» del lugar.
 */
export const historialDeLugar = (supabase: SupabaseClient, lugarId: string, ahora: Date): Promise<Historial> => leerCon(supabase, consultaDeLugar(lugarId), ahora.toISOString());

/**
 * Las fechas próximas de un artista con lo mismo que su trayectoria (sitio, festival, sus otros artistas), para «Próximas fechas» de su
 * presentación en PDF (OL-396). El mismo filtro que «Próximas fechas» de su ficha (`cargarFechas`: visibles, sin pasar, por inicio, 30 como
 * mucho), sin borradores, y completadas con `completar` como lo pasado: no se arma el renglón dos veces.
 */
export const cargarProximasArtista = cache(async (artistaId: string): Promise<EventoPasado[]> => {
  const supabase = await clienteServidor();
  if (!supabase) return [];
  const { data } = await supabase
    .from("eventos")
    .select(`${COLUMNAS_PASADO}, eventos_artistas!inner(artista_id)`)
    .eq("eventos_artistas.artista_id", artistaId)
    .eq("visible", true)
    .eq("borrador", false)
    .or(filtroSinPasar())
    .order("inicio")
    .order("titulo")
    .order("id")
    .limit(30);
  return completar(supabase, (data ?? []) as FilaPasado[]);
});

/**
 * De esos artistas o lugares, los que sigue quien mira (OL-473): el «Seguir» de cada renglón en la hoja «Ver los N», como en Artistas y Lugares.
 * Sin sesión o sin ids, nadie; la misma lectura que la lista de Artistas (`seguimientos` por `usuario_id`).
 */
export async function seguidosEntre(usuarioId: string | null, que: "artista" | "lugar", ids: readonly string[]): Promise<string[]> {
  if (!usuarioId || ids.length === 0) return [];
  const supabase = await clienteServidor();
  if (!supabase) return [];
  const columna = que === "artista" ? "artista_id" : "lugar_id";
  const filas = await enTandas<Record<string, string>>([...ids], (t) => supabase.from("seguimientos").select(columna).eq("usuario_id", usuarioId).in(columna, t).limit(t.length));
  return filas.map((f) => f[columna]).filter(Boolean);
}
