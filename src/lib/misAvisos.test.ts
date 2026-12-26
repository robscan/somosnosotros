import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cargarMisAvisos, leerMisAvisos } from "./misAvisos";

const DATO = { mis_planes: true, lo_que_sigo: true, mi_fin_de_semana: false, ciudad: null };
const base = (respuesta: () => Promise<unknown>) => ({ rpc: vi.fn(respuesta) }) as unknown as SupabaseClient;

describe("mis avisos (OL-547)", () => {
  it("lee las palancas y la ciudad; una ciudad vacía es sin elegir", () => {
    expect(leerMisAvisos(DATO)).toEqual(DATO);
    expect(leerMisAvisos({ ...DATO, ciudad: "Guadalajara" })?.ciudad).toBe("Guadalajara");
    expect(leerMisAvisos({ ...DATO, ciudad: "" })?.ciudad).toBeNull();
  });
  it("a medias no se inventa nada", () => {
    expect(leerMisAvisos({ mis_planes: true })).toBeNull();
    expect(leerMisAvisos(null)).toBeNull();
  });
  it("si la base falla, null: Ajustes enseña solo «En el teléfono»", async () => {
    expect(await cargarMisAvisos(null)).toBeNull();
    expect(await cargarMisAvisos(base(async () => ({ data: null, error: { message: "x" } })))).toBeNull();
    expect(await cargarMisAvisos(base(async () => { throw new Error("red"); }))).toBeNull();
    expect(await cargarMisAvisos(base(async () => ({ data: DATO, error: null })))).toEqual(DATO);
  });
});
