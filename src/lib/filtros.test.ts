import { describe, expect, it } from "vitest";
import { contarCon, queAcortan, salidasDe, type Opcion } from "./filtros";

const opcion = (clave: string, n: number | null, puesta = false): Opcion<string> => ({ clave, etiqueta: clave, puesta, alTocar: clave, n });
const claves = (l: { clave: string }[]) => l.map((x) => x.clave);

describe("lo común a los filtros de todas las pantallas (OL-550)", () => {
  it("las que se ofrecen junto a lo puesto son las que todavía acortan la lista", () => {
    expect(claves(queAcortan([opcion("gratis", 20), opcion("talleres", 0), opcion("igual", 32), opcion("sin saber", null), opcion("puesta", 8, true)], 32))).toEqual(["gratis"]);
  });
  it("con la lista vacía: solo quitar lo que hace aparecer algo, lo que más da primero", () => {
    const puestos = [
      { clave: "fecha", etiqueta: "mar 15 dic", sin: "a" },
      { clave: "talleres", etiqueta: "Talleres", sin: "b" },
      { clave: "gratis", etiqueta: "Gratis", sin: "c" },
    ];
    const da: Record<string, number> = { a: 2, b: 17, c: 0 };
    expect(salidasDe(puestos, (f) => da[f]).map((s) => [s.etiqueta, s.n])).toEqual([["Talleres", 17], ["mar 15 dic", 2]]);
  });
  it("dice cuántos hay, con su nombre si lo tienen", () => {
    expect([contarCon(1), contarCon(22), contarCon(1, ["lugar", "lugares"]), contarCon(1200, ["lugar", "lugares"])]).toEqual(["1 resultado", "22 resultados", "1 lugar", "1,200 lugares"]);
  });
});
