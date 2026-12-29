import { beforeEach, describe, expect, it, vi } from "vitest";
import { agruparNovedades } from "@/lib/novedades";
import { clienteServidor } from "@/lib/supabase/servidor";
import { cargarNovedades } from "./consultas";

vi.mock("@/lib/supabase/servidor", () => ({ clienteServidor: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

const YO = "11111111-1111-4111-8111-111111111111";
const AHORA = new Date("2026-10-05T15:00:00Z"); // lunes, 9 am
type Llamada = { que: string; args?: unknown; pasos: [string, ...unknown[]][] };

/** Un cliente de mentira: contesta por tabla (o vacío) y anota lo que se le pidió. */
function clienteDe(tablas: Record<string, unknown[]>, nuevos: unknown[]) {
  const llamadas: Llamada[] = [];
  const cadena = (que: string, data: unknown[], args?: unknown) => {
    const llamada: Llamada = { que, args, pasos: [] };
    llamadas.push(llamada);
    const c: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(ok) };
    for (const paso of ["select", "eq", "neq", "gte", "in", "order", "limit"]) c[paso] = (...a: unknown[]) => { llamada.pasos.push([paso, ...a]); return c; };
    return c;
  };
  vi.mocked(clienteServidor).mockResolvedValue({ from: (t: string) => cadena(t, tablas[t] ?? []), rpc: (n: string, a: unknown) => cadena(n, nuevos, a) } as unknown as NonNullable<Awaited<ReturnType<typeof clienteServidor>>>);
  return llamadas;
}
const evento = (id: string, inicio: string, lugar: string | null) => ({ id, slug: id, titulo: `Evento ${id}`, descripcion: null, inicio, fin: null, zona: "America/Mexico_City", sitio_texto: lugar ? null : "Varias sedes", sitio_direccion: null, sitio_reservado: false, lugar: lugar ? { nombre: lugar, portada: null } : null });
const fila = (id: string, orden: number, nueva: boolean, motivo: string, inicio = "2026-10-10T02:00:00Z") => ({ evento_id: id, orden, nueva, motivo, dura: false, inicio, creado_en: "2026-10-02T18:00:00Z", evento: evento(id, inicio, "Teatro de la Paz") });

describe("Novedades y el aviso de lo nuevo de lo que sigues (OL-549)", () => {
  it("qué es nuevo lo dice la base: se le pregunta por la persona y su última visita, y nadie más busca eventos ni mira quién firmó", async () => {
    const llamadas = clienteDe({ seguimientos: [{ lugar: { id: "l1" }, artista: null }, { lugar: null, artista: { id: "a1" } }, { lugar: null, artista: null }] },
      [fila("noche", 1, true, "lugar:Teatro de la Paz"), fila("gala", 2, true, "artista:Luna: la banda"), fila("visto", 3, false, "lugar:Teatro de la Paz")]);
    const r = await cargarNovedades(YO, "2026-10-01T00:00:00Z", AHORA);
    const pregunta = llamadas.find((l) => l.que === "lo_nuevo_de")!;
    expect(pregunta.args).toEqual({ p_usuario: YO, p_vistas_en: "2026-10-01T00:00:00Z", p_ahora: AHORA.toISOString() });
    expect(pregunta.pasos).toEqual([["order", "orden"], ["limit", 500]]);
    expect(llamadas.map((l) => l.que).filter((q) => q.startsWith("eventos"))).toEqual([]);
    expect(JSON.stringify(llamadas)).not.toContain("creado_por");
    expect(r.lista.map((n) => [n.clave, n.que, n.nueva, n.orden])).toEqual([["nuevo-noche", "Nuevo en Teatro de la Paz", true, 1],
      ["nuevo-gala", "Nueva fecha de Luna: la banda", true, 2], ["nuevo-visto", "Nuevo en Teatro de la Paz", false, 3]]);
    expect(r).toMatchObject({ sigue: 2, hay: true }); // un seguimiento cuyo lugar ya no se puede leer no cuenta
  });
  it("lo que el aviso cuenta queda arriba y marcado; sin nada por ver, la campana no lleva punto", async () => {
    clienteDe({ seguimientos: [{ lugar: { id: "l1" }, artista: null }], asistencias: [{ evento: evento("voy", "2026-10-05T23:00:00Z", "Casa Ocho Ventanas") }] },
      [fila("b", 1, true, "lugar:Teatro de la Paz"), fila("a", 2, true, "lugar:Teatro de la Paz"), fila("visto", 3, false, "lugar:Teatro de la Paz")]);
    const { lista } = await cargarNovedades(YO, "2026-10-05T14:00:00Z", AHORA);
    expect(agruparNovedades(lista, AHORA).map((g) => [g.titulo, g.novedades.map((n) => n.clave)])).toEqual([["Nuevo de lo que sigues", ["nuevo-b", "nuevo-a"]], ["Hoy", ["hoy-voy"]], ["Esta semana", ["nuevo-visto"]]]);
    clienteDe({ seguimientos: [{ lugar: { id: "l1" }, artista: null }] }, [fila("visto", 1, false, "lugar:Teatro de la Paz")]);
    expect(await cargarNovedades(YO, "2026-10-05T14:00:00Z", AHORA)).toMatchObject({ sigue: 1, hay: false });
  });
});
