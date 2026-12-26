import { describe, expect, it } from "vitest";
import type { EventoAgenda } from "./agenda";
import { marcosDe } from "./agendaPorClase";
import {
  cuandoDeExposicion,
  destacadosVigentes,
  destacadoVigente,
  diaAbierto,
  diasDeLaPortada,
  diasEntre,
  diasSinLoContestado,
  MINIMO_EXPOSICIONES_A_LA_VISTA,
  exposicionesDeLaPortada,
  partirDia,
  piezasDelDia,
  primeroLoDestacado,
  recienAnunciado,
  resumenDeFestival,
  resumenDelDia,
  textoExposiciones,
  ventanaDeDias,
} from "./portadaInicio";

// Lunes 7 de diciembre de 2026, 12:00 en la ciudad (seis horas detrás de UTC). Ninguna prueba lee el reloj.
const ahora = new Date("2026-12-07T18:00:00Z");
const HOY = "2026-12-07";
const ZONA = "America/Mexico_City";
const a = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-06:00`).toISOString();
const diasAntes = (n: number) => new Date(ahora.getTime() - n * 86400000).toISOString();

function evento(id: string, cambios: Partial<EventoAgenda> = {}): EventoAgenda {
  return { id, slug: id, titulo: id, inicio: a(HOY, "20:00"), fin: null, zona: ZONA, imagen: null, precio: null, lugar_id: null, sitio_texto: "Foro", sitio_reservado: false, lugar: null, creado_en: "2026-09-01T00:00:00Z", van: 0, ...cambios };
}
const expo = (id: string, desde: string, hasta: string, cambios: Partial<EventoAgenda> = {}) => evento(id, { clase: "exposicion", titulo: id, inicio: a(desde, "00:00"), fin: a(hasta, "23:59"), ...cambios });

describe("portada: exposiciones", () => {
  // Cierra el miércoles 9 (últimos días); abrió el viernes 4 (nueva); publicada ayer aunque abrió hace un mes (nueva); abierta desde hace meses
  // y hasta enero (sigue abierta); otra igual que la persona marcó; otra destacada; una que ya cerró; un concierto.
  const cierra = expo("cierra", "2026-11-01", "2026-12-09");
  const abrio = expo("abrio", "2026-12-04", "2026-12-31");
  const publicada = expo("publicada", "2026-11-05", "2027-01-20", { creado_en: diasAntes(1) });
  const sigue = expo("sigue", "2026-09-01", "2027-01-10");
  const sigueTarde = expo("sigue-tarde", "2026-09-01", "2027-02-10");
  const marcada = expo("marcada", "2026-09-01", "2027-01-30");
  const destacada = expo("destacada", "2026-09-01", "2027-01-25");
  const cerrada = expo("cerrada", "2026-10-01", "2026-12-01");
  const concierto = evento("concierto");
  const todas = [sigueTarde, sigue, marcada, destacada, publicada, abrio, cierra, cerrada, concierto];
  const r = exposicionesDeLaPortada(todas, ahora, (id) => id === "marcada", new Set(["destacada"]));

  it("N cuenta todas las vigentes, sin las cerradas ni lo que no es exposición", () => {
    expect(r.total).toBe(7);
  });
  it("a la vista: últimos días, nuevas (abiertas o publicadas hace 7 días o menos), marcadas y destacadas; la que cierra antes primero", () => {
    expect(r.aLaVista.map((x) => [x.evento.id, x.motivo])).toEqual([
      ["cierra", "ultimos"],
      ["abrio", "nueva"],
      ["publicada", "nueva"],
      ["destacada", "destacada"],
      ["marcada", "marcada"],
    ]);
  });
  it("las demás se pliegan en «Siguen abiertas», también por cierre", () => {
    expect(r.plegadas.map((e) => e.id)).toEqual(["sigue", "sigue-tarde"]);
  });
  it("sin exposiciones no hay bloque", () => {
    expect(exposicionesDeLaPortada([concierto, cerrada], ahora)).toEqual({ total: 0, aLaVista: [], plegadas: [], contestadas: [] });
  });
  it("la nota: «Últimos días · hasta el …» y «Nueva · hasta el …»; nada para marcadas y destacadas", () => {
    expect(cuandoDeExposicion(cierra, "ultimos", ahora)).toBe("Últimos días · hasta el mié 9 de dic");
    expect(cuandoDeExposicion(abrio, "nueva", ahora)).toBe("Nueva · hasta el jue 31 de dic");
    expect(cuandoDeExposicion(marcada, "marcada", ahora)).toBeNull();
    expect(cuandoDeExposicion(destacada, "destacada", ahora)).toBeNull();
  });
  it("el conteo del plegado: «14 exposiciones», «1 exposición»", () => {
    expect(textoExposiciones(14)).toBe("14 exposiciones");
    expect(textoExposiciones(1)).toBe("1 exposición");
  });
  // OL-542 (founder, 2026-12-22: «para las exposiciones no tiene sentido que aparezca plegado, debemos mostrar aun que sea un poco de contenido»;
  // «Mínimo fijo de tres»).
  describe("mínimo a la vista (OL-542)", () => {
    const lejos = (id: string, hasta: string) => expo(id, "2026-09-01", hasta);
    const cinco = [lejos("e", "2027-03-01"), lejos("b", "2026-12-20"), lejos("d", "2027-02-01"), lejos("a", "2026-12-15"), lejos("c", "2027-01-10")];
    const conMinimo = (eventos: EventoAgenda[]) => exposicionesDeLaPortada(eventos, ahora, (id) => id === "marcada", new Set(["destacada"]), MINIMO_EXPOSICIONES_A_LA_VISTA);

    it("Inicio pide tres", () => {
      expect(MINIMO_EXPOSICIONES_A_LA_VISTA).toBe(3);
    });
    it("si ninguna cumple la regla, se ven las tres que cierran antes, sin nota, y el resto se pliega", () => {
      const x = conMinimo(cinco);
      expect(x.total).toBe(5);
      expect(x.aLaVista.map((v) => [v.evento.id, v.motivo])).toEqual([["a", "cierraAntes"], ["b", "cierraAntes"], ["c", "cierraAntes"]]);
      expect(x.plegadas.map((e) => e.id)).toEqual(["d", "e"]);
      expect(cuandoDeExposicion(x.aLaVista[0].evento, "cierraAntes", ahora)).toBeNull();
    });
    it("si cumple una sola, suben dos más: siempre hay tres", () => {
      const x = conMinimo([...cinco, cierra]);
      expect(x.aLaVista.map((v) => [v.evento.id, v.motivo])).toEqual([["cierra", "ultimos"], ["a", "cierraAntes"], ["b", "cierraAntes"]]);
      expect(x.plegadas.map((e) => e.id)).toEqual(["c", "d", "e"]);
    });
    it("las que suben se ordenan por cierre con las que cumplen, aunque una marcada cierre después", () => {
      // «marcada» cierra el 30 de enero; «a» y «b» cierran antes y van primero.
      const x = conMinimo([...cinco, marcada]);
      expect(x.aLaVista.map((v) => [v.evento.id, v.motivo])).toEqual([["a", "cierraAntes"], ["b", "cierraAntes"], ["marcada", "marcada"]]);
      expect(x.plegadas.map((e) => e.id)).toEqual(["c", "d", "e"]);
    });
    it("si ya cumplen tres o más, no sube ninguna", () => {
      const x = conMinimo(todas);
      expect(x.aLaVista.map((v) => v.evento.id)).toEqual(r.aLaVista.map((v) => v.evento.id));
      expect(x.plegadas.map((e) => e.id)).toEqual(["sigue", "sigue-tarde"]);
    });
    it("con tres o menos se ven todas y no queda nada plegado", () => {
      const x = conMinimo(cinco.slice(0, 2));
      expect(x.aLaVista.map((v) => v.evento.id)).toEqual(["b", "e"]);
      expect(x.plegadas).toEqual([]);
    });
    it("sin pedirlo (Artistas), todo sigue plegado", () => {
      const x = exposicionesDeLaPortada(cinco, ahora);
      expect(x.aLaVista).toEqual([]);
      expect(x.plegadas.map((e) => e.id)).toEqual(["a", "b", "c", "d", "e"]);
    });
    it("sin exposiciones sigue sin haber bloque", () => {
      expect(conMinimo([concierto, cerrada])).toEqual({ total: 0, aLaVista: [], plegadas: [], contestadas: [] });
    });
  });
  // OL-543 (founder, 2026-12-07: «No puedo declarar que ya las visité o quitarlas de ahí»; 2026-12-22: «retoma el pedido de hacer que el usuario
  // diga "Ya fui" a una exposición o taller»). Lo contestado sale antes de aplicar el mínimo: en su lugar sube otra.
  describe("lo contestado: «Ya fui» y «No me interesa» (OL-543)", () => {
    const lejos = (id: string, hasta: string) => expo(id, "2026-09-01", hasta);
    const cinco = [lejos("e", "2027-03-01"), lejos("b", "2026-12-20"), lejos("d", "2027-02-01"), lejos("a", "2026-12-15"), lejos("c", "2027-01-10")];
    const con = (eventos: EventoAgenda[], respuestas: Record<string, "fui" | "no_me_interesa">) =>
      exposicionesDeLaPortada(eventos, ahora, (id) => id === "marcada", new Set(["destacada"]), MINIMO_EXPOSICIONES_A_LA_VISTA, respuestas);

    it("la contestada sale del bloque, el total baja y sube otra para que sigan tres a la vista", () => {
      const x = con(cinco, { a: "fui" });
      expect(x.total).toBe(4);
      expect(x.aLaVista.map((v) => v.evento.id)).toEqual(["b", "c", "d"]);
      expect(x.plegadas.map((e) => e.id)).toEqual(["e"]);
      expect(x.contestadas.map((c) => [c.evento.id, c.respuesta])).toEqual([["a", "fui"]]);
    });
    it("«No me interesa» quita igual que «Ya fui»; las contestadas salen por cierre", () => {
      const x = con(cinco, { d: "no_me_interesa", a: "fui" });
      expect(x.total).toBe(3);
      expect(x.aLaVista.map((v) => v.evento.id)).toEqual(["b", "c", "e"]);
      expect(x.plegadas).toEqual([]);
      expect(x.contestadas.map((c) => [c.evento.id, c.respuesta])).toEqual([["a", "fui"], ["d", "no_me_interesa"]]);
    });
    it("también sale la que estaba a la vista por su regla: en últimos días, nueva, marcada o destacada", () => {
      const x = con(todas, { cierra: "fui", marcada: "no_me_interesa", destacada: "fui", abrio: "no_me_interesa" });
      expect(x.total).toBe(3);
      expect(x.aLaVista.map((v) => [v.evento.id, v.motivo])).toEqual([["sigue", "cierraAntes"], ["publicada", "nueva"], ["sigue-tarde", "cierraAntes"]]);
      expect(x.contestadas.map((c) => c.evento.id)).toEqual(["cierra", "abrio", "destacada", "marcada"]);
    });
    it("contestadas todas, el bloque queda sin renglones pero con lo contestado (para poder deshacer)", () => {
      const x = con(cinco.slice(0, 2), { e: "fui", b: "no_me_interesa" });
      expect(x).toMatchObject({ total: 0, aLaVista: [], plegadas: [] });
      expect(x.contestadas).toHaveLength(2);
    });
    it("lo contestado de una exposición que ya cerró, o de lo que no es exposición, no cuenta en el pie", () => {
      const x = con([...cinco, cerrada, concierto], { cerrada: "fui", concierto: "no_me_interesa", "no-existe": "fui" });
      expect(x.total).toBe(5);
      expect(x.contestadas).toEqual([]);
    });
    it("sin respuestas (el parámetro por omisión), nada cambia", () => {
      expect(con(cinco, {})).toEqual({ ...exposicionesDeLaPortada(cinco, ahora, (id) => id === "marcada", new Set(["destacada"]), MINIMO_EXPOSICIONES_A_LA_VISTA), contestadas: [] });
    });
  });
  it("una exposición que cierra justo a los 7 días está en sus últimos días; a los 8, no", () => {
    const siete = expo("siete", "2026-09-01", "2026-12-14");
    const ocho = expo("ocho", "2026-09-01", "2026-12-15");
    const x = exposicionesDeLaPortada([siete, ocho], ahora);
    expect(x.aLaVista.map((v) => v.evento.id)).toEqual(["siete"]);
    expect(x.plegadas.map((e) => e.id)).toEqual(["ocho"]);
  });
});

describe("portada: los días", () => {
  it("diasEntre cuenta días de calendario", () => {
    expect(diasEntre("2026-12-07", "2026-12-09")).toBe(2);
    expect(diasEntre("2026-12-31", "2027-01-01")).toBe(1);
  });
  it("hoy va aparte; los siguientes en orden", () => {
    const lista = [evento("hoy"), evento("jue", { inicio: a("2026-12-10", "19:00") }), evento("mar", { inicio: a("2026-12-08", "19:00") })];
    const { hoy, siguientes } = diasDeLaPortada(lista, HOY, ahora);
    expect(hoy?.eventos.map((e) => e.id)).toEqual(["hoy"]);
    expect(siguientes.map((g) => g.clave)).toEqual(["2026-12-08", "2026-12-10"]);
  });
  describe("los días sin lo contestado (OL-543: «···» en los renglones de un taller)", () => {
    // Un taller con sesiones el miércoles 9 y el jueves 10 (una entrada por sesión, como las da la agenda), un concierto el 9 y otro taller el 12.
    const sesion = (id: string, dia: string) => evento(id, { clase: "taller", inicio: a(dia, "17:00"), fin: a(dia, "19:00") });
    const lista = [evento("concierto", { inicio: a("2026-12-09", "20:00") }), sesion("grabado", "2026-12-09"), sesion("grabado", "2026-12-10"), sesion("barro", "2026-12-12")];

    it("el taller contestado sale con todas sus sesiones y se devuelve una sola vez, con su respuesta", () => {
      const x = diasSinLoContestado(lista, { grabado: "fui" });
      expect(x.lista.map((e) => e.id)).toEqual(["concierto", "barro"]);
      expect(x.contestadas.map((c) => [c.evento.id, c.respuesta])).toEqual([["grabado", "fui"]]);
    });
    it("el día que solo tenía ese taller deja de salir en la portada", () => {
      const { siguientes } = diasDeLaPortada(diasSinLoContestado(lista, { grabado: "no_me_interesa" }).lista, HOY, ahora);
      expect(siguientes.map((g) => [g.clave, g.eventos.map((e) => e.id)])).toEqual([["2026-12-09", ["concierto"]], ["2026-12-12", ["barro"]]]);
    });
    it("varios contestados, en el orden en que salían", () => {
      const x = diasSinLoContestado(lista, { barro: "no_me_interesa", grabado: "fui" });
      expect(x.lista.map((e) => e.id)).toEqual(["concierto"]);
      expect(x.contestadas.map((c) => [c.evento.id, c.respuesta])).toEqual([["grabado", "fui"], ["barro", "no_me_interesa"]]);
    });
    it("lo contestado que ya no sale (terminó, o es de otra ciudad) no cuenta; sin respuestas, la lista entera", () => {
      expect(diasSinLoContestado(lista, { "ya-termino": "fui" })).toEqual({ lista, contestadas: [] });
      expect(diasSinLoContestado(lista)).toEqual({ lista, contestadas: [] });
    });
  });
  it("de entrada, de mañana a hoy + 6, solo días con eventos; «Ver más días» suma 7 a partir del siguiente con eventos", () => {
    const claves = ["2026-12-07", "2026-12-08", "2026-12-10", "2026-12-13", "2026-12-14", "2026-12-20", "2027-01-15"];
    const v0 = ventanaDeDias(claves, HOY);
    expect(v0).toEqual({ dias: ["2026-12-08", "2026-12-10", "2026-12-13"], primerBloque: "2026-12-13", hasta: "2026-12-13", hayMas: true });
    const v1 = ventanaDeDias(claves, HOY, 1);
    expect(v1.dias).toEqual(["2026-12-08", "2026-12-10", "2026-12-13", "2026-12-14", "2026-12-20"]);
    expect(v1.hasta).toBe("2026-12-20");
    expect(v1.hayMas).toBe(true);
    // Un toque nunca añade nada vacío: salta hasta el 15 de enero.
    const v2 = ventanaDeDias(claves, HOY, 2);
    expect(v2.dias.at(-1)).toBe("2027-01-15");
    expect(v2.hayMas).toBe(false);
    expect(ventanaDeDias(claves, HOY, 5)).toEqual(v2);
  });
  it("si esta semana no tiene nada, la lista empieza en el primer día con eventos (sustituye a «Más adelante»)", () => {
    const v = ventanaDeDias(["2026-12-20", "2026-12-24", "2026-12-28"], HOY);
    expect(v.dias).toEqual(["2026-12-20", "2026-12-24"]);
    expect(v.primerBloque).toBe("2026-12-26");
    expect(v.hayMas).toBe(true);
  });
  it("sin días con eventos, nada y sin «Ver más días»", () => {
    expect(ventanaDeDias([HOY], HOY)).toEqual({ dias: [], primerBloque: "2026-12-13", hasta: "2026-12-13", hayMas: false });
  });
  it("abierto: el primer día con eventos; de lunes a miércoles, los demás plegados", () => {
    expect(diaAbierto("2026-12-08", HOY, "2026-12-08")).toBe(true);
    expect(diaAbierto("2026-12-12", HOY, "2026-12-08")).toBe(false);
    expect(diaAbierto("2026-12-13", HOY, "2026-12-08")).toBe(false);
    expect(diaAbierto("2026-12-12", "2026-12-09", "2026-12-10")).toBe(false);
  });
  it("de jueves a domingo, también lo que falte del fin de semana (viernes, sábado y domingo, OL-532); no el de la que sigue", () => {
    const jueves = "2026-12-10";
    expect(diaAbierto("2026-12-11", jueves, "2026-12-11")).toBe(true);
    expect(diaAbierto("2026-12-11", "2026-12-09", "2026-12-10")).toBe(false); // el miércoles aún no
    expect(diaAbierto("2026-12-12", jueves, "2026-12-11")).toBe(true);
    expect(diaAbierto("2026-12-13", jueves, "2026-12-11")).toBe(true);
    expect(diaAbierto("2026-12-14", jueves, "2026-12-11")).toBe(false);
    expect(diaAbierto("2026-12-19", jueves, "2026-12-11")).toBe(false);
    const sabado = "2026-12-12";
    expect(diaAbierto("2026-12-13", sabado, "2026-12-15")).toBe(true);
    // El domingo, el fin de semana que cierra es hoy: el siguiente sábado no se abre.
    expect(diaAbierto("2026-12-19", "2026-12-13", "2026-12-15")).toBe(false);
  });
  it("el renglón de un día: cuántos, de la primera a la última hora, y «vas a N» si vas", () => {
    const dia = [evento("x", { inicio: a("2026-12-09", "20:00") }), evento("y", { inicio: a("2026-12-09", "16:00") }), evento("z", { inicio: a("2026-12-09", "18:00") })];
    expect(resumenDelDia(dia)).toBe("3 eventos · 4:00–8:00 pm");
    expect(resumenDelDia(dia, 1)).toBe("3 eventos · 4:00–8:00 pm · vas a 1");
    expect(resumenDelDia([dia[0]])).toBe("1 evento · 8:00 pm");
    expect(resumenDelDia([evento("m", { inicio: a("2026-12-09", "10:00") }), dia[0]])).toBe("2 eventos · 10:00 am–8:00 pm");
  });
});

describe("portada: piezas de un día", () => {
  const fest = evento("fest", { clase: "festival", titulo: "Festival", inicio: a("2026-12-08", "17:00"), fin: a("2026-12-13", "22:00"), programa: { registrados: 4 } });
  const acto = (id: string, dia: string, hora: string) => evento(id, { evento_padre_id: "fest", inicio: a(dia, hora) });
  const marcos = marcosDe([fest]);

  it("un festival con 2 actos o más ese día es un solo renglón con «N actividades · rango»", () => {
    const actos = [acto("a1", "2026-12-08", "17:00"), acto("a2", "2026-12-08", "19:00"), acto("a3", "2026-12-08", "18:00")];
    const piezas = piezasDelDia([...actos, evento("suelto", { inicio: a("2026-12-08", "20:00") })], marcos);
    const festival = piezas.find((p) => p.tipo === "festival");
    expect(festival && festival.tipo === "festival" ? festival.actos.length : 0).toBe(3);
    expect(resumenDeFestival(actos)).toBe("3 actividades · 5:00–7:00 pm");
    expect(resumenDeFestival([actos[0]])).toBe("1 actividad · 5:00 pm");
  });
  it("con un solo acto ese día, sale el acto como renglón", () => {
    const piezas = piezasDelDia([acto("solo", "2026-12-09", "18:00")], marcos);
    expect(piezas).toEqual([{ tipo: "renglon", evento: expect.objectContaining({ id: "solo" }) }]);
  });
  it("lo destacado vigente va primero en su día, también dentro de los actos", () => {
    const piezas = piezasDelDia(
      [evento("p", { inicio: a("2026-12-08", "16:00") }), evento("q", { inicio: a("2026-12-08", "21:00") }), acto("a1", "2026-12-08", "17:00"), acto("a2", "2026-12-08", "19:00")],
      marcos,
      new Set(["q", "a2"]),
    );
    const ids = piezas.map((p) => (p.tipo === "renglon" ? p.evento.id : `${p.marco.id}[${p.actos.map((x) => x.id).join(",")}]`));
    expect(ids[0]).toBe("q");
    expect(ids[1]).toBe("fest[a2,a1]");
    expect(ids[2]).toBe("p");
  });
  it("más de 5 piezas: se ven 4 y el resto tras «Ver N más»; 5 o menos, todas", () => {
    expect(partirDia([1, 2, 3, 4, 5, 6, 7])).toEqual({ vista: [1, 2, 3, 4], resto: [5, 6, 7] });
    expect(partirDia([1, 2, 3, 4, 5])).toEqual({ vista: [1, 2, 3, 4, 5], resto: [] });
  });
  it("primeroLoDestacado no cambia el orden de lo demás", () => {
    expect(primeroLoDestacado([1, 2, 3, 4, 5], (n) => n % 2 === 0)).toEqual([2, 4, 1, 3, 5]);
  });
});

describe("portada: destacados vigentes", () => {
  const d = (id: string, cambios: Partial<{ motivo: string; hasta: string | null; desde: string | null }> = {}) => ({ id, motivo: "elegido", hasta: null, van: 0, desde: diasAntes(2), ...cambios }) as Parameters<typeof destacadoVigente>[0];
  it("sube lo elegido hace 7 días o menos, dentro de su «hasta»", () => {
    expect(destacadoVigente(d("a"), ahora)).toBe(true);
    expect(destacadoVigente(d("b", { desde: diasAntes(7) }), ahora)).toBe(true);
    expect(destacadoVigente(d("c", { desde: diasAntes(8) }), ahora)).toBe(false);
    expect(destacadoVigente(d("d", { hasta: diasAntes(1) }), ahora)).toBe(false);
    expect(destacadoVigente(d("e", { hasta: new Date(ahora.getTime() + 86400000).toISOString() }), ahora)).toBe(true);
  });
  it("sin la fecha en que se eligió, o si no lo eligió la administración, no sube", () => {
    expect(destacadoVigente(d("f", { desde: null }), ahora)).toBe(false);
    expect(destacadoVigente(d("g", { motivo: "asistentes" }), ahora)).toBe(false);
  });
  it("el conjunto de ids", () => {
    expect([...destacadosVigentes([d("a"), d("c", { desde: diasAntes(30) })], ahora)]).toEqual(["a"]);
  });
});

describe("portada: recién anunciado", () => {
  const nuevo = (id: string, dia: string, cambios: Partial<EventoAgenda> = {}) => evento(id, { inicio: a(dia, "20:00"), creado_en: diasAntes(1), ...cambios });
  it("lo publicado hace 7 días o menos que pasa después de lo que enseña la portada, sin festivales", () => {
    const lista = [
      nuevo("en-la-semana", "2026-12-10"),
      nuevo("despues", "2026-12-18"),
      nuevo("mucho-despues", "2027-01-08"),
      nuevo("viejo", "2026-12-19", { creado_en: diasAntes(20) }),
      nuevo("fest", "2026-12-20", { clase: "festival", fin: a("2026-12-22", "22:00") }),
    ];
    expect(recienAnunciado(lista, "2026-12-13", ahora).map((e) => e.id).toSorted()).toEqual(["despues", "mucho-despues"]);
  });
});
