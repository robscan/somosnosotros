import { describe, expect, it } from "vitest";
import { piezasDeCuando } from "./LineaCuando";

/** Dónde puede partir la línea del cuándo (OL-555). Cómo se ve, a varios anchos: LineaCuando.componentes.test.mjs. */
describe("piezasDeCuando", () => {
  it("parte tras cada « · », y el punto se queda con lo de antes", () => {
    expect(piezasDeCuando("8:00 pm")).toEqual(["8:00 pm"]);
    expect(piezasDeCuando("Mañana · 8:00 pm")).toEqual(["Mañana ·", "8:00 pm"]);
    expect(piezasDeCuando("Últimos días · hasta el jue 31 de dic")).toEqual(["Últimos días ·", "hasta el jue 31 de dic"]);
  });
  it("la primera fecha suelta su año si algo la sigue: baja con la hora, y no queda un renglón de más", () => {
    expect(piezasDeCuando("Próximo: dom 24 de ene de 2027 · 9:00 pm")).toEqual(["Próximo: dom 24 de ene", "de 2027 ·", "9:00 pm"]);
    expect(piezasDeCuando("Hasta el sáb 30 de ene de 2027", true)).toEqual(["Hasta el sáb 30 de ene", "de 2027"]);
  });
  it("sin nada detrás no lo suelta, ni el de una fecha que va después", () => {
    expect(piezasDeCuando("Exposición hasta el mié 24 de feb de 2027")).toEqual(["Exposición hasta el mié 24 de feb de 2027"]);
    expect(piezasDeCuando("Últimos días · hasta el dom 3 de ene de 2027", true)).toEqual(["Últimos días ·", "hasta el dom 3 de ene de 2027"]);
  });
  it("juntas, con su espacio, son el texto tal cual: así se oye", () => {
    for (const texto of ["vie 22 de ene de 2027 · 8:00–9:30 pm", "Del 21 al 22 de ene de 2027 · 10:00 am–7:00 pm", "Hoy", "Nueva · hasta el vie 15 de ene de 2027"]) expect(piezasDeCuando(texto, true).join(" ")).toBe(texto);
  });
});
