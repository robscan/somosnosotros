import "server-only";
import { cartelDescargable } from "../cartelDescarga";
import { configPublica } from "../config";
import type { ParaCartel } from "./cargar";
import { armarTextos } from "./datos";
import { dibujarCartel, dibujarDocumento, dibujarImagenTuAnio, dibujarImagenTuAnioCampana, type Resultado, type ResultadoTuAnio } from "./dibujar";
import { imagenAdmitida, PLAZO_DESCARGA_MS, TIEMPO_MAX_FOTO_MS, TOPE_BYTES } from "./imagenSegura";
import type { Plantilla } from "./plantillas";
import type { Formato, IdFormato } from "./tokens";
import type { ResumenTuAnio } from "../tuAnio";
import { FORMATOS_DOCUMENTO, type Documento, type FormatoDocumento } from "../documentos";
import { pdfDeImagenes } from "../pdfDeImagenes";
import { MARCA } from "../marca";

/**
 * Generar un cartel de un evento ya cargado (OL-324): trae la primera imagen que responda (por orden) y dibuja. Lo usan la ruta que da las
 * miniaturas, la vista previa y la descarga (`/api/cartel-nuevo/[id]`) y «Usar como cartel».
 *
 * Cuota de Supabase (la de salida se agotó el 2026-10-03): la imagen se pide una vez y se guarda en la caché de datos de Next un día (los
 * objetos del bucket no cambian: cada subida tiene su nombre) y, además, en la memoria del proceso mientras viva; las cuatro miniaturas, la
 * vista previa y la descarga piden la misma imagen.
 */

const RECIENTES = 24;
const recientes = new Map<string, Buffer>();

/** Se acabó el plazo de la descarga (OL-334). Solo se usa dentro de este archivo, y siempre se atrapa. */
class PlazoVencido extends Error {}

/** La promesa, pero que se rechaza en cuanto la señal se aborta: no depende de que quien responde (un `fetch` o un lector) atienda la señal. */
function hastaElPlazo<T>(promesa: Promise<T>, senal: AbortSignal): Promise<T> {
  return new Promise<T>((resolver, rechazar) => {
    if (senal.aborted) {
      rechazar(new PlazoVencido());
      promesa.catch(() => {});
      return;
    }
    const alVencer = () => rechazar(new PlazoVencido());
    senal.addEventListener("abort", alVencer, { once: true });
    promesa.then(resolver, rechazar).finally(() => senal.removeEventListener("abort", alVencer));
  });
}

/**
 * Lee el cuerpo hasta el tope y no más: si lo pasa, corta la descarga y devuelve null (no se baja en memoria una imagen enorme). Cada lectura
 * está bajo el plazo de la señal (OL-334): un cuerpo que se queda a medias también vence; entonces se corta el lector y se lanza `PlazoVencido`.
 */
async function leerConTope(r: Response, senal: AbortSignal): Promise<Buffer | null> {
  const declarado = Number(r.headers.get("content-length"));
  if (Number.isFinite(declarado) && declarado > TOPE_BYTES) {
    void r.body?.cancel().catch(() => {});
    return null;
  }
  if (!r.body) return null;
  const lector = r.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await hastaElPlazo(lector.read(), senal);
      if (done) break;
      total += value.length;
      if (total > TOPE_BYTES) {
        void lector.cancel().catch(() => {});
        return null;
      }
      trozos.push(value);
    }
  } catch (error) {
    void lector.cancel().catch(() => {}); // sin esperarlo: si el cuerpo está colgado, su cancelación también podría colgarse
    throw error;
  }
  return Buffer.concat(trozos);
}

/**
 * Trae una imagen para el cartel (OL-329). Solo del Storage propio (`cartelDescargable`, otra vez aquí aunque `imagenesPorOrden` ya filtró:
 * esta función es la que sale a la red), sin redirecciones, con tope de peso mientras se baja y, sobre todo, solo si los **bytes** son un
 * JPEG, PNG o WebP razonable (`imagenAdmitida`); el `Content-Type` no cuenta. Todo lo demás (SVG, otro formato, mentiras, bombas de píxeles)
 * devuelve null y el cartel sale sin foto. Lo que se guarda en la memoria del proceso ya está validado.
 *
 * Con plazo (OL-334, F07 residual de OL-327): la descarga entera —respuesta y cuerpo— lleva un `AbortSignal` y, pasado `plazoMs` (por omisión
 * `PLAZO_DESCARGA_MS`), se corta y devuelve null. Nunca lanza.
 */
export async function traerImagen(url: string, opciones: { traer?: typeof fetch; supabaseUrl?: string | null; plazoMs?: number } = {}): Promise<Buffer | null> {
  const guardada = recientes.get(url);
  if (guardada) return guardada;
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), Math.max(0, opciones.plazoMs ?? PLAZO_DESCARGA_MS));
  try {
    if (!cartelDescargable(url, opciones.supabaseUrl === undefined ? configPublica().supabaseUrl : opciones.supabaseUrl)) return null;
    const r = await hastaElPlazo((opciones.traer ?? fetch)(url, { redirect: "error", signal: control.signal, next: { revalidate: 86_400 } }), control.signal);
    if (!r.ok) {
      void r.body?.cancel().catch(() => {});
      return null;
    }
    const bytes = await leerConTope(r, control.signal);
    if (!bytes || !(await hastaElPlazo(imagenAdmitida(bytes), control.signal))) return null;
    recientes.set(url, bytes);
    if (recientes.size > RECIENTES) recientes.delete(recientes.keys().next().value!);
    return bytes;
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

/** Un número estable a partir del id del evento: varía la paleta sin foto entre eventos, igual cada vez para el mismo. */
export function semillaDe(id: string): number {
  let n = 0;
  for (const letra of id) n = (n * 31 + letra.charCodeAt(0)) | 0;
  return Math.abs(n);
}

/** Lo que solo cambian las pruebas: cómo y con qué plazos se bajan las imágenes. */
export type OpcionesDescarga = { traer?: typeof fetch; supabaseUrl?: string | null; plazoMs?: number; tiempoMaxFotoMs?: number };

export async function generarCartel(datos: ParaCartel, plantilla: Plantilla, formato: Formato, opciones: { titulo?: string | null; ancho?: number; ahora?: Date; descarga?: OpcionesDescarga } = {}): Promise<Resultado & { msImagen: number }> {
  const t0 = performance.now();
  // Un solo presupuesto de tiempo (OL-334): bajar la foto y prepararla caben juntas en `TIEMPO_MAX_FOTO_MS`. Cada imagen tiene su plazo, que nunca
  // pasa de lo que queda; lo que quede después de bajarla es lo que tiene `dibujarCartel` para prepararla.
  const presupuesto = opciones.descarga?.tiempoMaxFotoMs ?? TIEMPO_MAX_FOTO_MS;
  const quedan = () => Math.max(0, presupuesto - (performance.now() - t0));
  let imagen: Buffer | null = null;
  for (const url of datos.imagenes) {
    if (quedan() <= 0) break;
    imagen = await traerImagen(url, { ...opciones.descarga, plazoMs: Math.min(opciones.descarga?.plazoMs ?? PLAZO_DESCARGA_MS, quedan()) });
    if (imagen) break;
  }
  const msImagen = Math.round(performance.now() - t0);
  const textos = armarTextos(datos.evento, opciones.titulo ?? null, opciones.ahora);
  const resultado = await dibujarCartel({ plantilla, formato, textos, imagen, ancho: opciones.ancho, semilla: semillaDe(datos.evento.id), tiempoMaxFotoMs: quedan() });
  return { ...resultado, msImagen };
}

/**
 * La imagen de «Tu año» (OL-394): trae la foto de quien comparte (solo del Storage propio, como el cartel, con su plazo) y dibuja. Sin foto, o si
 * no llega a tiempo, la imagen sale sin ella.
 */
export async function generarTuAnio(resumen: ResumenTuAnio, id: string, opciones: { ancho?: number; descarga?: OpcionesDescarga } = {}): Promise<ResultadoTuAnio & { msImagen: number }> {
  const t0 = performance.now();
  const presupuesto = opciones.descarga?.tiempoMaxFotoMs ?? TIEMPO_MAX_FOTO_MS;
  const foto = resumen.quien.foto ? await traerImagen(resumen.quien.foto, { ...opciones.descarga, plazoMs: Math.min(opciones.descarga?.plazoMs ?? PLAZO_DESCARGA_MS, presupuesto) }) : null;
  const msImagen = Math.round(performance.now() - t0);
  const resultado = await dibujarImagenTuAnio({ resumen, id, foto, ancho: opciones.ancho, tiempoMaxFotoMs: Math.max(0, presupuesto - msImagen) });
  return { ...resultado, msImagen };
}

/**
 * La felicitación de «Tu año» que publica la cuenta de la marca (OL-524), en publicación 4:5 o en historia 9:16: trae la portada del lugar (solo
 * del Storage propio, con su plazo) y dibuja. Sin foto, o si no llega a tiempo, sale sin ella.
 */
export async function generarTuAnioCampana(resumen: ResumenTuAnio, id: string, formato: IdFormato, opciones: { ancho?: number; descarga?: OpcionesDescarga } = {}): Promise<Omit<ResultadoTuAnio, "ms">> {
  const t0 = performance.now();
  const presupuesto = opciones.descarga?.tiempoMaxFotoMs ?? TIEMPO_MAX_FOTO_MS;
  const foto = resumen.quien.foto ? await traerImagen(resumen.quien.foto, { ...opciones.descarga, plazoMs: Math.min(opciones.descarga?.plazoMs ?? PLAZO_DESCARGA_MS, presupuesto) }) : null;
  return dibujarImagenTuAnioCampana({ resumen, id, foto, formato, ancho: opciones.ancho, tiempoMaxFotoMs: Math.max(0, presupuesto - (performance.now() - t0)) });
}

/**
 * El PDF de la presentación o del informe (OL-396): trae la foto de la cabecera (solo del Storage propio, como el cartel, con su plazo), dibuja
 * cada página como JPEG y las envuelve en un PDF hecho a mano (`pdfDeImagenes`). Sin foto, o si no llega a tiempo, la cabecera lleva el SN.
 */
export async function generarDocumento(documento: Documento, formato: FormatoDocumento, opciones: { ahora?: Date; descarga?: OpcionesDescarga } = {}): Promise<{ pdf: Buffer; paginas: number; ms: { imagen: number; foto: number; svg: number; raster: number; pdf: number } }> {
  const t0 = performance.now();
  const presupuesto = opciones.descarga?.tiempoMaxFotoMs ?? TIEMPO_MAX_FOTO_MS;
  const foto = documento.foto ? await traerImagen(documento.foto, { ...opciones.descarga, plazoMs: Math.min(opciones.descarga?.plazoMs ?? PLAZO_DESCARGA_MS, presupuesto) }) : null;
  const msImagen = Math.round(performance.now() - t0);
  const r = await dibujarDocumento({ documento, formato, foto, tiempoMaxFotoMs: Math.max(0, presupuesto - msImagen) });
  const t1 = performance.now();
  const pdf = pdfDeImagenes(r.paginas, { puntos: FORMATOS_DOCUMENTO[formato].puntos, titulo: `${documento.tituloCorto}`, autor: MARCA, creado: opciones.ahora });
  return { pdf, paginas: r.paginas.length, ms: { imagen: msImagen, ...r.ms, pdf: Math.round(performance.now() - t1) } };
}
