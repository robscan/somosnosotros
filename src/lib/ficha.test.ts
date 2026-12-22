import { describe, expect, it } from "vitest";
import { kpiCuando, kpiDistancia, kpiProximos, metaSitio } from "./ficha";

describe("kpiCuando (el número de fecha de una ficha de evento)", () => {
  // Con su «ahora»: sin él, estas fechas de 2026 dirían su año desde el 1 de enero de 2027 (OL-541).
  const AHORA = new Date("2026-09-28T16:00:00Z");
  it("el día en una línea y la hora en la otra, sin la palabra «Fecha»", () => {
    expect(kpiCuando("2026-10-03T01:00:00Z", null, "America/Mexico_City", AHORA)).toEqual({ dia: "vie 2 oct", hora: "7:00 pm" });
  });
  it("si termina el mismo día, el día es solo el de arranque", () => {
    expect(kpiCuando("2026-10-03T01:00:00Z", "2026-10-03T04:00:00Z", "America/Mexico_City", AHORA).dia).toBe("vie 2 oct");
  });
  it("si dura varios días, el día dice hasta cuándo y la hora es el horario de cada día", () => {
    // 2 oct 19:00 a 4 oct 22:00 (hora de la ciudad).
    expect(kpiCuando("2026-10-03T01:00:00Z", "2026-10-05T04:00:00Z", "America/Mexico_City", AHORA)).toEqual({ dia: "Del 2 al 4 de oct", hora: "7:00–10:00 pm" });
  });
  it("sin hora de fin (acaba con su último día), la hora es solo la de inicio", () => {
    expect(kpiCuando("2026-10-11T02:00:00Z", "2026-10-13T05:59:00Z", "America/Mexico_City", new Date("2026-10-06T16:00:00Z"))).toEqual({ dia: "Del 10 al 12 de oct", hora: "8:00 pm" });
  });
  it("una noche que cruza la medianoche es un día con la hora en que empieza (OL-418), nunca «vie 2 oct – sáb 3 oct»", () => {
    expect(kpiCuando("2026-10-03T04:00:00Z", "2026-10-03T07:00:00Z", "America/Mexico_City", AHORA)).toEqual({ dia: "vie 2 oct", hora: "10:00 pm" });
  });
  it("si no es de este año, el día dice el año: «vie 29 oct 2027» (OL-541)", () => {
    const diciembre = new Date("2026-12-21T18:00:00Z");
    expect(kpiCuando("2027-10-30T03:00:00Z", null, "America/Mexico_City", diciembre)).toEqual({ dia: "vie\u00a029\u00a0oct 2027", hora: "9:00 pm" });
    // De este año, como siempre.
    expect(kpiCuando("2026-12-28T01:00:00Z", null, "America/Mexico_City", diciembre).dia).toBe("dom 27 dic");
  });
  it("usa la zona del evento, no la de quien mira", () => {
    expect(kpiCuando("2026-10-03T06:30:00Z", null, "America/Mexico_City", AHORA)).toEqual({ dia: "sáb 3 oct", hora: "12:30 am" });
    expect(kpiCuando("2026-10-03T06:30:00Z", null, "America/Tijuana", AHORA)).toEqual({ dia: "vie 2 oct", hora: "11:30 pm" });
  });
});

describe("kpiDistancia (el número de distancia de una ficha de lugar)", () => {
  it("menos de un kilómetro, en metros de 50 en 50 y nunca menos de 50", () => {
    expect(kpiDistancia(0.54)).toBe("550 m");
    expect(kpiDistancia(0.01)).toBe("50 m");
  });
  it("hasta 10 km con un decimal y coma, sin «,0»", () => {
    expect(kpiDistancia(1.44)).toBe("1,4 km");
    expect(kpiDistancia(2)).toBe("2 km");
  });
  it("de 10 km en adelante, sin decimales", () => {
    expect(kpiDistancia(14.6)).toBe("15 km");
  });
});

describe("metaSitio (la meta del renglón del sitio de un evento)", () => {
  it("con distancia, va al final de la dirección, con el mismo formato del número «Distancia»", () => {
    expect(metaSitio("Av. Manuel Nava 101, Zona Universitaria", 3.2)).toBe("Av. Manuel Nava 101, Zona Universitaria · 3,2 km");
    expect(metaSitio("Villerías 205", 1.2)).toBe("Villerías 205 · 1,2 km");
    expect(metaSitio("Villerías 205", 0.54)).toBe(`Villerías 205 · ${kpiDistancia(0.54)}`);
  });
  it("sin ubicación (sin distancia), solo la dirección: nada que pedir", () => {
    expect(metaSitio("Villerías 205", null)).toBe("Villerías 205");
  });
  it("sin dirección, solo la distancia; sin ninguna de las dos, nada", () => {
    expect(metaSitio(null, 1.2)).toBe("1,2 km");
    expect(metaSitio(null, null)).toBe("");
  });
});

describe("kpiProximos (cuántos eventos o fechas vienen)", () => {
  it("ninguno, uno y varios, en masculino", () => {
    expect(kpiProximos(0)).toBe("Ninguno");
    expect(kpiProximos(1)).toBe("1 próximo");
    expect(kpiProximos(3)).toBe("3 próximos");
  });
  it("en femenino, para las fechas de un artista", () => {
    expect(kpiProximos(0, true)).toBe("Ninguna");
    expect(kpiProximos(1, true)).toBe("1 próxima");
    expect(kpiProximos(2, true)).toBe("2 próximas");
  });
});
