import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventoAgenda } from "./agenda";
import { COLUMNAS_EVENTO_LISTA, completarEventos, type FilaEvento } from "./cargarAgenda";
import { sumarDiasIso } from "./calendario";
import type { Destacado } from "./destacados";
import { localAIso } from "./fechas";
import { planesGuardados, type EleccionFinde, type PlanDeAviso } from "./finDeSemana";

/** A quién le toca (`avisos_finde_pendientes`): su ciudad, la zona de esa ciudad, el viernes y lo suyo (lo que sigue y lo que nunca entra, también lo ya enviado). */
export type PersonaFinde = { usuario_id: string; ciudad: string; zona: string; semana: string; motivos: Record<string, string>; fuera: string[] };

const TOPE = 500;

/**
 * Lo que hay de viernes a domingo en una ciudad, con lo destacado (OL-547). `admin` es la llave de servicio, que no pasa por las reglas de lectura: por
 * eso aquí se pide lo público a mano (visible, sin cancelar y en un lugar visible y no privado). `semana` es el viernes. Destacado es lo que eligió la
 * administración o a lo que ya va alguien (`tira_destacados`); lo que está en la tira solo por «Me interesa» o por vistas no cuenta.
 */
export async function cargarFinde(admin: SupabaseClient, ciudad: string, zona: string, semana: string, ahora: Date): Promise<Pick<EleccionFinde, "eventos" | "semana" | "destacados">> {
  const domingo = sumarDiasIso(semana, 2);
  const [e, t] = await Promise.all([
    admin.from("eventos").select(`${COLUMNAS_EVENTO_LISTA}, sede:lugares(visible, privado)`).eq("visible", true).eq("cancelado", false).eq("ciudad", ciudad)
      .gte("termina", ahora.toISOString()).lte("inicio", localAIso(`${domingo}T23:59`, zona) ?? `${domingo}T23:59:59Z`).order("inicio").order("id").limit(TOPE),
    admin.rpc("tira_destacados", { p_tipo: "eventos", p_ciudad: ciudad }),
  ]);
  if (e.error || t.error) throw new Error("avisos_finde_lectura");
  type Fila = FilaEvento & { sede: { visible: boolean; privado: boolean } | null };
  const publicas = ((e.data ?? []) as unknown as Fila[]).filter((f) => !f.sede || (f.sede.visible && !f.sede.privado));
  const eventos = await completarEventos(admin, publicas, ahora);
  const destacados = new Set(((t.data ?? []) as Destacado[]).filter((d) => d.motivo === "elegido" || d.motivo === "asistentes").map((d) => d.id));
  return { eventos, semana: { desde: semana, hasta: domingo }, destacados };
}

/** Los tres planes de un aviso con su evento de hoy; `evento` es null si dejó de ser público. `semana` es su viernes. */
export type FindeGuardado = { semana: string; planes: { plan: PlanDeAviso; evento: EventoAgenda | null }[] };

/**
 * Lo que abre el aviso (OL-547): los tres planes guardados de quien tiene la sesión, el último aviso cuyo domingo no haya pasado, los mismos aunque ya
 * hayan pasado o los haya contestado. Lee con la sesión de la persona: la base solo le da los suyos y solo eventos que puede ver. Null (sin aviso, sin
 * base, algo falla) es el Inicio de siempre. `hoy` es el día en la ciudad.
 */
export async function cargarMiFinde(supabase: SupabaseClient | null, usuarioId: string | null, hoy: string): Promise<FindeGuardado | null> {
  if (!supabase || !usuarioId) return null;
  try {
    const { data, error } = await supabase.from("avisos_fin_de_semana").select("semana, planes").eq("usuario_id", usuarioId).gte("semana", sumarDiasIso(hoy, -2))
      .order("semana", { ascending: false }).limit(1).maybeSingle<{ semana: string; planes: unknown }>();
    const planes = error ? null : planesGuardados(data?.planes);
    if (!data || !planes) return null;
    const { data: filas, error: errorEventos } = await supabase.from("eventos").select(COLUMNAS_EVENTO_LISTA).in("id", planes.map((p) => p.evento_id)).eq("visible", true);
    if (errorEventos) return null;
    const eventos = await completarEventos(supabase, (filas ?? []) as unknown as FilaEvento[]);
    return { semana: data.semana, planes: planes.map((plan) => ({ plan, evento: eventos.find((e) => e.id === plan.evento_id) ?? null })) };
  } catch {
    return null;
  }
}
