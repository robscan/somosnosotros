import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cartelDescargable } from "../cartelDescarga";
import { cargarParaCartel, type ParaCartel } from "../carteles/cargar";
import { dibujarDestacado, dibujarPortadaSemana } from "../carteles/dibujar";
import { configPublica } from "../config";
import { diaConMes, diaLocal, horaCorta, localAIso } from "../fechas";
import { cejaArtista, cejaLugar, proximaEnTarjeta, textoDeDestacado, textoSemana, tituloSemana, type ArtistaDestacado, type LugarDestacado, type Proxima } from "./destacado";
import { selloDeFecha } from "../tarjetaInicio";
import type { ImagenCarrusel } from "./carrusel";
import { armarImagen, bajarCartel, encajarCartel } from "./imagen";
import { carruselDeFicha, obrasDeFilas, TOPE_EVENTOS_FICHA, ventanaDeLaSemana, type FilaDeFicha, type ObraDeLaSemana } from "./semanaDeFicha";
import type { ClienteServidor } from "../supabase/servidor";
import { usuarioDeInstagram } from "./texto";

/**
 * Lo que la semana de Instagram necesita de una ficha (artista o lugar) y de «Esta semana» para enseñarlo en la hoja del día y para publicarlo
 * (OL-479): los datos, el texto que arma el sistema, la tarjeta dibujada y la ubicación de su ciudad. Lo usan la hoja (con la sesión de la
 * administración), la vista previa (`/api/instagram/semana/<día>`) y el trabajador de la cola (con la llave de servicio): las mismas consultas.
 */

export type FichaParaPublicar = {
  tipo: "artista" | "lugar";
  id: string;
  slug: string;
  nombre: string;
  ciudad: string;
  ciudadSlug: string;
  visible: boolean;
  /** Un grupo o un colectivo (para saludar en el aviso con su nombre completo). */
  grupo: boolean;
  ceja: string;
  cuenta: string | null;
  portada: string | null;
  /** Autor y licencia de la portada, si no es de la ficha (OL-491): el texto dice «Foto: …» con él. */
  portadaCredito?: string | null;
  foto: string | null;
  /** El artista: su próxima fecha en 30 días. */
  proxima: (Proxima & { titulo: string }) | null;
  /**
   * Sus eventos de esa semana (OL-516: el lugar y el artista), ya como obras (`obrasDeLaSemana`): los que cuenta la píldora de la tarjeta del
   * lugar y los del carrusel y del texto.
   */
  semana: ObraDeLaSemana[];
  datos: ArtistaDestacado | LugarDestacado;
  ubicacion: { id: string; nombre: string } | null;
};

type Uno<T> = T | T[] | null;
const uno = <T,>(x: Uno<T>): T | null => (Array.isArray(x) ? (x[0] ?? null) : x);

async function slugDeCiudad(db: SupabaseClient, ciudad: string): Promise<string> {
  const { data } = await db.rpc("ciudad_slug", { p_ciudad: ciudad });
  return typeof data === "string" ? data : "";
}

async function ubicacionDe(db: SupabaseClient, ciudadSlug: string, lugarId: string | null, ciudad: string): Promise<{ id: string; nombre: string } | null> {
  const { data } = await db.from("instagram_ubicaciones").select("tipo, clave, pagina_id, nombre").or(`and(tipo.eq.ciudad,clave.eq.${ciudadSlug || "-"}),and(tipo.eq.lugar,clave.eq.${lugarId ?? "-"})`);
  const filas = (data ?? []) as { tipo: string; pagina_id: string; nombre: string | null }[];
  const u = filas.find((x) => x.tipo === "lugar") ?? filas.find((x) => x.tipo === "ciudad") ?? null;
  return u ? { id: u.pagina_id, nombre: u.nombre ?? ciudad } : null;
}

type FilaEventoSemana = Omit<FilaDeFicha, "lugar" | "artistas"> & { lugar: Uno<{ nombre: string; redes: unknown }>; eventos_artistas: { artista: Uno<{ redes: unknown }> }[] | null };

/**
 * OL-516: los eventos de una ficha en la semana del día en que sale (`fecha`; sin ella, la de hoy), en la zona de su ciudad (`ventanaDeLaSemana`):
 * los que empiezan de su lunes a su domingo, visibles, sin borrador, cancelados ni retirados; ya como obras, sin los marcos de festival ni lo que
 * ya terminó (`obrasDeFilas`). `delLugar`: el lugar no se repite en cada evento (es la ficha).
 */
async function eventosDeLaSemana(db: SupabaseClient, deQuien: { lugar: string } | { ids: string[] }, zona: string, ahora: Date, fecha: string | undefined, delLugar: boolean): Promise<ObraDeLaSemana[]> {
  const v = ventanaDeLaSemana(fecha, ahora, zona);
  const consulta = db
    .from("eventos")
    .select("id, slug, titulo, inicio, fin, zona, clase, imagen, cartel_huella, sitio_texto, lugar:lugares(nombre, redes), eventos_artistas(artista:artistas(redes))")
    .eq("visible", true)
    .eq("borrador", false)
    .eq("cancelado", false)
    .eq("retirado_por_admin", false);
  const { data } = await ("lugar" in deQuien ? consulta.eq("lugar_id", deQuien.lugar) : consulta.in("id", deQuien.ids)).gte("inicio", v.desde).lt("inicio", v.hasta).order("inicio").limit(40);
  const filas = ((data ?? []) as FilaEventoSemana[]).map(({ lugar, eventos_artistas, ...e }) => ({ ...e, lugar: uno(lugar), artistas: (eventos_artistas ?? []).map((x) => uno(x.artista)?.redes) }));
  return obrasDeFilas(filas, v.desdeDia, delLugar);
}

/**
 * Todo lo de una ficha para su día. `fecha`: el día en que sale (AAAA-MM-DD; la semana del lugar y desde cuándo se busca la próxima fecha del
 * artista: desde ese día o desde ahora, lo que sea después). Null si no existe.
 */
export async function cargarFicha(db: SupabaseClient, tipo: "artista" | "lugar", id: string, ahora: Date, fecha?: string): Promise<FichaParaPublicar | null> {
  if (tipo === "artista") {
    const { data: a } = await db
      .from("artistas")
      .select("id, slug, nombre, disciplina, detalle, tipo, descripcion, foto, portada, portada_credito, redes, ciudad, visible")
      .eq("id", id)
      .maybeSingle<{ id: string; slug: string; nombre: string; disciplina: string; detalle: string | null; tipo: string; descripcion: string | null; foto: string | null; portada: string | null; portada_credito: string | null; redes: unknown; ciudad: string; visible: boolean }>();
    if (!a) return null;
    const desde = new Date(Math.max(ahora.getTime(), fecha ? new Date(localAIso(`${fecha}T00:00`, "America/Mexico_City") ?? ahora).getTime() : 0));
    const ligados = await db.from("eventos_artistas").select("evento_id").eq("artista_id", a.id).limit(500);
    const ids = ((ligados.data ?? []) as { evento_id: string }[]).map((x) => x.evento_id);
    const prox = ids.length
      ? await db.from("eventos").select("id, titulo, inicio, zona, sitio_texto, lugar:lugares(nombre, redes)").eq("visible", true).eq("borrador", false).eq("cancelado", false).eq("retirado_por_admin", false)
          .in("id", ids)
          .gt("inicio", desde.toISOString())
          .lt("inicio", new Date(desde.getTime() + 30 * 86_400_000).toISOString())
          .order("inicio")
          .limit(1)
          .maybeSingle<{ id: string; titulo: string; inicio: string; zona: string; sitio_texto: string | null; lugar: Uno<{ nombre: string; redes: unknown }> }>()
      : { data: null };
    const p = prox.data;
    const lugar = p ? uno(p.lugar) : null;
    const proxima = p ? { titulo: p.titulo, inicio: p.inicio, zona: p.zona, lugar: lugar?.nombre ?? p.sitio_texto, lugarRedes: lugar?.redes ?? [] } : null;
    // OL-516: sus eventos de la semana del día en que sale (o de hoy), para el carrusel y el texto.
    const semana = ids.length ? await eventosDeLaSemana(db, { ids }, "America/Mexico_City", ahora, fecha, false) : [];
    const ciudadSlug = await slugDeCiudad(db, a.ciudad);
    const datos: ArtistaDestacado = { nombre: a.nombre, slug: a.slug, descripcion: a.descripcion ?? "", disciplina: a.disciplina, detalle: a.detalle, ciudad: a.ciudad, redes: a.redes, proxima, semana };
    return {
      tipo, id: a.id, slug: a.slug, nombre: a.nombre, ciudad: a.ciudad, ciudadSlug, visible: a.visible, grupo: a.tipo !== "solista",
      ceja: cejaArtista(a), cuenta: usuarioDeInstagram(a.redes), portada: a.portada, portadaCredito: a.portada_credito, foto: a.foto, proxima, semana, datos,
      ubicacion: await ubicacionDe(db, ciudadSlug, null, a.ciudad),
    };
  }
  const { data: l } = await db
    .from("lugares")
    .select("id, slug, nombre, tipo, detalle, descripcion, portada, portada_credito, redes, ciudad, direccion, visible, privado, zona")
    .eq("id", id)
    .maybeSingle<{ id: string; slug: string; nombre: string; tipo: string; detalle: string | null; descripcion: string | null; portada: string | null; portada_credito: string | null; redes: unknown; ciudad: string; direccion: string | null; visible: boolean; privado: boolean; zona: string | null }>();
  if (!l) return null;
  const zona = l.zona ?? "America/Mexico_City";
  const semana = await eventosDeLaSemana(db, { lugar: l.id }, zona, ahora, fecha, true);
  const ciudadSlug = await slugDeCiudad(db, l.ciudad);
  const datos: LugarDestacado = { nombre: l.nombre, slug: l.slug, descripcion: l.descripcion ?? "", tipo: l.tipo, detalle: l.detalle, ciudad: l.ciudad, direccion: l.direccion, redes: l.redes, semana };
  return {
    tipo, id: l.id, slug: l.slug, nombre: l.nombre, ciudad: l.ciudad, ciudadSlug, visible: l.visible && !l.privado, grupo: true,
    ceja: cejaLugar(l), cuenta: usuarioDeInstagram(l.redes), portada: l.portada, portadaCredito: l.portada_credito, foto: null, proxima: null, semana, datos,
    ubicacion: await ubicacionDe(db, ciudadSlug, l.id, l.ciudad),
  };
}

/**
 * OL-488 y OL-505: ¿tiene la ficha el material que la tarjeta («Repisa») necesita? El artista, su foto de perfil en el Storage de la app (lo único
 * que `bajarCartel` deja bajar; sin ella saldría el símbolo SN en su círculo); la portada ya no se pide. El lugar no necesita nada: con su
 * portada sale L2 (la portada en el arco) y sin ella, L1 (el arco con el símbolo SN). La base pide lo mismo (`instagram_material_propio`).
 */
export function fichaConMaterial(f: Pick<FichaParaPublicar, "tipo" | "foto" | "portada">, supabaseUrl = configPublica().supabaseUrl): boolean {
  return f.tipo === "lugar" || cartelDescargable(f.foto, supabaseUrl);
}

/**
 * El crédito de la portada (OL-491) que lleva el texto de la tarjeta: solo el del lugar que sale L2 (su portada en el arco: la que `dibujarFicha`
 * puede bajar, `cartelDescargable`). El artista sale con su foto de perfil, sin la portada: su crédito es el de siempre («Foto: @cuenta»). Lo
 * usan el texto que se publica (`textoDeFicha`) y la vista previa de la hoja del día (`prepararDia`, OL-504): dicen lo mismo.
 */
export function creditoDeTarjeta(f: Pick<FichaParaPublicar, "tipo" | "portada" | "portadaCredito">, supabaseUrl = configPublica().supabaseUrl): string | null {
  return f.tipo === "lugar" && cartelDescargable(f.portada, supabaseUrl) ? (f.portadaCredito ?? null) : null;
}

/** El texto que arma el sistema; sin la cuenta si la administración la quitó (`quitadas`): sin mención ni «Foto: @cuenta». Con el crédito de la
 *  portada de un lugar L2 (`creditoDeTarjeta`), su línea «Foto: …» lo dice. */
export function textoDeFicha(f: FichaParaPublicar, ahora: Date, quitadas: readonly string[] = [], supabaseUrl = configPublica().supabaseUrl): string {
  return textoDeDestacado(contenidoDeFicha(f, supabaseUrl), ahora, quitadas);
}

/** Lo que las hojas necesitan para armar el mismo texto en el teléfono (`textoDeDestacado`): los datos, la cuenta y el crédito de la portada. */
export function contenidoDeFicha(f: FichaParaPublicar, supabaseUrl = configPublica().supabaseUrl) {
  const credito = creditoDeTarjeta(f, supabaseUrl);
  return f.tipo === "artista"
    ? { tipo: "artista" as const, datos: f.datos as ArtistaDestacado, cuenta: f.cuenta, credito }
    : { tipo: "lugar" as const, datos: f.datos as LugarDestacado, cuenta: f.cuenta, credito };
}

/** La razón de la publicación, en versalitas arriba del nombre. */
export const RAZON = { artista: "Artista de la semana", lugar: "Lugar de la semana" } as const;
/**
 * OL-515: publicada a mano desde su ficha (sin día de la semana) no es «de la semana»: la misma ceja de la tarjeta Repisa, solo con qué es. Por
 * confirmar con el founder (bitácora 548).
 */
export const RAZON_A_MANO = { artista: "Artista", lugar: "Lugar" } as const;

/**
 * La tarjeta de la ficha en JPEG (1080, o el ancho de la vista previa), con «Repisa» (OL-505): el artista con su foto de perfil en el círculo; el
 * lugar con su portada en el arco (L2) o, si no tiene o no se puede bajar, el arco con el símbolo SN (L1). `aMano` (OL-515): publicada desde su
 * ficha, sin «de la semana» en la razón.
 */
export async function dibujarFicha(f: FichaParaPublicar, formato: "4x5" | "9x16", ahora: Date, ancho?: number, aMano = false): Promise<Buffer> {
  const imagen = await bajarCartel(f.tipo === "artista" ? f.foto : f.portada);
  const n = f.semana.length;
  const r = await dibujarDestacado({
    tipo: f.tipo,
    id: f.id,
    formato,
    foto: imagen?.bytes ?? null,
    nombre: f.nombre,
    razon: (aMano ? RAZON_A_MANO : RAZON)[f.tipo],
    ceja: f.ceja,
    ciudad: f.ciudad,
    cuenta: f.cuenta,
    proxima: f.proxima ? { ...selloDeFecha({ inicio: f.proxima.inicio, fin: null, zona: f.proxima.zona }, false, ahora), texto: proximaEnTarjeta(f.proxima, ahora) } : null,
    semana: f.tipo === "lugar" && n ? `Esta semana: ${n === 1 ? "1 evento" : `${n} eventos`}` : null,
    ancho,
  });
  return r.imagen;
}

// ===== OL-516: el carrusel de la ficha (su tarjeta y sus eventos de la semana)

/** Las imágenes de la ficha: la tarjeta y, si tiene eventos esa semana, una por obra (hasta cinco). La misma lista en el trabajador y en la vista
 *  previa (`/api/instagram/ficha/<id>?imagen=n`, `/api/instagram/semana/<día>?imagen=n`). */
export const imagenesDeLaFicha = (f: FichaParaPublicar, ahora: Date): ImagenCarrusel[] => carruselDeFicha(f, ahora);

/** Lo que las hojas enseñan del carrusel (OL-516): el nombre de cada imagen, en orden (la primera, la tarjeta), y cuántos eventos lleva. */
export type CarruselEnHoja = { titulos: string[]; eventos: number };
export function carruselEnHoja(f: FichaParaPublicar, ahora: Date): CarruselEnHoja {
  return { titulos: imagenesDeLaFicha(f, ahora).map((i) => i.titulo), eventos: Math.min(f.semana.length, TOPE_EVENTOS_FICHA) };
}

/**
 * La imagen de un evento del carrusel de la ficha, como las de «Esta semana» y las de los actos de un festival: su cartel completo a 4:5 con el
 * margen de su color; sin cartel, el diseño de Crear cartel (el que sale al publicar un evento sin cartel, `armarImagen`). Un cartel que no se
 * pudo bajar se queda fuera (null), como en «Esta semana». `datos`: lo del evento para el diseño (`cargarParaCartel`).
 */
export async function dibujarEventoDeFicha(item: ImagenCarrusel, datos: () => Promise<ParaCartel | null>, ancho = 1080): Promise<Buffer | null> {
  if (item.imagen) {
    const c = await bajarCartel(item.imagen);
    return c ? encajarCartel(c.bytes, "4x5", false, ancho) : null;
  }
  const d = await datos();
  return d ? armarImagen({ cartel: null, datos: d, formato: "4x5", recorte: false, diseno: 0, ancho }) : null;
}

/** Lo que el trabajador necesita para el diseño sin cartel: con la llave de servicio, a nombre de quien lo pidió (o de nadie: solo dibuja). */
export const datosDelEvento = (db: SupabaseClient, eventoId: string, perfilId: string | null) => () =>
  cargarParaCartel(db as unknown as ClienteServidor, eventoId, { perfilId: perfilId ?? "00000000-0000-0000-0000-000000000000" });

/**
 * La vista previa de la imagen `n` del carrusel de la ficha (0: la tarjeta, con o sin «de la semana»; luego sus eventos), con la sesión de la
 * administración. Null si no existe esa imagen o no se pudo dibujar.
 */
export async function dibujarImagenDeFicha(db: SupabaseClient, f: FichaParaPublicar, n: number, ahora: Date, ancho: number, aMano: boolean): Promise<Buffer | null> {
  if (n <= 0) return dibujarFicha(f, "4x5", ahora, ancho, aMano);
  const item = imagenesDeLaFicha(f, ahora)[n];
  if (!item) return null;
  return dibujarEventoDeFicha(item, () => cargarParaCartel(db as unknown as ClienteServidor, item.clave), ancho);
}

// ===== «Esta semana»

export type SemanaParaPublicar = {
  ciudad: string;
  ciudadSlug: string;
  titulo: string;
  /** El primer día de sus eventos (AAAA-MM-DD): con la ciudad, el id del color de su portada (cada semana otro). */
  desde?: string;
  eventos: { id: string; slug: string | null; titulo: string; inicio: string; zona: string; imagen: string | null; lugar: string | null; lugarRedes: unknown }[];
  ubicacion: { id: string; nombre: string } | null;
};

/** Los eventos del carrusel (en su orden; los que ya no se ven, fuera) y el título de su portada. Null si no queda ninguno. */
export async function cargarSemana(db: SupabaseClient, ids: readonly string[], ahora: Date): Promise<SemanaParaPublicar | null> {
  if (!ids.length) return null;
  const { data } = await db.from("eventos").select("id, slug, titulo, inicio, zona, imagen, ciudad, sitio_texto, lugar:lugares(nombre, redes)").eq("visible", true).eq("borrador", false).eq("cancelado", false).eq("retirado_por_admin", false).in("id", [...ids]).limit(9);
  const filas = ((data ?? []) as { id: string; slug: string | null; titulo: string; inicio: string; zona: string; imagen: string | null; ciudad: string; sitio_texto: string | null; lugar: Uno<{ nombre: string; redes: unknown }> }[]).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (!filas.length) return null;
  const zona = filas[0].zona;
  const ciudad = filas[0].ciudad;
  const ciudadSlug = await slugDeCiudad(db, ciudad);
  const dias = filas.map((e) => diaLocal(new Date(e.inicio), e.zona)).sort();
  return {
    ciudad,
    ciudadSlug,
    titulo: tituloSemana(dias[0], dias.at(-1)!, zona, ahora),
    desde: dias[0],
    eventos: filas.map((e) => ({ id: e.id, slug: e.slug, titulo: e.titulo, inicio: e.inicio, zona: e.zona, imagen: e.imagen, lugar: uno(e.lugar)?.nombre ?? e.sitio_texto, lugarRedes: uno(e.lugar)?.redes ?? [] })),
    ubicacion: await ubicacionDe(db, ciudadSlug, null, ciudad),
  };
}

export const textoDeSemana = (s: SemanaParaPublicar, ahora: Date): string => textoSemana({ ciudad: s.ciudad, eventos: s.eventos.map((e) => ({ titulo: e.titulo, inicio: e.inicio, zona: e.zona, lugar: e.lugar, lugarRedes: e.lugarRedes })) }, ahora);

/** El día corto de un evento: «Vie 30». */
const diaCortoDe = (e: { inicio: string; zona: string }, ahora: Date) => {
  const dia = diaConMes(e.inicio, ahora, e.zona).replace(/ de .*$/, "");
  return `${dia[0].toLocaleUpperCase("es-MX")}${dia.slice(1)}`;
};

/**
 * La portada del carrusel en JPEG, con «Repisa» (OL-505): las barras con los carteles reales de sus tres primeros eventos (los que no se pueden
 * bajar, con el símbolo SN), «Esta semana en <ciudad>», el título y los tres eventos con su día, su hora y su lugar.
 */
export async function dibujarPortadaDeSemana(s: SemanaParaPublicar, ahora: Date, ancho?: number, formato: "4x5" | "9x16" = "4x5"): Promise<Buffer> {
  const tres = s.eventos.slice(0, 3);
  const carteles = await Promise.all(tres.map(async (e) => (await bajarCartel(e.imagen))?.bytes ?? null));
  const r = await dibujarPortadaSemana({
    id: `semana-${s.ciudadSlug || s.ciudad}-${s.desde ?? diaLocal(new Date(tres[0]?.inicio ?? ahora), tres[0]?.zona)}`,
    formato,
    ciudad: s.ciudad,
    titulo: s.titulo,
    eventos: tres.map((e) => ({ cuando: [diaCortoDe(e, ahora), horaCorta(e.inicio, e.zona), e.lugar].filter(Boolean).join(" · "), titulo: e.titulo })),
    dias: tres.map((e) => diaCortoDe(e, ahora)),
    carteles,
    ancho,
  });
  return r.imagen;
}

/**
 * Las imágenes del carrusel: la portada y el cartel de cada evento (completo, con margen de su color), con la cuenta de su lugar para etiquetar.
 * OL-518: un evento sin cartel (o con uno que no se puede bajar) aporta el cartel de la app (el diseño 0 de Crear cartel, `armarImagen`, como al
 * publicar un evento sin cartel) con `datos` (lo del evento para el diseño, `cargarParaCartel`); sin `datos`, o si no se pudo cargar, se queda
 * fuera como antes. La portada no cambia: en su repisa, el evento sin cartel lleva el símbolo SN (firmado en OL-505).
 */
export async function imagenesDeSemana(s: SemanaParaPublicar, ahora: Date, datos?: (eventoId: string) => Promise<ParaCartel | null>): Promise<{ bytes: Buffer; etiquetas: string[] }[]> {
  const portada = await dibujarPortadaDeSemana(s, ahora);
  const carteles = await Promise.all(
    s.eventos.map(async (e) => {
      const cuenta = usuarioDeInstagram(e.lugarRedes);
      const etiquetas = cuenta ? [cuenta] : [];
      const c = await bajarCartel(e.imagen);
      if (c) return { bytes: await encajarCartel(c.bytes, "4x5", false), etiquetas };
      const d = datos ? await datos(e.id).catch(() => null) : null;
      return d ? { bytes: await armarImagen({ cartel: null, datos: d, formato: "4x5", recorte: false, diseno: 0 }), etiquetas } : null;
    }),
  );
  return [{ bytes: portada, etiquetas: [] }, ...carteles.filter((x): x is { bytes: Buffer; etiquetas: string[] } => !!x)];
}
