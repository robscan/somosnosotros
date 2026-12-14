import { describe, expect, it } from "vitest";
import type { ArtistaResumen } from "./artistas";
import { citasDe, cumpleFiltro, destacadoArtistaVigente, eventoEstaSemana, mejorCita, portadaDeArtistas, semanaDeArtistas, TOPE_SEMANA, topeDeSemana, type AparicionSemana, type DestacadoArtista, type EventoSemana, type FichaSemana } from "./portadaArtistas";

// Sábado 12 de diciembre de 2026, 12:00 en San Luis Potosí (UTC−6).
const AHORA = new Date("2026-12-12T18:00:00Z");
const ZONA = "America/Mexico_City";
const DIA = 86400000;
const hace = (dias: number) => new Date(AHORA.getTime() - dias * DIA).toISOString();
/** Un instante local de San Luis: `dias` desde hoy, a esa hora. */
const local = (dias: number, hora = "18:00") => {
  const d = new Date(`2026-12-12T${hora}:00-06:00`);
  return new Date(d.getTime() + dias * DIA).toISOString();
};

const ficha = (id: string, extra: Partial<FichaSemana> = {}): FichaSemana => ({ id, slug: id, nombre: id, disciplina: "musica", detalle: "Rock", tipo: "solista", foto: `https://img/${id}.jpg`, visible: true, ...extra });
let n = 0;
const evento = (extra: Partial<EventoSemana> = {}): EventoSemana => {
  n += 1;
  const inicio = extra.inicio ?? local(1);
  // Con su fin (2 horas): el cuándo dice solo la hora de inicio, «Mañana · 6:00 pm», sin el rango (gestor, OL-528, como el prototipo firmado).
  return { id: `e${n}`, titulo: `Evento ${n}`, inicio, fin: new Date(Date.parse(inicio) + 2 * 3600000).toISOString(), termina: new Date(Date.parse(inicio) + 3 * 3600000).toISOString(), zona: ZONA, clase: "puntual", creado_en: hace(30), visible: true, lugar_id: "l1", lugar: { visible: true, privado: false }, sitio: "CEART San Luis", ...extra };
};
/** Una exposición abierta de `desde` a `hasta` (días desde hoy). */
const expo = (desde: number, hasta: number, extra: Partial<EventoSemana> = {}): EventoSemana => evento({ clase: "exposicion", inicio: local(desde, "10:00"), fin: local(hasta, "23:59"), termina: local(hasta, "23:59"), ...extra });
const ap = (artista: FichaSemana, e: EventoSemana): AparicionSemana => ({ artista, evento: e });
const resumen = (f: FichaSemana): ArtistaResumen => ({ id: f.id, slug: f.slug, nombre: f.nombre, disciplina: f.disciplina, detalle: f.detalle, tipo: f.tipo, foto: f.foto });
const elegido = (id: string, diasDesde: number, extra: Partial<DestacadoArtista> = {}): DestacadoArtista => ({ id, motivo: "elegido", hasta: local(14), van: 0, novedad_id: null, proveedor: null, novedad_creado_en: null, desde: hace(diasDesde), ...extra });
const SIN_FILTRO = { hace: null, que: null };

describe("Artistas: la semana (OL-528)", () => {
  it("entra lo de hoy al día +6 y lo que está en curso; no lo que ya terminó ni lo de dentro de 7 días", () => {
    expect(eventoEstaSemana(evento({ inicio: local(0, "20:00") }), AHORA)).toBe(true);
    expect(eventoEstaSemana(evento({ inicio: local(6, "20:00") }), AHORA)).toBe(true);
    expect(eventoEstaSemana(evento({ inicio: local(7, "10:00") }), AHORA)).toBe(false);
    expect(eventoEstaSemana(evento({ inicio: local(0, "11:00"), termina: local(0, "14:00") }), AHORA)).toBe(true);
    expect(eventoEstaSemana(evento({ inicio: local(0, "08:00"), termina: local(0, "11:00") }), AHORA)).toBe(false);
  });

  it("cuenta a quien viene de otra ciudad y a quien no tiene foto (sale con el símbolo SN); no a lo oculto ni a lo de un lugar privado", () => {
    const fuera = ficha("joca", { foto: null });
    const oculto = ficha("oculto", { visible: false });
    const privado = ficha("privado");
    const { aLaVista } = semanaDeArtistas([ap(fuera, evento()), ap(oculto, evento()), ap(privado, evento({ lugar: { visible: true, privado: true } }))], AHORA);
    expect(aLaVista.map((r) => r.artista.id)).toEqual(["joca"]);
    expect(aLaVista[0].artista.foto).toBeNull();
  });

  it("cada artista sale una vez, con lo más pronto, y la lista va por fecha y dice cuándo y dónde", () => {
    const a = ficha("tres60");
    const b = ficha("yanel");
    const c = ficha("cristina");
    const { aLaVista } = semanaDeArtistas(
      [ap(a, evento({ inicio: local(4, "19:00") })), ap(a, evento({ inicio: local(1, "18:00"), titulo: "Sueño de Navidad" })), ap(b, evento({ inicio: local(1, "11:00") })), ap(c, expo(-40, 3, { titulo: "Improntas de la memoria" }))],
      AHORA,
    );
    expect(aLaVista.map((r) => r.artista.id)).toEqual(["yanel", "tres60", "cristina"]);
    expect(aLaVista[1].cita).toMatchObject({ cuando: "Mañana · 6:00 pm", motivo: "fecha", evento: { titulo: "Sueño de Navidad", sitio: "CEART San Luis" } });
    expect(aLaVista[2].cita).toMatchObject({ cuando: "Últimos días · hasta el mar 15 de dic", motivo: "ultimos" });
  });
});

describe("Artistas: lo que dura se pliega (OL-528)", () => {
  it("a la vista, las exposiciones que cierran en 7 días o menos o abrieron en los últimos 7; las demás, en «Siguen en exposición»", () => {
    const cierra = ficha("cierra");
    const nueva = ficha("nueva");
    const larga = ficha("larga");
    const otraLarga = ficha("otra-larga");
    const { aLaVista, siguen } = semanaDeArtistas([ap(cierra, expo(-30, 7)), ap(nueva, expo(-3, 60)), ap(larga, expo(-30, 50)), ap(otraLarga, expo(-30, 43))], AHORA);
    expect(aLaVista.map((r) => [r.artista.id, r.cita.motivo])).toEqual([
      ["nueva", "nueva"],
      ["cierra", "ultimos"],
    ]);
    // La que cierra antes, primero; dicen hasta cuándo.
    expect(siguen.map((r) => r.artista.id)).toEqual(["otra-larga", "larga"]);
    expect(siguen[0].cita.cuando).toBe("Hasta el dom 24 de ene de 2027");
  });

  it("quien expone en una larga y además tiene una fecha esta semana sale con la fecha y no se repite en el plegado", () => {
    const a = ficha("a");
    const citas = citasDe([expo(-30, 50), evento({ inicio: local(2, "19:00") })], AHORA);
    expect(mejorCita(citas)?.motivo).toBe("fecha");
    const { aLaVista, siguen } = semanaDeArtistas([ap(a, expo(-30, 50)), ap(a, evento({ inicio: local(2, "19:00") }))], AHORA);
    expect(aLaVista.map((r) => r.artista.id)).toEqual(["a"]);
    expect(siguen).toEqual([]);
  });
});

describe("Artistas: los destacados caducan (OL-528)", () => {
  it("el elegido por la administración, 7 días o menos desde que se eligió; sin la fecha no sale", () => {
    expect(destacadoArtistaVigente(elegido("x", 6), AHORA)).toBe(true);
    expect(destacadoArtistaVigente(elegido("x", 8), AHORA)).toBe(false);
    expect(destacadoArtistaVigente(elegido("x", 2, { desde: null }), AHORA)).toBe(false);
    expect(destacadoArtistaVigente(elegido("x", 2, { hasta: hace(1) }), AHORA)).toBe(false);
  });
  it("la novedad, de los últimos 7 días; por asistentes, 3 personas o más", () => {
    const novedad = (dias: number): DestacadoArtista => ({ id: "x", motivo: "novedad", hasta: null, van: 0, novedad_id: "n", proveedor: "youtube", novedad_creado_en: hace(dias) });
    expect(destacadoArtistaVigente(novedad(6.9), AHORA)).toBe(true);
    expect(destacadoArtistaVigente(novedad(7), AHORA)).toBe(false);
    const asistentes = (van: number): DestacadoArtista => ({ id: "x", motivo: "asistentes", hasta: null, van, novedad_id: null, proveedor: null, novedad_creado_en: null });
    expect(destacadoArtistaVigente(asistentes(3), AHORA)).toBe(true);
    expect(destacadoArtistaVigente(asistentes(2), AHORA)).toBe(false);
  });
  it("sin foto no entra; lo caducado no sale; se respeta el orden de la tira", () => {
    const conFoto = ficha("hutch");
    const sinFoto = ficha("sin-foto", { foto: null });
    const viejo = ficha("viejo");
    const laura = ficha("laura");
    const p = portadaDeArtistas({ tira: [elegido("laura", 1), elegido("sin-foto", 1), elegido("viejo", 20), elegido("hutch", 3)], fichas: [conFoto, sinFoto, viejo, laura].map(resumen), apariciones: [], filtro: SIN_FILTRO, ahora: AHORA });
    expect(p.destacados.map((t) => t.id)).toEqual(["laura", "hutch"]);
  });
});

describe("Artistas: nada se repite y el orden de los bloques (OL-528)", () => {
  it("un destacado con fecha esta semana se queda en destacados con su fecha en la tarjeta y no sale en la semana", () => {
    const hutch = ficha("hutch");
    const otro = ficha("otro");
    const p = portadaDeArtistas({ tira: [elegido("hutch", 1)], fichas: [resumen(hutch)], apariciones: [ap(hutch, evento({ inicio: local(1, "18:00") })), ap(otro, evento({ inicio: local(2) }))], filtro: SIN_FILTRO, ahora: AHORA });
    expect(p.destacados).toHaveLength(1);
    expect(p.destacados[0]).toMatchObject({ id: "hutch", detalle: "Mañana · 6:00 pm", cuando: true });
    expect(p.semana.map((r) => r.artista.id)).toEqual(["otro"]);
  });
  it("un destacado sin fecha esta semana lleva su género, sin fecha", () => {
    const hutch = ficha("hutch", { detalle: "DJ de post-punk" });
    const p = portadaDeArtistas({ tira: [elegido("hutch", 1)], fichas: [resumen(hutch)], apariciones: [], filtro: SIN_FILTRO, ahora: AHORA });
    expect(p.destacados[0].cuando).toBeUndefined();
    expect(p.destacados[0].genero).toBe("DJ de post-punk");
  });
  it("con 3 artistas o más esta semana, la semana va primero; con menos, los destacados", () => {
    const semana = ["a", "b", "c"].map((id, i) => ap(ficha(id), evento({ inicio: local(i + 1) })));
    const con3 = portadaDeArtistas({ tira: [elegido("d", 1)], fichas: [resumen(ficha("d"))], apariciones: semana, filtro: SIN_FILTRO, ahora: AHORA });
    expect(con3.semanaPrimero).toBe(true);
    const con2 = portadaDeArtistas({ tira: [elegido("d", 1)], fichas: [resumen(ficha("d"))], apariciones: semana.slice(0, 2), filtro: SIN_FILTRO, ahora: AHORA });
    expect(con2.semanaPrimero).toBe(false);
    // Lo que queda tras quitar a los destacados es lo que cuenta: 3 con uno destacado son 2.
    const conDestacado = portadaDeArtistas({ tira: [elegido("a", 1)], fichas: [resumen(ficha("a"))], apariciones: semana, filtro: SIN_FILTRO, ahora: AHORA });
    expect(conDestacado.semana).toHaveLength(2);
    expect(conDestacado.semanaPrimero).toBe(false);
    // Lo que solo sigue en exposición no cuenta para el orden.
    const plegadas = ["a", "b", "c"].map((id) => ap(ficha(id), expo(-30, 50)));
    expect(portadaDeArtistas({ tira: [], fichas: [], apariciones: plegadas, filtro: SIN_FILTRO, ahora: AHORA }).semanaPrimero).toBe(false);
  });
  it("lo vacío no se ve: sin destacados vigentes ni semana, todo vacío", () => {
    const p = portadaDeArtistas({ tira: [elegido("a", 30)], fichas: [resumen(ficha("a"))], apariciones: [], filtro: SIN_FILTRO, ahora: AHORA });
    expect(p).toEqual({ destacados: [], semana: [], siguen: [], semanaPrimero: false });
  });
});

describe("Artistas: los filtros valen para los grupos (OL-528)", () => {
  it("disciplina y detalle filtran destacados, semana y plegado; el grupo que queda vacío desaparece", () => {
    const musica = ficha("musica", { disciplina: "musica", detalle: "Rock" });
    const teatro = ficha("teatro", { disciplina: "teatro", detalle: "Clown" });
    const pintura = ficha("pintura", { disciplina: "artes_visuales", detalle: "Pintura" });
    const datos = { tira: [elegido("teatro", 1)], fichas: [resumen(teatro)], apariciones: [ap(musica, evento()), ap(pintura, expo(-30, 50))], ahora: AHORA };
    const soloMusica = portadaDeArtistas({ ...datos, filtro: { hace: "musica", que: null } });
    expect(soloMusica.destacados).toEqual([]);
    expect(soloMusica.semana.map((r) => r.artista.id)).toEqual(["musica"]);
    expect(soloMusica.siguen).toEqual([]);
    const soloClown = portadaDeArtistas({ ...datos, filtro: { hace: "teatro", que: "clown" } });
    expect(soloClown.destacados.map((t) => t.id)).toEqual(["teatro"]);
    expect(soloClown.semana).toEqual([]);
  });
  it("el detalle se compara sin mayúsculas, como `ilike`", () => {
    expect(cumpleFiltro({ disciplina: "musica", detalle: "Rock" }, { hace: "musica", que: "rock" })).toBe(true);
    expect(cumpleFiltro({ disciplina: "musica", detalle: "Rock" }, { hace: "musica", que: "jazz" })).toBe(false);
    expect(cumpleFiltro({ disciplina: "musica", detalle: null }, { hace: null, que: null })).toBe(true);
  });
});

describe("Artistas: el tope de «Con eventos esta semana» (OL-528)", () => {
  /**
   * `total` artistas, cada uno con un evento a su hora (de 10:00 en adelante, un minuto tras otro, repartidos en 6 días), y foto los de `conFoto`
   * (posiciones en el orden de fecha). Como en producción el 14 de diciembre: Ciudad de México 177 (2 con foto), San Luis Potosí 32 (9 con foto).
   */
  const aEscala = (total: number, conFoto: readonly number[]) => {
    const apariciones = Array.from({ length: total }, (_, i) => {
      const dia = 1 + Math.floor(i / 30);
      const minutos = 10 * 60 + (i % 30) * 10;
      const hora = `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
      const id = `a${String(i).padStart(3, "0")}`;
      return ap(ficha(id, { foto: conFoto.includes(i) ? `https://img/${id}.jpg` : null }), evento({ inicio: local(dia, hora) }));
    });
    return semanaDeArtistas(apariciones, AHORA).aLaVista;
  };
  const ids = (rs: readonly { artista: { id: string } }[]) => rs.map((r) => r.artista.id);

  it("el tope es 8", () => {
    expect(TOPE_SEMANA).toBe(8);
  });

  it("177 artistas, 2 con foto: se ven 8 (los 2 con foto y los 6 primeros por fecha sin foto), en orden de fecha; 169 tras «Ver más»", () => {
    const semana = aEscala(177, [40, 150]);
    expect(semana).toHaveLength(177);
    const { vista, resto } = topeDeSemana(semana);
    expect(vista).toHaveLength(8);
    expect(resto).toHaveLength(169);
    expect(ids(vista)).toEqual(["a000", "a001", "a002", "a003", "a004", "a005", "a040", "a150"]);
    // Lo elegido y lo que espera, cada uno en el orden de fecha de la semana, sin repetirse ni perderse.
    const orden = ids(semana);
    expect(ids(resto)).toEqual(orden.filter((id) => !ids(vista).includes(id)));
    expect(new Set([...ids(vista), ...ids(resto)]).size).toBe(177);
  });

  it("32 artistas, 9 con foto: se ven 8, todos con foto (los 8 primeros con foto por fecha), en orden de fecha", () => {
    const conFoto = [2, 5, 9, 13, 17, 21, 25, 28, 31];
    const semana = aEscala(32, conFoto);
    const { vista, resto } = topeDeSemana(semana);
    expect(vista).toHaveLength(8);
    expect(vista.every((r) => r.artista.foto)).toBe(true);
    expect(ids(vista)).toEqual(conFoto.slice(0, 8).map((i) => `a${String(i).padStart(3, "0")}`));
    expect(resto).toHaveLength(24);
    // El noveno con foto espera con los demás, en su lugar por fecha.
    expect(ids(resto)).toContain("a031");
    expect(ids(resto)).toEqual(ids(semana).filter((id) => !ids(vista).includes(id)));
  });

  it("8 exactos: todos a la vista, sin «Ver más»", () => {
    const semana = aEscala(8, []);
    expect(topeDeSemana(semana)).toEqual({ vista: semana, resto: [] });
  });

  it("9: se ven 8 y queda 1 («Ver 1 más»); el que espera es el último por fecha si nadie tiene foto", () => {
    const { vista, resto } = topeDeSemana(aEscala(9, []));
    expect(vista).toHaveLength(8);
    expect(ids(resto)).toEqual(["a008"]);
  });

  it("con foto primero: el único con foto, aunque sea el último por fecha, entra y se pinta en su lugar (al final)", () => {
    const { vista, resto } = topeDeSemana(aEscala(9, [8]));
    expect(ids(vista)).toEqual(["a000", "a001", "a002", "a003", "a004", "a005", "a006", "a008"]);
    expect(ids(resto)).toEqual(["a007"]);
  });

  it("la cuenta del título es el total: portadaDeArtistas no recorta la semana", () => {
    const semana = aEscala(177, [40, 150]);
    const apariciones = semana.map((r) => ap(r.artista, evento({ inicio: local(1), id: r.cita.evento.id })));
    const portada = portadaDeArtistas({ tira: [], fichas: [], apariciones, filtro: SIN_FILTRO, ahora: AHORA });
    expect(portada.semana).toHaveLength(177);
    expect(portada.semanaPrimero).toBe(true);
  });
});

describe("Artistas: correcciones del gestor con datos reales (OL-528)", () => {
  /** Una temporada de teatro como las de Ciudad de México: empezó hace 53 días a las 8:00 pm y termina en 3 días a las 9:30 pm, `clase` puntual. */
  const temporada = (extra: Partial<EventoSemana> = {}) => evento({ titulo: "Los monólogos de la vagina", inicio: local(-53, "20:00"), fin: local(3, "21:30"), termina: local(3, "21:30"), ...extra });

  it("una temporada en curso no dice su arranque sino hasta cuándo sigue", () => {
    const [cita] = citasDe([temporada()], AHORA);
    expect(cita.motivo).toBe("temporada");
    expect(cita.cuando).toBe("Hasta el mar 15 de dic");
    expect(cita.cuando).not.toMatch(/oct/);
  });

  it("lo que empezó hoy y sigue esta noche conserva «Hoy · hora»", () => {
    const ahoraTarde = new Date("2026-12-12T21:00:00Z"); // 3:00 pm local
    const [cita] = citasDe([evento({ inicio: local(0, "13:00"), fin: local(0, "22:00"), termina: local(0, "22:00") })], ahoraTarde);
    expect(cita).toMatchObject({ motivo: "fecha", cuando: "Hoy · 1:00 pm" });
  });

  it("lo que tiene fecha propia esta semana va antes que una temporada que solo sigue en cartelera (y quien tiene las dos sale con su fecha)", () => {
    const elenco = ficha("elenco");
    const funcion = ficha("funcion");
    const jueves = ficha("jueves");
    const doble = ficha("doble");
    const { aLaVista } = semanaDeArtistas(
      [ap(elenco, temporada()), ap(funcion, evento({ inicio: local(0, "19:30") })), ap(jueves, evento({ inicio: local(5, "20:00") })), ap(doble, temporada()), ap(doble, evento({ inicio: local(4, "18:00"), titulo: "Lectura" }))],
      AHORA,
    );
    expect(aLaVista.map((r) => r.artista.id)).toEqual(["funcion", "doble", "jueves", "elenco"]);
    expect(aLaVista[0].cita.cuando).toBe("Hoy · 7:30 pm");
    expect(aLaVista[1].cita.evento.titulo).toBe("Lectura");
  });

  it("el tope: 15 artistas de un evento y 6 eventos de un artista → a la vista, 7 eventos distintos", () => {
    const obra = temporada({ id: "obra" });
    const apariciones = [
      ...Array.from({ length: 15 }, (_, i) => ap(ficha(`elenco${String(i).padStart(2, "0")}`, { foto: null }), obra)),
      ...Array.from({ length: 6 }, (_, i) => ap(ficha(`solo${i}`, { foto: null }), evento({ id: `solo-e${i}`, inicio: local(1 + (i % 5), "19:00") }))),
    ];
    const semana = semanaDeArtistas(apariciones, AHORA).aLaVista;
    expect(semana).toHaveLength(21);
    const { vista, resto } = topeDeSemana(semana);
    expect(vista).toHaveLength(8);
    expect(new Set(vista.map((r) => r.cita.evento.id)).size).toBe(7);
    expect(resto).toHaveLength(13);
    // Pintados en orden de fecha: las 6 fechas propias y después dos del elenco.
    expect(vista.map((r) => r.cita.evento.id).slice(-2)).toEqual(["obra", "obra"]);
  });

  it("con fotos, las fotos siguen primero aunque sean del mismo evento", () => {
    const obra = temporada({ id: "obra" });
    const apariciones = [
      ...Array.from({ length: 10 }, (_, i) => ap(ficha(`elenco${i}`, { foto: i < 3 ? `https://img/${i}.jpg` : null }), obra)),
      ...Array.from({ length: 6 }, (_, i) => ap(ficha(`solo${i}`, { foto: null }), evento({ id: `solo-e${i}`, inicio: local(1 + (i % 5), "19:00") }))),
    ];
    const { vista } = topeDeSemana(semanaDeArtistas(apariciones, AHORA).aLaVista);
    const ids = vista.map((r) => r.artista.id);
    expect(ids.filter((id) => ["elenco0", "elenco1", "elenco2"].includes(id))).toHaveLength(3);
    // Los otros 5: un artista por evento, de los que no tienen foto.
    expect(new Set(vista.filter((r) => !r.artista.foto).map((r) => r.cita.evento.id)).size).toBe(5);
  });
});
