import { describe, expect, it } from "vitest";
import { cuantosArtistas, opcionesDeArtistas, porElegirArtistas, puestosDeArtistas, SIN_ELECCION_ARTISTAS, type ArtistasContados, type EleccionArtistas } from "./filtrosArtistas";
import { salidasDe } from "./filtros";

const contada = (valor: string, etiqueta: string, n: number) => ({ valor, etiqueta, n });
const CONTADOS: ArtistasContados = {
  totalCiudad: 48,
  disciplinas: [contada("musica", "Música", 27), contada("teatro", "Teatro", 21)],
  detalles: [contada("rock", "Rock", 8), contada("jazz", "Jazz", 7), contada("todas", "Las que todas tienen", 27)],
};
const MUSICA: EleccionArtistas = { hace: "musica", que: null };
const JAZZ: EleccionArtistas = { hace: "musica", que: "jazz" };
const dice = (l: { etiqueta: string; n: number | null }[]) => l.map((o) => `${o.etiqueta} ${o.n}`);

describe("los filtros de Artistas (OL-550)", () => {
  it("lo puesto: la disciplina y su detalle; quitar la disciplina se lleva el detalle", () => {
    expect(puestosDeArtistas(SIN_ELECCION_ARTISTAS, [])).toEqual([]);
    expect(puestosDeArtistas(JAZZ, CONTADOS.detalles)).toEqual([
      { clave: "hace", etiqueta: "Música", sin: SIN_ELECCION_ARTISTAS },
      { clave: "que", etiqueta: "Jazz", sin: MUSICA },
    ]);
  });
  it("un detalle que ya no tiene nadie (de un enlace viejo) se dice como venga, con mayúscula", () => {
    expect(puestosDeArtistas({ hace: "musica", que: "bolero" }, CONTADOS.detalles)[1].etiqueta).toBe("Bolero");
  });
  it("la hoja ofrece las disciplinas y, con una puesta, sus detalles; tocar lo puesto lo quita", () => {
    const sin = opcionesDeArtistas(SIN_ELECCION_ARTISTAS, CONTADOS);
    expect([dice(sin.hace), sin.que]).toEqual([["Música 27", "Teatro 21"], []]);
    const { hace, que } = opcionesDeArtistas(JAZZ, CONTADOS);
    expect(hace.map((o) => [o.puesta, o.alTocar])).toEqual([[true, SIN_ELECCION_ARTISTAS], [false, { hace: "teatro", que: null }]]);
    expect(que.slice(0, 2).map((o) => [o.puesta, o.alTocar])).toEqual([[false, { hace: "musica", que: "rock" }], [true, MUSICA]]);
  });
  it("las opciones blancas: los detalles que acortan la lista, y ninguna con uno ya elegido", () => {
    const blancas = (e: EleccionArtistas, total: number) => dice(porElegirArtistas(opcionesDeArtistas(e, CONTADOS), e, total));
    expect(blancas(MUSICA, 27)).toEqual(["Rock 8", "Jazz 7"]);
    expect([blancas(JAZZ, 7), blancas(SIN_ELECCION_ARTISTAS, 48)]).toEqual([[], []]);
  });
  it("sin nadie, cuánto aparece al quitar cada cosa", () => {
    const bolero = { hace: "musica", que: "bolero" };
    expect(cuantosArtistas(bolero, CONTADOS)).toBe(0);
    expect(salidasDe(puestosDeArtistas(bolero, CONTADOS.detalles), (e) => cuantosArtistas(e, CONTADOS)).map((s) => [s.etiqueta, s.n])).toEqual([["Música", 48], ["Bolero", 27]]);
  });
});
