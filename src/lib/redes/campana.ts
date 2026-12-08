import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * OL-527 (bitácora 561): la campaña «Tu año» de diciembre. Cada lugar tiene su día y su hora en `instagram_campana` y su trabajo en la cola
 * (`pedido.pieza = "tu-anio"`, `pedido.campana` = su fila), que el latido toma a su hora. Antes de publicar se vuelve a mirar todo lo que lo
 * metió en la campaña: si algo cambió, no sale y su fila dice por qué en palabras llanas.
 */

export const CAMPANA_TU_ANIO = "tu-anio-2026";

export const FRASES_CAMPANA = {
  quitada: "Se quitó de la campaña: no se publicó.",
  fuera: "Está en «Fuera de Instagram»: no se publicó.",
  ciudad: "Ya no está en la ciudad de la campaña: no se publicó.",
  ya: "Ya estaba en Instagram: no se publicó otra vez.",
  pocos: (n: number, minimo: number) => `Tiene ${n} ${n === 1 ? "evento" : "eventos"} este año y la campaña pide ${minimo} o más: no se publicó.`,
} as const;

export type FilaCampana = { id: string; estado: string; trabajo_id: string | null; ciudad: string; minimo: number };

export type RevisionCampana = { sigue: true } | { sigue: false; estado: "publicado" | "fallido"; mensaje: string };

/**
 * Lo que se decide justo antes de publicar (sin tocar la base: lo prueba `campana.test.ts`). `eventos` es la cuenta de «Tu año» de ahora
 * (null si no tiene nada pasado este año: eso ya lo dice `FRASE_SIN_ANIO`).
 */
export function revisarCampana(o: { fila: FilaCampana | null; trabajoId: string; fuera: boolean; ciudadSlug: string; eventos: number | null; yaPublicada: boolean }): RevisionCampana {
  if (!o.fila || o.fila.estado !== "programado" || o.fila.trabajo_id !== o.trabajoId) return { sigue: false, estado: "fallido", mensaje: FRASES_CAMPANA.quitada };
  if (o.fuera) return { sigue: false, estado: "fallido", mensaje: FRASES_CAMPANA.fuera };
  if (o.ciudadSlug !== o.fila.ciudad) return { sigue: false, estado: "fallido", mensaje: FRASES_CAMPANA.ciudad };
  if (o.yaPublicada) return { sigue: false, estado: "publicado", mensaje: FRASES_CAMPANA.ya };
  if (o.eventos !== null && o.eventos < o.fila.minimo) return { sigue: false, estado: "fallido", mensaje: FRASES_CAMPANA.pocos(o.eventos, o.fila.minimo) };
  return { sigue: true };
}

/** Lo que la revisión necesita de la base: la fila, «Fuera de Instagram» y si su «Tu año» ya salió este año (desde el 1 de enero). */
export async function datosDeCampana(db: SupabaseClient, campanaId: string, lugarId: string, ahora: Date): Promise<{ fila: FilaCampana | null; fuera: boolean; yaPublicada: boolean }> {
  const inicio = `${ahora.getUTCFullYear()}-01-01T06:00:00Z`;
  const [fila, fuera, ya] = await Promise.all([
    db.from("instagram_campana").select("id, estado, trabajo_id, ciudad, minimo").eq("id", campanaId).maybeSingle<FilaCampana>(),
    db.from("instagram_fuera").select("id").eq("lugar_id", lugarId).limit(1),
    db.from("instagram_publicaciones").select("id").eq("lugar_id", lugarId).eq("pieza", "tu-anio").eq("estado", "publicada").gte("creado_en", inicio).limit(1),
  ]);
  if (fila.error || fuera.error || ya.error) throw new Error("no se pudo revisar la campaña");
  return { fila: fila.data ?? null, fuera: (fuera.data?.length ?? 0) > 0, yaPublicada: (ya.data?.length ?? 0) > 0 };
}
