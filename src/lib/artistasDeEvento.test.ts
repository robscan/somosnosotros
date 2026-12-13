import { describe, expect, it } from "vitest";
import { cruzarEscrito, esHomenaje, fichasParaLigar, ligadasPorTexto, pistaSinFicha } from "./artistasDeEvento";

/** OL-533 · El paso de artistas sin API: lo comparten el cargador desde JSON y la rutina de agendas. */

const SLP = "San Luis Potosí";
const fichas = fichasParaLigar(
  [
    { id: "galan", nombre: "Jaime Galán", ciudad: SLP, disciplina: "artes_visuales" },
    { id: "pargazz", nombre: "Pargazz", ciudad: SLP, tipo: "grupo", disciplina: "musica" },
    { id: "lupita", nombre: "La Lupita · Irma Zamora", ciudad: SLP, disciplina: "musica" },
    { id: "retro", nombre: "Retrospectiva", ciudad: SLP },
    { id: "perry", nombre: "Grayson Perry", ciudad: "Ciudad de México" },
    { id: "ccr", nombre: "Creedence Clearwater Revival", ciudad: "Ciudad de México", tipo: "grupo" },
    { id: "oculta", nombre: "Ana Oculta", ciudad: SLP, visible: false },
    { id: "soledad", nombre: "Coro Tenek de Soledad", ciudad: "Soledad de Graciano Sánchez", tipo: "grupo" },
  ],
  SLP,
  ["Soledad de Graciano Sánchez"],
);

describe("ligadasPorTexto (OL-533)", () => {
  it("el detector de OL-530 en el título y la descripción, primero el título; una ficha oculta no", () => {
    expect(ligadasPorTexto({ titulo: "Altares, exposición de Jaime Galán", descripcion: "Curaduría con Grayson Perry y Ana Oculta." }, fichas)).toEqual([
      { id: "galan", nombre: "Jaime Galán", como: "nombrado", donde: "titulo" },
      { id: "perry", nombre: "Grayson Perry", como: "nombrado", donde: "descripcion" },
    ]);
  });

  it("el tramo del título de OL-440 (misma disciplina) y la pista «con …» cruzada por el alias", () => {
    expect(ligadasPorTexto({ titulo: "Gitanos mexicanos 2ª edición: PARGAZZ en concierto" }, fichas).map((l) => [l.id, l.como])).toEqual([["pargazz", "nombrado"]]);
    expect(ligadasPorTexto({ titulo: "Noche de boleros con Irma Zamora" }, fichas).map((l) => [l.id, l.como])).toEqual([["lupita", "pista"]]);
  });

  it("un homenaje nombra a quien no se presenta; una palabra sola de la ficha de la ciudad solo en su ciudad; lo ya ligado no se repite", () => {
    expect(ligadasPorTexto({ titulo: "Tributo a Creedence Clearwater Revival con The Fortunate Sons México" }, fichas)).toEqual([]);
    expect(ligadasPorTexto({ titulo: "Yeguas del Apocalipsis. Desbocadas. Retrospectiva" }, fichasParaLigar([{ id: "retro", nombre: "Retrospectiva", ciudad: SLP }], "Ciudad de México"))).toEqual([]);
    expect(ligadasPorTexto({ titulo: "Altares, exposición de Jaime Galán" }, fichas, ["galan"])).toEqual([]);
    // Los otros nombres de la ciudad (Soledad) cuentan como la ciudad.
    expect(ligadasPorTexto({ titulo: "Pastorela con el Coro Tenek de Soledad" }, fichas).map((l) => l.id)).toEqual(["soledad"]);
  });

  it("esHomenaje: solo cuando todas las apariciones son de homenaje", () => {
    expect(esHomenaje("Concierto Homenaje Soda Stereo", "Soda Stereo")).toBe(true);
    expect(esHomenaje("Homenaje a José Alfredo Jiménez", "José Alfredo Jiménez")).toBe(true);
    expect(esHomenaje("Tributo a los Beatles", "Beatles")).toBe(true);
    expect(esHomenaje("Soda Stereo en vivo", "Soda Stereo")).toBe(false);
    expect(esHomenaje("Jaime Galán: homenaje a su maestro", "Jaime Galán")).toBe(false);
  });
});

describe("cruzarEscrito y pistaSinFicha (OL-533)", () => {
  it("lo escrito por el cruce de OL-440: un nombre de la ficha, la ficha; uno sin ficha, nada", () => {
    expect(cruzarEscrito("Irma Zamora", fichas).map((u) => u.ficha?.id ?? null)).toEqual(["lupita"]);
    expect(cruzarEscrito("jaime galan", fichas).map((u) => u.ficha?.id ?? null)).toEqual(["galan"]);
    expect(cruzarEscrito("Ed Barb", fichas).filter((u) => u.ficha)).toEqual([]);
  });

  it("la pista sin ficha: el nombre tras «con», salvo que ya tenga ficha", () => {
    expect(pistaSinFicha("Noche de blues con Ed Barb", fichas)).toBe("Ed Barb");
    expect(pistaSinFicha("Noche de boleros con Irma Zamora", fichas)).toBeNull();
    expect(pistaSinFicha("Lotería navideña", fichas)).toBeNull();
  });
});
