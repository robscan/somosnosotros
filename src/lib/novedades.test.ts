import { describe, expect, it } from "vitest";
import { agruparNovedades, esNueva, queJuntos, tituloDia, type Novedad } from "./novedades";

const AHORA = new Date("2026-09-15T18:00:00Z"); // martes 15, 12:00 en la ciudad
const n = (clave: string, fecha: string, extra: Partial<Novedad> = {}): Novedad => ({ clave, tipo: "nuevo", que: "Nuevo", eventoId: "e", titulo: "T", cuando: "", inicio: "2026-09-20T01:00:00Z", fecha, nueva: false, ...extra });

describe("novedades", () => {
  it("titula por cuándo pasó: Hoy, Ayer, Esta semana, Hace más", () => {
    expect(tituloDia("2026-09-15T14:00:00Z", AHORA)).toBe("Hoy");
    expect(tituloDia("2026-09-14T20:00:00Z", AHORA)).toBe("Ayer");
    expect(tituloDia("2026-09-11T20:00:00Z", AHORA)).toBe("Esta semana");
    expect(tituloDia("2026-09-03T20:00:00Z", AHORA)).toBe("Hace más");
  });
  it("agrupa de más reciente a más antigua", () => {
    const g = agruparNovedades([n("a", "2026-09-03T20:00:00Z"), n("b", "2026-09-15T14:00:00Z"), n("c", "2026-09-15T10:00:00Z")], AHORA);
    expect(g.map((x) => x.titulo)).toEqual(["Hoy", "Hace más"]);
    expect(g[0].novedades.map((x) => x.clave)).toEqual(["b", "c"]);
  });
  it("lo que pasó a la vez (los Hoy vas del día) va por la hora del evento y luego por título, llegue como llegue", () => {
    const hoy = "2026-09-15T06:00:00Z"; // 00:00 en la ciudad: la misma fecha para todos los "Hoy vas"
    const llegada = [
      n("hoy-b", hoy, { tipo: "hoy", titulo: "Recital", inicio: "2026-09-16T02:00:00Z" }),
      n("hoy-c", hoy, { tipo: "hoy", titulo: "Lectura", inicio: "2026-09-16T01:00:00Z" }),
      n("hoy-a", hoy, { tipo: "hoy", titulo: "Danza", inicio: "2026-09-16T01:00:00Z" }),
    ];
    for (const lista of [llegada, [...llegada].reverse()]) {
      expect(agruparNovedades(lista, AHORA)[0].novedades.map((x) => x.clave)).toEqual(["hoy-a", "hoy-c", "hoy-b"]);
    }
  });
  it("OL-549: arriba, lo nuevo de lo que sigues que no has visto, en el orden del aviso y aunque sea de hace días; lo demás, por día", () => {
    const g = agruparNovedades([
      n("hoy-vas", "2026-09-15T06:00:00Z", { tipo: "hoy", nueva: true }),
      n("nuevo-b", "2026-09-15T14:00:00Z", { nueva: true, orden: 3 }),
      n("nuevo-visto", "2026-09-15T13:00:00Z", { orden: 2 }),
      n("nuevo-a", "2026-09-04T20:00:00Z", { nueva: true, orden: 1 }),
      n("cambio", "2026-09-14T20:00:00Z", { tipo: "cambio", nueva: true }),
    ], AHORA);
    expect(g.map((x) => [x.titulo, x.novedades.map((y) => y.clave)])).toEqual([["Nuevo de lo que sigues", ["nuevo-a", "nuevo-b"]], ["Hoy", ["nuevo-visto", "hoy-vas"]], ["Ayer", ["cambio"]]]);
    expect(agruparNovedades([n("nuevo-visto", "2026-09-15T13:00:00Z")], AHORA).map((x) => x.titulo)).toEqual(["Hoy"]); // ya vistas, como siempre
  });
  it("escribe quién más va y sabe qué es nuevo", () => {
    expect(queJuntos(["Ana", "Luis"])).toBe("Van a lo mismo · Ana y Luis");
    expect(queJuntos(["Ana", "Luis", "Pepe", "Mar"])).toBe("Van a lo mismo · Ana, Luis y 2 más");
    // OL-512: quien no puso su nombre cuenta sin dejar hueco.
    expect(queJuntos(["Ana", ""])).toBe("Van a lo mismo · Ana y 1 más");
    expect(queJuntos(["", " "])).toBe("Van a lo mismo · 2 personas");
    expect(queJuntos([""])).toBe("Van a lo mismo · 1 persona");
    expect(esNueva("2026-09-15T14:00:00Z", null)).toBe(true);
    expect(esNueva("2026-09-15T14:00:00Z", "2026-09-15T15:00:00Z")).toBe(false);
  });
});
