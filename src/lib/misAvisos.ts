import type { SupabaseClient } from "@supabase/supabase-js";

/** Las tres palancas de Ajustes › Avisos (OL-547). Los valores por omisión viven en la base (`avisos_omision()`), no aquí. */
export type Palancas = { mis_planes: boolean; lo_que_sigo: boolean; mi_fin_de_semana: boolean };
/** Lo que la persona quiere recibir; `ciudad`, por su nombre, solo si la eligió para sus avisos. */
export type MisAvisos = Palancas & { ciudad: string | null };

export function leerMisAvisos(d: unknown): MisAvisos | null {
  const a = d as Partial<Record<keyof MisAvisos, unknown>> | null;
  if (!a || typeof a !== "object") return null;
  const { mis_planes, lo_que_sigo, mi_fin_de_semana, ciudad } = a;
  if (typeof mis_planes !== "boolean" || typeof lo_que_sigo !== "boolean" || typeof mi_fin_de_semana !== "boolean") return null;
  return { mis_planes, lo_que_sigo, mi_fin_de_semana, ciudad: typeof ciudad === "string" && ciudad ? ciudad : null };
}

/** Lo elegido por quien tiene la sesión (`mis_avisos`). Null si no se pudo leer: Ajustes enseña solo «En el teléfono», sin inventar palancas. */
export async function cargarMisAvisos(supabase: SupabaseClient | null): Promise<MisAvisos | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc("mis_avisos");
    return error ? null : leerMisAvisos(data);
  } catch {
    return null;
  }
}
