import "server-only";
import { indiceNombrables } from "@/lib/fichasNombrables";
import { armarSinArtista, type EventoCandidato, type EventoSinArtista } from "@/lib/sinArtista";
import { clienteServidor } from "@/lib/supabase/servidor";

const COLUMNAS = "id, slug, titulo, descripcion, inicio, fin, zona, clase, imagen, ciudad, sitio_texto, lugar:lugares(nombre), eventos_artistas(artista_id)";
/** PostgREST no da más de 1000 filas por consulta: se lee por páginas. */
const PAGINA = 1000;
/** Hasta cuándo se mira: lo que empieza en los próximos 30 días (y lo que ya empezó y sigue, como una exposición abierta). */
const DIAS = 30;

/**
 * Los eventos próximos sin artista (OL-530): visibles, publicados, sin cancelar, que no han terminado y empiezan en los próximos 30 días. Sin los
 * festivales (su gente va en cada actividad). En la ciudad elegida (`panel_en_ciudad`, la misma regla de las listas) o en todas. Con la sesión de
 * la administración. Null si algo no se pudo leer.
 */
export async function cargarSinArtista(ciudad: string | null, ahora: Date = new Date()): Promise<EventoSinArtista[] | null> {
  const supabase = await clienteServidor();
  if (!supabase) return null;
  const hasta = new Date(ahora.getTime() + DIAS * 86_400_000).toISOString();
  const filas: EventoCandidato[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await supabase
      .from("eventos")
      .select(COLUMNAS)
      .eq("visible", true)
      .eq("borrador", false)
      .eq("cancelado", false)
      .neq("clase", "festival")
      .gte("termina", ahora.toISOString())
      .lte("inicio", hasta)
      .order("inicio")
      .order("id")
      .range(desde, desde + PAGINA - 1);
    if (error) {
      console.error("eventos sin artista:", error.message);
      return null;
    }
    const pagina = (data ?? []) as unknown as EventoCandidato[];
    filas.push(...pagina.filter((e) => !e.eventos_artistas?.length));
    if (pagina.length < PAGINA) break;
  }
  let enLaCiudad = filas;
  if (ciudad && filas.length) {
    const { data, error } = await supabase.rpc("panel_en_ciudad", { p_tipo: "eventos", p_ciudad: ciudad, p_ids: filas.map((e) => e.id) });
    if (error) return null;
    // Como en las listas (`consultas.ts`): el id suelto o en un objeto de una columna, según cómo conteste PostgREST.
    const ids = new Set(((data ?? []) as unknown[]).map((x) => (typeof x === "string" ? x : Object.values(x as Record<string, string>)[0])));
    enLaCiudad = filas.filter((e) => ids.has(e.id));
  }
  const indice = await indiceNombrables();
  if (!indice) return null;
  return armarSinArtista(enLaCiudad, indice, ahora);
}
