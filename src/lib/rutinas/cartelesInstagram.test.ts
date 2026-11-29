import type Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { errorTope, HOJAS, leerTope, lineaBusqueda, lineaInstagram, TOPE_SOLO_GRATIS, type CorridaPanel } from "../ciudadesAdmin";
import { baseFalsa, type Fila } from "./baseFalsa";
import { FUENTE_INSTAGRAM } from "./carteles";
import type { ClienteApi } from "./claude";
import type { Lectura, Publicacion } from "./descubrir";
import { correrUnPaso, type Dependencias } from "./motor";

/**
 * «Buscar carteles» lee el Instagram del lugar (OL-519) con `leerCuenta` falso (sin la Graph API), una base en memoria y una red falsa: una
 * lectura por lugar, la publicación que casa se propone gratis con la fuente «Instagram del lugar», la cuenta que no devuelve nada se cuenta, y
 * una corrida de solo lo gratis termina sin llamar al modelo.
 */

const lecturas = vi.hoisted(() => ({ porUsuario: {} as Record<string, Lectura>, pedidas: [] as string[] }));
vi.mock("./descubrir", async (original) => {
  const real = await original<typeof import("./descubrir")>();
  return {
    ...real,
    leerCuenta: vi.fn(async (usuario: string) => {
      lecturas.pedidas.push(usuario);
      return lecturas.porUsuario[usuario] ?? { perfil: null, limite: false };
    }),
  };
});

const AHORA = new Date("2026-11-28T18:00:00Z");
const SLP = { slug: "san-luis-potosi", nombre: "San Luis Potosí", lat: 22.1497, lng: -100.9764, zoom: 13, zona: "America/Mexico_City", alias: [], estado: "abierta", parametros: {} };
const CDN = "https://scontent-qro1-1.cdninstagram.com/v/t51.2885-15";
const POST = (id: string) => `https://www.instagram.com/p/${id}/`;

const corrida = (c: Partial<Fila> = {}): Fila => ({
  id: "c",
  tipo: "carteles",
  ciudad: "san-luis-potosi",
  parametros: { fuentes: ["evento", "instagram", "sitio", "web"] },
  tope_usd: 2,
  gasto_usd: 0,
  estado: "pendiente",
  resumen: {},
  creado_en: "2026-11-28T17:59:00Z",
  inicio: null,
  fin: null,
  ...c,
});
const evento = (id: string, lugar: string, titulo: string, inicio: string): Fila => ({
  id,
  lugar_id: lugar,
  titulo,
  inicio,
  termina: inicio,
  enlace: null,
  sitio_texto: null,
  imagen: null,
  ciudad: "San Luis Potosí",
  visible: true,
  borrador: false,
  cancelado: false,
});
const pub = (id: string, tipo: string, texto: string, dias: number): Publicacion => ({
  id,
  tipo,
  imagen: `${CDN}/${id}.jpg?oe=6750`,
  texto,
  enlace: POST(id),
  fecha: new Date(AHORA.getTime() - dias * 86_400_000).toISOString(),
});
const perfil = (usuario: string, publicaciones: Publicacion[]): Lectura => ({ perfil: { usuario, nombre: usuario, biografia: "", sitio: null, foto: null, publicaciones }, limite: false });

function mundo(c: Partial<Fila> = {}) {
  return baseFalsa({
    ciudades: [structuredClone(SLP)],
    lugares: [
      // Dos lugares solo con Instagram: uno profesional (tres publicaciones, una casa), otro que no devuelve nada.
      { id: "L1", nombre: "Teatro de la Paz", redes: [{ url: "https://www.instagram.com/teatrodelapazslp/" }] },
      { id: "L2", nombre: "Café Mudo", redes: [{ url: "https://instagram.com/cafemudo" }] },
      // Uno con sitio: su evento iría a la búsqueda pagada.
      { id: "L3", nombre: "Foro Sitio", redes: [{ url: "https://forositio.mx" }] },
    ],
    eventos: [
      // Sábado 5 de diciembre, 8 pm en San Luis.
      evento("E1", "L1", "Candlelight: Clásicos de Navidad", "2026-12-06T02:00:00Z"),
      evento("E2", "L1", "La Posadera. Canto Goldoni", "2026-12-13T02:00:00Z"),
      evento("E3", "L2", "Diciembre Sonoro: Vita Voce", "2026-12-08T02:00:00Z"),
      evento("E4", "L3", "Jazz en el Foro", "2026-12-04T02:00:00Z"),
    ],
    rutinas_corridas: [corrida(c)],
    propuestas: [],
  });
}

let cartel: Buffer;
beforeAll(async () => {
  cartel = await sharp({ create: { width: 1080, height: 1350, channels: 3, background: "#8822aa" } }).jpeg().toBuffer();
});
beforeEach(() => {
  lecturas.pedidas = [];
  lecturas.porUsuario = {
    teatrodelapazslp: perfil("teatrodelapazslp", [
      pub("vela", "IMAGE", "✨ Candlelight: Clásicos de Navidad. Sábado 5 de diciembre, 20:00 h. Boletos en taquilla.", 3),
      pub("posadera", "VIDEO", "La Posadera de Goldoni: así fue el ensayo", 2),
      pub("fachada", "IMAGE", "Te esperamos en el Teatro de la Paz", 1),
    ]),
    cafemudo: { perfil: null, limite: false },
  };
});

function dependencias(base: ReturnType<typeof mundo>, o: { cuenta?: boolean } = {}) {
  const pedidas: string[] = [];
  const pedir = vi.fn(async (url: string) => {
    pedidas.push(url);
    if (url.startsWith(`${CDN}/vela.jpg`)) return new Response(new Uint8Array(cartel), { headers: { "content-type": "image/jpeg" } });
    return new Response("no", { status: 404 });
  }) as unknown as typeof fetch;
  const create = vi.fn(async (): Promise<unknown> => {
    throw new Error("no se debe llamar al modelo");
  });
  const dep: Dependencias = {
    db: base.db,
    api: { messages: { create } } as unknown as ClienteApi,
    mapbox: null,
    pedir,
    dormir: async () => undefined,
    ahora: () => AHORA,
    plazoMs: 45_000,
    cuentaInstagram: async () => (o.cuenta === false ? null : { token: "token-de-prueba-0123456789", usuario: "17840000000000000" }),
  };
  return { dep, create, pedidas };
}
const laCorrida = (base: ReturnType<typeof mundo>) => base.tablas.rutinas_corridas[0] as Fila & { resumen: Record<string, unknown> };
async function correrTodo(dep: Dependencias, base: ReturnType<typeof mundo>) {
  for (let i = 0; i < 10 && laCorrida(base).estado !== "terminada"; i++) await correrUnPaso(dep);
  return laCorrida(base);
}

describe("el Instagram del lugar en «Buscar carteles» (OL-519)", () => {
  it("una lectura por lugar: la publicación que casa se propone gratis; el video y la fachada no; la cuenta que no devuelve nada se cuenta", async () => {
    const base = mundo({ tope_usd: 0.01, parametros: { fuentes: ["evento", "instagram", "sitio", "web"], solo_gratis: true } });
    const { dep, create, pedidas } = dependencias(base);
    await correrUnPaso(dep); // la lista
    expect(laCorrida(base).resumen.paso).toBe("Instagram de los lugares: 2 por leer");
    const C = await correrTodo(dep, base);
    expect(C.estado).toBe("terminada");
    // Solo lo gratis: el evento del lugar con sitio no llega al modelo.
    expect(create).not.toHaveBeenCalled();
    expect(C.gasto_usd).toBe(0);
    expect(lecturas.pedidas).toEqual(["teatrodelapazslp", "cafemudo"]);
    // Solo se bajó la imagen que casó.
    expect(pedidas).toEqual([expect.stringMatching(/\/vela\.jpg/)]);
    const p = base.tablas.propuestas;
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ corrida_id: "c", tipo: "cartel", fuente: FUENTE_INSTAGRAM });
    expect(p[0].datos).toEqual({
      evento_id: "E1",
      titulo: "Candlelight: Clásicos de Navidad",
      inicio: "2026-12-06T02:00:00Z",
      lugar: "Teatro de la Paz",
      imagen: `${CDN}/vela.jpg?oe=6750`,
      pagina: POST("vela"),
      url: POST("vela"),
      ciudad: "San Luis Potosí",
      leida: AHORA.toISOString(),
      gratis: true,
      instagram: "teatrodelapazslp",
      publicada: new Date(AHORA.getTime() - 3 * 86_400_000).toISOString(),
    });
    expect(C.resumen).toMatchObject({ propuestos: 1, gratis: 1, instagram_leidos: 1, instagram_sin_leer: 1, instagram_propuestos: 1, solo_gratis: true, errores: 0 });
    expect(C.resumen.tope).toBeUndefined();
    // Lo que quedó de los lugares solo con Instagram se revisa a mano: La Posadera (su video no cuenta) y Vita Voce (cuenta sin leer).
    expect(C.resumen.avisos).toEqual(["2 eventos de lugares solo con Instagram o Facebook: se revisan a mano"]);
    expect(C.resumen.solo_redes).toEqual([
      { lugar: "Teatro de la Paz", redes: ["https://www.instagram.com/teatrodelapazslp/"], eventos: 1 },
      { lugar: "Café Mudo", redes: ["https://www.instagram.com/cafemudo/"], eventos: 1 },
    ]);
    // Nunca el token en el resumen.
    expect(JSON.stringify(C.resumen)).not.toContain("token-de-prueba");
  });

  it("una segunda corrida no vuelve a proponer el cartel ya propuesto ni el rechazado (por su publicación, aunque la imagen cambie de dirección)", async () => {
    const base = mundo({ parametros: { solo_gratis: true }, tope_usd: 0.01 });
    const { dep } = dependencias(base);
    await correrTodo(dep, base);
    base.tablas.propuestas[0].estado = "rechazada";
    base.tablas.rutinas_corridas.push({ ...corrida({ id: "c2", creado_en: "2026-11-28T19:00:00Z", parametros: { solo_gratis: true }, tope_usd: 0.01 }) });
    lecturas.porUsuario.teatrodelapazslp.perfil!.publicaciones[0].imagen = `${CDN}/vela.jpg?oe=9999`;
    for (let i = 0; i < 10 && base.tablas.rutinas_corridas[1].estado !== "terminada"; i++) await correrUnPaso(dep);
    expect(base.tablas.propuestas.filter((x) => x.corrida_id === "c2")).toHaveLength(0);
  });

  it("con tope, lo que no salió gratis va a la búsqueda pagada; lo que salió de Instagram, no", async () => {
    const base = mundo();
    const { dep, create } = dependencias(base);
    create.mockImplementation(async () => ({
      id: "m",
      type: "message",
      role: "assistant",
      model: "x",
      stop_reason: "tool_use",
      usage: { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      content: [{ type: "tool_use", id: "t", name: "proponer_carteles", input: { carteles: [] } }],
    }));
    await correrTodo(dep, base);
    const pedidos = create.mock.calls.map((c) => String(((c as unknown[])[0] as Anthropic.MessageCreateParams).messages[0].content));
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toContain("id E4");
    expect(pedidos.join()).not.toContain("id E1");
  });

  it("si Meta dice que no hay cupo, para y lo dice; sin Instagram conectado, también", async () => {
    lecturas.porUsuario.teatrodelapazslp = { perfil: null, limite: true };
    const base = mundo({ parametros: { solo_gratis: true }, tope_usd: 0.01 });
    const { dep } = dependencias(base);
    const C = await correrTodo(dep, base);
    expect(lecturas.pedidas).toEqual(["teatrodelapazslp"]);
    expect(C.resumen.avisos).toContain("Instagram dijo que ya no hay cupo de lecturas: lo que faltó espera a la siguiente corrida");

    const sin = mundo({ parametros: { solo_gratis: true }, tope_usd: 0.01 });
    const d2 = dependencias(sin, { cuenta: false });
    const C2 = await correrTodo(d2.dep, sin);
    expect(C2.estado).toBe("terminada");
    expect(C2.resumen.avisos).toContain("Instagram no está conectado: no se leyeron las cuentas de los lugares");
  });

  it("la tarjeta de la corrida y Corridas dicen cuántos lugares se leyeron, cuántos carteles salieron y cuántas cuentas no se leyeron", () => {
    expect(lineaInstagram({ instagram_leidos: 6, instagram_sin_leer: 1, instagram_propuestos: 2 })).toBe("Instagram: 6 leídos, 2 carteles, 1 sin leer");
    expect(lineaInstagram({ instagram_leidos: 1, instagram_sin_leer: 0, instagram_propuestos: 1 })).toBe("Instagram: 1 leído, 1 cartel");
    expect(lineaInstagram({})).toBeNull();
    const c: CorridaPanel = {
      id: "c",
      tipo: "carteles",
      ciudad: "san-luis-potosi",
      parametros: { solo_gratis: true },
      tope_usd: 0.01,
      gasto_usd: 0,
      estado: "terminada",
      resumen: { instagram_leidos: 13, instagram_sin_leer: 2, instagram_propuestos: 4 },
      creado_en: "2026-11-28T17:00:00Z",
      inicio: "2026-11-28T17:00:00Z",
      fin: "2026-11-28T17:05:00Z",
      propuestas: 4,
      aceptadas: 0,
      rechazadas: 0,
      por_revisar: 4,
    };
    expect(lineaBusqueda(c, [c], AHORA)?.texto).toContain("Instagram: 13 leídos, 4 carteles, 2 sin leer");
    expect(lineaBusqueda(c, [c], AHORA)?.pildora.texto).toBe("Terminada");
    expect(lineaBusqueda({ ...c, estado: "pendiente" }, [], AHORA)?.texto).toContain("solo lo gratis");
  });

  it("la hoja de «Buscar carteles» admite tope 0 (solo lo gratis); las demás, no", () => {
    expect(HOJAS.carteles.soloGratis).toBe(true);
    expect(HOJAS.lugares.soloGratis).toBeUndefined();
    expect(leerTope("0,00", true)).toBe(0);
    expect(leerTope("0", true)).toBe(0);
    expect(leerTope("0,00")).toBeNull();
    expect(errorTope("0,00", true)).toBeNull();
    expect(errorTope("51", true)).toBe("Un tope de 0 a 50 USD, como 2,00 (0,00 es solo lo gratis).");
    expect(errorTope("0,00")).toBe("Un tope de más de 0 y hasta 50 USD, como 3,00.");
    expect(TOPE_SOLO_GRATIS).toBeLessThan(0.35);
  });
});
