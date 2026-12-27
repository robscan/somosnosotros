import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import type { EventoAgenda } from "./agenda";
import { COLUMNAS_EVENTO_LISTA, completarEventos, type Agenda, type FilaEvento } from "./cargarAgenda";
import { sumarDiasIso } from "./calendario";
import type { CiudadConDatos } from "./ciudad";
import type { Destacado } from "./destacados";
import { eventoPaso, localAIso } from "./fechas";
import { elegirFinDeSemana, momentoDeEleccion, planesGuardados, suplentesDe, type EleccionFinde, type PlanDeAviso, type PlanDelBloque } from "./finDeSemana";
import { clienteAdmin } from "./supabase/admin";

/** A quién le toca (`avisos_finde_pendientes`): su ciudad, la zona de esa ciudad, el viernes y lo suyo (lo que sigue y lo que nunca entra, también lo ya enviado). */
export type PersonaFinde = { usuario_id: string; ciudad: string; zona: string; semana: string; motivos: Record<string, string>; fuera: string[] };

const TOPE = 500;

/**
 * Lo que hay de viernes a domingo en una ciudad y no había terminado en `ahora`. `admin` es la llave de servicio, que no pasa por las reglas de lectura:
 * por eso aquí se pide lo público a mano (visible, sin cancelar y en un lugar visible y no privado). `semana` es el viernes.
 */
async function eventosDelFinde(admin: SupabaseClient, ciudad: string, zona: string, semana: string, ahora: Date): Promise<EventoAgenda[]> {
  const domingo = sumarDiasIso(semana, 2);
  const { data, error } = await admin.from("eventos").select(`${COLUMNAS_EVENTO_LISTA}, sede:lugares(visible, privado)`).eq("visible", true).eq("cancelado", false).eq("ciudad", ciudad)
    .gte("termina", ahora.toISOString()).lte("inicio", localAIso(`${domingo}T23:59`, zona) ?? `${domingo}T23:59:59Z`).order("inicio").order("id").limit(TOPE);
  if (error) throw new Error("avisos_finde_lectura");
  type Fila = FilaEvento & { sede: { visible: boolean; privado: boolean } | null };
  const publicas = ((data ?? []) as unknown as Fila[]).filter((f) => !f.sede || (f.sede.visible && !f.sede.privado));
  return completarEventos(admin, publicas, ahora);
}

/**
 * Lo del fin de semana para el aviso del jueves, con lo destacado (OL-547): lo que eligió la administración o a lo que ya va alguien
 * (`tira_destacados`); lo que está en la tira solo por «Me interesa» o por vistas no cuenta.
 */
export async function cargarFinde(admin: SupabaseClient, ciudad: string, zona: string, semana: string, ahora: Date): Promise<Pick<EleccionFinde, "eventos" | "semana" | "destacados">> {
  const [eventos, t] = await Promise.all([eventosDelFinde(admin, ciudad, zona, semana, ahora), admin.rpc("tira_destacados", { p_tipo: "eventos", p_ciudad: ciudad })]);
  if (t.error) throw new Error("avisos_finde_lectura");
  const destacados = new Set(((t.data ?? []) as Destacado[]).filter((d) => d.motivo === "elegido" || d.motivo === "asistentes").map((d) => d.id));
  return { eventos, semana: { desde: semana, hasta: sumarDiasIso(semana, 2) }, destacados };
}

// ---------- el bloque de Inicio (OL-548) ----------

/** Lo público de un fin de semana el jueves a las 7 pm; `artistas`, quién se presenta en cada evento, en el orden del cartel. */
type FotoDelFinde = { eventos: EventoAgenda[]; destacados: string[]; artistas: Record<string, { id: string; nombre: string }[]> };

/**
 * Lo destacado de esos eventos en `momento`, por fechas: lo que la administración tenía elegido o a lo que ya iba alguien, sin contar a la administración
 * ni a quien lo publicó. Son las dos señales del aviso, pero `tira_destacados` solo sabe decir las de ahora: con ella, un «Voy» del sábado cambiaría los
 * tres de todos.
 */
async function destacadosEn(admin: SupabaseClient, ids: string[], momento: Date): Promise<string[]> {
  type Elegido = { evento_id: string; quitado: boolean };
  type Va = { evento_id: string; usuario_id: string; evento: { creado_por: string | null } | null; persona: { rol: string } | null };
  const [d, v] = await Promise.all([
    admin.from("destacados").select("evento_id, quitado").in("evento_id", ids).lte("creado_en", momento.toISOString()).limit(TOPE),
    admin.from("asistencias").select("evento_id, usuario_id, evento:eventos(creado_por), persona:perfiles(rol)").in("evento_id", ids).eq("estado", "voy").lte("creado_en", momento.toISOString()).limit(1000),
  ]);
  if (d.error || v.error) throw new Error("finde_destacados");
  const quitado = new Map(((d.data ?? []) as Elegido[]).map((x) => [x.evento_id, x.quitado]));
  const van = new Set(((v.data ?? []) as unknown as Va[]).filter((x) => x.usuario_id !== x.evento?.creado_por && x.persona?.rol !== "admin").map((x) => x.evento_id));
  return ids.filter((id) => (quitado.has(id) ? !quitado.get(id) : van.has(id)));
}

/** Quién se presenta en cada evento (solo fichas visibles), en el orden del cartel. */
async function artistasDe(admin: SupabaseClient, ids: string[]): Promise<FotoDelFinde["artistas"]> {
  type Fila = { evento_id: string; orden: number | null; artista: { id: string; nombre: string; visible: boolean } | null };
  const { data, error } = await admin.from("eventos_artistas").select("evento_id, orden, artista:artistas(id, nombre, visible)").in("evento_id", ids).limit(1000);
  if (error) throw new Error("finde_artistas");
  const artistas: FotoDelFinde["artistas"] = {};
  const enOrden = ((data ?? []) as unknown as Fila[]).toSorted((a, b) => (a.orden ?? Infinity) - (b.orden ?? Infinity) || (a.artista?.nombre ?? "").localeCompare(b.artista?.nombre ?? ""));
  for (const { evento_id, artista } of enOrden) if (artista?.visible) (artistas[evento_id] ??= []).push({ id: artista.id, nombre: artista.nombre });
  return artistas;
}

/**
 * El fin de semana de una ciudad tal como estaba el jueves a las 7 pm: de aquí salen los tres de cualquiera, y por eso no cambian después. Todo se decide
 * por fechas, así que da igual cuándo se lea; la caché del servidor solo ahorra la lectura, y se renueva sola: cada «Voy» y cada evento editado
 * revalidan Inicio (`revalidatePath("/")`), y con eso también esto.
 */
const fotoDelFinde = unstable_cache(
  async (ciudad: string, zona: string, semana: string): Promise<FotoDelFinde> => {
    const admin = clienteAdmin();
    if (!admin) throw new Error("finde_sin_config");
    const momento = momentoDeEleccion(semana, zona);
    const eventos = (await eventosDelFinde(admin, ciudad, zona, semana, momento)).filter((e) => Date.parse(e.creado_en) <= momento.getTime());
    const ids = eventos.map((e) => e.id);
    if (!ids.length) return { eventos, destacados: [], artistas: {} };
    const [destacados, artistas] = await Promise.all([destacadosEn(admin, ids, momento), artistasDe(admin, ids)]);
    return { eventos, destacados, artistas };
  },
  ["finde-v1"],
  { revalidate: 4 * 24 * 3600 },
);

/** Sin la foto, quien recibió el aviso sigue viendo sus tres; los demás, el Inicio de siempre. */
function sinFoto(): null {
  console.warn("[finde] foto no disponible");
  return null;
}

/** ¿Tiene un teléfono o un navegador que hoy reciba avisos? (`muerta_en`: su proveedor ya lo dio por perdido). */
async function tieneDondeRecibir(supabase: SupabaseClient, usuarioId: string): Promise<boolean> {
  const vivos = (tabla: "dispositivos_apns" | "suscripciones_push") => supabase.from(tabla).select("usuario_id", { count: "exact", head: true }).eq("usuario_id", usuarioId).is("muerta_en", null);
  const [app, web] = await Promise.all([vivos("dispositivos_apns"), vivos("suscripciones_push")]);
  return !!(app.count || web.count);
}

/** Lo de una persona, leído con su sesión: los avisos que ya le llegaron, si eligió «Mi fin de semana», y lo que seguía, había decidido y contestado en `momento`. */
async function leerLoSuyo(supabase: SupabaseClient, { id, conAvisos }: Persona, momento: Date) {
  const antes = momento.toISOString();
  const [enviados, palancas, sigue, decididos, contestados] = await Promise.all([
    supabase.from("avisos_fin_de_semana").select("semana, ciudad, planes").eq("usuario_id", id).order("semana", { ascending: false }).limit(10),
    supabase.from("avisos_preferencias").select("mi_fin_de_semana").eq("usuario_id", id).limit(1),
    supabase.from("seguimientos").select("lugar_id, artista_id").eq("usuario_id", id).lt("creado_en", antes).limit(1000),
    supabase.from("asistencias").select("evento_id").eq("usuario_id", id).lt("creado_en", antes).order("creado_en", { ascending: false }).limit(1000),
    supabase.from("respuestas_evento").select("evento_id").eq("usuario_id", id).lt("creado_en", antes).order("creado_en", { ascending: false }).limit(1000),
  ]);
  if (enviados.error || palancas.error || sigue.error || decididos.error || contestados.error) throw new Error("finde_lo_suyo");
  const yaEligio = palancas.data.some((p) => typeof p.mi_fin_de_semana === "boolean");
  return {
    enviados: enviados.data as { semana: string; ciudad: string; planes: unknown }[],
    sigue: new Set(sigue.data.flatMap((s) => [s.lugar_id, s.artista_id]).filter(Boolean) as string[]),
    fuera: [...decididos.data, ...contestados.data].map((a) => a.evento_id as string),
    pregunta: yaEligio ? null : { yaRecibe: conAvisos && (await tieneDondeRecibir(supabase, id)) },
  };
}

/**
 * Lo que Inicio enseña de «Tu fin de semana»; `semana` es su viernes. `pregunta`: a esta persona se le ofrece recibirlos los jueves (tiene cuenta y nunca
 * eligió), y si ya hay un teléfono suyo que reciba avisos.
 */
export type FindeDeInicio = { semana: string; tres: PlanDelBloque[]; suplentes: PlanDelBloque[]; pregunta: { yaRecibe: boolean } | null };

/** Quien mira, con su cuenta; `conAvisos`, si aceptó recibir avisos (`perfiles.avisos_push`). */
type Persona = { id: string; conAvisos: boolean };

type Pedido = {
  /** Con la sesión de quien mira. */
  supabase: SupabaseClient | null;
  /** Sin cuenta, null: le tocan los tres de la ciudad. */
  persona: Persona | null;
  ciudad: Pick<CiudadConDatos, "nombre" | "zona">;
  /** La agenda que Inicio ya está leyendo: lo que esta persona puede ver hoy. */
  agenda: Promise<Agenda>;
  /** El viernes que toca enseñar (`semanaDelBloque`); null fuera de esos días. */
  semana: string | null;
  /** Abierto desde el aviso: valen los suyos aunque todavía no sea jueves (un aviso de prueba). */
  deAviso: boolean;
  /** Hoy en la ciudad, YYYY-MM-DD. */
  hoy: string;
  ahora: Date;
};

/**
 * Los tres planes de Inicio y los que esperan por si se quita alguno. A quien le llegó el aviso, los mismos que decía; a los demás, con o sin cuenta, los
 * que elige la misma función con lo que había el jueves a las 7 pm: ni lo publicado, ni lo que empezó a seguir, ni el «Voy» de después los cambian. Lo que
 * esta persona no puede ver (se ocultó, es de alguien a quien bloqueó) no entra. Null es el Inicio de siempre: no es el fin de semana, no hay tres con
 * una razón, o algo falló.
 */
export async function cargarFindeDeInicio({ supabase, persona, ciudad, agenda, semana, deAviso, hoy, ahora }: Pedido): Promise<FindeDeInicio | null> {
  try {
    const momento = semana ? momentoDeEleccion(semana, ciudad.zona) : ahora;
    const [foto, suyo, { eventos: visibles }] = await Promise.all([
      semana ? fotoDelFinde(ciudad.nombre, ciudad.zona, semana).catch(sinFoto) : null,
      supabase && persona ? leerLoSuyo(supabase, persona, momento) : null,
      agenda,
    ]);
    const enviados = suyo?.enviados ?? [];
    const suya = enviados.find((x) => x.ciudad === ciudad.nombre && (deAviso ? x.semana >= sumarDiasIso(hoy, -2) : x.semana === semana));
    const delAviso = planesGuardados(suya?.planes);

    let eleccion: EleccionFinde | null = null;
    if (semana && foto) {
      const ve = new Set(visibles.map((e) => e.id));
      const motivos: Record<string, string> = {};
      for (const e of foto.eventos) {
        const artista = foto.artistas[e.id]?.find((a) => suyo?.sigue.has(a.id));
        if (artista) motivos[e.id] = `artista:${artista.nombre.slice(0, 190)}`;
        else if (e.lugar_id && suyo?.sigue.has(e.lugar_id)) motivos[e.id] = "lugar";
      }
      const fuera = new Set([
        ...(suyo?.fuera ?? []),
        ...enviados.filter((x) => x.semana < semana).flatMap((x) => planesGuardados(x.planes) ?? []).map((p) => p.evento_id),
        ...foto.eventos.filter((e) => !ve.has(e.id) && !eventoPaso(e.inicio, e.fin, ahora, e.zona)).map((e) => e.id),
      ]);
      eleccion = { eventos: foto.eventos, semana: { desde: semana, hasta: sumarDiasIso(semana, 2) }, destacados: new Set(foto.destacados), motivos, fuera, ahora: momento };
    }
    const tres = delAviso ?? (eleccion && elegirFinDeSemana(eleccion));
    if (!tres) return null;
    const suplentes = eleccion && (!suya || suya.semana === semana) ? suplentesDe(eleccion, tres.map((p) => p.evento_id)) : [];
    const delBloque = ({ evento_id, dia, motivo }: PlanDeAviso): PlanDelBloque => ({ evento_id, dia, motivo });
    return { semana: (delAviso && suya?.semana) || semana!, tres: tres.map(delBloque), suplentes: suplentes.map(delBloque), pregunta: suyo?.pregunta ?? null };
  } catch {
    console.warn("[finde] lectura no disponible");
    return null;
  }
}
