import { describe, expect, it } from "vitest";
import { agruparPorDia, puestosDe, SIN_FILTROS, type DatosAgenda, type EventoAgenda, type FiltrosAgenda } from "./agenda";
import type { Clase } from "./eventos";
import { cuantosHay, diasConAlgo, opcionesDe, porElegir, resultadoDe } from "./filtrosAgenda";
import { salidasDe } from "./filtros";

// Jueves 10 de diciembre de 2026, 12:00 en la ciudad (seis horas detrás de UTC): el fin de semana es del viernes 11 al domingo 13.
const AHORA = new Date("2026-12-10T18:00:00Z");
const HOY = "2026-12-10";
const ZONA = "America/Mexico_City";
const FINDE = { desde: "2026-12-11", hasta: "2026-12-13" };
const a = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-06:00`).toISOString();
const evento = (id: string, dia: string, cambios: Partial<EventoAgenda> = {}): EventoAgenda => ({
  id, titulo: id, inicio: a(dia, "20:00"), fin: null, zona: ZONA, imagen: null, precio: null, lugar_id: null, sitio_texto: "Foro", sitio_reservado: false, lugar: null, creado_en: "2026-12-01T00:00:00Z", van: 0, ...cambios,
});
const de = (clase: Clase, id: string, desde: string, hasta: string, cambios: Partial<EventoAgenda> = {}) => evento(id, desde, { clase, inicio: a(desde, "00:00"), fin: a(hasta, "23:59"), ...cambios });

const jazz = evento("jazz", HOY); // hoy, gratis
const teatro = evento("teatro", "2026-12-11", { precio: "$120", lugar_id: "silva" });
const coro = evento("coro", "2026-12-12", { precio: "Cooperación solidaria" });
const enero = evento("enero", "2027-01-15");
const inauguracion = evento("inauguracion", "2026-12-11", { inauguracion: true }); // sin costo: se sabrá con el de su exposición
const SESIONES = ["2026-12-12", "2026-12-19"].map((d) => ({ inicio: a(d, "10:00"), fin: a(d, "12:00") }));
const taller = evento("taller", "2026-12-12", { clase: "taller", inicio: SESIONES[0].inicio, fin: SESIONES[1].fin, sesiones: SESIONES, precio: "$300" });
const festival = de("festival", "festival", "2026-12-12", "2026-12-13", { programa: { registrados: 1 } });
const acto = evento("acto", "2026-12-13", { evento_padre_id: "festival", precio: "Entrada libre" });
const sinCosto = de("exposicion", "sin-costo", "2026-12-01", "2026-12-20");
const libre = de("exposicion", "libre", "2026-12-01", "2027-01-31", { precio: "Gratis" });

const agenda: DatosAgenda = { eventos: [jazz, teatro, coro, enero, inauguracion, taller, festival, acto, sinCosto, libre], seguidos: ["silva"], eventosSeguidos: ["libre"] };
const con = (f: Partial<FiltrosAgenda>): FiltrosAgenda => ({ ...SIN_FILTROS, ...f });
const ids = (l: { id: string }[]) => l.map((e) => e.id);
const cuenta = (f: Partial<FiltrosAgenda>) => cuantosHay(resultadoDe(agenda, con(f), AHORA));
const opciones = (f: Partial<FiltrosAgenda>, conSesion = true) => opcionesDe(agenda, con(f), HOY, conSesion, AHORA);
const numeros = (l: { etiqueta: string; n: number | null }[]) => Object.fromEntries(l.map((o) => [o.etiqueta, o.n]));

describe("una sola cuenta para la opción, los resultados y la lista (OL-550)", () => {
  it("cada opción dice los resultados que da al tocarla, sola y junto a lo que ya haya puesto", () => {
    for (const puesto of [SIN_FILTROS, con({ cuando: FINDE }), con({ que: "exposiciones" }), con({ cuando: FINDE, siguiendo: true })]) {
      const { cuando, que, siguiendo } = opciones(puesto);
      for (const o of [...cuando, ...que, ...siguiendo]) if (!o.puesta) expect([o.etiqueta, o.n]).toEqual([o.etiqueta, cuantosHay(resultadoDe(agenda, o.alTocar, AHORA))]);
    }
  });
  it("suma lo que tiene día (cada sesión, la suya; el festival, por sus actos) y las exposiciones", () => {
    const { eventos, expos } = resultadoDe(agenda, con({ cuando: FINDE }), AHORA);
    expect(ids(eventos)).toEqual(["inauguracion", "teatro", "taller", "coro", "acto"]);
    expect(ids(expos)).toEqual(["sin-costo", "libre"]);
    expect(agruparPorDia(eventos, AHORA).map((g) => g.eventos.length)).toEqual([2, 2, 1]);
    expect(numeros(opciones({}).cuando)).toEqual({ Hoy: 3, "Mañana": 4, "Fin de semana": 7, "Esta semana": 8 });
    expect(numeros(opciones({ cuando: FINDE }).que)).toEqual({ Eventos: 3, Exposiciones: 2, Talleres: 1, Festivales: 1 });
  });
  it("«Gratis» es solo lo que se sabe que es gratis: ni la exposición sin costo anotado ni su inauguración; en Cuánto no están y sin Cuánto sí", () => {
    expect(ids(resultadoDe(agenda, con({ cuanto: ["gratis"] }), AHORA).eventos)).toEqual(["jazz", "acto", "enero"]);
    expect(ids(resultadoDe(agenda, con({ cuanto: ["gratis"] }), AHORA).expos)).toEqual(["libre"]);
    const todas = con({ cuanto: ["gratis", "cooperacion", "costo"] });
    const faltan = ids(Object.values(resultadoDe(agenda, SIN_FILTROS, AHORA)).flat()).filter((id) => !ids(Object.values(resultadoDe(agenda, todas, AHORA)).flat()).includes(id));
    expect(faltan).toEqual(["inauguracion", "sin-costo"]);
  });
  it("Cuánto se suma: cada una cuenta lo suyo, haya o no otra puesta", () => {
    expect(numeros(opciones({ cuando: FINDE }).cuanto)).toEqual({ Gratis: 2, "Cooperación": 1, "Con costo": 2 });
    const { cuanto } = opciones({ cuando: FINDE, cuanto: ["gratis"] });
    expect(numeros(cuanto)).toEqual({ Gratis: 2, "Cooperación": 1, "Con costo": 2 });
    expect(cuanto.map((o) => o.alTocar.cuanto)).toEqual([[], ["gratis", "cooperacion"], ["gratis", "costo"]]);
  });
  it("sin la agenda todavía, las opciones están y se pueden tocar, sin número", () => {
    const { que } = opcionesDe(null, SIN_FILTROS, HOY, true, AHORA);
    expect(que.map((o) => o.n)).toEqual([null, null, null, null]);
    expect(que[1].alTocar).toEqual(con({ que: "exposiciones" }));
  });
  it("Nuevos cuenta lo de su pestaña, exposiciones incluidas", () => {
    const nuevo = { ...agenda, eventos: agenda.eventos.map((e) => (["coro", "libre"].includes(e.id) ? { ...e, creado_en: "2026-12-09T00:00:00Z" } : e)) };
    const desde = Date.parse("2026-12-08T00:00:00Z");
    expect(ids(resultadoDe(nuevo, SIN_FILTROS, AHORA, desde).eventos).toSorted()).toEqual(["coro", "libre"]);
    expect(numeros(opcionesDe(nuevo, SIN_FILTROS, HOY, true, AHORA, desde).que)).toEqual({ Eventos: 1, Exposiciones: 1, Talleres: 0, Festivales: 0 });
    expect([...diasConAlgo(nuevo, SIN_FILTROS, desde).keys()]).toEqual(["2026-12-12"]);
  });
});

describe("un toque pone y un toque quita", () => {
  it("tocar una opción puesta la quita, y lo demás se queda", () => {
    const f = con({ cuando: FINDE, que: "talleres", cuanto: ["gratis"], siguiendo: true });
    const o = opciones(f);
    const puestas = Object.values(o).flat().filter((x) => x.puesta);
    expect(puestas.map((x) => x.etiqueta)).toEqual(["Fin de semana", "Talleres", "Gratis", "Solo lo que sigo"]);
    expect(puestas.map((x) => x.alTocar)).toEqual(puestosDe(f, HOY, ZONA).map((p) => p.sin));
  });
  it("otro «Qué» u otra fecha cambia el que había", () => {
    const o = opciones({ cuando: FINDE, que: "talleres" });
    expect(o.que[0].alTocar).toEqual(con({ cuando: FINDE, que: "eventos" }));
    expect(o.cuando[0].alTocar).toEqual(con({ cuando: { desde: HOY, hasta: HOY }, que: "talleres" }));
  });
  it("sin sesión no se ofrece «Solo lo que sigo»; el domingo, «Hoy» y «Fin de semana» son lo mismo y sale uno", () => {
    expect(opciones({}, false).siguiendo).toEqual([]);
    expect(opcionesDe(agenda, SIN_FILTROS, "2026-12-13", true, AHORA).cuando.map((o) => o.etiqueta)).toEqual(["Hoy", "Mañana", "Esta semana"]);
  });
});

describe("las opciones blancas junto a lo puesto", () => {
  const blancas = (f: Partial<FiltrosAgenda>) => porElegir(opciones(f), con(f), cuenta(f)).map((o) => `${o.etiqueta} ${o.n}`);
  it("lo que todavía acorta la lista, de cada cosa que no se haya elegido", () => {
    expect(blancas({ cuando: FINDE })).toEqual(["Gratis 2", "Eventos 3", "Exposiciones 2", "Talleres 1", "Festivales 1", "Solo lo que sigo 2"]);
    expect(blancas({ cuando: FINDE, cuanto: ["gratis"] })).toEqual(["Exposiciones 1", "Festivales 1", "Solo lo que sigo 1"]);
  });
  it("ni las que la vacían ni las que la dejan igual", () => {
    expect(blancas({ que: "festivales" })).toEqual([]); // un acto, gratis y del fin de semana: nada la acorta más
    expect(blancas({ que: "exposiciones" })).toEqual(["Gratis 1", "Solo lo que sigo 1"]); // las dos se visitan hoy y el fin de semana
  });
});

describe("cuando nada coincide", () => {
  it("dice qué quitar y cuánto aparece, lo que más da primero", () => {
    const f = con({ cuando: { desde: "2026-12-15", hasta: "2026-12-15" }, que: "talleres" });
    expect(cuantosHay(resultadoDe(agenda, f, AHORA))).toBe(0);
    expect(salidasDe(puestosDe(f, HOY, ZONA), (x) => cuantosHay(resultadoDe(agenda, x, AHORA))).map((s) => [s.etiqueta, s.n])).toEqual([["mar 15 dic", 2], ["Talleres", 2]]);
  });
});

describe("los puntos del calendario", () => {
  it("los días con algo que cumpla lo demás que haya puesto; una exposición o el marco de un festival no son una fecha", () => {
    const dias = (f: Partial<FiltrosAgenda>) => [...diasConAlgo(agenda, con(f)).keys()].toSorted();
    expect(dias({})).toEqual([HOY, "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-19", "2027-01-15"]);
    expect(dias({ que: "talleres" })).toEqual(["2026-12-12", "2026-12-19"]);
    expect(dias({ cuanto: ["gratis"] })).toEqual([HOY, "2026-12-13", "2027-01-15"]);
    expect(dias({ que: "exposiciones" })).toEqual([]);
    expect(dias({ cuando: FINDE, siguiendo: true })).toEqual(["2026-12-11"]); // la fecha ya puesta no los apaga
  });
});
