// OL-530 · Liga los eventos futuros sin artista a las fichas que nombra su título (bitácora 564). El mismo detector que la app
// (`artistasEnTexto`, src/lib/artistasEnTexto.ts, que Node 22 importa quitando los tipos): sin API ni modelo (regla OL-529), por palabras
// completas, sin acentos ni mayúsculas, solo nombres de dos palabras o de seis letras o más, sin homónimos dudosos, primero las fichas de la
// ciudad del evento. Solo fichas visibles, solo eventos visibles, publicados, sin cancelar, que no han terminado y sin ninguna ficha ligada; no
// los festivales (su gente va en cada actividad). Lee solo el título, como la carga de agendas (`publicarEvento`).
//
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/ops/ligar-artistas-eventos.mjs             ensayo: dice qué ligaría, no escribe
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/ops/ligar-artistas-eventos.mjs --aplicar   liga (un solo insert: todo o nada)
//   … [--ciudad "San Luis Potosí"]   solo los eventos de esa ciudad (por su nombre, sin acentos ni mayúsculas)
//
// El ensayo también corre con la llave pública (SUPABASE_ANON_KEY): lee lo mismo que ve cualquiera. Ligar no manda avisos. Las llaves solo por
// variables de entorno (nunca en git). `--aplicar` lo corre el gestor con la palabra del founder.
import { createClient } from "@supabase/supabase-js";
import { artistasEnTexto, indiceDeArtistas, normalizarTexto } from "../../src/lib/artistasEnTexto.ts";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const aplicar = process.argv.includes("--aplicar");
const llave = process.env.SUPABASE_SERVICE_ROLE_KEY ?? (aplicar ? undefined : (process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));
if (!url || !llave) throw new Error(aplicar ? "faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY" : "faltan SUPABASE_URL y una llave (SUPABASE_SERVICE_ROLE_KEY o SUPABASE_ANON_KEY)");
const iCiudad = process.argv.indexOf("--ciudad");
const soloCiudad = iCiudad > 0 ? normalizarTexto(process.argv[iCiudad + 1] ?? "") : null;
const supabase = createClient(url, llave, { auth: { persistSession: false, autoRefreshToken: false } });
const PAGINA = 1000;

/** Todas las filas de una consulta, por páginas (PostgREST no da más de 1000 de una vez). */
async function todas(consulta) {
  const filas = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consulta().range(desde, desde + PAGINA - 1);
    if (error) throw new Error(error.message);
    filas.push(...(data ?? []));
    if ((data ?? []).length < PAGINA) return filas;
  }
}

const ahora = new Date().toISOString();
const [fichas, eventos] = await Promise.all([
  todas(() => supabase.from("artistas").select("id, nombre, ciudad").eq("visible", true).order("id")),
  todas(() =>
    supabase
      .from("eventos")
      .select("id, slug, titulo, inicio, ciudad, eventos_artistas(artista_id)")
      .eq("visible", true)
      .eq("borrador", false)
      .eq("cancelado", false)
      .neq("clase", "festival")
      .gte("termina", ahora)
      .order("inicio")
      .order("id"),
  ),
]);
const indice = indiceDeArtistas(fichas);
const sinArtista = eventos.filter((e) => !e.eventos_artistas?.length && (!soloCiudad || normalizarTexto(e.ciudad ?? "") === soloCiudad));

const fecha = (iso) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const ligas = [];
for (const e of sinArtista) {
  const nombradas = artistasEnTexto(e.titulo, indice, { ciudades: e.ciudad });
  if (!nombradas.length) continue;
  nombradas.forEach((f, orden) => ligas.push({ evento_id: e.id, artista_id: f.id, orden }));
  const deOtra = (f) => (f.ciudad && normalizarTexto(f.ciudad) !== normalizarTexto(e.ciudad ?? "") ? ` (${f.ciudad})` : "");
  console.log(`${aplicar ? "ligo" : "ligaría"} · ${fecha(e.inicio)} · ${e.ciudad ?? "sin ciudad"} · «${e.titulo}» → ${nombradas.map((f) => f.nombre + deOtra(f)).join(", ")}`);
}
const conLiga = new Set(ligas.map((l) => l.evento_id)).size;
console.log(`${eventos.length} eventos futuros · ${sinArtista.length} sin artista${soloCiudad ? " en esa ciudad" : ""} · ${conLiga} nombran una ficha en su título · ${ligas.length} ligas`);

if (aplicar && ligas.length) {
  // Un solo insert (una sola sentencia: todo o nada). Lo que otro ya ligó mientras tanto no se repite (ON CONFLICT DO NOTHING).
  const { error } = await supabase.from("eventos_artistas").upsert(ligas, { onConflict: "evento_id,artista_id", ignoreDuplicates: true });
  if (error) throw new Error(`no se ligó nada: ${error.message}`);
  console.log(`ligadas ${ligas.length} fichas en ${conLiga} eventos`);
} else if (!aplicar) {
  console.log("ensayo: no se escribió nada (con --aplicar se ligan)");
}
