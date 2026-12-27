import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decididoVigente, SECCION_DE, SIN_DECIDIR, TIPO_DE, type Decidido, type Destacado, type FilaDestacada, type TipoFicha } from "@/lib/destacados";
import { esUuid } from "@/lib/formulario";
import type { Aportes, ArtistaFila, AvisosPanel, Comunidad, EventoFila, FichasVinculadas, Lista, LugarFila, Pendiente, PersonaFicha, PersonaFila, Resumen } from "@/lib/panel";
import { leerAportes, leerAvisos, leerFichas, PAGINA_PANEL } from "@/lib/panel";
import type { ArtistaPublicado, EventoPublicado, LugarPublicado, Publicado, TipoPublicado } from "@/lib/panelPublicado";
import { clienteServidor } from "@/lib/supabase/servidor";

/**
 * Lo que leen las pantallas del panel: todo sale de las funciones panel_* de la base (migración 20260917090000), que
 * comprueban el rol por dentro. Cada carga dice si falló, para que la pantalla lo diga en su sitio (A5) y no muestre
 * números inventados.
 */

/** Los reclamos y reportes de Pendiente (bloque Pendiente de la portada, OL-498: aparte de los números, que llegan por su cuenta). */
export async function cargarPendientes(): Promise<{ pendientes: Pendiente[]; error: boolean }> {
  const supabase = (await clienteServidor())!;
  const p = await supabase.rpc("panel_pendientes");
  return { pendientes: (p.data ?? []) as Pendiente[], error: !!p.error };
}

/** Solo los indicadores (sin los pendientes): los piden los números y Gestionar de la portada (OL-498) y la hoja «Todos los números» al
 *  abrirse (OL-494). */
export async function cargarSoloResumen(): Promise<Resumen | null> {
  const supabase = (await clienteServidor())!;
  const r = await supabase.rpc("panel_resumen");
  return r.error ? null : (r.data as Resumen);
}

/** El embudo de "Cómo va la comunidad" (migración 20260917150000, doc 21 opción A). Aparte de `panel_resumen`: si
 *  falla, no tumba el resto de la pantalla. */
export async function cargarComunidad(): Promise<Comunidad | null> {
  const supabase = (await clienteServidor())!;
  const { data, error } = await supabase.rpc("panel_comunidad");
  return error ? null : (data as Comunidad);
}

/** Voy / Me interesa y primeras publicaciones de los últimos 7 días (migración 20261007090000, OL-326). Aparte de `panel_resumen`: si
 *  falla, o la respuesta no trae todos los números, esos dos indicadores no se pintan y el resto de la pantalla sigue. */
export async function cargarAportes(): Promise<Aportes | null> {
  const supabase = (await clienteServidor())!;
  const { data, error } = await supabase.rpc("panel_aportes");
  return error ? null : leerAportes(data);
}

/** Los avisos al teléfono que salieron y los que se abrieron en 7 días (migración 20261029170000, OL-480). Aparte: si falla, o la respuesta
 *  no trae todos los números, ese indicador no se pinta y el resto de la pantalla sigue. */
export async function cargarAvisos(): Promise<AvisosPanel | null> {
  const supabase = (await clienteServidor())!;
  const { data, error } = await supabase.rpc("panel_avisos");
  return error ? null : leerAvisos(data);
}

/** Las fichas con una cuenta ligada, por cualquier vía, y los artistas con foto (migración 20261007090000, OL-326). Aparte, por lo mismo. */
export async function cargarVinculadas(): Promise<FichasVinculadas | null> {
  const supabase = (await clienteServidor())!;
  const { data, error } = await supabase.rpc("panel_fichas");
  return error ? null : leerFichas(data);
}

/** Cuántos reclamos y reportes esperan; null si no se pudo leer (entonces no se afirma "Nada pendiente"). */
export async function contarPendientes(): Promise<number | null> {
  const supabase = await clienteServidor();
  if (!supabase) return null;
  const { count, error } = await supabase.from("reportes").select("id", { count: "exact", head: true }).eq("atendido", false);
  return error ? null : (count ?? 0);
}

/** `conteos`: cuántas da cada filtro en la ciudad entera; con una búsqueda puesta no dirían lo que se va a ver, y van en null (OL-550). */
type Cargado<T> = { filas: T[]; total: number; conteos: Record<string, number> | null; error: boolean };
const SIN_CONTEOS = Promise.resolve({ data: null });

export async function cargarPersonas(l: Lista): Promise<Cargado<PersonaFila>> {
  const supabase = (await clienteServidor())!;
  const [f, c] = await Promise.all([
    supabase.rpc("panel_personas", { p_ciudad: l.ciudad, p_buscar: l.q, p_filtro: l.filtro, p_limite: l.n, p_desde: 0 }),
    l.q ? SIN_CONTEOS : supabase.rpc("panel_personas_conteos", { p_ciudad: l.ciudad }),
  ]);
  const filas = (f.data ?? []) as PersonaFila[];
  return { filas, total: Number(filas[0]?.total ?? 0), conteos: (c.data as Record<string, number> | null) ?? null, error: !!f.error };
}

/** La ficha de administración de una persona. `error` no es lo mismo que `persona: null` (la cuenta ya no existe). */
export async function cargarPersona(id: string): Promise<{ persona: PersonaFicha | null; error: boolean }> {
  if (!esUuid(id)) return { persona: null, error: false };
  const supabase = (await clienteServidor())!;
  const { data, error } = await supabase.rpc("panel_persona", { p_perfil: id });
  return { persona: error ? null : ((data as PersonaFicha | null) ?? null), error: !!error };
}

/**
 * «Lo que publicó» una persona (OL-414): lo que tiene `creado_por` = ella en eventos, lugares y artistas, del más reciente al más antiguo, con
 * el total de cada tipo (`count` de la misma consulta: el número que dice «Publicó» es el de la lista). Lee como las listas del panel: con la
 * sesión de quien administra, que por sus reglas ve todo, también lo oculto y los borradores; sin función nueva en la base. Un acto de festival
 * se pone justo después de su festival (se dan de alta juntos, con la misma hora) y en el orden de su programa. Si una lectura falla, null: la
 * pantalla lo dice en su sitio y no enseña una lista a medias.
 */
export async function cargarPublicado(perfilId: string, paginas: Record<TipoPublicado, number>): Promise<Publicado | null> {
  if (!esUuid(perfilId)) return null;
  try {
    const supabase = await clienteServidor();
    if (!supabase) return null;
    const [e, l, a] = await Promise.all([
      supabase
        .from("eventos")
        .select("id, slug, titulo, imagen, inicio, fin, zona, clase, visible, borrador, cancelado, evento_padre_id, creado_en, sitio_texto, lugar:lugares(nombre, portada)", { count: "exact" })
        .eq("creado_por", perfilId)
        .order("creado_en", { ascending: false })
        .order("evento_padre_id", { ascending: true, nullsFirst: true })
        .order("inicio", { ascending: true })
        .order("id", { ascending: true })
        .limit(paginas.eventos),
      supabase.from("lugares").select("id, slug, nombre, tipo, detalle, portada, visible, privado, creado_en", { count: "exact" }).eq("creado_por", perfilId).order("creado_en", { ascending: false }).order("id", { ascending: true }).limit(paginas.lugares),
      supabase.from("artistas").select("id, slug, nombre, disciplina, detalle, foto, visible, creado_en", { count: "exact" }).eq("creado_por", perfilId).order("creado_en", { ascending: false }).order("id", { ascending: true }).limit(paginas.artistas),
    ]);
    if (e.error || l.error || a.error) return null;
    const eventos = (e.data ?? []) as unknown as EventoPublicado[];
    // El nombre del festival de cada acto, en una sola lectura (sin anidar `eventos` en sí misma).
    const padres = [...new Set(eventos.map((x) => x.evento_padre_id).filter((x): x is string => !!x))];
    let festivales: Record<string, string> = {};
    if (padres.length) {
      const f = await supabase.from("eventos").select("id, titulo").in("id", padres).limit(padres.length);
      if (f.error) return null;
      festivales = Object.fromEntries(((f.data ?? []) as { id: string; titulo: string }[]).map((x) => [x.id, x.titulo]));
    }
    return {
      eventos: { filas: eventos, total: e.count ?? eventos.length },
      lugares: { filas: (l.data ?? []) as LugarPublicado[], total: l.count ?? (l.data ?? []).length },
      artistas: { filas: (a.data ?? []) as ArtistaPublicado[], total: a.count ?? (a.data ?? []).length },
      festivales,
    };
  } catch {
    return null;
  }
}

export type FilaDe = { lugares: LugarFila; eventos: EventoFila; artistas: ArtistaFila };

export async function cargarFichas<S extends keyof FilaDe>(seccion: S, l: Lista): Promise<Cargado<FilaDe[S]> & { destacados: FilaDestacada[]; decididos: Map<string, Decidido> }> {
  const supabase = (await clienteServidor())!;
  // Con el filtro Destacados, los renglones salen de panel_destacados (docs/rediseno/20, A5).
  const [f, c, d] = await Promise.all([
    l.filtro === "destacados" ? Promise.resolve({ data: [], error: null }) : supabase.rpc(`panel_${seccion}`, { p_ciudad: l.ciudad, p_buscar: l.q, p_filtro: l.filtro, p_limite: Math.max(l.n, PAGINA_PANEL), p_desde: 0 }),
    l.q ? SIN_CONTEOS : supabase.rpc("panel_fichas_conteos", { p_tipo: seccion, p_ciudad: l.ciudad }),
    supabase.rpc("panel_destacados", { p_tipo: seccion }),
  ]);
  const filas = (f.data ?? []) as FilaDe[S][];
  // `panel_eventos` no devuelve la zona de cada evento (migración 0028) ni si su lugar se ve: se leen aparte, y así la hora
  // se escribe en la zona del evento y «Destacar» no se ofrece donde la tira no lo mostraría. El administrador lee todo.
  if (seccion === "eventos" && filas.length) {
    const eventos = filas as EventoFila[];
    const leidos = await enTandas<Pick<EventoFila, "id" | "zona" | "lugar">>(eventos.map((x) => x.id), (ids) => supabase.from("eventos").select("id, zona, lugar:lugares(visible, privado)").in("id", ids).limit(ids.length));
    const porId = new Map(leidos.map((x) => [x.id, x]));
    for (const x of eventos) {
      const leido = porId.get(x.id);
      x.zona = leido?.zona;
      x.lugar = leido?.lugar;
    }
  }
  // Los destacados son los de la tira de cada ciudad: con una ciudad elegida, solo los suyos (OL-456).
  let destacados = (d.data ?? []) as FilaDestacada[];
  if (l.ciudad && destacados.length) {
    const deLaCiudad = await supabase.rpc("panel_en_ciudad", { p_tipo: seccion, p_ciudad: l.ciudad, p_ids: destacados.map((x) => x.id) });
    const ids = new Set(((deLaCiudad.data ?? []) as unknown[]).map((x) => (typeof x === "string" ? x : Object.values(x as Record<string, string>)[0])));
    destacados = destacados.filter((x) => ids.has(x.id));
  }
  // Lo decidido sobre lo que se ve: el menú de cada renglón dice lo mismo que el de su ficha.
  const decididos = await leerDecididos(supabase, TIPO_DE[seccion], (l.filtro === "destacados" ? destacados : filas).map((x) => x.id));
  const conteos = c.data ? { ...(c.data as Record<string, number>), destacados: destacados.length } : null;
  return { filas, total: Number(filas[0]?.total ?? 0), conteos, error: !!f.error || (l.filtro === "destacados" && !!d.error), destacados, decididos };
}

/** Una ciudad de la hoja de ciudades de una lista: su slug, su nombre y cuántas tiene la sección ('sin' es «Sin ciudad», solo en Personas). */
export type CiudadPanel = { slug: string; nombre: string; n: number };

/** La hoja de ciudades de Personas, Lugares, Eventos o Artistas (`panel_ciudades_de`, OL-456): de la que más tiene a la que menos. Vacía si falla
 *  (el chip sigue diciendo la ciudad elegida). */
export async function cargarCiudades(seccion: "personas" | keyof FilaDe): Promise<CiudadPanel[]> {
  const supabase = (await clienteServidor())!;
  const { data } = await supabase.rpc("panel_ciudades_de", { p_tipo: seccion });
  return ((data ?? []) as { slug: string; nombre: string; n: number | string }[]).map((c) => ({ slug: c.slug, nombre: c.nombre, n: Number(c.n) }));
}

/** La ciudad elegida va en la hoja aunque esta sección no tenga nada en ella (se eligió en otra de las cuatro listas): con su nombre de la tabla de
 *  ciudades y cero. */
export async function conLaElegida(ciudades: CiudadPanel[], elegida: string | null): Promise<CiudadPanel[]> {
  if (!elegida || ciudades.some((c) => c.slug === elegida)) return ciudades;
  if (elegida === "sin") return [...ciudades, { slug: "sin", nombre: "Sin ciudad", n: 0 }];
  const supabase = (await clienteServidor())!;
  const { data } = await supabase.from("ciudades").select("nombre").eq("slug", elegida).maybeSingle<{ nombre: string }>();
  return [...ciudades, { slug: elegida, nombre: data?.nombre ?? elegida, n: 0 }];
}

/**
 * Para el menú de una ficha: lo que decidió la administración, si sigue vigente, con su plazo y su fecha (los repone
 * Deshacer); si está en la tira de su ciudad y por qué; y la zona de la ficha para escribir las fechas. Los artistas no
 * tienen zona.
 */
export async function cargarDestacado(tipo: TipoFicha, id: string): Promise<{ enTira: Destacado | null; decidido: Decidido; zona?: string }> {
  const supabase = (await clienteServidor())!;
  const seccion = SECCION_DE[tipo];
  const [c, decididos] = await Promise.all([
    supabase.from(seccion).select(tipo === "artista" ? "ciudad" : "ciudad, zona").eq("id", id).maybeSingle<{ ciudad: string; zona?: string }>(),
    leerDecididos(supabase, tipo, [id]),
  ]);
  const t = c.data ? await supabase.rpc("tira_destacados", { p_tipo: seccion, p_ciudad: c.data.ciudad }) : { data: [] };
  return { enTira: ((t.data ?? []) as Destacado[]).find((d) => d.id === id) ?? null, decidido: decididos.get(id) ?? SIN_DECIDIR, zona: c.data?.zona };
}

/** Lo decidido vigente sobre estas fichas, por id: la administración lee la tabla. */
async function leerDecididos(supabase: SupabaseClient, tipo: TipoFicha, ids: string[]): Promise<Map<string, Decidido>> {
  const renglones = await enTandas<{ id: string; quitado: boolean; hasta: string | null; creado_en: string }>(ids, (tanda) => supabase.from("destacados").select(`id:${tipo}_id, quitado, hasta, creado_en`).in(`${tipo}_id`, tanda));
  return new Map(renglones.map((r) => [r.id, decididoVigente(r)]));
}

/** Lee por ids en tandas de 100, para no alargar la dirección de la consulta. */
async function enTandas<T>(ids: string[], leer: (tanda: string[]) => PromiseLike<{ data: unknown[] | null }>): Promise<T[]> {
  const tandas = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, (i + 1) * 100));
  const leidas = await Promise.all(tandas.map(leer));
  return leidas.flatMap((r) => (r.data ?? []) as T[]);
}
