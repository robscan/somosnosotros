import { describe, expect, it } from "vitest";
import { indiceDeArtistas } from "./artistasEnTexto";
import { armarSinArtista, conteosSinArtista, filtrarSinArtista, type EventoCandidato } from "./sinArtista";

const SLP = "San Luis Potosí";
const AHORA = new Date("2026-12-12T18:00:00Z");
const FICHAS = indiceDeArtistas([
  { id: "galan", nombre: "Jaime Galán", ciudad: SLP, foto: "/galan.jpg" },
  { id: "franco", nombre: "Franco Méndez Calvillo", ciudad: SLP, foto: null },
  { id: "abbaco", nombre: "Grupo ABBACO", ciudad: SLP, foto: null },
  { id: "luz", nombre: "Luz", ciudad: SLP, foto: null },
]);
const evento = (id: string, titulo: string, cambios: Partial<EventoCandidato> = {}): EventoCandidato => ({
  id,
  slug: id,
  titulo,
  descripcion: null,
  inicio: "2026-12-13T01:00:00Z",
  fin: null,
  zona: "America/Mexico_City",
  imagen: null,
  ciudad: SLP,
  sitio_texto: null,
  lugar: { nombre: "Teatro de la Paz" },
  eventos_artistas: [],
  ...cambios,
});

const EVENTOS = [
  evento("e1", "Concierto navideño con Jaime Galán"),
  evento("e2", "Franco Méndez Calvillo: recital de piano"),
  evento("e3", "Posada musical", { descripcion: "Con Grupo ABBACO y Jaime Galán." }),
  evento("e4", "Noche de blues con Ed Barb"),
  evento("e5", "Festival de la luz"),
  evento("e6", "Jaime Galán en el Teatro", { eventos_artistas: [{ artista_id: "galan" }] }),
];

describe("Eventos sin artista (OL-530)", () => {
  const lista = armarSinArtista(EVENTOS, FICHAS, AHORA);
  it("solo los que no tienen ninguna ficha ligada", () => {
    expect(lista.map((e) => e.id)).toEqual(["e1", "e2", "e3", "e4", "e5"]);
  });
  it("con lo que nombra el título y la descripción, una sugerencia por ficha", () => {
    expect(lista.find((e) => e.id === "e1")?.sugeridas).toEqual([{ id: "galan", nombre: "Jaime Galán", foto: "/galan.jpg", donde: "titulo" }]);
    expect(lista.find((e) => e.id === "e3")?.sugeridas.map((s) => `${s.id}:${s.donde}`)).toEqual(["abbaco:descripcion", "galan:descripcion"]);
  });
  it("sin sugerencia, el nombre que se lee en el título (o nada); «Luz» no se sugiere", () => {
    expect(lista.find((e) => e.id === "e4")).toMatchObject({ sugeridas: [], sinFicha: "Ed Barb" });
    expect(lista.find((e) => e.id === "e5")).toMatchObject({ sugeridas: [], sinFicha: null });
  });
  it("cuándo y dónde en una línea; una exposición, solo sus días", () => {
    expect(lista[0].detalle).toMatch(/· Teatro de la Paz$/);
    const [expo] = armarSinArtista([evento("x", "Reflejo atemporal", { clase: "exposicion", inicio: "2026-12-03T06:00:00Z", fin: "2027-01-16T05:59:00Z" })], FICHAS, AHORA);
    expect(expo.detalle).not.toMatch(/am|pm/);
    expect(expo.detalle).toMatch(/· Teatro de la Paz$/);
  });
  it("conteos y filtros, y la búsqueda por título o por la ficha sugerida", () => {
    expect(conteosSinArtista(lista)).toEqual({ todos: 5, con_sugerencia: 3, sin_sugerencia: 2 });
    expect(filtrarSinArtista(lista, "con_sugerencia", null).map((e) => e.id)).toEqual(["e1", "e2", "e3"]);
    expect(filtrarSinArtista(lista, "sin_sugerencia", null).map((e) => e.id)).toEqual(["e4", "e5"]);
    expect(filtrarSinArtista(lista, "todos", "galan").map((e) => e.id)).toEqual(["e1", "e3"]);
    expect(filtrarSinArtista(lista, "todos", "BLUES").map((e) => e.id)).toEqual(["e4"]);
  });
});
