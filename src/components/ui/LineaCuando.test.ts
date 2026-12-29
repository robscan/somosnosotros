import { describe, expect, it } from "vitest";
import { trozosDeCuando } from "./LineaCuando";

/** Dónde puede partir la línea del cuándo (OL-555 y OL-562). Cómo se ve, a varios anchos: LineaCuando.componentes.test.mjs. */
describe("trozosDeCuando", () => {
  it("parte en cada « · », que va suelto entre sus dos piezas: ninguna lo lleva pegado", () => {
    expect(trozosDeCuando("8:00 pm")).toEqual(["8:00 pm"]);
    expect(trozosDeCuando("Mañana · 8:00 pm")).toEqual(["Mañana", " · ", "8:00 pm"]);
    expect(trozosDeCuando("Últimos días · hasta el jue 31 de dic")).toEqual(["Últimos días", " · ", "hasta el jue 31 de dic"]);
  });
  it("una fecha suelta su año si algo la sigue: baja con lo que sigue, y no queda un renglón de más", () => {
    expect(trozosDeCuando("Próximo: dom 24 de ene de 2027 · 9:00 pm")).toEqual(["Próximo: dom 24 de ene", " ", "de 2027", " · ", "9:00 pm"]);
    expect(trozosDeCuando("Hasta el sáb 30 de ene de 2027", true)).toEqual(["Hasta el sáb 30 de ene", " ", "de 2027"]);
    expect(trozosDeCuando("Últimos días · hasta el dom 3 de ene de 2027", true)).toEqual(["Últimos días", " · ", "hasta el dom 3 de ene", " ", "de 2027"]);
  });
  it("sin nada detrás no lo suelta: «2027» no se queda solo en su renglón", () => {
    expect(trozosDeCuando("Exposición hasta el mié 24 de feb de 2027")).toEqual(["Exposición hasta el mié 24 de feb de 2027"]);
    expect(trozosDeCuando("Últimos días · hasta el dom 3 de ene de 2027")).toEqual(["Últimos días", " · ", "hasta el dom 3 de ene de 2027"]);
  });
  it("juntos son el texto tal cual", () => {
    for (const texto of ["vie 22 de ene de 2027 · 8:00–9:30 pm", "Del 21 al 22 de ene de 2027 · 10:00 am–7:00 pm", "Hoy", "Nueva · hasta el vie 15 de ene de 2027", "Del 27 de ene de 2027 al 27 de abr de 2027"])
      expect(trozosDeCuando(texto, true).join("")).toBe(texto);
  });
});
