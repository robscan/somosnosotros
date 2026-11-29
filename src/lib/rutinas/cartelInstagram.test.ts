import { describe, expect, it } from "vitest";
import { candidatasDe, casaConEvento, mencionaFecha, mencionaTitulo, palabrasFuertes, type PublicacionLugar } from "./cartelInstagram";

/** La regla de «Buscar carteles» para casar una publicación del Instagram del lugar con un evento (OL-519), con títulos reales de la base. */

const ZONA = "America/Mexico_City";
const AHORA = new Date("2026-11-28T18:00:00Z");
// Sábado 5 de diciembre de 2026, 8:00 pm en San Luis Potosí.
const INICIO = "2026-12-06T02:00:00Z";
const pub = (id: string, texto: string, extra: Partial<PublicacionLugar> = {}): PublicacionLugar => ({
  id,
  tipo: "IMAGE",
  imagen: `https://scontent.cdninstagram.com/${id}.jpg`,
  texto,
  enlace: `https://www.instagram.com/p/${id}/`,
  fecha: "2026-11-20T15:00:00Z",
  ...extra,
});
const o = (lugar: string) => ({ lugar, zona: ZONA, ahora: AHORA });

describe("el título", () => {
  it("dos palabras fuertes (cuatro letras o más, sin tildes ni mayúsculas) bastan", () => {
    expect(palabrasFuertes("Candlelight: Clásicos de Navidad")).toEqual(["candlelight", "clasicos", "navidad"]);
    expect(mencionaTitulo("Vuelve CANDLELIGHT con los clasicos de siempre 🕯️", "Candlelight: Clásicos de Navidad")).toBe(true);
    expect(mencionaTitulo("Candlelight de Navidad, boletos ya", "Candlelight: Clásicos de Navidad")).toBe(true);
    // Una sola no basta.
    expect(mencionaTitulo("Feliz Navidad a todos", "Candlelight: Clásicos de Navidad")).toBe(false);
  });

  it("los meses y días no cuentan como palabras fuertes", () => {
    expect(palabrasFuertes("Diciembre Sonoro: Vita Voce")).toEqual(["sonoro", "vita", "voce"]);
    expect(mencionaTitulo("Este diciembre llega Vita Voce al patio", "Diciembre Sonoro: Vita Voce")).toBe(true);
    expect(mencionaTitulo("Diciembre en el museo: talleres para todos", "Diciembre Sonoro: Vita Voce")).toBe(false);
  });

  it("las del nombre del lugar no cuentan: un post que solo dice el nombre del lugar no casa", () => {
    const lugar = "Teatro de la Paz";
    expect(palabrasFuertes("La Posadera. Canto Goldoni", lugar)).toEqual(["posadera", "canto", "goldoni"]);
    expect(mencionaTitulo("La Posadera de Goldoni, ópera bufa en dos actos", "La Posadera. Canto Goldoni", lugar)).toBe(true);
    expect(mencionaTitulo("¡Te esperamos en el Teatro de la Paz! Visitas guiadas de martes a domingo", "La Posadera. Canto Goldoni", lugar)).toBe(false);
    // Un evento que se llama como el lugar no casa por el título.
    expect(mencionaTitulo("Teatro de la Paz abre sus puertas", "Teatro de la Paz", lugar)).toBe(false);
    expect(mencionaTitulo("Noche de jazz en el Foro Café", "Noche en el Foro Café", "Foro Café")).toBe(false);
  });

  it("con una sola palabra fuerte, el título entero", () => {
    expect(mencionaTitulo("Este viernes: noche de jazz con trío local", "Noche de Jazz")).toBe(true);
    expect(mencionaTitulo("Jazz toda la semana", "Noche de Jazz")).toBe(false);
    expect(mencionaTitulo("Hoy hay son jarocho", "Son")).toBe(true);
    expect(mencionaTitulo("Sonidos del sur", "Son")).toBe(false);
  });
});

describe("la fecha", () => {
  it("día y mes en las formas habituales", () => {
    for (const t of ["Sábado 5 de diciembre, 8 pm", "5 dic · 20:00", "5 DIC.", "Los días 5 y 6 de diciembre", "4, 5 y 6 de diciembre", "del 4 al 6 de diciembre", "4-6 dic", "05/12", "5/12/2026", "05.12", "este sábado 5 te esperamos", "sab. 5"])
      expect([t, mencionaFecha(t, INICIO, ZONA)]).toEqual([t, true]);
  });

  it("otro día no casa: 15 de diciembre, 5 de noviembre, 25/12, viernes 5, edades «5-12 años»", () => {
    for (const t of ["15 de diciembre", "5 de noviembre", "25/12", "viernes 5", "talleres para 5-12 años", "Precio $150 y 5 bebidas", "1 al 4 de diciembre"])
      expect([t, mencionaFecha(t, INICIO, ZONA)]).toEqual([t, false]);
  });

  it("la fecha va en la zona de la ciudad (las 2:00 UTC del 6 son el 5 en San Luis)", () => {
    expect(mencionaFecha("6 de diciembre", INICIO, ZONA)).toBe(false);
    expect(mencionaFecha("6 de diciembre", INICIO, "UTC")).toBe(true);
  });
});

describe("la publicación", () => {
  const ev = { titulo: "Candlelight: Clásicos de Navidad", inicio: INICIO };
  it("solo imagen o carrusel de los últimos 60 días con imagen y enlace; un video no", () => {
    const texto = "Candlelight Navidad";
    expect(casaConEvento(pub("a", texto), ev, o("Teatro de la Paz"))).toBe(true);
    expect(casaConEvento(pub("b", texto, { tipo: "CAROUSEL_ALBUM" }), ev, o(""))).toBe(true);
    expect(casaConEvento(pub("c", texto, { tipo: "VIDEO" }), ev, o(""))).toBe(false);
    expect(casaConEvento(pub("d", texto, { fecha: "2026-09-20T15:00:00Z" }), ev, o(""))).toBe(false);
    expect(casaConEvento(pub("e", texto, { imagen: null }), ev, o(""))).toBe(false);
    expect(casaConEvento(pub("f", texto, { enlace: null }), ev, o(""))).toBe(false);
    expect(casaConEvento(pub("g", "Sábado 5 de diciembre, no te lo pierdas"), ev, o(""))).toBe(true);
    expect(casaConEvento(pub("h", "Gracias por venir anoche"), ev, o(""))).toBe(false);
  });

  it("si varias casan, la más reciente primero", () => {
    const pubs = [pub("vieja", "Candlelight Navidad", { fecha: "2026-11-01T10:00:00Z" }), pub("nueva", "5 de diciembre", { fecha: "2026-11-25T10:00:00Z" }), pub("otra", "Expo de grabado")];
    expect(candidatasDe(pubs, ev, o("")).map((p) => p.id)).toEqual(["nueva", "vieja"]);
  });
});
