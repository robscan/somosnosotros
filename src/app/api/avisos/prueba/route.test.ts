import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const m = vi.hoisted(() => ({ enviar: vi.fn(), marcar: vi.fn(), diagnostico: vi.fn(), filas: vi.fn(), eq: vi.fn(), evento: vi.fn(), perfil: vi.fn(), guardar: vi.fn(), finde: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/finDeSemanaServidor", () => ({ cargarFinde: m.finde }));
vi.mock("@/lib/push", async (original) => ({
  huellaToken: (await original<typeof import("@/lib/push")>()).huellaToken,
  enviarPushApns: m.enviar, marcarDireccionMuerta: m.marcar, diagnosticoLlaveApns: m.diagnostico,
}));
vi.mock("@/lib/supabase/admin", () => ({ clienteAdmin: () => ({ rpc: m.rpc, from: (tabla: string) => ({ upsert: m.guardar, select: () => ({
  eq: (col: string, val: string) => { m.eq(col, val); return tabla === "eventos" ? { maybeSingle: m.evento } : tabla === "perfiles" ? { maybeSingle: m.perfil } : tabla === "avisos_preferencias" ? { maybeSingle: async () => ({ data: { ciudad: "San Luis Potosí" }, error: null }) } : { order: () => ({ limit: m.filas }) }; } }) }) }) }));

const PERSONA = "0b6f2a54-8c1e-4c55-9d5e-1f0a7b3c2d41";
const VIVO = "a".repeat(64), MUERTO = "b".repeat(64);
const pedir = (cuerpo: unknown, secreto = "prueba") => POST(new Request("https://example.invalid/api/avisos/prueba", {
  method: "POST", headers: { authorization: `Bearer ${secreto}`, "content-type": "application/json" }, body: JSON.stringify(cuerpo) }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "prueba");
  m.perfil.mockResolvedValue({ data: { rol: "admin" }, error: null });
  m.diagnostico.mockReturnValue({ keyId: "ok", llave: "pem_escapada", legible: true, jwt: "ok" });
  m.filas.mockResolvedValue({ data: [
    { token: VIVO, entorno: "produccion", muerta_en: null, actualizado_en: "2026-10-29T10:00:00Z" },
    { token: MUERTO, entorno: "produccion", muerta_en: null, actualizado_en: "2026-09-26T10:00:00Z" },
  ], error: null });
  m.enviar.mockImplementation(async (s: { token: string }) => s.token === VIVO
    ? { estado: "enviada", codigo: "aceptado" } : { estado: "fallida", codigo: "apns_410_unregistered" });
  m.marcar.mockImplementation(async (_s: unknown, r: { codigo: string }) => r.codigo.startsWith("apns_410"));
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("prueba de humo de los avisos a la app (OL-476)", () => {
  it("sin el secreto, nada", async () => {
    expect((await pedir({ usuario_id: PERSONA }, "otro")).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await pedir({ usuario_id: PERSONA }, "")).status).toBe(401);
    expect(m.enviar).not.toHaveBeenCalled();
  });
  it("pide un id de persona válido", async () => {
    expect((await pedir({})).status).toBe(400);
    expect((await pedir({ usuario_id: "no-es-uuid" })).status).toBe(400);
    expect(m.enviar).not.toHaveBeenCalled();
  });
  it("OL-484: solo a cuentas de la administración; a cualquier otra persona, 403 sin llamar a Apple", async () => {
    for (const data of [{ rol: "usuario" }, { rol: null }, null]) {
      m.perfil.mockResolvedValueOnce({ data, error: null });
      const res = await pedir({ usuario_id: PERSONA });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ ok: false, error: "solo_administracion" });
    }
    expect(m.eq).toHaveBeenCalledWith("id", PERSONA);
    expect(m.filas).not.toHaveBeenCalled();
    expect(m.enviar).not.toHaveBeenCalled();
    m.perfil.mockResolvedValueOnce({ data: null, error: { code: "57014" } });
    expect((await pedir({ usuario_id: PERSONA })).status).toBe(503);
    expect(m.enviar).not.toHaveBeenCalled();
  });
  it("manda UN aviso «Prueba de avisos · <hora>» a cada teléfono y devuelve el código por teléfono, sin tokens", async () => {
    const res = await pedir({ usuario_id: PERSONA });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(m.eq).toHaveBeenCalledWith("usuario_id", PERSONA);
    expect(m.enviar).toHaveBeenCalledTimes(2);
    const aviso = JSON.parse(m.enviar.mock.calls[0][1] as string);
    expect(aviso.titulo).toMatch(/^Prueba de avisos · \d{2}:\d{2}$/);
    expect(json.apns).toEqual({ keyId: "ok", llave: "pem_escapada", legible: true, jwt: "ok" });
    expect(json.dispositivos).toEqual([
      expect.objectContaining({ entorno: "produccion", estado: "enviada", codigo: "aceptado", marcada_muerta: false, huella: expect.stringMatching(/^[0-9a-f]{8}$/) }),
      expect.objectContaining({ estado: "fallida", codigo: "apns_410_unregistered", marcada_muerta: true }),
    ]);
    const texto = JSON.stringify(json);
    expect(texto).not.toContain(VIVO);
    expect(texto).not.toContain(MUERTO);
  });
  it("con la llave ilegible lo dice en apns y en el código de cada teléfono", async () => {
    m.diagnostico.mockReturnValue({ keyId: "ok", llave: "otra", legible: false, jwt: "apns_llave" });
    m.enviar.mockResolvedValue({ estado: "fallida", codigo: "apns_llave" });
    const json = await (await pedir({ usuario_id: PERSONA })).json();
    expect(json.apns.jwt).toBe("apns_llave");
    expect(json.dispositivos.map((d: { codigo: string }) => d.codigo)).toEqual(["apns_llave", "apns_llave"]);
  });
  it("OL-480: con evento_id manda el aviso de ese evento con la forma nueva (subtítulo, hilo, ?desde=aviso) y lo devuelve", async () => {
    const EVENTO = "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
    const inicio = new Date(Date.now() + 3 * 86400000).toISOString();
    m.evento.mockResolvedValue({ data: { id: EVENTO, slug: "noche-de-danzon", titulo: "Noche de danzón", inicio, fin: null, zona: "America/Mexico_City",
      sitio_texto: null, sitio_reservado: false, descripcion: "Baile de salón con orquesta", visible: true,
      lugar: { nombre: "Teatro de la Paz", direccion: "Villerías 2", visible: true, privado: false } }, error: null });
    const json = await (await pedir({ usuario_id: PERSONA, evento_id: EVENTO })).json();
    expect(m.eq).toHaveBeenCalledWith("id", EVENTO);
    const aviso = JSON.parse(m.enviar.mock.calls[0][1] as string);
    expect(aviso).toEqual(json.aviso);
    expect(aviso).toMatchObject({ titulo: "Noche de danzón", subtitulo: "Nuevo en Teatro de la Paz", hilo: `evento-${EVENTO}`,
      url: "https://somosnosotros.org/eventos/noche-de-danzon?desde=aviso&tipo=nuevo" });
    expect(aviso.cuerpo).toMatch(/ · Baile de salón con orquesta$/);
  });
  it("OL-480: un evento oculto, pasado o con lugar privado no se manda", async () => {
    const EVENTO = "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
    m.evento.mockResolvedValue({ data: { id: EVENTO, titulo: "x", inicio: new Date(Date.now() + 86400000).toISOString(), fin: null, zona: "America/Mexico_City",
      sitio_texto: null, sitio_reservado: false, descripcion: null, visible: true, lugar: { nombre: "Casa", direccion: null, visible: true, privado: true } }, error: null });
    expect((await pedir({ usuario_id: PERSONA, evento_id: EVENTO })).status).toBe(404);
    expect((await pedir({ usuario_id: PERSONA, evento_id: "no-es-uuid" })).status).toBe(400);
    expect(m.enviar).not.toHaveBeenCalled();
  });
  describe("OL-547: con fin_de_semana manda «Tu fin de semana» con tres planes de verdad y los guarda", () => {
    const enDias = (n: number) => new Date(Date.now() + n * 86400000).toISOString();
    beforeEach(() => {
      m.rpc.mockImplementation((nombre: string) => nombre === "avisos_omision" ? { maybeSingle: async () => ({ data: { ciudad: "San Luis Potosí" }, error: null }) }
        : Promise.resolve({ data: nombre === "avisos_zona_ciudad" ? "America/Mexico_City" : { motivos: {}, fuera: [] }, error: null }));
      m.guardar.mockResolvedValue({ error: null });
    });
    // Tres eventos que terminan mucho después de hoy, en los tres días de la semana que se pida.
    const conTres = async (_a: unknown, _c: string, _z: string, semana: string) => {
      const eventos = [0, 1, 2].map((i) => ({ id: `e${i}`, titulo: `Plan ${i}`, inicio: `${new Date(Date.parse(`${semana}T12:00:00Z`) + i * 86400000).toISOString().slice(0, 10)}T18:00:00Z`, fin: null, zona: "America/Mexico_City", creado_en: enDias(-30) }));
      return { eventos, semana: { desde: semana, hasta: eventos[2].inicio.slice(0, 10) }, destacados: new Set(["e0", "e1", "e2"]) };
    };
    it("a la app, con su forma, sin cola", async () => {
      m.finde.mockImplementation(conTres);
      const json = await (await pedir({ usuario_id: PERSONA, fin_de_semana: true })).json();
      expect(json.aviso).toMatchObject({ titulo: "Tu fin de semana", subtitulo: "Vie · Plan 0", cuerpo: "Sáb · Plan 1\nDom · Plan 2",
        url: "https://somosnosotros.org/?ciudad=san-luis-potosi&ver=tu-fin-de-semana&desde=aviso&tipo=fin_de_semana" });
      expect(m.enviar).toHaveBeenCalledTimes(2);
      expect(m.guardar.mock.calls[0][0]).toMatchObject({ usuario_id: PERSONA, ciudad: "San Luis Potosí", planes: [{ evento_id: "e0" }, { evento_id: "e1" }, { evento_id: "e2" }] });
      expect(m.rpc.mock.calls.map((c) => c[0])).not.toContain("avisos_finde_crear");
    });
    it("lo que ya le llegó otra semana tampoco sale en la prueba, y pregunta por la semana que calcula", async () => {
      m.finde.mockImplementation(conTres);
      m.rpc.mockImplementation((nombre: string) => nombre === "avisos_omision" ? { maybeSingle: async () => ({ data: { ciudad: "San Luis Potosí" }, error: null }) }
        : Promise.resolve({ data: nombre === "avisos_zona_ciudad" ? "America/Mexico_City" : { motivos: {}, fuera: ["e1"] }, error: null }));
      expect((await pedir({ usuario_id: PERSONA, fin_de_semana: true })).status).toBe(404);
      const semanas = m.rpc.mock.calls.filter((c) => c[0] === "avisos_finde_persona").map((c) => c[1].p_semana);
      expect(semanas).toEqual(m.finde.mock.calls.map((c) => c[3]));
      expect(new Set(semanas).size).toBe(2);
      expect(m.guardar).not.toHaveBeenCalled();
    });
    it("si este fin de semana no junta tres, mira el que sigue; si tampoco, lo dice y no manda nada", async () => {
      m.finde.mockResolvedValue({ eventos: [], semana: { desde: "2026-10-09", hasta: "2026-10-11" }, destacados: new Set() });
      const res = await pedir({ usuario_id: PERSONA, fin_de_semana: true });
      expect([res.status, (await res.json()).error]).toEqual([404, "sin_tres_planes"]);
      expect(m.finde).toHaveBeenCalledTimes(2);
      expect(m.enviar).not.toHaveBeenCalled();
      expect(m.guardar).not.toHaveBeenCalled();
    });
    it("solo a la administración, como las demás", async () => {
      m.perfil.mockResolvedValueOnce({ data: { rol: "usuario" }, error: null });
      expect((await pedir({ usuario_id: PERSONA, fin_de_semana: true })).status).toBe(403);
      expect(m.finde).not.toHaveBeenCalled();
    });
  });
});
