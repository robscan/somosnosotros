import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Agenda } from "./cargarAgenda";
import { eventoPaso, localAIso } from "./fechas";
import { cargarFindeDeInicio } from "./finDeSemanaServidor";

let admin: SupabaseClient | null = null;
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f }));
vi.mock("./supabase/admin", () => ({ clienteAdmin: () => admin }));
vi.mock("./supabase/servidor", () => ({ clienteServidor: vi.fn() }));

const ZONA = "America/Mexico_City";
const a = (dia: string, hora: string) => localAIso(`${dia}T${hora}`, ZONA)!;
// Los tres se eligen el jueves 8 de octubre de 2026 a las 7 pm; casi todo se mira el sábado por la mañana.
const VIE = "2026-10-09", SAB = "2026-10-10", DOM = "2026-10-11";
const JUEVES = new Date(a("2026-10-08", "19:05"));
const SABADO = new Date(a(SAB, "10:00"));
const ANTES = a("2026-10-01", "10:00"), DESPUES = a(VIE, "09:00");

type Fila = Record<string, unknown>;
const evento = (id: string, dia: string, cambios: Fila = {}): Fila => ({
  id, slug: id, titulo: id, inicio: a(dia, "20:00"), fin: a(dia, "22:00"), termina: a(dia, "22:00"), zona: ZONA, imagen: null, precio: null, lugar_id: "foro", lugar: null, sede: null, sesiones: [],
  sitio_texto: null, sitio_reservado: false, creado_en: ANTES, ciudad: "San Luis Potosí", visible: true, cancelado: false, ...cambios,
});
const EVENTOS = [evento("vie", VIE), evento("sab", SAB), evento("dom", DOM), evento("otro", DOM, { inicio: a(DOM, "12:00"), lugar_id: "cineteca" }), evento("comun", SAB, { lugar_id: "teatro" })];
const destacado = (evento_id: string, cambios: Fila = {}): Fila => ({ evento_id, quitado: false, creado_en: ANTES, ...cambios });
const DESTACADOS = ["vie", "sab", "dom"].map((id) => destacado(id));

let tablas: Record<string, Fila[]>;
let caidas: string[];
/** Una base de mentira que sí filtra: lo que se prueba aquí son fechas y dueños. */
function cliente(): SupabaseClient {
  const from = (tabla: string) => {
    let filas = tablas[tabla] ?? [];
    let contar = false;
    const deja = (vale: (f: Fila) => boolean) => ((filas = filas.filter(vale)), q);
    const q = {
      select: (_: string, o?: { head?: boolean }) => ((contar = !!o?.head), q),
      eq: (c: string, v: unknown) => deja((f) => f[c] === v),
      in: (c: string, v: unknown[]) => deja((f) => v.includes(f[c])),
      is: (c: string, v: unknown) => deja((f) => (f[c] ?? null) === v),
      gte: (c: string, v: string) => deja((f) => String(f[c]) >= v),
      lte: (c: string, v: string) => deja((f) => String(f[c]) <= v),
      lt: (c: string, v: string) => deja((f) => String(f[c]) < v),
      order: (c: string, o?: { ascending: boolean }) => ((filas = filas.toSorted((x, y) => String(x[c]).localeCompare(String(y[c])) * (o?.ascending === false ? -1 : 1))), q),
      limit: (n: number) => ((filas = filas.slice(0, n)), q),
      then: (ok: (r: unknown) => unknown) => Promise.resolve(caidas.includes(tabla) ? { data: null, count: null, error: { message: "privado@correo.test" } } : { data: contar ? null : filas, count: contar ? filas.length : null, error: null }).then(ok),
    };
    return q;
  };
  return { from, rpc: async () => ({ data: [], error: null }) } as unknown as SupabaseClient;
}

const ANA = { id: "ana", conAvisos: false };
type Pedido = Parameters<typeof cargarFindeDeInicio>[0];
/** Lo que Inicio pide; la agenda, lo que hoy se ve de esos eventos (la base ya quitó lo que terminó). */
function pedir(cambios: Partial<Pedido> = {}) {
  const ahora = cambios.ahora ?? SABADO;
  const visibles = tablas.eventos.filter((e) => e.visible && !eventoPaso(e.inicio as string, e.fin as string | null, ahora, ZONA));
  return cargarFindeDeInicio({ supabase: cliente(), persona: null, ciudad: { nombre: "San Luis Potosí", zona: ZONA }, agenda: Promise.resolve({ eventos: visibles } as unknown as Agenda), semana: VIE, deAviso: false, hoy: ahora === JUEVES ? "2026-10-08" : SAB, ahora, ...cambios });
}
const ids = (planes?: readonly { evento_id: string }[]) => planes?.map((p) => p.evento_id) ?? null;

beforeEach(() => {
  tablas = { eventos: EVENTOS, destacados: DESTACADOS };
  caidas = [];
  admin = cliente();
});
afterEach(() => vi.restoreAllMocks());

describe("los tres de Inicio son los del jueves a las 7 pm (OL-548)", () => {
  it("sin cuenta: los de la ciudad, los mismos el jueves que el sábado, y nada que preguntar", async () => {
    const jueves = await pedir({ ahora: JUEVES });
    expect(jueves).toEqual({ semana: VIE, tres: [{ evento_id: "vie", dia: VIE, motivo: null }, { evento_id: "sab", dia: SAB, motivo: null }, { evento_id: "dom", dia: DOM, motivo: null }], suplentes: [], pregunta: null });
    expect(await pedir()).toEqual(jueves);
  });
  it("lo que se publica, se destaca o suma gente después no los cambia", async () => {
    tablas.eventos = [...EVENTOS, evento("nuevo", SAB, { inicio: a(SAB, "12:00"), creado_en: DESPUES })];
    tablas.destacados = [...DESTACADOS, destacado("nuevo"), destacado("comun", { creado_en: DESPUES })];
    tablas.asistencias = [{ evento_id: "otro", usuario_id: "beto", estado: "voy", creado_en: DESPUES, evento: { creado_por: "clara" }, persona: { rol: "usuario" } }];
    expect(await pedir()).toMatchObject({ tres: [{ evento_id: "vie" }, { evento_id: "sab" }, { evento_id: "dom" }], suplentes: [] });
  });
  it("destaca a lo que ya iba alguien, sin contar a la administración ni a quien lo publicó", async () => {
    const va = (evento_id: string, usuario_id: string, rol = "usuario", estado = "voy") => ({ evento_id, usuario_id, estado, creado_en: ANTES, evento: { creado_por: "clara" }, persona: { rol } });
    tablas.asistencias = [va("otro", "clara"), va("comun", "jefa", "admin"), va("comun", "beto", "usuario", "me_interesa")];
    expect(await pedir()).toMatchObject({ tres: [{ evento_id: "vie" }, { evento_id: "sab" }, { evento_id: "dom" }], suplentes: [] });
    tablas.asistencias.push(va("otro", "beto"));
    expect(await pedir()).toMatchObject({ tres: [{ evento_id: "vie" }, { evento_id: "sab" }, { evento_id: "otro" }], suplentes: [{ evento_id: "dom" }] });
  });
  it("lo que la administración quitó de lo destacado no entra aunque vaya gente", async () => {
    tablas.destacados = [...DESTACADOS, destacado("otro", { quitado: true })];
    tablas.asistencias = [{ evento_id: "otro", usuario_id: "beto", estado: "voy", creado_en: ANTES, evento: null, persona: null }];
    expect(ids((await pedir())?.suplentes)).toEqual([]);
  });
  it("sin tres con una razón, el Inicio de siempre", async () => {
    tablas.destacados = DESTACADOS.slice(1);
    expect(await pedir()).toBeNull();
  });
  it("lo que no se puede ver en público no sale: oculto, cancelado, de otra ciudad o en un lugar privado", async () => {
    const tapados = [["a", { visible: false }], ["b", { cancelado: true }], ["c", { ciudad: "Querétaro" }], ["d", { sede: { visible: true, privado: true } }], ["e", { sede: { visible: false, privado: false } }]] as const;
    tablas.eventos = [...EVENTOS, ...tapados.map(([id, cambio]) => evento(id, SAB, cambio))];
    tablas.destacados = [...DESTACADOS, ...tapados.map(([id]) => destacado(id))];
    expect(await pedir()).toMatchObject({ suplentes: [] });
  });
});

describe("lo de cada persona", () => {
  const sigue = (cambios: Fila): Fila => ({ usuario_id: "ana", lugar_id: null, artista_id: null, creado_en: ANTES, ...cambios });
  it("primero lo que seguía el jueves, y el artista antes que el lugar", async () => {
    tablas.eventos_artistas = [{ evento_id: "otro", orden: 2, artista: { id: "luna", nombre: "Luna Hermoso", visible: true } }, { evento_id: "otro", orden: 1, artista: { id: "sol", nombre: "Sol", visible: true } }, { evento_id: "comun", orden: 1, artista: { id: "oculta", nombre: "Oculta", visible: false } }];
    tablas.seguimientos = [sigue({ artista_id: "luna" }), sigue({ lugar_id: "cineteca" }), sigue({ artista_id: "oculta" }), sigue({ lugar_id: "teatro", creado_en: DESPUES }), sigue({ lugar_id: "teatro", usuario_id: "beto" })];
    const r = await pedir({ persona: ANA });
    expect(r?.tres).toEqual([{ evento_id: "vie", dia: VIE, motivo: null }, { evento_id: "sab", dia: SAB, motivo: null }, { evento_id: "otro", dia: DOM, motivo: "artista:Luna Hermoso" }]);
    expect(ids(r?.suplentes)).toEqual(["dom"]);
    tablas.seguimientos = [sigue({ lugar_id: "cineteca" })];
    expect((await pedir({ persona: ANA }))?.tres.at(-1)).toEqual({ evento_id: "otro", dia: DOM, motivo: "lugar" });
  });
  it("lo que ya había contestado no entra; lo que contesta después no los mueve", async () => {
    tablas.destacados = [...DESTACADOS, destacado("otro")];
    for (const tabla of ["asistencias", "respuestas_evento"]) {
      const contesto = (creado_en: string) => ({ ...tablas, asistencias: [], respuestas_evento: [], [tabla]: [{ usuario_id: "ana", evento_id: "sab", estado: "me_interesa", creado_en }] });
      tablas = contesto(ANTES);
      expect(ids((await pedir({ persona: ANA }))?.tres)).toEqual(["vie", "otro", "dom"]);
      tablas = contesto(DESPUES);
      expect(ids((await pedir({ persona: ANA }))?.tres)).toEqual(["vie", "sab", "otro"]);
    }
  });
  it("lo que hoy no puede ver deja su sitio a otro; lo que ya terminó, no", async () => {
    tablas.destacados = [...DESTACADOS, destacado("otro")];
    const sinSab = tablas.eventos.filter((e) => e.id !== "sab" && e.id !== "vie"); // «vie» ya pasó; a quien publicó «sab» lo bloqueó
    expect(ids((await pedir({ persona: ANA, agenda: Promise.resolve({ eventos: sinSab } as unknown as Agenda) }))?.tres)).toEqual(["vie", "otro", "dom"]);
  });
});

describe("a quien le llegó el aviso", () => {
  const plan = (evento_id: string, dia: string) => ({ evento_id, titulo: evento_id, inicio: a(dia, "20:00"), dia, prefijo: "Vie", motivo: "lugar", razon: "sigue" });
  const aviso = (cambios: Fila = {}): Fila => ({ usuario_id: "ana", semana: VIE, ciudad: "San Luis Potosí", planes: [plan("comun", SAB), plan("otro", DOM), plan("vie", VIE)], ...cambios });
  it("los mismos tres que decía, en su orden, y detrás los que esperan", async () => {
    tablas.avisos_fin_de_semana = [aviso()];
    const r = await pedir({ persona: ANA });
    expect(r).toMatchObject({ semana: VIE, tres: [{ evento_id: "comun", dia: SAB, motivo: "lugar" }, { evento_id: "otro" }, { evento_id: "vie" }] });
    expect(ids(r?.suplentes)).toEqual(["sab", "dom"]);
  });
  it("el de otra persona, el de otra ciudad o uno que no se entiende no cuentan", async () => {
    for (const otra of [aviso({ usuario_id: "beto" }), aviso({ ciudad: "Querétaro" }), aviso({ planes: [{ evento_id: "comun" }] })]) {
      tablas.avisos_fin_de_semana = [otra];
      expect(ids((await pedir({ persona: ANA }))?.tres)).toEqual(["vie", "sab", "dom"]);
    }
  });
  it("lo que le llegó otra semana no se repite", async () => {
    tablas.destacados = [...DESTACADOS, destacado("otro")];
    tablas.avisos_fin_de_semana = [aviso({ semana: "2026-10-02", planes: [plan("dom", DOM), plan("x", DOM), plan("y", DOM)] })];
    expect(ids((await pedir({ persona: ANA }))?.tres)).toEqual(["vie", "sab", "otro"]);
  });
  it("uno de prueba, abierto antes del jueves: los suyos, sin nadie que espere", async () => {
    tablas.avisos_fin_de_semana = [aviso()];
    const martes = { persona: ANA, semana: null, deAviso: true, hoy: "2026-10-06", ahora: new Date(a("2026-10-06", "12:00")) };
    expect(await pedir(martes)).toMatchObject({ semana: VIE, tres: [{ evento_id: "comun" }, { evento_id: "otro" }, { evento_id: "vie" }], suplentes: [] });
    expect(await pedir({ ...martes, hoy: "2026-10-12" })).toBeNull(); // el lunes ya no
  });
});

describe("la pregunta de los jueves", () => {
  const pregunta = async (persona: Pedido["persona"] = ANA) => (await pedir({ persona }))?.pregunta;
  it("a quien tiene cuenta y nunca eligió «Mi fin de semana»", async () => {
    expect(await pregunta(null)).toBeNull();
    expect(await pregunta()).toEqual({ yaRecibe: false });
    tablas.avisos_preferencias = [{ usuario_id: "ana", mi_fin_de_semana: null }];
    expect(await pregunta()).toEqual({ yaRecibe: false });
    for (const eligio of [true, false]) {
      tablas.avisos_preferencias = [{ usuario_id: "ana", mi_fin_de_semana: eligio }];
      expect(await pregunta()).toBeNull();
    }
  });
  it("ya recibe: aceptó los avisos y tiene un teléfono vivo", async () => {
    const conAvisos = { ...ANA, conAvisos: true };
    expect(await pregunta(conAvisos)).toEqual({ yaRecibe: false });
    tablas.suscripciones_push = [{ usuario_id: "ana", muerta_en: ANTES }, { usuario_id: "beto", muerta_en: null }];
    expect(await pregunta(conAvisos)).toEqual({ yaRecibe: false });
    tablas.dispositivos_apns = [{ usuario_id: "ana", muerta_en: null }];
    expect([await pregunta(conAvisos), await pregunta()]).toEqual([{ yaRecibe: true }, { yaRecibe: false }]);
  });
});

describe("si algo falla, Inicio sale igual", () => {
  it.each(["eventos", "destacados", "eventos_artistas", "seguimientos", "respuestas_evento", "avisos_preferencias"])("sin poder leer %s, sin bloque y sin contar nada de nadie", async (tabla) => {
    const traza = vi.spyOn(console, "warn").mockImplementation(() => {});
    const agenda = Promise.resolve({ eventos: EVENTOS } as unknown as Agenda);
    caidas = [tabla];
    expect(await pedir({ persona: ANA, agenda })).toBeNull();
    expect(JSON.stringify(traza.mock.calls)).not.toMatch(/privado|ana/);
  });
  it("sin la llave de servicio o sin agenda, tampoco; a quien le llegó el aviso, sus tres sí", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await pedir({ agenda: Promise.reject(new Error("sin agenda")) })).toBeNull();
    admin = null;
    expect(await pedir({ persona: ANA })).toBeNull();
    tablas.avisos_fin_de_semana = [{ usuario_id: "ana", semana: VIE, ciudad: "San Luis Potosí", planes: ["vie", "sab", "dom"].map((id) => ({ evento_id: id, titulo: id, inicio: ANTES, dia: SAB, prefijo: "Sáb", motivo: null, razon: "destacado" })) }];
    expect(await pedir({ persona: ANA })).toMatchObject({ tres: [{ evento_id: "vie" }, { evento_id: "sab" }, { evento_id: "dom" }], suplentes: [] });
  });
});
