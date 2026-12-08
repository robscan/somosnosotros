import { describe, expect, it, vi } from "vitest";
import type { ParaHoja } from "@/app/admin/instagram/datos";
import type { FichaParaPublicar, SemanaParaPublicar } from "../instagram/ficha";
import type { ImagenCarrusel } from "../instagram/carrusel";
import { obrasDeLaSemana } from "../instagram/semanaDeFicha";
import { baseFalsa, type Fila } from "../rutinas/baseFalsa";
import { reclamarTrabajo } from "./cola";
import type { TuAnioDeLugar } from "../instagram/tuAnioDeLugar";
import { FRASES_CAMPANA } from "./campana";
import { correrUnTrabajo, FRASE_SIN_ANIO, FRASE_SIN_MATERIAL, PLAZOS_MS, type Herramientas } from "./trabajar";

/**
 * OL-465 (bitácora 497): el trabajador de la cola de redes con una base en memoria (`baseFalsa`) y herramientas de mentira (sin Instagram,
 * Facebook, Storage ni teléfono). El reclamo sin carreras, los pasos con su avance, los reintentos con espera creciente, lo que no se reintenta,
 * Facebook que falla después de Instagram (Instagram no se repite) y el aviso, una sola vez.
 */
const T0 = new Date("2026-10-28T20:10:00.000Z");
const EVENTO = "e0000000-0000-4000-8000-000000000001";
const ADMIN = "a0000000-0000-4000-8000-000000000001";

const hoja = (o: Partial<ParaHoja> = {}): ParaHoja => ({
  id: EVENTO,
  slug: "cultura-mistica",
  titulo: "Cultura Mística",
  evento: { titulo: "Cultura Mística", inicio: "2026-10-30T23:00:00Z", fin: "2026-10-31T03:00:00Z", zona: "America/Mexico_City", clase: "puntual", precio: "$80", lugar: { nombre: "Aurora Co-Lab", usuario: "auroracolab" }, ciudad: "San Luis Potosí", artistas: [] },
  etiquetas: ["auroracolab"],
  texto: "",
  ubicacion: null,
  ciudad: { slug: "san-luis-potosi", nombre: "San Luis Potosí" },
  imagen: "https://x.test/cartel.jpg",
  sePuede: true,
  publicado: null,
  zona: "America/Mexico_City",
  carrusel: [],
  datos: { inicio: "2026-10-30T23:00:00Z", termina: "2026-10-31T03:00:00Z", zona: "America/Mexico_City", clase: "puntual", sesiones: [] },
  ...o,
});

function trabajo(o: Partial<Fila> = {}): Fila {
  return {
    id: `t${Math.random().toString(16).slice(2, 10)}`,
    evento_id: EVENTO,
    red: "instagram",
    formato: "4x5",
    pedido: { recorte: false, diseno: 0, texto: null, quitadas: [], facebook: true },
    estado: "en_cola",
    avance: {},
    resultado: null,
    intentos: 0,
    fallos: 0,
    error: null,
    turno: 0,
    ocupada_hasta: null,
    siguiente_en: T0.toISOString(),
    avisado_en: null,
    pedido_por: ADMIN,
    creado_en: T0.toISOString(),
    ...o,
  };
}

function preparar(filas: Fila[], h: Partial<Herramientas> = {}, o: { hoja?: ParaHoja | null } = {}) {
  const base = baseFalsa({ redes_trabajos: filas, instagram_publicaciones: [], facebook_publicaciones: [], eventos: [{ id: EVENTO, titulo: "Cultura Mística" }] });
  const avisos: { usuario: string | null; cuerpo: string }[] = [];
  const herramientas: Herramientas = {
    cargar: vi.fn(async () => (o.hoja === undefined ? hoja() : o.hoja)),
    dibujar: vi.fn(async () => [{ item: null, bytes: Buffer.from("jpeg") }]),
    subir: vi.fn(async (_db, carpeta) => `https://x.test/storage/${carpeta}/instagram-${Math.random().toString(16).slice(2, 6)}.jpg`),
    cupo: vi.fn(async () => ({ usadas: 3, tope: 100 })),
    publicar: vi.fn(async () => ({ ok: true as const, mediaId: "17900000000000465", permalink: "https://www.instagram.com/p/R465/", sinEtiquetas: false })),
    publicarCarrusel: vi.fn(async () => ({ ok: true as const, mediaId: "17900000000000466", permalink: "https://www.instagram.com/p/C466/", sinEtiquetas: false })),
    publicarEnPagina: vi.fn(async () => ({ ok: true as const, postId: "1_465", permalink: "https://www.facebook.com/1/posts/465" })),
    cargarFicha: vi.fn(async () => null),
    dibujarFicha: vi.fn(async () => Buffer.from("tarjeta")),
    cargarSemana: vi.fn(async () => null),
    imagenesSemana: vi.fn(async () => []),
    avisar: vi.fn(async (_db, usuario, aviso) => void avisos.push({ usuario, cuerpo: aviso.cuerpo })),
    ...h,
  };
  let reloj = T0.getTime();
  const dep = { db: base.db, ahora: () => new Date(reloj), hasta: T0.getTime() + 290_000, h: herramientas };
  // Pasar el tiempo es otra llamada a la ruta: su función tiene otra vez su plazo entero por delante.
  const pasar = (ms: number) => {
    reloj += ms;
    dep.hasta = reloj + 290_000;
  };
  return { ...base, dep, h: herramientas, avisos, pasar, fijarHasta: (ms: number) => (dep.hasta = ms) };
}

describe("reclamar sin carreras", () => {
  it("dos llamadas a la vez con un solo trabajo: solo una lo toma", async () => {
    const { db, tablas } = baseFalsa({ redes_trabajos: [trabajo({ id: "t1" })] });
    const [a, b] = await Promise.all([reclamarTrabajo(db, T0), reclamarTrabajo(db, T0)]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "publicando", turno: 1, intentos: 1 });
  });
  it("no toma uno que espera su reintento ni uno que alguien trabaja; sí uno cuya función se cayó (y cuenta como fallo)", async () => {
    const futuro = new Date(T0.getTime() + 60_000).toISOString();
    const pasado = new Date(T0.getTime() - 1_000).toISOString();
    const { db, tablas } = baseFalsa({ redes_trabajos: [trabajo({ id: "espera", siguiente_en: futuro }), trabajo({ id: "ocupado", estado: "publicando", turno: 1, ocupada_hasta: futuro })] });
    expect(await reclamarTrabajo(db, T0)).toBeNull();
    tablas.redes_trabajos[1].ocupada_hasta = pasado;
    const t = await reclamarTrabajo(db, T0);
    expect(t?.id).toBe("ocupado");
    expect(tablas.redes_trabajos[1]).toMatchObject({ turno: 2, fallos: 1, intentos: 1 });
  });
});

describe("publicar en segundo plano", () => {
  it("imágenes → Instagram → Facebook: anota las dos publicaciones a nombre de quien lo pidió, queda «publicado» y avisa una vez", async () => {
    const t = trabajo({ id: "t1" });
    const { dep, tablas, h, avisos } = preparar([t]);
    const r = await correrUnTrabajo(dep);
    expect(r).toMatchObject({ corrida: "t1", estado: "terminada" });
    expect(h.dibujar).toHaveBeenCalledOnce();
    expect(h.publicar).toHaveBeenCalledWith(expect.objectContaining({ etiquetas: ["auroracolab"], historia: false, texto: expect.stringContaining("Cultura Mística") }));
    expect(tablas.instagram_publicaciones).toEqual([expect.objectContaining({ estado: "publicada", formato: "4x5", media_id: "17900000000000465", publicado_por: ADMIN, imagenes: 1 })]);
    expect(tablas.facebook_publicaciones).toEqual([expect.objectContaining({ estado: "publicada", post_id: "1_465", instagram_id: tablas.instagram_publicaciones[0].id, publicado_por: ADMIN })]);
    const fila = tablas.redes_trabajos[0];
    expect(fila).toMatchObject({ estado: "publicado", error: null, ocupada_hasta: null });
    expect(fila.resultado).toEqual({ instagram: { permalink: "https://www.instagram.com/p/R465/", imagenes: 1, sinEtiquetas: false, formato: "4x5" }, facebook: { ok: true, permalink: "https://www.facebook.com/1/posts/465" } });
    expect(avisos).toEqual([{ usuario: ADMIN, cuerpo: "Se publicó en Instagram y Facebook · Cultura Mística" }]);
    // Otra llamada no encuentra nada ni vuelve a avisar.
    expect(await correrUnTrabajo(dep)).toMatchObject({ corrida: null, estado: "nada" });
    expect(avisos).toHaveLength(1);
  });

  it("una historia sin Facebook: sin texto, y el aviso dice solo Instagram", async () => {
    const { dep, h, avisos, tablas } = preparar([trabajo({ formato: "9x16", pedido: { facebook: false } })]);
    await correrUnTrabajo(dep);
    expect(h.publicar).toHaveBeenCalledWith(expect.objectContaining({ historia: true, texto: null }));
    expect(h.publicarEnPagina).not.toHaveBeenCalled();
    expect(tablas.redes_trabajos[0].resultado).toMatchObject({ facebook: null });
    expect(avisos[0].cuerpo).toBe("Se publicó en Instagram · Cultura Mística");
  });

  it("un error pasajero vuelve a la cola con espera creciente; al cuarto fallo, «fallido», con su error anotado y el aviso", async () => {
    const { dep, tablas, h, avisos, pasar } = preparar([trabajo({ pedido: { facebook: false } })], { publicar: vi.fn(async () => ({ ok: false as const, error: "otro" as const })) });
    const esperas: number[] = [];
    for (let i = 0; i < 3; i++) {
      expect((await correrUnTrabajo(dep)).estado).toBe("corriendo");
      const f = tablas.redes_trabajos[0];
      expect(f).toMatchObject({ estado: "en_cola", error: "otro", fallos: i + 1 });
      esperas.push(Date.parse(String(f.siguiente_en)) - dep.ahora().getTime());
      // Antes de su espera no se toma.
      expect((await correrUnTrabajo(dep)).estado).toBe("nada");
      pasar(esperas[i]);
    }
    expect(esperas).toEqual([60_000, 180_000, 420_000]);
    expect((await correrUnTrabajo(dep)).estado).toBe("fallida");
    expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "fallido", error: "otro" });
    expect(h.publicar).toHaveBeenCalledTimes(4);
    // Las imágenes se hicieron una vez: el avance se guardó y los reintentos no las repiten.
    expect(h.dibujar).toHaveBeenCalledOnce();
    expect(tablas.instagram_publicaciones).toEqual([expect.objectContaining({ estado: "error", error: "otro" })]);
    expect(avisos).toEqual([{ usuario: ADMIN, cuerpo: "No se pudo publicar Cultura Mística: Instagram no respondió." }]);
  });

  it("el cupo del día y un permiso vencido no se reintentan", async () => {
    const cupo = preparar([trabajo()], { cupo: vi.fn(async () => ({ usadas: 100, tope: 100 })) });
    expect((await correrUnTrabajo(cupo.dep)).estado).toBe("fallida");
    expect(cupo.tablas.redes_trabajos[0]).toMatchObject({ estado: "fallido", error: "cupo", fallos: 0 });
    expect(cupo.h.publicar).not.toHaveBeenCalled();
    expect(cupo.avisos[0].cuerpo).toBe("No se pudo publicar Cultura Mística: hoy ya van 100 publicaciones en Instagram.");
    const permiso = preparar([trabajo()], { publicar: vi.fn(async () => ({ ok: false as const, error: "permiso" as const })) });
    expect((await correrUnTrabajo(permiso.dep)).estado).toBe("fallida");
    expect(permiso.tablas.redes_trabajos[0]).toMatchObject({ estado: "fallido", error: "permiso" });
    expect(permiso.h.publicar).toHaveBeenCalledOnce();
  });

  it("si el evento ya empezó, no se publica nada", async () => {
    const { dep, tablas, h } = preparar([trabajo()], {}, { hoja: hoja({ datos: { inicio: "2026-10-28T19:00:00Z", termina: "2026-10-28T23:00:00Z", zona: "America/Mexico_City", clase: "puntual", sesiones: [] } }) });
    expect((await correrUnTrabajo(dep)).estado).toBe("fallida");
    expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "fallido", error: "empezo" });
    expect(h.dibujar).not.toHaveBeenCalled();
  });

  it("Facebook falla después de Instagram: Instagram no se repite; se reintenta solo Facebook y, si no se logra, queda publicado con «Facebook: …»", async () => {
    const fb = vi.fn(async () => ({ ok: false as const, error: "otro" as const }));
    const { dep, tablas, h, avisos, pasar } = preparar([trabajo()], { publicarEnPagina: fb });
    expect((await correrUnTrabajo(dep)).estado).toBe("corriendo");
    expect(tablas.instagram_publicaciones).toHaveLength(1);
    expect(tablas.redes_trabajos[0].avance).toMatchObject({ instagram: { mediaId: "17900000000000465" } });
    for (const espera of [60_000, 180_000, 420_000]) {
      pasar(espera);
      await correrUnTrabajo(dep);
    }
    expect(h.publicar).toHaveBeenCalledOnce();
    expect(fb).toHaveBeenCalledTimes(4);
    expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "publicado", error: null });
    expect(tablas.redes_trabajos[0].resultado).toMatchObject({ facebook: { ok: false, error: "otro" } });
    expect(tablas.facebook_publicaciones).toEqual([expect.objectContaining({ estado: "error", error: "otro" })]);
    expect(avisos).toEqual([{ usuario: ADMIN, cuerpo: "Se publicó en Instagram · Cultura Mística. Facebook: Facebook no respondió." }]);
  });

  it("Facebook sin permiso: no se reintenta y queda publicado con su error", async () => {
    const { dep, tablas } = preparar([trabajo()], { publicarEnPagina: vi.fn(async () => ({ ok: false as const, error: "permiso" as const })) });
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(tablas.redes_trabajos[0].resultado).toMatchObject({ facebook: { ok: false, error: "permiso" } });
  });

  it("un paso que no cabe en lo que le queda a la función se deja para la siguiente llamada (sin contar como fallo)", async () => {
    const { dep, tablas, h, fijarHasta } = preparar([trabajo()]);
    fijarHasta(T0.getTime() + PLAZOS_MS.imagenes - 1);
    expect(await correrUnTrabajo(dep)).toMatchObject({ corrida: null, estado: "nada" });
    expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "en_cola", fallos: 0 });
    expect(h.dibujar).not.toHaveBeenCalled();
    // Con tiempo para las imágenes pero no para Instagram: las imágenes quedan guardadas y no se repiten.
    fijarHasta(T0.getTime() + PLAZOS_MS.imagenes + 1);
    await correrUnTrabajo(dep);
    expect(h.dibujar).toHaveBeenCalledOnce();
    expect((tablas.redes_trabajos[0].avance as { imagenes: string[] }).imagenes).toHaveLength(1);
    expect(h.publicar).not.toHaveBeenCalled();
    fijarHasta(T0.getTime() + 290_000);
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(h.dibujar).toHaveBeenCalledOnce();
    expect(h.publicar).toHaveBeenCalledOnce();
  });

  it("un carrusel: las imágenes en el orden de la hoja y Facebook con todas las fotos", async () => {
    const carrusel = [
      { clave: "portada", titulo: "Cultura Mística", imagen: "https://x.test/marco.jpg", eventos: [EVENTO], usuarios: [] },
      { clave: "acto-1", titulo: "Tambores", imagen: "https://x.test/a1.jpg", eventos: ["acto-1"], usuarios: ["tamborista"] },
    ];
    const dibujar = vi.fn(async (_db: unknown, _h: unknown, o: { items: { clave: string }[] }) => o.items.map((item) => ({ item: item as never, bytes: Buffer.from(item.clave) })));
    const { dep, tablas, h } = preparar([trabajo({ pedido: { facebook: true, imagenes: ["acto-1", "portada"] } })], { dibujar }, { hoja: hoja({ carrusel }) });
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(dibujar.mock.calls[0][2].items.map((i) => i.clave)).toEqual(["acto-1", "portada"]);
    // El lugar va en todas las imágenes (un artista que la ficha no etiqueta, no).
    const enviadas = (h.publicarCarrusel as ReturnType<typeof vi.fn>).mock.calls[0][0].imagenes as { imagen: string; etiquetas: string[] }[];
    expect(enviadas.map((i) => i.etiquetas)).toEqual([["auroracolab"], ["auroracolab"]]);
    expect(enviadas.map((i) => i.imagen)).toEqual((tablas.redes_trabajos[0].avance as { imagenes: string[] }).imagenes);
    expect(tablas.instagram_publicaciones[0]).toMatchObject({ formato: "carrusel", imagenes: 2 });
    expect((h.publicarEnPagina as ReturnType<typeof vi.fn>).mock.calls[0][0].imagenes).toHaveLength(2);
  });

  it("«Publicar en Facebook»: espeja la última de Instagram; si ya estaba en la página, no publica otra", async () => {
    const ig = { id: "ig1", evento_id: EVENTO, estado: "publicada", formato: "4x5", imagen: "https://x.test/ig.jpg", carrusel: null, creado_en: T0.toISOString() };
    const { dep, tablas, h, avisos } = preparar([trabajo({ red: "facebook", pedido: { texto: null } })]);
    tablas.instagram_publicaciones.push(ig);
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(h.publicarEnPagina).toHaveBeenCalledWith(expect.objectContaining({ imagen: "https://x.test/ig.jpg", historia: false }));
    expect(tablas.facebook_publicaciones).toEqual([expect.objectContaining({ instagram_id: "ig1", estado: "publicada" })]);
    expect(avisos[0].cuerpo).toBe("Se publicó en Facebook · Cultura Mística");
    tablas.redes_trabajos.push(trabajo({ id: "t2", red: "facebook" }));
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(h.publicarEnPagina).toHaveBeenCalledOnce();
  });

  it("uno que se cayó a medias más de tres veces ya no se insiste", async () => {
    const { dep, tablas, h } = preparar([trabajo({ estado: "publicando", turno: 4, fallos: 3, ocupada_hasta: new Date(T0.getTime() - 1).toISOString() })]);
    expect((await correrUnTrabajo(dep)).estado).toBe("fallida");
    expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "fallido", error: "otro", fallos: 4 });
    expect(h.publicar).not.toHaveBeenCalled();
  });
});

describe("la semana de Instagram (OL-479)", () => {
  const ARTISTA = "c0000000-0000-4000-8000-000000000479";
  const CASILLA = "d0000000-0000-4000-8000-000000000479";
  const ficha = (o: Partial<FichaParaPublicar> = {}): FichaParaPublicar => ({
    tipo: "artista", id: ARTISTA, slug: "valeria-quiroz", nombre: "Valeria Quiroz", ciudad: "San Luis Potosí", ciudadSlug: "san-luis-potosi", visible: true, grupo: false,
    ceja: "Música · Canción", cuenta: "valeriaquiroz", portada: "https://x.test/p.jpg", foto: "https://x.test/f.jpg", proxima: null, semana: [],
    datos: { nombre: "Valeria Quiroz", slug: "valeria-quiroz", descripcion: "Cantautora potosina. Escribe canciones sobre el desierto, la carretera y las abuelas.", disciplina: "musica", detalle: "canción", ciudad: "San Luis Potosí", redes: [{ url: "https://www.instagram.com/valeriaquiroz" }], proxima: null },
    ubicacion: { id: "108000000000458", nombre: "San Luis Potosí" },
    ...o,
  });
  const deFicha = (o: Partial<Fila> = {}) => trabajo({ id: "tf", evento_id: null, artista_id: ARTISTA, lugar_id: null, pedido: { facebook: true, casilla: CASILLA, tipo: "artista" }, ...o });
  const conSemana = (filas: Fila[], h: Partial<Herramientas> = {}) => {
    const p = preparar(filas, { cargarFicha: vi.fn(async () => ficha()), dibujarFicha: vi.fn(async () => Buffer.from("tarjeta")), ...h });
    p.tablas.instagram_semana = [{ id: CASILLA, trabajo_id: "tf", estado: "programado" }];
    p.tablas.artistas = [{ id: ARTISTA, nombre: "Valeria Quiroz" }];
    return p;
  };

  it("un artista: su tarjeta, su texto, su cuenta etiquetada e invitada como coautora; anotado a su nombre, en Facebook con el enlace a su ficha, y su día queda publicado", async () => {
    const avisos: { url: string; cuerpo: string }[] = [];
    const { dep, tablas, h } = conSemana([deFicha()], { avisar: vi.fn(async (_db, _u, a) => void avisos.push({ url: a.url, cuerpo: a.cuerpo })) });
    expect(await correrUnTrabajo(dep)).toMatchObject({ corrida: "tf", estado: "terminada" });
    expect((h.dibujarFicha as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[1])).toEqual(["4x5", "9x16"]);
    // OL-515: la semana dibuja la tarjeta con «de la semana».
    expect((h.dibujarFicha as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[3])).toEqual([{ aMano: false }, { aMano: false }]);
    expect(h.publicar).toHaveBeenCalledWith(expect.objectContaining({ etiquetas: ["valeriaquiroz"], coautores: ["valeriaquiroz"], historia: false, ubicacion: "108000000000458", texto: expect.stringContaining("Lee su ficha en somosnosotrxs.org/artistas/valeria-quiroz") }));
    // La publicación y, después, su historia (la tarjeta alta, etiquetada, sin texto ni coautor).
    expect(tablas.instagram_publicaciones).toEqual([expect.objectContaining({ artista_id: ARTISTA, estado: "publicada", formato: "4x5", coautores: ["valeriaquiroz"] }), expect.objectContaining({ artista_id: ARTISTA, estado: "publicada", formato: "9x16", etiquetas: ["valeriaquiroz"] })]);
    expect((h.publicar as ReturnType<typeof vi.fn>).mock.calls[1][0]).toMatchObject({ historia: true, texto: null, etiquetas: ["valeriaquiroz"] });
    expect((tablas.redes_trabajos[0].resultado as { historia: unknown }).historia).toEqual({ ok: true, permalink: "https://www.instagram.com/p/R465/" });
    expect(tablas.instagram_publicaciones[0].evento_id).toBeUndefined();
    expect(tablas.facebook_publicaciones).toEqual([expect.objectContaining({ artista_id: ARTISTA, estado: "publicada" })]);
    const fb = (h.publicarEnPagina as ReturnType<typeof vi.fn>).mock.calls[0][0].texto as string;
    expect(fb).toContain(`Lee su ficha: https://somosnosotrxs.org/artistas/valeria-quiroz?utm_source=facebook&utm_medium=post&utm_campaign=semana-${CASILLA}`);
    expect(fb).not.toContain("@");
    expect(tablas.instagram_semana[0].estado).toBe("publicado");
    expect(avisos).toEqual([{ url: `/admin/instagram?pestana=semana&dia=${CASILLA}`, cuerpo: "Se publicó en Instagram y Facebook · Valeria Quiroz" }]);
  });

  it("el texto que dejó la hoja manda; sin la cuenta (quitada) no se etiqueta ni se invita", async () => {
    const { dep, h } = conSemana([deFicha({ pedido: { facebook: false, casilla: CASILLA, tipo: "artista", texto: "Mi texto", quitadas: ["valeriaquiroz"] } })]);
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(h.publicar).toHaveBeenCalledWith(expect.objectContaining({ texto: "Mi texto", etiquetas: [], coautores: [] }));
    expect(h.publicarEnPagina).not.toHaveBeenCalled();
  });

  it("si Instagram no aceptó al coautor, sale sin él y se dice", async () => {
    const { dep, tablas } = conSemana([deFicha({ pedido: { facebook: false, casilla: CASILLA, tipo: "artista" } })], { publicar: vi.fn(async () => ({ ok: true as const, mediaId: "1", permalink: null, sinEtiquetas: false, sinCoautor: true })) });
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(tablas.instagram_publicaciones[0].coautores).toEqual([]);
    expect((tablas.redes_trabajos[0].resultado as { instagram: { sinCoautor?: boolean } }).instagram.sinCoautor).toBe(true);
  });

  it("un lugar sin Instagram: sin etiqueta ni coautor, y su historia", async () => {
    const lugar = ficha({ tipo: "lugar", id: "l1", cuenta: null, foto: null, nombre: "Foro", datos: { nombre: "Foro", slug: "foro", descripcion: "Un foro de la ciudad, con conciertos y talleres.", tipo: "foro", ciudad: "San Luis Potosí", direccion: null, redes: [], semana: [] } });
    const { dep, h, tablas } = conSemana([deFicha({ artista_id: null, lugar_id: "l1", pedido: { facebook: false, casilla: CASILLA, tipo: "lugar" } })], { cargarFicha: vi.fn(async () => lugar) });
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    const llamadas = (h.publicar as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(llamadas[0]).toMatchObject({ etiquetas: [], coautores: [], historia: false });
    expect(llamadas[1]).toMatchObject({ etiquetas: [], historia: true, texto: null });
    expect(tablas.instagram_publicaciones.map((x) => [x.lugar_id, x.formato])).toEqual([["l1", "4x5"], ["l1", "9x16"]]);
  });

  it("si la historia no sale, la publicación queda y se dice (sin reintentar)", async () => {
    let n = 0;
    const publicar = vi.fn(async () => (n++ === 0 ? { ok: true as const, mediaId: "1", permalink: "https://www.instagram.com/p/A/", sinEtiquetas: false } : { ok: false as const, error: "imagen" as const }));
    const { dep, tablas } = conSemana([deFicha({ pedido: { facebook: false, casilla: CASILLA, tipo: "artista" } })], { publicar });
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(publicar).toHaveBeenCalledTimes(2);
    expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "publicado" });
    expect((tablas.redes_trabajos[0].resultado as { historia: unknown }).historia).toEqual({ ok: false, permalink: null });
    expect(tablas.instagram_semana[0].estado).toBe("publicado");
  });

  it("una ficha que ya no se ve no se publica: el día queda «no se pudo»", async () => {
    const { dep, h, tablas } = conSemana([deFicha()], { cargarFicha: vi.fn(async () => ficha({ visible: false })) });
    expect((await correrUnTrabajo(dep)).estado).toBe("fallida");
    expect(h.publicar).not.toHaveBeenCalled();
    expect(tablas.instagram_semana[0].estado).toBe("fallido");
  });

  it("OL-488: sin su foto o su portada en la app no se publica con la imagen de relleno: el día queda «no se pudo» y dice qué falta", async () => {
    const conMaterial = vi.fn(() => false);
    const { dep, h, tablas } = conSemana([deFicha()], { conMaterial });
    expect((await correrUnTrabajo(dep)).estado).toBe("fallida");
    expect(conMaterial).toHaveBeenCalledWith(expect.objectContaining({ id: ARTISTA }));
    expect(h.dibujarFicha).not.toHaveBeenCalled();
    expect(h.publicar).not.toHaveBeenCalled();
    expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "fallido", resultado: { mensaje: FRASE_SIN_MATERIAL } });
    expect(tablas.instagram_semana[0].estado).toBe("fallido");
    // Con su material, sale como siempre.
    const otro = conSemana([deFicha()], { conMaterial: vi.fn(() => true) });
    expect((await correrUnTrabajo(otro.dep)).estado).toBe("terminada");
    expect(otro.h.publicar).toHaveBeenCalled();
  });

  it("un día quitado mientras tanto no se marca publicado", async () => {
    const { dep, tablas } = conSemana([deFicha()]);
    tablas.instagram_semana[0].estado = "quitado";
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(tablas.instagram_semana[0].estado).toBe("quitado");
  });

  it("el evento del día que ya salió en Instagram por la lista de hoy desde que se programó, no sale otra vez", async () => {
    const { dep, h, tablas } = conSemana([trabajo({ id: "tf", pedido: { facebook: true, casilla: CASILLA, tipo: "evento" } })]);
    tablas.instagram_publicaciones.push({ id: "ig1", evento_id: EVENTO, estado: "publicada", formato: "4x5", imagenes: 1, permalink: "https://www.instagram.com/p/YA/", creado_en: new Date(T0.getTime() + 1000).toISOString() });
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    expect(h.publicar).not.toHaveBeenCalled();
    expect(tablas.instagram_semana[0].estado).toBe("publicado");
    // Uno publicado antes de programarlo no cuenta: sale.
    const otro = conSemana([trabajo({ id: "tf", pedido: { facebook: false, casilla: CASILLA, tipo: "evento" } })]);
    otro.tablas.instagram_publicaciones.push({ id: "ig0", evento_id: EVENTO, estado: "publicada", formato: "4x5", creado_en: new Date(T0.getTime() - 86_400_000).toISOString() });
    expect((await correrUnTrabajo(otro.dep)).estado).toBe("terminada");
    expect(otro.h.publicar).toHaveBeenCalledOnce();
  });

  it("«Esta semana»: un carrusel con la portada y los carteles, cada cartel con la cuenta de su lugar, a nombre de su primer evento", async () => {
    const semana: SemanaParaPublicar = { ciudad: "San Luis Potosí", ciudadSlug: "san-luis-potosi", titulo: "Del viernes 16 al domingo 18 de octubre", eventos: [{ id: EVENTO, slug: "x", titulo: "Cultura Mística", inicio: "2026-10-31T01:00:00Z", zona: "America/Mexico_City", imagen: "c.jpg", lugar: "Aurora", lugarRedes: [{ url: "https://www.instagram.com/auroracolab" }] }], ubicacion: null };
    const { dep, h, tablas } = conSemana([trabajo({ id: "tf", pedido: { facebook: true, casilla: CASILLA, tipo: "semana", eventos: [EVENTO] } })], {
      cargarSemana: vi.fn(async () => semana),
      imagenesSemana: vi.fn(async () => [{ bytes: Buffer.from("portada"), etiquetas: [] }, { bytes: Buffer.from("cartel"), etiquetas: ["auroracolab"] }]),
    });
    expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
    const enviado = (h.publicarCarrusel as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(enviado.imagenes.map((i: { etiquetas: string[] }) => i.etiquetas)).toEqual([[], ["auroracolab"]]);
    expect(enviado.texto).toContain("Este fin en San Luis Potosí:");
    expect(tablas.instagram_publicaciones[0]).toMatchObject({ evento_id: EVENTO, formato: "carrusel", imagenes: 2 });
    expect((h.publicarEnPagina as ReturnType<typeof vi.fn>).mock.calls[0][0].texto).not.toContain("enlace en la bio");
    expect(tablas.instagram_semana[0].estado).toBe("publicado");
  });

  describe("OL-515: publicado a mano desde su ficha (sin día de la semana)", () => {
    const LUGAR = "b0000000-0000-4000-8000-000000000515";
    const lugar = (o: Partial<FichaParaPublicar> = {}): FichaParaPublicar =>
      ficha({
        tipo: "lugar", id: LUGAR, slug: "teatro-rino", nombre: "Teatro El Rino", cuenta: "teatrorino", foto: null, ceja: "Teatro",
        datos: { nombre: "Teatro El Rino", slug: "teatro-rino", descripcion: "Sala de teatro independiente con temporadas propias y de compañías invitadas.", tipo: "foro", ciudad: "San Luis Potosí", direccion: null, redes: [{ url: "https://www.instagram.com/teatrorino" }], semana: [] },
        ...o,
      });
    // Un trabajo como lo guarda `redes_encolar_ficha`: sin `casilla` ni evento.
    const aMano = (tipo: "artista" | "lugar", pedido: Record<string, unknown> = {}) =>
      trabajo({ id: "tm", evento_id: null, artista_id: tipo === "artista" ? ARTISTA : null, lugar_id: tipo === "lugar" ? LUGAR : null, pedido: { tipo, facebook: true, texto: null, quitadas: [], ...pedido } });
    const conFicha = (filas: Fila[], f: FichaParaPublicar) => {
      const avisos: { url: string; cuerpo: string }[] = [];
      const p = preparar(filas, { cargarFicha: vi.fn(async () => f), dibujarFicha: vi.fn(async () => Buffer.from("tarjeta")), avisar: vi.fn(async (_db, _u, a) => void avisos.push({ url: a.url, cuerpo: a.cuerpo })) });
      // Un día de la semana de otra ficha: no se toca.
      p.tablas.instagram_semana = [{ id: CASILLA, trabajo_id: "otro", estado: "programado" }];
      return { ...p, avisos };
    };

    it("un lugar: su tarjeta 4:5 y su historia sin «de la semana», con su cuenta etiquetada; anotado a su nombre, espejo en Facebook con la marca del trabajo, sin tocar la semana, y el aviso abre su ficha", async () => {
      const { dep, h, tablas, avisos } = conFicha([aMano("lugar")], lugar());
      expect(await correrUnTrabajo(dep)).toMatchObject({ corrida: "tm", estado: "terminada" });
      expect((h.dibujarFicha as ReturnType<typeof vi.fn>).mock.calls.map((c) => [c[1], c[3]])).toEqual([["4x5", { aMano: true }], ["9x16", { aMano: true }]]);
      const llamadas = (h.publicar as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
      expect(llamadas[0]).toMatchObject({ etiquetas: ["teatrorino"], coautores: [], historia: false, ubicacion: "108000000000458", texto: expect.stringContaining("Más en @teatrorino") });
      expect(llamadas[1]).toMatchObject({ historia: true, texto: null, etiquetas: ["teatrorino"] });
      expect(tablas.instagram_publicaciones.map((x) => [x.lugar_id, x.formato, x.estado])).toEqual([[LUGAR, "4x5", "publicada"], [LUGAR, "9x16", "publicada"]]);
      expect(tablas.instagram_publicaciones[0]).toMatchObject({ etiquetas: ["teatrorino"], publicado_por: ADMIN });
      expect(tablas.facebook_publicaciones).toEqual([expect.objectContaining({ lugar_id: LUGAR, estado: "publicada" })]);
      const fb = (h.publicarEnPagina as ReturnType<typeof vi.fn>).mock.calls[0][0].texto as string;
      expect(fb).toContain("Lee su ficha: https://somosnosotrxs.org/lugares/teatro-rino?utm_source=facebook&utm_medium=post&utm_campaign=trabajo-tm");
      expect(tablas.instagram_semana).toEqual([{ id: CASILLA, trabajo_id: "otro", estado: "programado" }]);
      expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "publicado", error: null });
      expect(avisos).toEqual([{ url: `/lugares/${LUGAR}`, cuerpo: "Se publicó en Instagram y Facebook · Teatro El Rino" }]);
    });

    it("un artista: su cuenta etiquetada e invitada como coautora, sin «de la semana», y el aviso abre su ficha", async () => {
      const { dep, h, tablas, avisos } = conFicha([aMano("artista")], ficha());
      expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
      expect((h.dibujarFicha as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[3])).toEqual([{ aMano: true }, { aMano: true }]);
      expect(h.publicar).toHaveBeenCalledWith(expect.objectContaining({ etiquetas: ["valeriaquiroz"], coautores: ["valeriaquiroz"], historia: false }));
      expect(tablas.instagram_publicaciones.map((x) => [x.artista_id, x.formato])).toEqual([[ARTISTA, "4x5"], [ARTISTA, "9x16"]]);
      expect((h.publicarEnPagina as ReturnType<typeof vi.fn>).mock.calls[0][0].texto).toContain("utm_campaign=trabajo-tm");
      expect(tablas.instagram_semana[0].estado).toBe("programado");
      expect(avisos).toEqual([{ url: `/artistas/${ARTISTA}`, cuerpo: "Se publicó en Instagram y Facebook · Valeria Quiroz" }]);
    });

    it("el texto que se escribió en la hoja manda (también en Facebook); sin la cuenta quitada no se etiqueta; sin Facebook no se espeja", async () => {
      const { dep, h } = conFicha([aMano("lugar", { texto: "Esta noche, teatro en el Rino.", quitadas: ["teatrorino"] })], lugar());
      expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
      const llamadas = (h.publicar as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
      expect(llamadas[0]).toMatchObject({ texto: "Esta noche, teatro en el Rino.", etiquetas: [], coautores: [] });
      expect(llamadas[1]).toMatchObject({ historia: true, etiquetas: [] });
      expect((h.publicarEnPagina as ReturnType<typeof vi.fn>).mock.calls[0][0].texto).toContain("Esta noche, teatro en el Rino.");
      const sinFb = conFicha([aMano("lugar", { facebook: false, quitadas: ["teatrorino"] })], lugar());
      expect((await correrUnTrabajo(sinFb.dep)).estado).toBe("terminada");
      const texto = (sinFb.h.publicar as ReturnType<typeof vi.fn>).mock.calls[0][0].texto as string;
      expect(texto).toContain("Lee su ficha en somosnosotrxs.org/lugares/teatro-rino");
      expect(texto).not.toContain("@teatrorino");
      expect(sinFb.h.publicarEnPagina).not.toHaveBeenCalled();
    });

    describe("OL-524: la felicitación de «Tu año» de un lugar, desde su pantalla «Tu año»", () => {
      const anio: TuAnioDeLugar = {
        resumen: {
          quien: { nombre: "Teatro El Rino", foto: null, tipo: "lugar" },
          periodo: { titulo: "Tu 2026", desde: "del 5 feb al 28 oct" },
          protagonista: { n: 12, frase: "eventos con 7 artistas" },
          secundarios: [{ n: 7, palabra: "artistas" }],
          mas: { que: "Quien más pasó", quien: "La Compañía", cuantas: "3 veces" },
          color: "#445566",
        },
        texto: { nombre: "Teatro El Rino", slug: "teatro-rino", tipo: "foro", ciudad: "San Luis Potosí", cuenta: "teatrorino", anio: "2026", eventos: 12, artistas: 7, mas: { que: "Quien más pasó", quien: "La Compañía", cuantas: "3 veces" }, desde: "5 de febrero", hasta: "28 de octubre" },
      };
      // Un trabajo como lo guarda `redes_encolar_tu_anio`.
      const deTuAnio = (pedido: Record<string, unknown> = {}) => aMano("lugar", { pieza: "tu-anio", ...pedido });
      const conAnio = (filas: Fila[], a: TuAnioDeLugar | null = anio, h: Partial<Herramientas> = {}) => {
        // El lugar tiene un evento esta semana: su tarjeta saldría como carrusel (OL-516); la felicitación, no.
        const semana = obrasDeLaSemana([{ id: "e1", titulo: "Una obra de esta semana", inicio: "2026-10-31T02:00:00Z", fin: null, zona: "America/Mexico_City", imagen: null, usuarios: [] }], T0);
        const p = conFicha(filas, lugar({ semana }));
        Object.assign(p.h, { cargarTuAnio: vi.fn(async () => a), dibujarTuAnio: vi.fn(async (_a, _f, formato) => Buffer.from(`felicitacion-${formato}`)), dibujarEventos: vi.fn(async () => []), ...h });
        return p;
      };

      it("sale la felicitación (4:5 y su historia 9:16) con su texto y su cuenta etiquetada, sin su tarjeta ni sus eventos de la semana; anotada con su pieza y espejada en Facebook", async () => {
        const { dep, h, tablas, avisos } = conAnio([deTuAnio()]);
        expect(await correrUnTrabajo(dep)).toMatchObject({ corrida: "tm", estado: "terminada" });
        expect((h.dibujarTuAnio as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[2])).toEqual(["4x5", "9x16"]);
        expect(h.dibujarFicha).not.toHaveBeenCalled();
        expect(h.dibujarEventos).not.toHaveBeenCalled();
        expect(h.publicarCarrusel).not.toHaveBeenCalled();
        const llamadas = (h.publicar as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
        expect(llamadas[0]).toMatchObject({ etiquetas: ["teatrorino"], coautores: [], historia: false, ubicacion: "108000000000458" });
        expect(llamadas[0].texto).toContain("Felicidades, Teatro El Rino (@teatrorino).\n\nTu 2026 en Somos Nosotrxs: 12 eventos con 7 artistas.\nQuien más pasó: La Compañía, 3 veces.");
        expect(llamadas[1]).toMatchObject({ historia: true, texto: null, etiquetas: ["teatrorino"] });
        expect(tablas.instagram_publicaciones.map((x) => [x.lugar_id, x.formato, x.estado, x.pieza])).toEqual([[LUGAR, "4x5", "publicada", "tu-anio"], [LUGAR, "9x16", "publicada", "tu-anio"]]);
        // La anotación de Facebook no lleva pieza (la tabla no la tiene): sigue a la de Instagram.
        expect(tablas.facebook_publicaciones).toEqual([expect.objectContaining({ lugar_id: LUGAR, estado: "publicada", instagram_id: tablas.instagram_publicaciones[0].id })]);
        expect(tablas.facebook_publicaciones[0]).not.toHaveProperty("pieza");
        const fb = (h.publicarEnPagina as ReturnType<typeof vi.fn>).mock.calls[0][0].texto as string;
        expect(fb).toContain("Felicidades, Teatro El Rino (instagram.com/teatrorino).");
        expect(fb).toContain("Lee su ficha: https://somosnosotrxs.org/lugares/teatro-rino?utm_source=facebook&utm_medium=post&utm_campaign=trabajo-tm");
        expect(fb).toContain("Sigue la página para conocer más lugares de tu ciudad.");
        expect(fb).not.toMatch(/@|enlace en la bio/);
        expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "publicado", error: null });
        expect(avisos).toEqual([{ url: `/lugares/${LUGAR}`, cuerpo: "Se publicó en Instagram y Facebook · Teatro El Rino" }]);
      });

      it("el texto escrito en la hoja manda, la cuenta quitada no se etiqueta ni se menciona, y sin Facebook no se espeja", async () => {
        const propio = conAnio([deTuAnio({ texto: "Gracias por este año, Rino.", quitadas: ["teatrorino"], facebook: false })]);
        expect((await correrUnTrabajo(propio.dep)).estado).toBe("terminada");
        const llamadas = (propio.h.publicar as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
        expect(llamadas[0]).toMatchObject({ texto: "Gracias por este año, Rino.", etiquetas: [] });
        expect(llamadas[1]).toMatchObject({ historia: true, etiquetas: [] });
        expect(propio.h.publicarEnPagina).not.toHaveBeenCalled();
        const sinCuenta = conAnio([deTuAnio({ quitadas: ["teatrorino"], facebook: false })]);
        expect((await correrUnTrabajo(sinCuenta.dep)).estado).toBe("terminada");
        expect(((sinCuenta.h.publicar as ReturnType<typeof vi.fn>).mock.calls[0][0].texto as string).split("\n")[0]).toBe("Felicidades, Teatro El Rino.");
      });

      it("sin nada pasado este año no se publica nada (ni su tarjeta en su lugar) y se dice por qué", async () => {
        const { dep, h, tablas, avisos } = conAnio([deTuAnio()], null);
        expect((await correrUnTrabajo(dep)).estado).toBe("fallida");
        expect(h.publicar).not.toHaveBeenCalled();
        expect(h.dibujarFicha).not.toHaveBeenCalled();
        expect(tablas.instagram_publicaciones).toEqual([]);
        expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "fallido", error: "otro", resultado: { mensaje: FRASE_SIN_ANIO } });
        expect(avisos[0].cuerpo).toContain("No se pudo publicar Teatro El Rino");
      });

      it("sin las herramientas de «Tu año» tampoco sale la tarjeta por error", async () => {
        const p = conFicha([deTuAnio()], lugar());
        expect((await correrUnTrabajo(p.dep)).estado).toBe("fallida");
        expect(p.h.publicar).not.toHaveBeenCalled();
        expect(p.h.dibujarFicha).not.toHaveBeenCalled();
      });

      describe("OL-527: la campaña «Tu año» de diciembre (el trabajo lo programó su fila y se revisa otra vez al publicar)", () => {
        const FILA = "c0000000-0000-4000-8000-000000000527";
        const deCampana = () => ({ ...deTuAnio({ campana: FILA }), siguiente_en: T0.toISOString() });
        const enCampana = (fila: Record<string, unknown> = {}, a: TuAnioDeLugar | null = anio, extra: Record<string, Fila[]> = {}) => {
          const p = conAnio([deCampana()], a);
          p.tablas.instagram_campana = [{ id: FILA, lugar_id: LUGAR, estado: "programado", trabajo_id: "tm", ciudad: "san-luis-potosi", minimo: 3, motivo: null, ...fila }];
          p.tablas.instagram_fuera = extra.instagram_fuera ?? [];
          if (extra.instagram_publicaciones) p.tablas.instagram_publicaciones = extra.instagram_publicaciones;
          return p;
        };
        const conTres = (n: number): TuAnioDeLugar => ({ ...anio, resumen: { ...anio.resumen, protagonista: { ...anio.resumen.protagonista, n } } });

        it("con todo en regla sale la felicitación, su fila queda publicada y el aviso abre la pestaña «Semana»", async () => {
          const { dep, h, tablas, avisos } = enCampana();
          expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
          expect(h.publicar).toHaveBeenCalledTimes(2);
          expect(tablas.instagram_campana[0]).toMatchObject({ estado: "publicado", motivo: null });
          expect(avisos).toEqual([{ url: "/admin/instagram?pestana=semana", cuerpo: "Se publicó en Instagram y Facebook · Teatro El Rino" }]);
        });

        it("con menos eventos que los que pide la campaña no sale y su fila dice por qué", async () => {
          const { dep, h, tablas, avisos } = enCampana({}, conTres(2));
          expect((await correrUnTrabajo(dep)).estado).toBe("fallida");
          expect(h.publicar).not.toHaveBeenCalled();
          expect(tablas.instagram_campana[0]).toMatchObject({ estado: "fallido", motivo: FRASES_CAMPANA.pocos(2, 3) });
          expect(avisos[0].cuerpo).toBe(`Teatro El Rino (campaña «Tu año»): ${FRASES_CAMPANA.pocos(2, 3)}`);
        });

        it("en «Fuera de Instagram», en otra ciudad o quitada de la campaña, no sale", async () => {
          const fuera = enCampana({}, anio, { instagram_fuera: [{ id: "f1", lugar_id: LUGAR }] });
          expect((await correrUnTrabajo(fuera.dep)).estado).toBe("fallida");
          expect(fuera.tablas.instagram_campana[0]).toMatchObject({ estado: "fallido", motivo: FRASES_CAMPANA.fuera });
          const otra = enCampana({ ciudad: "queretaro" });
          expect((await correrUnTrabajo(otra.dep)).estado).toBe("fallida");
          expect(otra.tablas.instagram_campana[0]).toMatchObject({ estado: "fallido", motivo: FRASES_CAMPANA.ciudad });
          const quitada = enCampana({ estado: "quitado", trabajo_id: null });
          expect((await correrUnTrabajo(quitada.dep)).estado).toBe("fallida");
          expect(quitada.h.publicar).not.toHaveBeenCalled();
          expect(quitada.tablas.instagram_campana[0]).toMatchObject({ estado: "quitado", motivo: null });
          for (const p of [fuera, otra, quitada]) expect(p.h.publicar).not.toHaveBeenCalled();
        });

        it("si su «Tu año» ya salió este año (a mano), no sale otra vez: su fila queda publicada con el motivo y el aviso lo dice", async () => {
          const ya = [{ id: "p0", lugar_id: LUGAR, pieza: "tu-anio", estado: "publicada", formato: "4x5", creado_en: "2026-10-20T18:00:00.000Z" }];
          const { dep, h, tablas, avisos } = enCampana({}, anio, { instagram_publicaciones: ya });
          expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
          expect(h.publicar).not.toHaveBeenCalled();
          expect(tablas.instagram_campana[0]).toMatchObject({ estado: "publicado", motivo: FRASES_CAMPANA.ya });
          expect(avisos[0].cuerpo).toBe(`Teatro El Rino (campaña «Tu año»): ${FRASES_CAMPANA.ya}`);
        });
      });

      it("si la imagen no se puede dibujar se reintenta y, al rendirse, el error se anota con su pieza", async () => {
        const { dep, tablas, h, pasar } = conAnio([deTuAnio()], anio, { dibujarTuAnio: vi.fn(async () => Promise.reject(new Error("sin fuente"))) });
        for (let i = 0; i < 6 && tablas.redes_trabajos[0].estado !== "fallido"; i++) {
          await correrUnTrabajo(dep);
          pasar(10 * 60_000);
        }
        expect(tablas.redes_trabajos[0]).toMatchObject({ estado: "fallido", error: "imagen" });
        expect(h.publicar).not.toHaveBeenCalled();
        expect(tablas.instagram_publicaciones).toEqual([expect.objectContaining({ lugar_id: LUGAR, estado: "error", error: "imagen", pieza: "tu-anio" })]);
      });

      it("si la historia no se puede dibujar, la publicación queda y se dice", async () => {
        const dibujarTuAnio = vi.fn(async (_a: TuAnioDeLugar, _f: FichaParaPublicar, formato: "4x5" | "9x16") => (formato === "9x16" ? Promise.reject(new Error("no")) : Buffer.from("felicitacion")));
        const { dep, tablas, h } = conAnio([deTuAnio({ facebook: false })], anio, { dibujarTuAnio });
        expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
        expect(h.publicar).toHaveBeenCalledOnce();
        expect(tablas.instagram_publicaciones.map((x) => [x.formato, x.pieza])).toEqual([["4x5", "tu-anio"]]);
        expect(tablas.redes_trabajos[0].resultado).toMatchObject({ historia: { ok: false, permalink: null } });
      });

      it("la tarjeta de siempre (sin pieza) se anota sin pieza: la felicitación no cambia lo de antes", async () => {
        const { dep, tablas, h } = conAnio([aMano("lugar", { facebook: false })]);
        expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
        expect(h.cargarTuAnio).not.toHaveBeenCalled();
        expect(h.dibujarTuAnio).not.toHaveBeenCalled();
        expect(h.dibujarFicha).toHaveBeenCalledTimes(2);
        expect(h.dibujarEventos).toHaveBeenCalledOnce();
        expect(tablas.instagram_publicaciones).toHaveLength(2);
        for (const fila of tablas.instagram_publicaciones) expect(fila).not.toHaveProperty("pieza");
      });
    });
  });
  describe("OL-516: la ficha con eventos esa semana sale como carrusel", () => {
    const LUGAR = "b0000000-0000-4000-8000-000000000516";
    // Jueves 12 de noviembre de 2026, 10:00 en San Luis Potosí: dos obras del lugar (una con cartel y una sin él, con dos funciones).
    const HOY = new Date("2026-11-12T16:00:00Z");
    const ZONA = "America/Mexico_City";
    const semana = obrasDeLaSemana(
      [
        { id: "e1", titulo: "Aires revolucionarios", inicio: "2026-11-14T01:30:00Z", fin: null, zona: ZONA, imagen: "https://x.test/aires.jpg", usuarios: ["compania"] },
        { id: "e2", titulo: "Awkward Latino", inicio: "2026-11-15T02:00:00Z", fin: null, zona: ZONA, imagen: null, usuarios: [] },
        { id: "e3", titulo: "Awkward Latino", inicio: "2026-11-16T01:00:00Z", fin: null, zona: ZONA, imagen: null, usuarios: ["discobamba"] },
      ],
      HOY,
    );
    const conEventos = (o: Partial<FichaParaPublicar> = {}): FichaParaPublicar =>
      ficha({
        tipo: "lugar", id: LUGAR, slug: "teatro-rino", nombre: "Teatro El Rino", cuenta: "teatrorino", foto: null, ceja: "Foro", semana,
        datos: { nombre: "Teatro El Rino", slug: "teatro-rino", descripcion: "Sala de teatro independiente con temporadas propias y de compañías invitadas.", tipo: "foro", ciudad: "San Luis Potosí", direccion: null, redes: [{ url: "https://www.instagram.com/teatrorino" }], semana },
        ...o,
      });
    const dibujaTodos = () => vi.fn(async (_db: unknown, items: ImagenCarrusel[]) => items.map((item) => ({ item, bytes: Buffer.from(`evento-${item.clave}`) })));
    const correr = (pedido: Record<string, unknown>, f: FichaParaPublicar, h: Partial<Herramientas> = {}) => {
      const p = preparar([trabajo({ id: "tc", evento_id: null, artista_id: f.tipo === "artista" ? f.id : null, lugar_id: f.tipo === "lugar" ? f.id : null, pedido: { tipo: f.tipo, facebook: true, texto: null, quitadas: [], ...pedido } })], {
        cargarFicha: vi.fn(async () => f),
        dibujarFicha: vi.fn(async (_f, formato) => Buffer.from(`tarjeta-${formato}`)),
        dibujarEventos: dibujaTodos(),
        ...h,
      });
      p.tablas.instagram_semana = [{ id: CASILLA, trabajo_id: "tc", estado: "programado" }];
      p.pasar(HOY.getTime() - T0.getTime());
      return p;
    };

    it("a mano: la tarjeta y una imagen por obra, en orden; cada evento con las reglas del carrusel; el texto los nombra con su día; anotado como carrusel; la historia, la tarjeta sola; Facebook con todas", async () => {
      const { dep, h, tablas } = correr({}, conEventos());
      expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
      const pedidos = (h.dibujarEventos as ReturnType<typeof vi.fn>).mock.calls[0][1] as ImagenCarrusel[];
      expect(pedidos.map((i) => [i.clave, i.imagen])).toEqual([["e1", "https://x.test/aires.jpg"], ["e2", null]]);
      expect((h.dibujarEventos as ReturnType<typeof vi.fn>).mock.calls[0][2]).toBe(ADMIN);
      expect(h.dibujarFicha).toHaveBeenCalledTimes(2);
      const enviado = (h.publicarCarrusel as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(enviado.imagenes.map((i: { etiquetas: string[] }) => i.etiquetas)).toEqual([["teatrorino"], ["teatrorino", "compania"], ["teatrorino", "discobamba"]]);
      expect(enviado.coautores).toEqual([]);
      expect(enviado.ubicacion).toBe("108000000000458");
      expect(enviado.texto).toContain("Esta semana:\nVie 13 · 7:30 pm · Aires revolucionarios\nSáb 14, 8:00 pm y dom 15, 7:00 pm · Awkward Latino");
      // La historia: la tarjeta alta sola (sin carrusel).
      const historia = (h.publicar as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
      expect(historia).toEqual([expect.objectContaining({ historia: true, texto: null, etiquetas: ["teatrorino"] })]);
      expect(tablas.instagram_publicaciones.map((x) => [x.lugar_id, x.formato, x.imagenes])).toEqual([[LUGAR, "carrusel", 3], [LUGAR, "9x16", 1]]);
      expect((tablas.instagram_publicaciones[0].carrusel as string[]).length).toBe(3);
      const fb = (h.publicarEnPagina as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(fb.imagenes).toHaveLength(3);
      expect(tablas.facebook_publicaciones).toEqual([expect.objectContaining({ lugar_id: LUGAR, formato: "carrusel", estado: "publicada" })]);
      expect((tablas.redes_trabajos[0].resultado as { instagram: { formato: string; imagenes: number } }).instagram).toMatchObject({ formato: "carrusel", imagenes: 3 });
    });

    it("el día de la semana: la tarjeta con «de la semana» y el mismo carrusel; su día queda publicado", async () => {
      const { dep, h, tablas } = correr({ casilla: CASILLA }, conEventos());
      expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
      expect((h.dibujarFicha as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[3])).toEqual([{ aMano: false }, { aMano: false }]);
      expect((h.publicarCarrusel as ReturnType<typeof vi.fn>).mock.calls[0][0].imagenes).toHaveLength(3);
      expect(tablas.instagram_semana[0].estado).toBe("publicado");
    });

    it("un cartel que no se pudo bajar se queda fuera; si ningún evento se armó, sale la tarjeta sola como antes, sin fallar", async () => {
      const uno = correr({}, conEventos(), { dibujarEventos: vi.fn(async (_db, items: ImagenCarrusel[]) => items.filter((i) => !i.imagen).map((item) => ({ item, bytes: Buffer.from("diseño") }))) });
      expect((await correrUnTrabajo(uno.dep)).estado).toBe("terminada");
      expect((uno.h.publicarCarrusel as ReturnType<typeof vi.fn>).mock.calls[0][0].imagenes.map((i: { etiquetas: string[] }) => i.etiquetas)).toEqual([["teatrorino"], ["teatrorino", "discobamba"]]);
      const ninguno = correr({}, conEventos(), { dibujarEventos: vi.fn(async () => []) });
      expect((await correrUnTrabajo(ninguno.dep)).estado).toBe("terminada");
      expect(ninguno.h.publicarCarrusel).not.toHaveBeenCalled();
      expect((ninguno.h.publicar as ReturnType<typeof vi.fn>).mock.calls[0][0]).toMatchObject({ historia: false, etiquetas: ["teatrorino"] });
      expect(ninguno.tablas.instagram_publicaciones.map((x) => [x.formato, x.imagenes])).toEqual([["4x5", 1], ["9x16", 1]]);
      const falla = correr({}, conEventos(), { dibujarEventos: vi.fn(async () => Promise.reject(new Error("sharp"))) });
      expect((await correrUnTrabajo(falla.dep)).estado).toBe("terminada");
      expect(falla.tablas.instagram_publicaciones[0]).toMatchObject({ formato: "4x5", imagenes: 1 });
    });

    it("sin eventos esa semana: ni se piden imágenes de eventos; la misma publicación 4:5 de siempre", async () => {
      const { dep, h, tablas } = correr({}, conEventos({ semana: [] }));
      expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
      expect(h.dibujarEventos).not.toHaveBeenCalled();
      expect(h.publicarCarrusel).not.toHaveBeenCalled();
      expect(tablas.instagram_publicaciones.map((x) => [x.formato, x.imagenes])).toEqual([["4x5", 1], ["9x16", 1]]);
    });

    it("la cuenta quitada en la hoja no va en ninguna imagen; el artista va invitado como coautor del carrusel", async () => {
      const q = correr({ quitadas: ["teatrorino", "compania"] }, conEventos());
      expect((await correrUnTrabajo(q.dep)).estado).toBe("terminada");
      expect((q.h.publicarCarrusel as ReturnType<typeof vi.fn>).mock.calls[0][0].imagenes.map((i: { etiquetas: string[] }) => i.etiquetas)).toEqual([[], [], ["discobamba"]]);
      const artista = correr({}, ficha({ semana, datos: { ...ficha().datos, semana } as FichaParaPublicar["datos"] }));
      expect((await correrUnTrabajo(artista.dep)).estado).toBe("terminada");
      const enviado = (artista.h.publicarCarrusel as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(enviado.coautores).toEqual(["valeriaquiroz"]);
      expect(enviado.imagenes[0].etiquetas).toEqual(["valeriaquiroz"]);
      expect(artista.tablas.instagram_publicaciones[0]).toMatchObject({ artista_id: ARTISTA, formato: "carrusel", imagenes: 3, coautores: ["valeriaquiroz"] });
    });

    it("se retoma sin volver a dibujar: las etiquetas de cada imagen quedan en el avance", async () => {
      const { dep, h, tablas, fijarHasta } = correr({}, conEventos());
      // Solo cabe el paso de las imágenes en esta llamada.
      fijarHasta(dep.ahora().getTime() + PLAZOS_MS.imagenes + 1000);
      await correrUnTrabajo(dep);
      expect(h.publicarCarrusel).not.toHaveBeenCalled();
      expect((tablas.redes_trabajos[0].avance as { claves: string[] }).claves).toEqual(["teatrorino", "teatrorino,compania", "teatrorino,discobamba"]);
      fijarHasta(dep.ahora().getTime() + 290_000);
      expect((await correrUnTrabajo(dep)).estado).toBe("terminada");
      expect(h.dibujarEventos).toHaveBeenCalledTimes(1);
      expect((h.publicarCarrusel as ReturnType<typeof vi.fn>).mock.calls[0][0].imagenes[2].etiquetas).toEqual(["teatrorino", "discobamba"]);
    });
  });
});
