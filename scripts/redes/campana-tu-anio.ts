/**
 * OL-527 (bitácora 561): siembra la campaña «Tu año» de diciembre desde el calendario propuesto (CSV con `dia,hora,nombre,slug,…,eventos_ese_dia`;
 * la hora es la de San Luis Potosí). Por cada renglón vuelve a mirar la regla firmada: el lugar existe, se ve y no es privado, no está en «Fuera de
 * Instagram», es de San Luis Potosí, su «Tu año» no salió ya este año, su hora está por venir y tiene 3 o más eventos este año (con la cuenta de
 * «Tu año»; si hoy tiene menos pero el calendario dice que llega ese día, entra con un aviso: el trabajador lo vuelve a contar al publicar).
 * Imprime la lista y avisa si ese lugar ya es «Lugar de la semana» esa semana. Solo escribe con `--escribir` (`instagram_campana_programar`, con
 * la llave de servicio: lo que ya estaba no se duplica).
 *   node scripts/redes/campana-tu-anio.mjs <calendario.csv> [--escribir] [--ahora <ISO>]
 */
import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { localAIso, ZONA_INICIAL } from "@/lib/fechas";
import { cargarFicha } from "@/lib/instagram/ficha";
import { cargarTuAnioDeLugar } from "@/lib/instagram/tuAnioDeLugar";
import { CAMPANA_TU_ANIO } from "@/lib/redes/campana";

const CIUDAD = "san-luis-potosi";
const MINIMO = 3;

const args = process.argv.slice(2);
const opcion = (n: string) => {
  const k = args.indexOf(`--${n}`);
  return k >= 0 ? args[k + 1] : undefined;
};
const archivo = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--ahora");
const escribir = args.includes("--escribir");
const ahora = opcion("ahora") ? new Date(opcion("ahora")!) : new Date();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!archivo || !url || !llave || Number.isNaN(ahora.getTime())) {
  console.error("Uso: node scripts/redes/campana-tu-anio.mjs <calendario.csv> [--escribir] [--ahora <ISO>]  (con NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY)");
  process.exit(1);
}
const db: SupabaseClient = createClient(url, llave, { auth: { persistSession: false, autoRefreshToken: false } });

/** Un CSV sencillo con comillas dobles (un nombre puede llevar comas). */
function leerCsv(texto: string): Record<string, string>[] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += c;
  }
  if (campo || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }
  const [cabeza, ...resto] = filas.filter((f) => f.some((x) => x.trim()));
  return resto.map((f) => Object.fromEntries(cabeza.map((k, i) => [k.trim(), (f[i] ?? "").trim()])));
}

type Renglon = { dia: string; hora: string; slug: string; nombre: string; cuando: string | null; lugarId: string | null; eventos: number | null; estado: "entra" | "aviso" | "fuera"; nota: string };

const inicioDelAnio = new Date(Date.UTC(ahora.getUTCFullYear(), 0, 1, 12)).toISOString();
const sumar = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const lunesDe = (dia: string) => sumar(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));

async function revisar(f: Record<string, string>, vistos: { slugs: Set<string>; horas: Set<string> }): Promise<Renglon> {
  const r: Renglon = { dia: f.dia ?? "", hora: f.hora ?? "", slug: f.slug ?? "", nombre: f.nombre ?? "", cuando: null, lugarId: null, eventos: null, estado: "fuera", nota: "" };
  const fuera = (nota: string) => Object.assign(r, { estado: "fuera" as const, nota });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.dia) || !/^\d{2}:\d{2}$/.test(r.hora) || !r.slug) return fuera("renglón incompleto (día, hora o slug)");
  r.cuando = localAIso(`${r.dia}T${r.hora}`, ZONA_INICIAL);
  if (!r.cuando) return fuera("fecha u hora inválida");
  if (Date.parse(r.cuando) <= ahora.getTime() + 2 * 60_000) return fuera("su hora ya pasó");
  if (vistos.slugs.has(r.slug)) return fuera("repetido: el lugar ya está en otro renglón");
  if (vistos.horas.has(r.cuando)) return fuera("repetido: esa hora ya la tiene otro renglón");
  vistos.slugs.add(r.slug);
  vistos.horas.add(r.cuando);
  const { data: lugar } = await db.from("lugares").select("id, nombre").eq("slug", r.slug).maybeSingle<{ id: string; nombre: string }>();
  if (!lugar) return fuera("no existe un lugar con ese slug");
  r.lugarId = lugar.id;
  r.nombre = lugar.nombre;
  const ficha = await cargarFicha(db, "lugar", lugar.id, ahora);
  if (!ficha || !ficha.visible) return fuera("no se ve en la app (oculto o privado)");
  if (ficha.ciudadSlug !== CIUDAD) return fuera(`no es de San Luis Potosí (${ficha.ciudad})`);
  const [{ data: dijoNo }, { data: salio }, { data: semana }] = await Promise.all([
    db.from("instagram_fuera").select("id").eq("lugar_id", lugar.id).limit(1),
    db.from("instagram_publicaciones").select("creado_en").eq("lugar_id", lugar.id).eq("pieza", "tu-anio").eq("estado", "publicada").gte("creado_en", inicioDelAnio).limit(1),
    db.from("instagram_semana").select("fecha, estado").eq("lugar_id", lugar.id).neq("estado", "quitado").gte("fecha", lunesDe(r.dia)).lte("fecha", sumar(lunesDe(r.dia), 6)).limit(1),
  ]);
  if (dijoNo?.length) return fuera("está en «Fuera de Instagram»");
  if (salio?.length) return fuera(`su «Tu año» ya salió este año (${String((salio[0] as { creado_en: string }).creado_en).slice(0, 10)})`);
  const anio = await cargarTuAnioDeLugar(db, ficha, ahora);
  r.eventos = anio?.resumen.protagonista.n ?? 0;
  const esperados = Number(f.eventos_ese_dia);
  const notas: string[] = [];
  if (r.eventos < MINIMO) {
    if (!(esperados >= MINIMO)) return fuera(`tiene ${r.eventos} eventos este año y la campaña pide ${MINIMO} o más`);
    notas.push(`hoy tiene ${r.eventos}; el calendario dice que llega a ${esperados} ese día (se cuenta otra vez al publicar: si no llega, no sale)`);
  }
  if (semana?.length) notas.push(`también es «Lugar de la semana» esa semana (${(semana[0] as { fecha: string }).fecha}): considera quitar uno de los dos`);
  return Object.assign(r, { estado: notas.length ? ("aviso" as const) : ("entra" as const), nota: notas.join("; ") });
}

const filas = leerCsv(readFileSync(archivo, "utf8"));
const vistos = { slugs: new Set<string>(), horas: new Set<string>() };
const renglones: Renglon[] = [];
for (const f of filas) renglones.push(await revisar(f, vistos));

console.log(`Campaña ${CAMPANA_TU_ANIO} · ${CIUDAD} · ${MINIMO} o más · ${filas.length} renglones · ahora ${ahora.toISOString()}${escribir ? "" : " · SIN ESCRIBIR (agrega --escribir)"}`);
for (const r of renglones) {
  const marca = r.estado === "entra" ? "entra " : r.estado === "aviso" ? "AVISO " : "FUERA ";
  console.log(`${marca} ${r.dia} ${r.hora}  ${r.nombre} (${r.slug})${r.eventos === null ? "" : ` · ${r.eventos} eventos`}${r.nota ? ` · ${r.nota}` : ""}`);
}
const entran = renglones.filter((r) => r.estado !== "fuera" && r.lugarId && r.cuando);
console.log(`\n${entran.length} entran (${renglones.filter((r) => r.estado === "aviso").length} con aviso) · ${renglones.length - entran.length} fuera`);

if (escribir && entran.length) {
  const { data, error } = await db.rpc("instagram_campana_programar", {
    p_campana: CAMPANA_TU_ANIO,
    p_ciudad: CIUDAD,
    p_minimo: MINIMO,
    p_filas: entran.map((r) => ({ lugar_id: r.lugarId, programado_para: r.cuando })),
  });
  if (error) {
    console.error(`No se guardó nada: ${error.message} (${error.code ?? "sin código"})`);
    process.exit(1);
  }
  const d = (data ?? {}) as { programados?: string[]; ya_estaban?: string[] };
  console.log(`Guardado: ${d.programados?.length ?? 0} programados · ${d.ya_estaban?.length ?? 0} ya estaban (no se tocaron)`);
}
