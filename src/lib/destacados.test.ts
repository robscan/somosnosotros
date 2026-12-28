import { describe, expect, it } from "vitest";
import type { EventoAgenda } from "./agenda";
import type { ArtistaLista } from "./artistas";
import { decididoVigente, enOrden, fechasValidas, opcionDestacar, ordenarTarjetasPorFoto, puedeDestacarse, SIN_DECIDIR, tarjetaArtista, tarjetaEvento, tarjetaLugar, textoDestacar, textoHecho, textoMotivo, type Destacado } from "./destacados";
import type { LugarLista } from "./lugares";
import { chipDeTarjeta } from "./tarjetaInicio";

// Miércoles 16 de septiembre de 2026, 18:00 en San Luis Potosí.
const AHORA = new Date("2026-09-17T00:00:00Z");
const MANANA_19 = "2026-09-18T01:00:00Z";
const ZONA = "America/Mexico_City";

const evento = (cambios: Partial<EventoAgenda> = {}): EventoAgenda => ({
  id: "e1", titulo: "Gala de arias", inicio: MANANA_19, fin: null, imagen: null, precio: null, lugar_id: "l1", sitio_texto: null, sitio_reservado: false, zona: ZONA,
  lugar: { nombre: "Teatro de la Paz", portada: null }, creado_en: "2026-09-14T00:00:00Z", van: 0, ...cambios,
});
const lugar = (cambios: Partial<LugarLista> = {}): LugarLista => ({ id: "l1", nombre: "Casa de la Cultura", tipo: "casa_de_cultura", direccion: null, lat: 22.15, lng: -100.98, portada: null, proximo: null, ...cambios }) as LugarLista;
const artista = (cambios: Partial<ArtistaLista> = {}): ArtistaLista => ({ id: "a1", slug: "trio-potosino", nombre: "Trío Potosino", disciplina: "musica", detalle: null, tipo: "grupo", foto: null, proxima: null, ...cambios });

describe("enOrden", () => {
  it("deja las fichas en el orden de la tira y salta las que no llegaron", () => {
    const tira: Destacado[] = ["b", "x", "a"].map((id) => ({ id, motivo: "elegido", hasta: null, van: 0 }));
    expect(enOrden(tira, [{ id: "a" }, { id: "b" }, { id: "c" }]).map((f) => f.id)).toEqual(["b", "a"]);
  });
});

describe("el día de un evento con varios días en la tarjeta (OL-320)", () => {
  const ocurrencia = { clave: "e1:2026-09-18", dia: "2026-09-18", parte: { n: 2, de: 3 } };
  it("la tarjeta de un día lleva su llave y «Día 2 de 3»; la de un evento sin días, nada de eso", () => {
    expect(tarjetaEvento(evento({ ocurrencia }), AHORA)).toMatchObject({ id: "e1", clave: "e1:2026-09-18", parte: "Día 2 de 3" });
    const sola = tarjetaEvento(evento({ ocurrencia: { clave: "e1:2026-09-18", dia: "2026-09-18", parte: null } }), AHORA);
    expect(sola).toMatchObject({ clave: "e1:2026-09-18" });
    expect(sola).not.toHaveProperty("parte");
    expect(tarjetaEvento(evento(), AHORA)).not.toHaveProperty("clave");
    expect(tarjetaEvento(evento(), AHORA)).not.toHaveProperty("parte");
  });
  it("la tarjeta dice la fecha y la hora de inicio de ese día", () => {
    const t = tarjetaEvento(evento({ inicio: "2026-09-20T00:00:00Z", fin: "2026-09-20T02:00:00Z", ocurrencia }), AHORA);
    expect(t.detalle).toBe("sáb 19 de sep · 6:00 pm");
  });
});

describe("ordenarTarjetasPorFoto", () => {
  it("pone la foto real antes de la que no tiene y conserva el orden dentro de cada grupo", () => {
    const tarjetas = ["sin-primero", "foto-primera", "sin-segundo", "foto-segunda"].map((id) => ({ id, href: `/${id}`, foto: id.startsWith("sin") ? null : `/${id}.jpg`, titulo: id, detalle: "", van: 0 }));
    expect(ordenarTarjetasPorFoto(tarjetas).map((t) => t.id)).toEqual(["foto-primera", "foto-segunda", "sin-primero", "sin-segundo"]);
  });
});

describe("tarjetas", () => {
  it("«Recién agregado» ya no es un sello: la tarjeta no lo trae", () => {
    expect(tarjetaEvento(evento({ creado_en: "2026-09-16T00:00:00Z" }), AHORA)).not.toHaveProperty("reciente");
  });
  it("evento: su cartel, si no la foto del lugar, si no la imagen ancha del símbolo; cuándo y dónde en dos datos", () => {
    expect(tarjetaEvento(evento({ imagen: "/cartel.jpg", van: 14 }), AHORA)).toEqual({ id: "e1", href: "/eventos/e1", foto: "/cartel.jpg", titulo: "Gala de arias", corto: "Gala de arias", colores: null, detalle: "mañana · 7:00 pm", sitio: "Teatro de la Paz", van: 14, cuando: true, hoy: false, inicio: MANANA_19, fin: null, zona: ZONA });
    expect(tarjetaEvento(evento({ lugar: { nombre: "Teatro de la Paz", portada: "/teatro.jpg" } }), AHORA).foto).toBe("/teatro.jpg");
    expect(tarjetaEvento(evento({ lugar: null, lugar_id: null, sitio_texto: "Plaza de Armas" }), AHORA)).toMatchObject({ foto: null, detalle: "mañana · 7:00 pm", sitio: "Plaza de Armas" });
  });
  it("evento: título corto y colores de su propio cartel (OL-360)", () => {
    const colores = ["#2d2d2d", "#6d829b", "#3c2f23", "#bdbcba"];
    expect(tarjetaEvento(evento({ titulo: "CINEMA: El atractivo de la resistencia", imagen: "/c.jpg", colores_cartel: colores }), AHORA, "CINEMA")).toMatchObject({ corto: "El atractivo de la resistencia", titulo: "CINEMA: El atractivo de la resistencia", colores });
    // Con la portada del lugar (no es su cartel) o con colores mal formados, sin colores: la tarjeta usa su paleta propia.
    expect(tarjetaEvento(evento({ colores_cartel: colores, lugar: { nombre: "Teatro de la Paz", portada: "/teatro.jpg" } }), AHORA).colores).toBeNull();
    expect(tarjetaEvento(evento({ imagen: "/c.jpg", colores_cartel: ["#fff"] }), AHORA).colores).toBeNull();
  });
  it("festival sin cartel propio: enseña el cartel de su próximo acto y lleva sus colores (OL-375, el color de su portada del sistema)", () => {
    const delActo = ["#280a09", "#c61b17", "#3c3c93", "#575456"];
    const cinema = evento({ titulo: "CINEMA: XV Festival de Cine México-Alemania", clase: "festival", imagen: null, portadaActo: "/chatbot.jpg", coloresActo: delActo, colores_cartel: null });
    expect(tarjetaEvento(cinema, AHORA)).toMatchObject({ foto: "/chatbot.jpg", colores: delActo });
    // Con cartel propio, los suyos (aunque llegaran los de un acto); sin colores calculados del acto, ninguno.
    expect(tarjetaEvento({ ...cinema, imagen: "/cinema.jpg", colores_cartel: ["#111111", "#222222", "#333333", "#444444"] }, AHORA).colores).toEqual(["#111111", "#222222", "#333333", "#444444"]);
    expect(tarjetaEvento({ ...cinema, coloresActo: null }, AHORA).colores).toBeNull();
  });
  it("evento: el sitio va sin su dirección postal, como en las listas (H-09)", () => {
    expect(tarjetaEvento(evento({ lugar: null, lugar_id: null, sitio_texto: "Templo de San Francisco", sitio_direccion: "Calle Jardín Guerrero 7, 78000" }), AHORA).sitio).toBe("Templo de San Francisco");
  });
  it("evento: «hoy» marca lo que empieza el día de hoy en su zona, no lo de mañana", () => {
    expect(tarjetaEvento(evento({ inicio: "2026-09-17T02:00:00Z" }), AHORA)).toMatchObject({ hoy: true, detalle: "hoy · 8:00 pm" });
    expect(tarjetaEvento(evento(), AHORA).hoy).toBe(false);
  });
  it("lugar: su próximo evento o, sin él, qué es", () => {
    expect(tarjetaLugar(lugar({ proximo: { id: "e1", inicio: MANANA_19, zona: ZONA, titulo: "Concierto" } }), AHORA)).toMatchObject({ href: "/lugares/l1", foto: null, detalle: "Próximo: mañana · 7:00 pm", cuando: true });
    expect(tarjetaLugar(lugar({ portada: "/casa.jpg" }), AHORA)).toMatchObject({ foto: "/casa.jpg", detalle: "Casa de cultura" });
    expect(tarjetaLugar(lugar({ portada: "/casa.jpg" }), AHORA).cuando).toBeUndefined();
    // Uno de tipo «Otro» dice qué es, no «Otro» (OL-555).
    expect(tarjetaLugar(lugar({ tipo: "otro", detalle: "Mercado público" }), AHORA).detalle).toBe("Mercado público");
  });
  it("lugar con lo próximo con hora y una exposición abierta: dice solo lo próximo; con solo la exposición, la exposición (OL-400)", () => {
    const expo = { id: "x1", inicio: "2026-09-01T06:00:00Z", fin: "2026-10-31T05:59:00Z", zona: ZONA, titulo: "Expo", clase: "exposicion" as const };
    expect(tarjetaLugar(lugar({ proximo: { id: "e1", inicio: MANANA_19, zona: ZONA, titulo: "Concierto" }, enCurso: expo }), AHORA).detalle).toBe("Próximo: mañana · 7:00 pm");
    expect(tarjetaLugar(lugar({ proximo: null, enCurso: expo }), AHORA)).toMatchObject({ detalle: "Exposición hasta el vie 30 de oct", cuando: true });
  });
  it("artista: la fecha sin el sitio, o lo que hace", () => {
    expect(tarjetaArtista(artista({ proxima: { id: "e1", inicio: MANANA_19, zona: ZONA, sitio: "Teatro de la Paz" } }), AHORA)).toMatchObject({ href: "/artistas/trio-potosino", foto: null, detalle: "mañana · 7:00 pm" });
    expect(tarjetaArtista(artista({ foto: "/trio.jpg" }), AHORA)).toMatchObject({ foto: "/trio.jpg", detalle: "Música · Grupo" });
    expect(tarjetaArtista(artista({ foto: "/trio.jpg" }), AHORA).cuando).toBeUndefined(); // su detalle es la disciplina, no un cuándo
  });
});

describe("textos del menú", () => {
  it("destacar dice hasta cuándo", () => {
    expect(textoDestacar("evento", AHORA)).toBe("Hasta que pase el evento");
    expect(textoDestacar("lugar", AHORA)).toBe("Dos semanas: hasta el mié 30 de sep");
  });
  it("el motivo dice por qué y hasta cuándo", () => {
    expect(textoMotivo({ motivo: "asistentes", hasta: null, van: 14 }, "evento", AHORA)).toBe("Destacado: 14 van");
    expect(textoMotivo({ motivo: "asistentes", hasta: null, van: 5 }, "lugar", AHORA)).toBe("Destacado: 5 van a sus eventos");
    // OL-459: un evento entra solo con 1 «Voy», 1 «Me interesa» o más de 5 vistas.
    expect(textoMotivo({ motivo: "asistentes", hasta: null, van: 1 }, "evento", AHORA)).toBe("Destacado: 1 va");
    expect(textoMotivo({ motivo: "interes", hasta: null, van: 0 }, "evento", AHORA)).toBe("Destacado: a alguien le interesa");
    expect(textoMotivo({ motivo: "vistas", hasta: null, van: 0 }, "evento", AHORA)).toBe("Destacado: más de 5 visitas a su ficha");
    expect(textoMotivo({ motivo: "elegido", hasta: "2026-09-25T20:00:00Z", van: 0 }, "artista", AHORA)).toBe("Destacado hasta el vie 25 de sep");
    expect(textoMotivo({ motivo: "elegido", hasta: MANANA_19, van: 0 }, "lugar", AHORA)).toBe("Destacado hasta mañana");
    expect(textoMotivo({ motivo: "elegido", hasta: null, van: 0 }, "evento", AHORA)).toBe("Destacado hasta que pase");
  });
  it("lo hecho queda escrito", () => {
    expect(textoHecho("elegido", "lugar", AHORA)).toBe("Destacado hasta el mié 30 de sep");
    expect(textoHecho("elegido", "evento", AHORA)).toBe("Destacado hasta que pase");
    expect(textoHecho("quitado", "artista", AHORA)).toBe("Ya no es destacado");
  });
});

describe("lo decidido y el menú de la ficha", () => {
  const vigente = "2026-09-25T20:00:00Z";
  const vencido = "2026-09-10T20:00:00Z";
  const creado = "2026-09-11T20:00:00.123456+00:00";
  it("un plazo vencido cuenta como nada; lo vigente guarda su plazo y su fecha para Deshacer", () => {
    expect(decididoVigente(null, AHORA)).toEqual(SIN_DECIDIR);
    expect(decididoVigente({ quitado: true, hasta: vencido, creado_en: creado }, AHORA)).toEqual(SIN_DECIDIR);
    expect(decididoVigente({ quitado: true, hasta: vigente, creado_en: creado }, AHORA)).toEqual({ estado: "quitado", plazo: vigente, creado });
    expect(decididoVigente({ quitado: false, hasta: null, creado_en: creado }, AHORA)).toEqual({ estado: "elegido", plazo: null, creado });
  });
  it("lo que repone Deshacer, con los límites de la base: plazo por venir y de dos semanas como mucho, fecha no futura", () => {
    expect(fechasValidas(null, null, AHORA)).toBe(true);
    expect(fechasValidas(vigente, creado, AHORA)).toBe(true);
    expect(fechasValidas("2026-10-01T00:00:00Z", null, AHORA)).toBe(true);
    expect(fechasValidas("2026-10-01T00:00:01Z", null, AHORA)).toBe(false);
    expect(fechasValidas(vencido, null, AHORA)).toBe(false);
    expect(fechasValidas("infinity", null, AHORA)).toBe(false);
    expect(fechasValidas(null, "2026-09-17T00:00:01Z", AHORA)).toBe(false);
    expect(fechasValidas(null, "ayer", AHORA)).toBe(false);
  });
  it("lo elegido se ofrece quitar aunque no quepa en la tira, con su plazo", () => {
    expect(opcionDestacar("lugar", { estado: "elegido", plazo: vigente, creado }, null, AHORA)).toEqual({ quitar: true, detalle: "Destacado hasta el vie 25 de sep" });
  });
  it("lo que entra por asistentes se ofrece quitar; lo quitado vigente o sin nada, destacar", () => {
    const tira: Destacado = { id: "l1", motivo: "asistentes", hasta: null, van: 4 };
    expect(opcionDestacar("lugar", SIN_DECIDIR, tira, AHORA)).toEqual({ quitar: true, detalle: "Destacado: 4 van a sus eventos" });
    expect(opcionDestacar("lugar", { estado: "quitado", plazo: vigente, creado }, null, AHORA)).toEqual({ quitar: false, detalle: "Dos semanas: hasta el mié 30 de sep" });
    expect(opcionDestacar("evento", SIN_DECIDIR, null, AHORA)).toEqual({ quitar: false, detalle: "Hasta que pase el evento" });
  });
  it("las fechas van en la zona de la ficha", () => {
    // 25 de sep a las 23:30 en México es 26 de sep en Madrid.
    expect(textoMotivo({ motivo: "elegido", hasta: "2026-09-26T05:30:00Z", van: 0 }, "lugar", AHORA, "Europe/Madrid")).toBe("Destacado hasta el sáb 26 de sep");
  });
});

describe("qué se puede destacar", () => {
  it("con la regla de la tira: visible; un lugar, no privado; un evento, sin pasar y en un lugar que se ve", () => {
    const lugarVisto = { visible: true, privado: false };
    expect(puedeDestacarse({ visible: true })).toBe(true);
    expect(puedeDestacarse({ visible: false })).toBe(false);
    expect(puedeDestacarse({ visible: true, privado: true })).toBe(false);
    expect(puedeDestacarse({ visible: true, paso: false, lugar: null })).toBe(true);
    expect(puedeDestacarse({ visible: true, paso: false, lugar: lugarVisto })).toBe(true);
    expect(puedeDestacarse({ visible: true, paso: true, lugar: lugarVisto })).toBe(false);
    expect(puedeDestacarse({ visible: true, paso: false, lugar: { visible: true, privado: true } })).toBe(false);
    expect(puedeDestacarse({ visible: true, paso: false, lugar: { visible: false, privado: false } })).toBe(false);
  });
});


it("el recuento desconocido viaja hasta la tarjeta y no crea una cifra", () => {
  const tarjeta = tarjetaEvento(evento({ van: null }), AHORA);
  expect(tarjeta.van).toBeNull();
  // El chip de la tarjeta de Inicio (OL-370): sin recuento, ninguno («Te interesa» es el marcador desde OL-382, I1).
  expect(chipDeTarjeta(tarjeta)).toBeNull();
});


it("la tarjeta de artista lleva a su novedad exacta solo mientras es reciente", () => {
  const a: ArtistaLista = { id: "a", slug: "artista", nombre: "Artista", foto: "/a.jpg", disciplina: "musica", tipo: "solista", detalle: null, proxima: null,
    novedad: { novedad_id: "00000000-0000-4000-8000-000000000123", proveedor: "soundcloud", creado_en: AHORA.toISOString() } };
  expect(tarjetaArtista(a, AHORA).href).toBe("/artistas/artista?novedad=00000000-0000-4000-8000-000000000123");
  expect(tarjetaArtista(a, new Date(+AHORA + 168 * 3600000)).href).toBe("/artistas/artista");
  expect(tarjetaArtista({ ...a, novedad: null }, AHORA).novedad).toBeNull();
});
