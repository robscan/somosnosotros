import { afterEach, describe, expect, it, vi } from "vitest";
import { abrirPregunta, contestarPregunta, LLAVE_PREGUNTA, preguntaALaVista, reponerPregunta, suscribirsePregunta, tocaPreguntar } from "./preguntaJueves";

const VIE = "2026-12-11", OTRO = "2026-12-18";
/** Un `localStorage` de mentira, con lo que ya hubiera guardado. */
const almacen = (inicial?: string) => {
  const datos: Record<string, string> = inicial === undefined ? {} : { [LLAVE_PREGUNTA]: inicial };
  return { datos, getItem: (k: string) => datos[k] ?? null, setItem: (k: string, v: string) => void (datos[k] = v) };
};
const lleno = { getItem: () => null, setItem: () => { throw new Error("lleno"); } };
afterEach(() => {
  contestarPregunta("limpia", null);
  vi.unstubAllGlobals();
});

describe("la pregunta de los jueves, una sola vez (OL-548)", () => {
  it("sale ese fin de semana, cada vez que se abre Inicio, y no vuelve el siguiente", () => {
    const a = almacen();
    expect([tocaPreguntar("ana", VIE, a), tocaPreguntar("ana", VIE, a), tocaPreguntar("ana", OTRO, a)]).toEqual([true, true, false]);
    expect(JSON.parse(a.datos[LLAVE_PREGUNTA])).toEqual({ cuenta: "ana", semana: VIE });
  });
  it("contestada, sí o no, ya no sale; al deshacer, vuelve", () => {
    const a = almacen();
    tocaPreguntar("ana", VIE, a);
    contestarPregunta("ana", a);
    expect(tocaPreguntar("ana", VIE, a)).toBe(false);
    reponerPregunta("ana", VIE, a);
    expect(tocaPreguntar("ana", VIE, a)).toBe(true);
  });
  it("otra cuenta en el mismo teléfono tiene la suya", () => {
    const a = almacen();
    contestarPregunta("ana", a);
    expect([tocaPreguntar("beto", VIE, a), tocaPreguntar("beto", VIE, a)]).toEqual([true, true]);
  });
  it("sin dónde recordarlo no sale; con algo ilegible guardado, como si no hubiera nada", () => {
    expect([tocaPreguntar("ana", VIE, null), tocaPreguntar("ana", VIE, lleno)]).toEqual([false, false]);
    expect(["{", "null", "[]", '"x"', '{"cuenta":3}'].map((x) => tocaPreguntar("ana", VIE, almacen(x)))).toEqual([true, true, true, true, true]);
  });
  it("a la vista solo si a esa persona le pueden llegar, y avisa a quien la pinta", () => {
    vi.stubGlobal("window", { localStorage: almacen() });
    const escucha = vi.fn();
    const soltar = suscribirsePregunta(escucha);
    abrirPregunta("ana", VIE, false);
    expect([preguntaALaVista(), escucha.mock.calls.length]).toEqual([false, 0]);
    abrirPregunta("ana", VIE, true);
    expect([preguntaALaVista(), escucha.mock.calls.length]).toEqual([true, 1]);
    contestarPregunta("ana");
    expect([preguntaALaVista(), escucha.mock.calls.length]).toEqual([false, 2]);
    abrirPregunta("ana", VIE, true);
    expect(preguntaALaVista()).toBe(false);
    soltar();
  });
});
