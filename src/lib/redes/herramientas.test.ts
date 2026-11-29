import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ParaHoja } from "@/app/admin/instagram/datos";
import type { ParaCartel } from "../carteles/cargar";
import type { SemanaParaPublicar } from "../instagram/ficha";
import { baseFalsa, type Fila } from "../rutinas/baseFalsa";

/**
 * OL-518 (bitácora 552): el trabajador dibuja de verdad el cartel de la app para un evento sin cartel, también en un trabajo de la semana de
 * Instagram, que nadie pidió (`pedido_por` null). Aquí van las herramientas reales del trabajador (`herramientasReales`) con el dibujo y la carga
 * de lo del evento de mentira (sin red, sin Storage ni Instagram): lo que se prueba es el camino (quién carga qué, con qué diseño y formato).
 */
const CARTEL_PROPIO = "https://x.test/storage/v1/object/public/fotos/c.jpg";
const datosDe = (id: string, perfilId: string | null): ParaCartel => ({
  evento: { id, slug: id, titulo: `Evento ${id}`, inicio: "2026-12-01T02:00:00Z", fin: null, zona: "America/Mexico_City", precio: null, clase: "puntual", costoOpcional: false, conSesiones: false, sitio: "Foro", tipoLugar: null, lugarId: null, artistas: [] } as unknown as ParaCartel["evento"],
  gestiona: false,
  perfilId: perfilId ?? "",
  imagenes: [],
  memoria: null,
  datosEleccion: { conImagen: false, tipoLugar: null, disciplinas: [], artistas: 0, memoria: null } as unknown as ParaCartel["datosEleccion"],
});
const m = vi.hoisted(() => ({
  bajarCartel: vi.fn(),
  armarImagen: vi.fn(),
  encajarCartel: vi.fn(),
  cargarParaCartel: vi.fn(),
}));

vi.mock("../instagram/imagen", () => ({ bajarCartel: m.bajarCartel, armarImagen: m.armarImagen, encajarCartel: m.encajarCartel }));
vi.mock("../carteles/cargar", () => ({ cargarParaCartel: m.cargarParaCartel }));
vi.mock("../carteles/dibujar", () => ({ dibujarDestacado: vi.fn(), dibujarPortadaSemana: vi.fn(async () => ({ imagen: Buffer.from("portada") })) }));
vi.mock("@/app/admin/instagram/datos", () => ({ cargarParaHoja: vi.fn() }));
vi.mock("../instagram/token", () => ({ tokenPorPeticion: () => async () => null }));

const { herramientasReales } = await import("./herramientas");
const { correrUnTrabajo } = await import("./trabajar");

const NADIE = "00000000-0000-0000-0000-000000000000";
const EVENTO = "e0000000-0000-4000-8000-000000000518";
const CASILLA = "d0000000-0000-4000-8000-000000000518";
const T0 = new Date("2026-12-01T15:00:00.000Z");

const hoja = (o: Partial<ParaHoja> = {}): ParaHoja =>
  ({
    id: EVENTO,
    slug: "lectura-en-voz-alta",
    titulo: "Lectura en voz alta",
    evento: { titulo: "Lectura en voz alta", inicio: "2026-12-02T02:00:00Z", fin: null, zona: "America/Mexico_City", clase: "puntual", precio: null, lugar: { nombre: "Café Cortázar", usuario: null }, ciudad: "San Luis Potosí", artistas: [] },
    etiquetas: [],
    texto: "",
    ubicacion: null,
    ciudad: { slug: "san-luis-potosi", nombre: "San Luis Potosí" },
    imagen: null,
    sePuede: true,
    publicado: null,
    zona: "America/Mexico_City",
    carrusel: [],
    datos: { inicio: "2026-12-02T02:00:00Z", termina: "2026-12-02T04:00:00Z", zona: "America/Mexico_City", clase: "puntual", sesiones: [] },
    ...o,
  }) as ParaHoja;

beforeEach(() => {
  vi.clearAllMocks();
  m.bajarCartel.mockImplementation(async (url: string | null) => (url === CARTEL_PROPIO ? { bytes: Buffer.from("cartel"), ancho: 800, alto: 1000 } : null));
  m.armarImagen.mockImplementation(async (o: { cartel: Buffer | null; formato: string; diseno: number }) => Buffer.from(`${o.cartel ? "encajado" : "app"}-${o.formato}-${o.diseno}`));
  m.encajarCartel.mockImplementation(async () => Buffer.from("encajado-4x5"));
  m.cargarParaCartel.mockImplementation(async (_db: unknown, id: string, como?: { perfilId: string }) => datosDe(id, como?.perfilId ?? null));
});

describe("OL-518: el cartel de la app para un evento sin cartel", () => {
  const db = baseFalsa({}).db;

  it("sin cartel y sin quien lo pidiera: carga lo del evento a nombre de nadie y dibuja el diseño 0 de Crear cartel, en 4:5 y en 9:16", async () => {
    const h = herramientasReales();
    for (const formato of ["4x5", "9x16"] as const) {
      const [d] = await h.dibujar(db, hoja(), { formato, recorte: false, diseno: 0, perfilId: null, items: [] });
      expect(d.bytes.toString()).toBe(`app-${formato}-0`);
    }
    expect(m.cargarParaCartel).toHaveBeenCalledTimes(2);
    expect(m.cargarParaCartel.mock.calls.every((c) => c[1] === EVENTO && c[2]?.perfilId === NADIE)).toBe(true);
    expect(m.armarImagen.mock.calls.map((c) => [c[0].cartel, c[0].formato, c[0].diseno])).toEqual([[null, "4x5", 0], [null, "9x16", 0]]);
  });

  it("con quien lo pidió, a su nombre; un cartel que la app no puede bajar cuenta como sin cartel; con cartel no carga nada", async () => {
    const h = herramientasReales();
    await h.dibujar(db, hoja({ imagen: "https://otra.test/c.jpg" }), { formato: "4x5", recorte: false, diseno: 1, perfilId: "a0000000-0000-4000-8000-000000000001", items: [] });
    expect(m.cargarParaCartel).toHaveBeenCalledWith(expect.anything(), EVENTO, { perfilId: "a0000000-0000-4000-8000-000000000001" });
    expect(m.armarImagen).toHaveBeenLastCalledWith(expect.objectContaining({ cartel: null, diseno: 1 }));
    m.cargarParaCartel.mockClear();
    const [d] = await h.dibujar(db, hoja({ imagen: CARTEL_PROPIO }), { formato: "4x5", recorte: false, diseno: 0, perfilId: null, items: [] });
    expect(d.bytes.toString()).toBe("encajado-4x5-0");
    expect(m.cargarParaCartel).not.toHaveBeenCalled();
  });

  it("«Esta semana»: un evento sin cartel aporta el cartel de la app (no se salta); el que tiene cartel, el suyo encajado", async () => {
    const s: SemanaParaPublicar = {
      ciudad: "San Luis Potosí",
      ciudadSlug: "san-luis-potosi",
      titulo: "Del viernes 4 al domingo 6 de diciembre",
      desde: "2026-12-04",
      ubicacion: null,
      eventos: [
        { id: "con", slug: "con", titulo: "Con cartel", inicio: "2026-12-05T02:00:00Z", zona: "America/Mexico_City", imagen: CARTEL_PROPIO, lugar: "Foro", lugarRedes: [{ url: "https://www.instagram.com/forolavaca" }] },
        { id: "sin", slug: "sin", titulo: "Sin cartel", inicio: "2026-12-06T02:00:00Z", zona: "America/Mexico_City", imagen: null, lugar: "Café", lugarRedes: [{ url: "https://www.instagram.com/cafecortazar" }] },
      ],
    };
    const hechas = await herramientasReales().imagenesSemana(db, s, T0);
    expect(hechas.map((x) => [x.bytes.toString(), x.etiquetas])).toEqual([["portada", []], ["encajado-4x5", ["forolavaca"]], ["app-4x5-0", ["cafecortazar"]]]);
    expect(m.cargarParaCartel).toHaveBeenCalledWith(expect.anything(), "sin", { perfilId: NADIE });
  });

  it("un día de evento de la semana sin cartel y sin `pedido_por`: lo dibuja con el cartel de la app, lo publica, lo anota y cierra su día", async () => {
    const base = baseFalsa({
      redes_trabajos: [
        { id: "tw", evento_id: EVENTO, red: "instagram", formato: "4x5", pedido: { facebook: false, casilla: CASILLA, tipo: "evento" }, estado: "en_cola", avance: {}, resultado: null, intentos: 0, fallos: 0, error: null, turno: 0, ocupada_hasta: null, siguiente_en: T0.toISOString(), avisado_en: null, pedido_por: null, creado_en: T0.toISOString() },
      ] as Fila[],
      instagram_publicaciones: [],
      facebook_publicaciones: [],
      eventos: [{ id: EVENTO, titulo: "Lectura en voz alta" }],
      instagram_semana: [{ id: CASILLA, trabajo_id: "tw", estado: "programado" }],
    });
    const subidas: string[] = [];
    const publicar = vi.fn(async () => ({ ok: true as const, mediaId: "17900000000000518", permalink: "https://www.instagram.com/p/S518/", sinEtiquetas: false }));
    const avisar = vi.fn(async () => {});
    const h = {
      ...herramientasReales(),
      cargar: vi.fn(async () => hoja()),
      subir: vi.fn(async (_db: unknown, carpeta: string, bytes: Buffer) => (subidas.push(`${carpeta}:${bytes.toString()}`), `https://x.test/storage/${carpeta}/instagram-518.jpg`)),
      cupo: vi.fn(async () => ({ usadas: 1, tope: 100 })),
      publicar,
      avisar,
    };
    const r = await correrUnTrabajo({ db: base.db, ahora: () => T0, hasta: T0.getTime() + 290_000, h });
    expect(r).toMatchObject({ corrida: "tw", estado: "terminada" });
    expect(subidas).toEqual(["redes:app-4x5-0"]);
    expect(m.cargarParaCartel).toHaveBeenCalledWith(expect.anything(), EVENTO, { perfilId: NADIE });
    expect(publicar).toHaveBeenCalledWith(expect.objectContaining({ imagen: "https://x.test/storage/redes/instagram-518.jpg", historia: false, texto: expect.stringContaining("Lectura en voz alta") }));
    expect(base.tablas.instagram_publicaciones).toEqual([expect.objectContaining({ evento_id: EVENTO, estado: "publicada", formato: "4x5", publicado_por: null, imagen: "https://x.test/storage/redes/instagram-518.jpg" })]);
    expect(base.tablas.redes_trabajos[0]).toMatchObject({ estado: "publicado", error: null });
    expect(base.tablas.instagram_semana[0].estado).toBe("publicado");
    // Nadie lo pidió: el aviso no tiene a quién llegar (la herramienta lo recibe sin usuario y no manda nada).
    expect(avisar).toHaveBeenCalledWith(expect.anything(), null, expect.anything());
  });
});
