import "server-only";
import type { EventoAgenda } from "@/lib/agenda";
import { conLoDeSusActos } from "@/lib/cargarSedes";
import { conProximaFecha, type Disciplina, type FechaDeArtista, type ProximaFecha, type TipoArtista } from "@/lib/artistas";
import { sitioEnLista, type Clase } from "@/lib/eventos";
import { eventoPaso, filtroSinPasar } from "@/lib/fechas";
import { esUuid } from "@/lib/formulario";
import { conProximo, type ProximoEvento } from "@/lib/lugares";
import { sesionesVigentes, type SesionGuardada } from "@/lib/sesionesEvento";
import { clienteServidor, type PerfilPublico } from "@/lib/supabase/servidor";

/** Con `proximo` y `proxima` cuando la ficha los pide: el mismo renglón que en Lugares y Artistas (OL-057). */
export type LugarSeguido = { id: string; slug: string; nombre: string; tipo: string; detalle?: string | null; direccion: string | null; portada: string | null; proximo?: ProximoEvento | null; enCurso?: ProximoEvento | null };
export type ArtistaSeguido = { id: string; slug: string; nombre: string; disciplina: Disciplina; detalle: string | null; tipo: TipoArtista; foto: string | null; proxima?: ProximaFecha | null };
export type Persona = { perfil: PerfilPublico; eventos: EventoAgenda[]; interesan: EventoAgenda[]; lugares: LugarSeguido[]; artistas: ArtistaSeguido[] };

type FilaEvento = { id: string; slug: string; titulo: string; inicio: string; fin: string | null; zona: string; imagen: string | null; precio: string | null; lugar_id: string | null; sitio_texto: string | null; sitio_direccion: string | null; sitio_reservado: boolean; creado_en: string; evento_padre_id?: string | null; lugar: { nombre: string; portada: string | null } | { nombre: string; portada: string | null }[] | null; sedes?: { nombre: string }[]; sesiones?: SesionGuardada[] | null };
type Cliente = NonNullable<Awaited<ReturnType<typeof clienteServidor>>>;
type FilaFecha = { artista_id: string; evento: FechaEvento | FechaEvento[] | null };
type FechaEvento = { id: string; titulo: string; inicio: string; fin: string | null; clase: Clase | null; zona: string; sitio_texto: string | null; sitio_direccion: string | null; sitio_reservado: boolean; lugar: { nombre: string } | { nombre: string }[] | null };

const uno = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

/** El próximo evento de cada lugar seguido y lo que tiene abierto (OL-400), como en la lista de Lugares. */
async function conProximos(supabase: Cliente, lugares: LugarSeguido[]): Promise<LugarSeguido[]> {
  if (lugares.length === 0) return lugares;
  const { data } = await supabase.from("eventos").select("id, inicio, fin, clase, lugar_id, zona, titulo").in("lugar_id", lugares.map((l) => l.id)).eq("visible", true).or(filtroSinPasar()).order("inicio").limit(500);
  return conProximo(lugares, (data ?? []) as (ProximoEvento & { lugar_id: string | null })[]);
}

/** La próxima fecha de cada artista seguido, con su sitio, como en la lista de Artistas. */
async function conProximasFechas(supabase: Cliente, artistas: ArtistaSeguido[]): Promise<ArtistaSeguido[]> {
  if (artistas.length === 0) return artistas;
  const { data } = await supabase
    .from("eventos_artistas")
    .select("artista_id, evento:eventos!inner(id, titulo, inicio, fin, clase, zona, sitio_texto, sitio_direccion, sitio_reservado, lugar:lugares(nombre))")
    .in("artista_id", artistas.map((a) => a.id))
    .eq("evento.visible", true)
    .or(filtroSinPasar(), { referencedTable: "evento" })
    .order("evento(inicio)")
    .limit(500);
  const fechas: FechaDeArtista[] = [];
  for (const fila of (data ?? []) as unknown as FilaFecha[]) {
    const e = uno(fila.evento);
    if (!e) continue;
    const lugar = uno(e.lugar);
    fechas.push({ artista_id: fila.artista_id, evento: { id: e.id, titulo: e.titulo, inicio: e.inicio, fin: e.fin, clase: e.clase, zona: e.zona, sitio: sitioEnLista({ lugar: lugar ? { nombre: lugar.nombre, portada: null } : null, sitio_texto: e.sitio_texto, sitio_direccion: e.sitio_direccion, sitio_reservado: e.sitio_reservado }) } });
  }
  return conProximaFecha(artistas, fechas);
}

/**
 * Lo que una persona decidió en eventos y lo que sigue, como lo piden los gestos de las listas (OL-057). Con `sobre`, solo
 * lo que se ve en esa otra ficha: a quien mira no le llega más que su relación con lo que tiene delante.
 */
export function relacionDe(persona: Persona, sobre?: Persona): { decididas: Record<string, "voy" | "me_interesa">; seguidos: string[] } {
  const eventos = sobre ? new Set(sobre.eventos.map((e) => e.id)) : null;
  const seguibles = sobre ? new Set([...sobre.lugares, ...sobre.artistas].map((x) => x.id)) : null;
  const decididas: Record<string, "voy" | "me_interesa"> = {};
  for (const e of persona.eventos) if (!eventos || eventos.has(e.id)) decididas[e.id] = "voy";
  for (const e of persona.interesan) if (!eventos || eventos.has(e.id)) decididas[e.id] = "me_interesa";
  const seguidos = [...persona.lugares, ...persona.artistas].map((x) => x.id).filter((id) => !seguibles || seguibles.has(id));
  return { decididas, seguidos };
}

/**
 * La ficha de una persona: quién es, a qué va y qué sigue. La misma consulta para Mi perfil y para la ficha ajena.
 * `conProximos`: lo que sigue trae su próximo evento o fecha, para pintarlo con los renglones de las listas (OL-057).
 */
export async function cargarPersona(id: string, { conProximos: proximos = false }: { conProximos?: boolean } = {}): Promise<Persona | null> {
  const supabase = await clienteServidor();
  if (!supabase || !esUuid(id)) return null;
  const { data: perfil } = await supabase.from("perfiles").select("id, nombre, foto, colonia, bio, reservado").eq("id", id).maybeSingle();
  if (!perfil) return null;
  // Topes explícitos (una sola persona): de sobra para lo que sigue y a lo que va; guardan del corte silencioso
  // de PostgREST en 1 000 filas sin tocar lo que hoy se ve (revisión 2026-09-14, A1).
  const [{ data: sigue }, { data: va }] = await Promise.all([
    supabase.from("seguimientos").select("lugar:lugares(id, slug, nombre, tipo, detalle, direccion, portada), artista:artistas(id, slug, nombre, disciplina, detalle, tipo, foto)").eq("usuario_id", id).limit(1000),
    supabase
      .from("asistencias")
      .select("estado, evento:eventos!inner(id, slug, titulo, inicio, fin, zona, imagen, precio, lugar_id, sitio_texto, sitio_direccion, sitio_reservado, creado_en, colores_cartel, clase, evento_padre_id, lugar:lugares(nombre, portada), sesiones:eventos_sesiones(inicio, fin))")
      .eq("usuario_id", id)
      .or(filtroSinPasar(), { referencedTable: "evento" })
      .limit(1000),
  ]);
  const seguidosLugares = (sigue ?? []).map((s) => uno(s.lugar)).filter(Boolean) as LugarSeguido[];
  const seguidosArtistas = (sigue ?? []).map((s) => uno(s.artista)).filter(Boolean) as ArtistaSeguido[];
  const [lugares, artistas] = proximos ? await Promise.all([conProximos(supabase, seguidosLugares), conProximasFechas(supabase, seguidosArtistas)]) : [seguidosLugares, seguidosArtistas];
  const filas = (va ?? []).map((a) => ({ estado: a.estado as string, e: uno(a.evento as unknown as FilaEvento | FilaEvento[]) })).filter((x): x is { estado: string; e: FilaEvento } => !!x.e && !eventoPaso(x.e.inicio, x.e.fin, new Date(), x.e.zona));
  // Cuántos van a cada uno, contado en la base.
  const ids = filas.map((x) => x.e.id);
  const { data: conteo } = ids.length ? await supabase.rpc("van_por_evento", { ids }) : { data: [] as { evento_id: string; n: number }[] };
  const van = new Map<string, number>();
  for (const c of (conteo ?? []) as { evento_id: string; n: number }[]) van.set(c.evento_id, Number(c.n));
  // Un festival dice sus sedes, derivadas de sus actos (OL-339): «Varias sedes» o la única; sin imagen propia, el cartel de su próximo acto (OL-346).
  const conSusSedes = await conLoDeSusActos(supabase, filas.map((x) => x.e));
  // Con su horario por día, si lo tiene y todavía le corresponde (OL-410): «Tus planes» lo pone en su próxima sesión o función, con su hora.
  const aAgenda = ({ sesiones: guardadas, ...e }: FilaEvento): EventoAgenda => {
    const sesiones = sesionesVigentes(e, guardadas);
    return { ...e, lugar: uno(e.lugar), van: van.get(e.id) ?? 0, ...(sesiones.length ? { sesiones } : {}) };
  };
  const porEstado = (estado: string) => filas.flatMap((x, i) => (x.estado === estado ? [aAgenda(conSusSedes[i])] : [])).sort((a, b) => a.inicio.localeCompare(b.inicio));
  return { perfil: perfil as PerfilPublico, eventos: porEstado("voy"), interesan: porEstado("me_interesa"), lugares, artistas };
}

/** Quien mira bloqueó a esta ficha (OL-203): su propia fila en `bloqueos`, la única que su sesión puede leer. */
export async function estaBloqueada(supabase: Cliente, quien: string, bloqueado: string): Promise<boolean> {
  const { data } = await supabase.from("bloqueos").select("quien").eq("quien", quien).eq("bloqueado", bloqueado).maybeSingle();
  return !!data;
}

export type PersonaBloqueada = { id: string; nombre: string; foto: string | null };

/** La lista de Ajustes → Personas bloqueadas: a quién bloqueó, más reciente primero. */
export async function cargarBloqueados(supabase: Cliente, quien: string): Promise<PersonaBloqueada[]> {
  const { data } = await supabase
    .from("bloqueos")
    .select("creado_en, persona:perfiles!bloqueos_bloqueado_fkey(id, nombre, foto)")
    .eq("quien", quien)
    .order("creado_en", { ascending: false })
    .limit(500);
  type Fila = { persona: PersonaBloqueada | PersonaBloqueada[] | null };
  return ((data ?? []) as unknown as Fila[]).map((f) => uno(f.persona)).filter((p): p is PersonaBloqueada => !!p);
}
