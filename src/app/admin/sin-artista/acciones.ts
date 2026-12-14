"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { esUuid } from "@/lib/formulario";
import { clienteServidor, usuarioActual } from "@/lib/supabase/servidor";

type Resultado = { ok: true } | { ok: false; error: string };

/**
 * «Ligar» en «Eventos sin artista» (OL-530): pone la ficha en «Quién» del evento, detrás de las que ya tenga. Solo la administración (lo comprueba
 * aquí y la base lo vuelve a exigir: `eventos_artistas` deja escribir a quien gestiona el evento) y solo fichas visibles. Ligar dos veces no es un
 * error. No manda avisos (ligar un artista nunca los manda) y no cambia nada más del evento.
 */
export async function ligarArtistaAEvento(eventoId: string, artistaId: string): Promise<Resultado> {
  if (!esUuid(eventoId) || !esUuid(artistaId)) return { ok: false, error: "No encontramos ese evento o esa ficha. Recarga la página." };
  const actual = await usuarioActual();
  if (!actual) redirect("/entrar?siguiente=/admin/sin-artista");
  if (actual.perfil.rol !== "admin") redirect("/");
  const supabase = (await clienteServidor())!;
  const [e, a, ya] = await Promise.all([
    supabase.from("eventos").select("id, slug, lugar_id").eq("id", eventoId).maybeSingle<{ id: string; slug: string | null; lugar_id: string | null }>(),
    supabase.from("artistas").select("id, slug, visible").eq("id", artistaId).maybeSingle<{ id: string; slug: string | null; visible: boolean }>(),
    supabase.from("eventos_artistas").select("artista_id").eq("evento_id", eventoId),
  ]);
  if (e.error || a.error || ya.error) return { ok: false, error: "Sin conexión con la base. Intenta de nuevo." };
  if (!e.data) return { ok: false, error: "Ese evento ya no existe." };
  if (!a.data?.visible) return { ok: false, error: "Esa ficha ya no está visible." };
  const ligadas = (ya.data ?? []) as { artista_id: string }[];
  if (!ligadas.some((x) => x.artista_id === artistaId)) {
    const { error } = await supabase.from("eventos_artistas").insert({ evento_id: eventoId, artista_id: artistaId, orden: ligadas.length });
    // 23505: ya estaba ligada (otro toque llegó antes).
    if (error && error.code !== "23505") return { ok: false, error: "No se pudo ligar. Intenta de nuevo." };
  }
  revalidatePath("/");
  revalidatePath("/artistas");
  revalidatePath(`/eventos/${eventoId}`);
  if (e.data.slug) revalidatePath(`/eventos/${e.data.slug}`);
  if (e.data.lugar_id) revalidatePath(`/lugares/${e.data.lugar_id}`);
  revalidatePath(`/artistas/${artistaId}`);
  if (a.data.slug) revalidatePath(`/artistas/${a.data.slug}`);
  return { ok: true };
}
