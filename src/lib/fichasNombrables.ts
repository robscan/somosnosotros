import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { indiceDeArtistas, nombreBuscable, type Donde, type IndiceArtistas } from "./artistasEnTexto";
import type { ArtistaResumen } from "./artistas";
import { configPublica } from "./config";

/**
 * Las fichas de artista que un texto puede nombrar (OL-530, bitácora 564): las visibles cuyo nombre se puede buscar (`nombreBuscable`), con lo que
 * pinta una sugerencia (la foto, la disciplina) y su ciudad. Las lee la propuesta de «Quién» del alta y de la edición de un evento
 * (`eventos/nombrados.ts`) y la lista «Eventos sin artista» de Administración. Son ~1000 fichas: se guardan 10 minutos en la caché del servidor
 * (una ficha nueva tarda eso en proponerse) y nunca viajan enteras al teléfono, que solo recibe las que su texto nombra.
 */
export type FichaNombrable = ArtistaResumen & { ciudad: string | null };

const COLUMNAS = "id, slug, nombre, disciplina, detalle, tipo, foto, ciudad";
/** PostgREST no da más de 1000 filas por consulta: se lee por páginas. */
const PAGINA = 1000;

export async function leerFichasNombrables(db: SupabaseClient): Promise<FichaNombrable[]> {
  const todas: FichaNombrable[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await db.from("artistas").select(COLUMNAS).eq("visible", true).order("id").range(desde, desde + PAGINA - 1);
    if (error) throw new Error(error.message);
    const filas = (data ?? []) as FichaNombrable[];
    todas.push(...filas.filter((f) => nombreBuscable(f.nombre)));
    if (filas.length < PAGINA) return todas;
  }
}

/** Sin sesión: lo que se busca es público (las fichas visibles) y así la caché es una sola para todos. */
function clienteAnonimo(): SupabaseClient | null {
  const { supabaseUrl, supabaseAnonKey } = configPublica();
  if (!supabaseUrl || !supabaseAnonKey) return null;
  return createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

export const ETIQUETA_NOMBRABLES = "artistas-nombrables";

const cargar = unstable_cache(
  async (): Promise<FichaNombrable[]> => {
    const db = clienteAnonimo();
    return db ? leerFichasNombrables(db) : [];
  },
  ["artistas-nombrables-v1"],
  { revalidate: 600, tags: [ETIQUETA_NOMBRABLES] },
);

let memo: { fichas: FichaNombrable[]; indice: IndiceArtistas<FichaNombrable> } | null = null;

/** El índice para buscar (`artistasEnTexto`), rehecho solo cuando la caché trae otra lista. Un fallo de la base da null: no se propone nada. */
export async function indiceNombrables(): Promise<IndiceArtistas<FichaNombrable> | null> {
  try {
    const fichas = await cargar();
    if (memo?.fichas !== fichas) memo = { fichas, indice: indiceDeArtistas(fichas) };
    return memo.indice;
  } catch (e) {
    console.error("fichas nombrables:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Una ficha que nombra el evento, con dónde la nombra (lo dice el renglón: «Se nombra en el título»). */
export type Nombrada = FichaNombrable & { donde: Donde };

/** Lo más que se trae de una vez (el formulario quita las ya elegidas y enseña cinco): un cartel con más nombres se completa a mano. */
export const TOPE_NOMBRADAS = 8;
