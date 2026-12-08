import type { SupabaseClient } from "@supabase/supabase-js";
import { diaConMes, diaLocal, horaCorta, reloj24 } from "@/lib/fechas";
import { diasDe, nombreDelDia } from "@/lib/instagram/semana";
import { CAMPANA_TU_ANIO } from "@/lib/redes/campana";

/**
 * OL-527 (bitácora 561): la campaña «Tu año» de diciembre en la pestaña «Semana» de Administración › Instagram. Un bloque debajo de los siete
 * días con los lugares de la campaña que caen en la semana elegida (su día, su hora y cómo va) y, arriba del bloque, el resumen de toda la
 * campaña. Tocar uno abre su hoja con «Quitar» y «Mover» (`accionesCampana.ts`). Solo la administración la lee (RLS de `instagram_campana`).
 */

/** Las horas a las que se puede mover un lugar: las dos de la campaña y, entre ellas, la de en medio. */
export const HORAS_CAMPANA = ["12:00", "14:00", "16:00"] as const;
/** El último día de la campaña (firmado: del viernes 11 al jueves 31 de diciembre). */
export const FIN_CAMPANA = "2026-12-31";

export type EstadoCampana = "programado" | "quitado" | "publicado" | "fallido";

export type RenglonCampana = {
  id: string;
  nombre: string;
  href: string;
  imagen: string | null;
  /** «Vie 11 · 12:00 pm · Tu año». */
  cuando: string;
  /** «Programado», «Publicando…», «Publicado», «No salió: …» o «Quitado». */
  linea: string;
  estado: EstadoCampana;
  /** Programado y su hora ya llegó: el latido lo está publicando. */
  publicando: boolean;
  fecha: string;
  hora: string;
};

export type CampanaSemana = {
  /** «42 lugares del vie 11 al jue 31 de dic · 2 publicados · 40 programados». */
  resumen: string;
  renglones: RenglonCampana[];
  /** Los días a los que se puede mover (de hoy al último de la campaña) con su nombre corto. */
  dias: { fecha: string; texto: string }[];
};

type Fila = { id: string; lugar_id: string; programado_para: string; estado: EstadoCampana; motivo: string | null };
type Lugar = { id: string; slug: string | null; nombre: string; imagen: string | null };

const plural = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

export function lineaCampana(f: Pick<Fila, "estado" | "motivo" | "programado_para">, ahora: Date): { linea: string; publicando: boolean } {
  if (f.estado === "programado") return Date.parse(f.programado_para) <= ahora.getTime() ? { linea: "Publicando…", publicando: true } : { linea: "Programado", publicando: false };
  if (f.estado === "publicado") return { linea: f.motivo ?? "Publicado", publicando: false };
  if (f.estado === "fallido") return { linea: `No salió: ${f.motivo ?? "no se pudo publicar."}`, publicando: false };
  return { linea: "Quitado", publicando: false };
}

/** La campaña de la ciudad para la semana que empieza en `lunes`; null si no hay campaña en esa ciudad o si la base no respondió. */
export async function cargarCampana(supabase: SupabaseClient, ciudad: string, lunes: string, zona: string, ahora = new Date()): Promise<CampanaSemana | null> {
  const { data, error } = await supabase
    .from("instagram_campana")
    .select("id, lugar_id, programado_para, estado, motivo")
    .eq("campana", CAMPANA_TU_ANIO)
    .eq("ciudad", ciudad)
    .order("programado_para");
  if (error || !Array.isArray(data) || !data.length) return null;
  const filas = data as Fila[];
  const semana = diasDe(lunes);
  const deLaSemana = filas.filter((f) => semana.includes(diaLocal(new Date(f.programado_para), zona)));
  const ids = [...new Set(deLaSemana.map((f) => f.lugar_id))];
  const lugares = ids.length ? await supabase.from("lugares").select("id, slug, nombre, imagen:portada").in("id", ids) : { data: [] as Lugar[] };
  const porId = new Map(((lugares.data ?? []) as Lugar[]).map((l) => [l.id, l]));
  const renglones = deLaSemana.map((f): RenglonCampana => {
    const l = porId.get(f.lugar_id);
    const fecha = diaLocal(new Date(f.programado_para), zona);
    const { linea, publicando } = lineaCampana(f, ahora);
    return {
      id: f.id,
      nombre: l?.nombre ?? "Lugar",
      href: `/lugares/${l?.slug ?? f.lugar_id}`,
      imagen: l?.imagen ?? null,
      cuando: `${nombreDelDia(fecha, ahora, zona)} · ${horaCorta(f.programado_para, zona)} · Tu año`,
      linea,
      estado: f.estado,
      publicando,
      fecha,
      hora: reloj24(f.programado_para, zona),
    };
  });
  const vivas = filas.filter((f) => f.estado !== "quitado");
  const cuenta = (e: EstadoCampana) => vivas.filter((f) => f.estado === e).length;
  const primero = vivas[0]?.programado_para;
  const ultimo = vivas[vivas.length - 1]?.programado_para;
  const [desde, hasta] = primero && ultimo ? [diaConMes(primero, ahora, zona), diaConMes(ultimo, ahora, zona)] : ["", ""];
  const quitados = filas.length - vivas.length;
  const partes = [
    !vivas.length ? "Ningún lugar programado" : desde === hasta ? `${plural(vivas.length, "lugar", "lugares")} el ${desde}` : `${plural(vivas.length, "lugar", "lugares")} del ${desde.replace(/ de .*$/, "")} al ${hasta}`,
    cuenta("publicado") ? plural(cuenta("publicado"), "publicado", "publicados") : null,
    cuenta("programado") ? plural(cuenta("programado"), "programado", "programados") : null,
    cuenta("fallido") ? `${cuenta("fallido")} no ${cuenta("fallido") === 1 ? "salió" : "salieron"}` : null,
    quitados ? plural(quitados, "quitado", "quitados") : null,
  ];
  const hoy = diaLocal(ahora, zona);
  const dias: { fecha: string; texto: string }[] = [];
  for (let d = hoy, i = 0; d <= FIN_CAMPANA && i < 40; i++) {
    dias.push({ fecha: d, texto: nombreDelDia(d, ahora, zona) });
    d = diasDe(d)[1];
  }
  return { resumen: partes.filter(Boolean).join(" · "), renglones, dias };
}
