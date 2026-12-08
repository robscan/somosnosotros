import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cargarParaHoja } from "@/app/admin/instagram/datos";
import { generarTuAnioCampana } from "../carteles/generar";
import { publicarEnPagina } from "../facebook/api";
import { cupo, publicar, publicarCarrusel } from "../instagram/api";
import { PORTADA, type ImagenCarrusel } from "../instagram/carrusel";
import { cargarFicha, cargarSemana, datosDelEvento, dibujarEventoDeFicha, dibujarFicha, fichaConMaterial, imagenesDeSemana } from "../instagram/ficha";
import { armarImagen, bajarCartel, encajarCartel } from "../instagram/imagen";
import { cargarTuAnioDeLugar } from "../instagram/tuAnioDeLugar";
import { tokenPorPeticion } from "../instagram/token";
import { enviarPush, marcarDireccionMuerta, pushActivo, type AvisoPush } from "../push";
import type { ClienteServidor } from "../supabase/servidor";
import type { Herramientas } from "./trabajar";

/**
 * Las herramientas de verdad del trabajador de la cola de redes (OL-465): la carga de la hoja, el dibujo de las imágenes (lo mismo que hacía la
 * acción de publicar: el cartel encajado o el diseño de Crear cartel, y el cartel de cada acto de un carrusel), Storage, las APIs de Instagram y
 * de la página de Facebook, y el aviso al teléfono. Todo con la llave de servicio: el trabajador no tiene sesión.
 */

/** La carga de la hoja con la llave de servicio (las mismas consultas: la llave ve lo que ve la administración). */
const comoServidor = (db: SupabaseClient) => db as unknown as ClienteServidor;

export async function avisarAlTelefono(db: SupabaseClient, usuarioId: string | null, aviso: AvisoPush): Promise<void> {
  if (!usuarioId) return;
  try {
    const { data: perfil } = await db.from("perfiles").select("avisos_push").eq("id", usuarioId).maybeSingle<{ avisos_push: boolean | null }>();
    // Quien apagó los avisos al teléfono no recibe este tampoco; sin la llave de Web Push, solo los de la app de iPhone.
    if (perfil && perfil.avisos_push === false) return;
    const [web, apns] = await Promise.all([
      // Sin las direcciones que el proveedor ya dio por muertas (OL-476).
      pushActivo() ? db.from("suscripciones_push").select("endpoint, p256dh, auth").eq("usuario_id", usuarioId).is("muerta_en", null).limit(10) : Promise.resolve({ data: [] as unknown[] }),
      db.from("dispositivos_apns").select("token, entorno").eq("usuario_id", usuarioId).is("muerta_en", null).limit(10),
    ]);
    const cuerpo = JSON.stringify(aviso);
    const envios = [
      ...((web.data ?? []) as { endpoint: string; p256dh: string; auth: string }[]).map((s) => ({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })),
      ...((apns.data ?? []) as { token: string; entorno: "sandbox" | "produccion" }[]).map((d) => ({ apns: { token: d.token, entorno: d.entorno } })),
    ];
    await Promise.allSettled(envios.map(async (s) => marcarDireccionMuerta(s, await enviarPush(s, cuerpo, 3600))));
  } catch {
    console.warn("redes: no se pudo mandar el aviso al teléfono");
  }
}

/** OL-471 (bitácora 503): el token sale de Vault (o, si no hay, de `INSTAGRAM_TOKEN`), leído una vez por petición del trabajador. */
export function herramientasReales(): Herramientas {
  const token = tokenPorPeticion();
  const conToken = async () => ({ token: (await token()) ?? undefined });
  return {
    cargar: (db, eventoId, ahora) => cargarParaHoja(comoServidor(db), eventoId, ahora),
    dibujar: async (db, h, o) => {
      // OL-518: sin cartel (o con uno que no se puede bajar), siempre el cartel de la app: lo del evento para el diseño a nombre de quien lo pidió
      // o, si nadie lo pidió (un día de la semana de Instagram: `pedido_por` null), de nadie (solo dibuja, `datosDelEvento`).
      const cartel = await bajarCartel(h.imagen);
      const datos = cartel ? null : await datosDelEvento(db, h.id, o.perfilId)();
      const portada = async () => {
        if (!cartel && !datos) throw new Error("sin datos para el diseño");
        return armarImagen({ cartel: cartel?.bytes ?? null, datos: datos!, formato: o.formato, recorte: o.recorte, diseno: o.diseno });
      };
      if (!o.items.length) return [{ item: null, bytes: await portada() }];
      const dibujar = async (i: ImagenCarrusel): Promise<Buffer | null> => {
        if (i.clave === PORTADA || !i.imagen) return portada();
        const suyo = await bajarCartel(i.imagen);
        return suyo ? encajarCartel(suyo.bytes, "4x5", false) : null;
      };
      const hechas = await Promise.all(o.items.map(async (item) => ({ item, bytes: await dibujar(item) })));
      return hechas.filter((x): x is { item: ImagenCarrusel; bytes: Buffer } => !!x.bytes);
    },
    subir: async (db, carpeta, bytes) => {
      const ruta = `lugares/${carpeta}/instagram-${crypto.randomUUID()}.jpg`;
      const subida = await db.storage.from("fotos").upload(ruta, bytes, { contentType: "image/jpeg", upsert: false });
      return subida.error ? null : db.storage.from("fotos").getPublicUrl(ruta).data.publicUrl;
    },
    cupo: async () => cupo(await conToken()),
    publicar: async (p) => publicar(p, await conToken()),
    publicarCarrusel: async (p) => publicarCarrusel(p, await conToken()),
    publicarEnPagina: async (p) => publicarEnPagina(p, await conToken()),
    cargarFicha: (db, tipo, id, ahora) => cargarFicha(db, tipo, id, ahora),
    dibujarFicha: (f, formato, ahora, o) => dibujarFicha(f, formato, ahora, undefined, !!o?.aMano),
    conMaterial: (f) => fichaConMaterial(f),
    dibujarEventos: async (db, items, perfilId) => {
      const hechas = await Promise.all(items.map(async (item) => ({ item, bytes: await dibujarEventoDeFicha(item, datosDelEvento(db, item.clave, perfilId)).catch(() => null) })));
      return hechas.filter((x): x is { item: ImagenCarrusel; bytes: Buffer } => !!x.bytes);
    },
    // OL-524: la felicitación de «Tu año» de un lugar, con las cuentas de su ficha y la imagen de la campaña (1080 de ancho, como las demás).
    cargarTuAnio: (db, f, ahora) => cargarTuAnioDeLugar(db, f, ahora),
    dibujarTuAnio: async (a, f, formato) => (await generarTuAnioCampana(a.resumen, f.id, formato)).imagen,
    cargarSemana: (db, eventos, ahora) => cargarSemana(db, eventos, ahora),
    imagenesSemana: (db, s, ahora) => imagenesDeSemana(s, ahora, (id) => datosDelEvento(db, id, null)()),
    avisar: avisarAlTelefono,
  };
}
