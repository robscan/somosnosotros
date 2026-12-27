import { beforeEach, describe, expect, it, vi } from "vitest";
import { responderEvento } from "./acciones";

const USUARIO = "00000000-0000-4000-8000-0000000000f5";
const EVENTO_ID = "00000000-0000-4000-8000-0000000000f6";

const m = vi.hoisted(() => ({ sesion: vi.fn(), invalidar: vi.fn(), despues: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: m.invalidar, unstable_cache: (f: unknown) => f }));
vi.mock("next/server", () => ({ after: m.despues }));
vi.mock("@/lib/supabase/sesion", () => ({ sesionOEntrar: m.sesion }));

type Paso = { tabla: string; que: "upsert" | "delete"; valores?: unknown; opciones?: unknown; filtros: [string, unknown][] };

/** Un doble de la base que anota cada escritura con sus filtros. `falla`: la tabla cuya escritura devuelve error. */
function base(falla: string | null = null) {
  const pasos: Paso[] = [];
  const from = (tabla: string) => {
    if (tabla !== "respuestas_evento" && tabla !== "asistencias") throw new Error(`tabla inesperada: ${tabla}`);
    const fin = { error: tabla === falla ? { message: "no" } : null };
    return {
      upsert: (valores: unknown, opciones?: unknown) => {
        pasos.push({ tabla, que: "upsert", valores, opciones, filtros: [] });
        return Promise.resolve(fin);
      },
      delete: () => {
        const paso: Paso = { tabla, que: "delete", filtros: [] };
        pasos.push(paso);
        const q = { eq: (col: string, v: unknown) => (paso.filtros.push([col, v]), q), then: (ok: (r: typeof fin) => unknown) => Promise.resolve(fin).then(ok) };
        return q;
      },
    };
  };
  return { supabase: { from }, pasos };
}

let b = base();
beforeEach(() => {
  vi.clearAllMocks();
  b = base();
  m.sesion.mockImplementation(async () => ({ supabase: b.supabase, user: { id: USUARIO } }));
});

/**
 * responderEvento (OL-543): «Ya fui» y «No me interesa» se guardan en su tabla propia, de quien tiene la sesión; al contestar se va su
 * «Me interesa» (Y1: «sale de “Tus planes”») y su «Voy» se queda; «Deshacer» lo repone sin pisar lo que haya decidido entre tanto.
 */
describe("responderEvento", () => {
  it.each(["fui", "no_me_interesa"] as const)("«%s»: lo guarda a nombre de la sesión y quita solo su «Me interesa»", async (respuesta) => {
    expect(await responderEvento(EVENTO_ID, respuesta)).toBe(true);
    expect(b.pasos).toEqual([
      { tabla: "respuestas_evento", que: "upsert", valores: { usuario_id: USUARIO, evento_id: EVENTO_ID, respuesta }, opciones: undefined, filtros: [] },
      { tabla: "asistencias", que: "delete", filtros: [["usuario_id", USUARIO], ["evento_id", EVENTO_ID], ["estado", "me_interesa"]] },
    ]);
  });
  it("quitar lo contestado (null): borra solo la respuesta de esa persona a ese evento, y no toca sus asistencias", async () => {
    expect(await responderEvento(EVENTO_ID, null)).toBe(true);
    expect(b.pasos).toEqual([{ tabla: "respuestas_evento", que: "delete", filtros: [["usuario_id", USUARIO], ["evento_id", EVENTO_ID]] }]);
  });
  it("deshacer con `reponerInteres`: repone «Me interesa» sin pisar un «Voy» puesto entre tanto", async () => {
    expect(await responderEvento(EVENTO_ID, null, { reponerInteres: true })).toBe(true);
    expect(b.pasos[1]).toEqual({ tabla: "asistencias", que: "upsert", valores: { usuario_id: USUARIO, evento_id: EVENTO_ID, estado: "me_interesa" }, opciones: { onConflict: "usuario_id,evento_id", ignoreDuplicates: true }, filtros: [] });
  });
  it("si la respuesta no se pudo guardar: dice que no, no toca asistencias y no revalida nada", async () => {
    b = base("respuestas_evento");
    expect(await responderEvento(EVENTO_ID, "fui")).toBe(false);
    expect(await responderEvento(EVENTO_ID, null, { reponerInteres: true })).toBe(false);
    expect(b.pasos.map((p) => p.tabla)).toEqual(["respuestas_evento", "respuestas_evento"]);
    expect(m.invalidar).not.toHaveBeenCalled();
    expect(m.despues).not.toHaveBeenCalled();
  });
  it("lo de asistencias es de mejor esfuerzo: si falla, la respuesta ya quedó", async () => {
    b = base("asistencias");
    expect(await responderEvento(EVENTO_ID, "fui")).toBe(true);
  });
  it("lo que no es una respuesta ni un id no llega a la base ni pide sesión", async () => {
    expect(await responderEvento(EVENTO_ID, "voy" as never)).toBe(false);
    expect(await responderEvento("", "fui")).toBe(false);
    expect(await responderEvento(42 as never, "fui")).toBe(false);
    expect(m.sesion).not.toHaveBeenCalled();
    expect(b.pasos).toEqual([]);
  });
  it("por defecto (ficha) revalida de inmediato la ficha, Inicio, el perfil y la página de la persona", async () => {
    await responderEvento(EVENTO_ID, "fui");
    expect(m.despues).not.toHaveBeenCalled();
    expect(m.invalidar.mock.calls.map((c) => c[0])).toEqual([`/eventos/${EVENTO_ID}`, "/", "/perfil", `/personas/${USUARIO}`]);
  });
  it("diferir:true (Inicio): no revalida de inmediato, lo deja para después de responder", async () => {
    await responderEvento(EVENTO_ID, "no_me_interesa", { diferir: true });
    expect(m.invalidar).not.toHaveBeenCalled();
    expect(m.despues).toHaveBeenCalledTimes(1);
    (m.despues.mock.calls[0][0] as () => void)();
    expect(m.invalidar).toHaveBeenCalledTimes(4);
  });
});
