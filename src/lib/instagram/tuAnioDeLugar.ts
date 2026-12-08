import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { historialDeLugar } from "../cargarHistorial";
import { realizados } from "../historialFichas";
import { delAnio, resumirTuAnio, zonaDelAnio, type ResumenTuAnio } from "../tuAnio";
import type { LugarDestacado } from "./destacado";
import { creditoDeTarjeta, type FichaParaPublicar } from "./ficha";
import { datosDelTexto, type TuAnioEnTexto } from "./tuAnio";

/**
 * «Tu año» de un lugar para publicarlo desde la cuenta de la marca (OL-524): lo que pinta la imagen de felicitación (`resumen`) y lo que dice su
 * texto (`texto`), con el cliente que se le dé: la sesión de la administración (la hoja y su vista previa) o la llave de servicio (el trabajador
 * de la cola, que no tiene sesión). Las mismas cuentas que «Tu año» de la ficha (`cargarTuAnio`): su historial (`historialDeLugar`, la consulta de
 * `cargarHistorialLugar`), el año en la zona del lugar y `resumirTuAnio`. Null si no es un lugar o no tiene nada pasado este año.
 */
export type TuAnioDeLugar = { resumen: ResumenTuAnio; texto: TuAnioEnTexto };

export async function cargarTuAnioDeLugar(db: SupabaseClient, f: FichaParaPublicar, ahora: Date): Promise<TuAnioDeLugar | null> {
  if (f.tipo !== "lugar") return null;
  const [lugar, { eventos }] = await Promise.all([db.from("lugares").select("zona").eq("id", f.id).maybeSingle<{ zona: string | null }>(), historialDeLugar(db, f.id, ahora)]);
  const zona = zonaDelAnio(eventos, lugar.data?.zona);
  const resumen = resumirTuAnio({ tipo: "lugar", id: f.id, nombre: f.nombre, foto: f.portada, eventos, ahora, zona });
  if (resumen.protagonista.n === 0) return null;
  // El primer evento del año que sí se hizo: el mismo con el que la imagen dice «del 5 feb al 7 dic».
  const primero = realizados(delAnio(eventos, ahora, zona))[0]?.inicio ?? null;
  const d = f.datos as LugarDestacado;
  return { resumen, texto: datosDelTexto({ nombre: f.nombre, slug: f.slug, tipo: d.tipo, detalle: d.detalle ?? null, ciudad: f.ciudad, cuenta: f.cuenta, credito: creditoDeTarjeta(f) }, resumen, primero, ahora, zona) };
}
