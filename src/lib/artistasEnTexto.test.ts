import { describe, expect, it } from "vitest";
import { artistasEnTexto, indiceDeArtistas, nombradasEnEvento, nombreBuscable, nombreSinFicha, normalizarTexto } from "./artistasEnTexto";
import { normalizarNombre } from "./lugares";

const SLP = "San Luis Potosí";
const ficha = (id: string, nombre: string, ciudad: string | null = SLP) => ({ id, nombre, ciudad });
const nombres = (r: { nombre: string }[]) => r.map((f) => f.nombre);

/** Las fichas de la prueba: las tres que nombraba la Agenda de San Luis del 12 de diciembre, y las que suelen dar falsos positivos. */
const FICHAS = [
  ficha("galan", "Jaime Galán"),
  ficha("franco", "Franco Méndez Calvillo"),
  ficha("abbaco", "Grupo ABBACO"),
  ficha("luz", "Luz"),
  ficha("mar", "Mar"),
  ficha("laluz", "La Luz"),
  ficha("coro", "Coro Infantil"),
  ficha("orquesta", "Orquesta Sinfónica"),
  ficha("mariachi", "Mariachi"),
  ficha("hutch", "Hutch"),
  ficha("pimpolina", "Pimpolina"),
];

describe("artistasEnTexto: los tres casos de la Agenda de San Luis (12 de diciembre)", () => {
  it("Jaime Galán, con y sin acentos, en mayúsculas", () => {
    expect(nombres(artistasEnTexto("Jaime Galán en concierto", FICHAS))).toEqual(["Jaime Galán"]);
    expect(nombres(artistasEnTexto("CONCIERTO NAVIDEÑO CON JAIME GALAN", FICHAS))).toEqual(["Jaime Galán"]);
  });
  it("Franco Méndez Calvillo, aunque el título lleve puntuación pegada", () => {
    expect(nombres(artistasEnTexto("Recital: Franco Méndez Calvillo (piano)", FICHAS))).toEqual(["Franco Méndez Calvillo"]);
  });
  it("Grupo ABBACO: «Grupo» es de cartel, pero «ABBACO» no", () => {
    expect(nombres(artistasEnTexto("Tributo a ABBA con Grupo Abbaco", FICHAS))).toEqual(["Grupo ABBACO"]);
  });
  it("las tres en un mismo texto, en el orden en que se nombran", () => {
    const t = "Posada con Grupo ABBACO, Jaime Galán y Franco Méndez Calvillo";
    expect(nombres(artistasEnTexto(t, FICHAS))).toEqual(["Grupo ABBACO", "Jaime Galán", "Franco Méndez Calvillo"]);
  });
});

describe("artistasEnTexto: falsos positivos", () => {
  it("«Luz» y «Mar» (una palabra de menos de 6 letras) no se ligan", () => {
    expect(artistasEnTexto("Festival de la luz frente al mar", FICHAS)).toEqual([]);
  });
  it("«La Luz»: dos palabras, pero una es de relleno", () => {
    expect(artistasEnTexto("Encendido de la luz navideña", FICHAS)).toEqual([]);
  });
  it("nombres hechos solo de palabras de cartel no se buscan", () => {
    expect(artistasEnTexto("Concierto del Coro Infantil y la Orquesta Sinfónica con mariachi", FICHAS)).toEqual([]);
  });
  it("por palabras completas: «Galanes» no es «Galán», «Pimpolinas» no es «Pimpolina»", () => {
    expect(artistasEnTexto("Jaime Galanes y las Pimpolinas", FICHAS)).toEqual([]);
  });
  it("las palabras del nombre seguidas y en su orden", () => {
    expect(artistasEnTexto("Galán, Jaime", FICHAS)).toEqual([]);
    expect(artistasEnTexto("Jaime y su Galán", FICHAS)).toEqual([]);
  });
  it("una palabra de 6 letras o más que no es de cartel sí se liga (si la ficha es de la ciudad del evento)", () => {
    expect(nombres(artistasEnTexto("Función de Pimpolina para niñas y niños", FICHAS, { ciudades: SLP }))).toEqual(["Pimpolina"]);
  });
  it("texto vacío o sin letras", () => {
    expect(artistasEnTexto("", FICHAS)).toEqual([]);
    expect(artistasEnTexto(" ¡! — ", FICHAS)).toEqual([]);
  });
});

describe("artistasEnTexto: sin dobles", () => {
  const CON_CORTO = [...FICHAS, ficha("fm", "Franco Méndez")];
  it("si un nombre contiene a otro, gana el más largo", () => {
    expect(nombres(artistasEnTexto("Franco Méndez Calvillo al piano", CON_CORTO))).toEqual(["Franco Méndez Calvillo"]);
  });
  it("el corto también se va si aparece aparte en el mismo texto", () => {
    expect(nombres(artistasEnTexto("Franco Méndez Calvillo. Dirige: Franco Méndez", CON_CORTO))).toEqual(["Franco Méndez Calvillo"]);
  });
  it("el corto solo, sin el largo, sí se liga", () => {
    expect(nombres(artistasEnTexto("Franco Méndez y amigos", CON_CORTO))).toEqual(["Franco Méndez"]);
  });
  it("un nombre repetido en el texto sale una vez", () => {
    expect(nombres(artistasEnTexto("Jaime Galán · Jaime Galán en vivo", FICHAS))).toEqual(["Jaime Galán"]);
  });
});

describe("artistasEnTexto: la cercanía ordena, no limita", () => {
  const LISTA = [ficha("ana", "Ana Tijoux", "Ciudad de México"), ficha("galan", "Jaime Galán"), ficha("lena", "Lena Romay", "Morelia")];
  it("primero las de la ciudad del evento; las de otra ciudad también cuentan", () => {
    const t = "Ana Tijoux, Lena Romay y Jaime Galán";
    expect(nombres(artistasEnTexto(t, LISTA, { ciudades: SLP }))).toEqual(["Jaime Galán", "Ana Tijoux", "Lena Romay"]);
    expect(nombres(artistasEnTexto(t, LISTA))).toEqual(["Ana Tijoux", "Lena Romay", "Jaime Galán"]);
  });
  it("la ciudad se compara sin acentos y acepta sus otros nombres", () => {
    expect(nombres(artistasEnTexto("Ana Tijoux y Jaime Galán", LISTA, { ciudades: ["Soledad de Graciano Sánchez", "san luis potosi"] }))).toEqual(["Jaime Galán", "Ana Tijoux"]);
  });
  it("homónimos: la de la ciudad del evento; sin ninguna ahí, ninguna; dos en la ciudad, ninguna", () => {
    const dos = [ficha("a", "Jaime Galán"), ficha("b", "Jaime Galan", "Morelia")];
    expect(artistasEnTexto("Jaime Galán", dos, { ciudades: SLP }).map((f) => f.id)).toEqual(["a"]);
    expect(artistasEnTexto("Jaime Galán", dos, { ciudades: "Morelia" }).map((f) => f.id)).toEqual(["b"]);
    expect(artistasEnTexto("Jaime Galán", dos, { ciudades: "Oaxaca" })).toEqual([]);
    expect(artistasEnTexto("Jaime Galán", dos)).toEqual([]);
    expect(artistasEnTexto("Jaime Galán", [ficha("a", "Jaime Galán"), ficha("c", "JAIME GALÁN")], { ciudades: SLP })).toEqual([]);
  });
});

describe("artistasEnTexto: un nombre de una sola palabra, solo en la ciudad del evento (ensayo en producción, 12 de diciembre)", () => {
  const CDMX = "Ciudad de México";
  const YEGUAS = "Yeguas del Apocalipsis. Desbocadas. Retrospectiva";
  it("el caso real: «Retrospectiva» (ficha de San Luis) no se liga a una retrospectiva de la Ciudad de México", () => {
    const fichas = [ficha("retro", "Retrospectiva"), ficha("desbocadas", "Desbocadas")];
    expect(artistasEnTexto(YEGUAS, fichas, { ciudades: CDMX })).toEqual([]);
    // «Retrospectiva» es palabra de cartel: tampoco en San Luis. «Desbocadas» no lo es: en San Luis sí.
    expect(nombres(artistasEnTexto(YEGUAS, fichas, { ciudades: SLP }))).toEqual(["Desbocadas"]);
  });
  it("una palabra sola de otra ciudad no se liga; sin ciudad del evento, tampoco", () => {
    expect(artistasEnTexto("Función de Pimpolina para niñas y niños", FICHAS, { ciudades: "Morelia" })).toEqual([]);
    expect(artistasEnTexto("Función de Pimpolina para niñas y niños", FICHAS)).toEqual([]);
    expect(artistasEnTexto("Función de Pimpolina", [ficha("p", "Pimpolina", null)], { ciudades: SLP })).toEqual([]);
  });
  it("«La Retrospectiva» o «Los Pimpolinos» cuentan como una sola palabra (las de relleno no suman)", () => {
    expect(artistasEnTexto("Llegan Los Pimpolinos", [ficha("lp", "Los Pimpolinos")], { ciudades: CDMX })).toEqual([]);
    expect(nombres(artistasEnTexto("Llegan Los Pimpolinos", [ficha("lp", "Los Pimpolinos")], { ciudades: SLP }))).toEqual(["Los Pimpolinos"]);
  });
  it("dos fichas de una palabra con el mismo nombre: la de la ciudad del evento", () => {
    const dos = [ficha("a", "Pimpolina"), ficha("b", "Pimpolina", "Morelia")];
    expect(artistasEnTexto("Pimpolina en vivo", dos, { ciudades: "Morelia" }).map((f) => f.id)).toEqual(["b"]);
    expect(artistasEnTexto("Pimpolina en vivo", dos, { ciudades: "Oaxaca" })).toEqual([]);
  });
  it("los de dos palabras o más siguen contando de cualquier ciudad, también sin ciudad del evento", () => {
    const lista = [ficha("ana", "Ana Tijoux", CDMX), ficha("cal", "Colectivo Cal y Canto", CDMX)];
    expect(nombres(artistasEnTexto("Ana Tijoux y el Colectivo Cal y Canto", lista, { ciudades: SLP }))).toEqual(["Ana Tijoux", "Colectivo Cal y Canto"]);
    expect(nombres(artistasEnTexto("Concierto del Colectivo Cal y Canto", lista))).toEqual(["Colectivo Cal y Canto"]);
  });
  it("nombradasEnEvento sin ciudad (al editar) no propone los de una palabra", () => {
    const indice = indiceDeArtistas(FICHAS);
    expect(nombres(nombradasEnEvento(indice, "Pimpolina y Jaime Galán", "", null))).toEqual(["Jaime Galán"]);
    expect(nombres(nombradasEnEvento(indice, "Pimpolina y Jaime Galán", "", SLP))).toEqual(["Pimpolina", "Jaime Galán"]);
  });
});

describe("artistasEnTexto: el índice y lo que vuelve", () => {
  it("con el índice da lo mismo que con la lista", () => {
    const t = "Posada con Grupo ABBACO y Jaime Galán";
    expect(artistasEnTexto(t, indiceDeArtistas(FICHAS))).toEqual(artistasEnTexto(t, FICHAS));
  });
  it("devuelve las fichas tal cual, con sus campos de más", () => {
    const conFoto = [{ id: "galan", nombre: "Jaime Galán", ciudad: SLP, foto: "/g.jpg", slug: "jaime-galan" }];
    expect(artistasEnTexto("Jaime Galán", conFoto)).toEqual(conFoto);
  });
});

describe("nombreBuscable y normalizarTexto", () => {
  it("dos palabras propias, o una de 6 letras o más que no sea de cartel", () => {
    expect(nombreBuscable("Jaime Galán")).toBe(true);
    expect(nombreBuscable("Grupo ABBACO")).toBe(true);
    expect(nombreBuscable("Pimpolina")).toBe(true);
    expect(nombreBuscable("0Backside0")).toBe(true);
    expect(nombreBuscable("Luz")).toBe(false);
    expect(nombreBuscable("Hutch")).toBe(false);
    expect(nombreBuscable("La Luz")).toBe(false);
    expect(nombreBuscable("Coro Infantil")).toBe(false);
    expect(nombreBuscable("Mariachi")).toBe(false);
    expect(nombreBuscable("   ")).toBe(false);
  });
  it("las palabras comunes del mundo cultural son de cartel: solas no se buscan; con una palabra propia, sí", () => {
    const comunes = ["Retrospectiva", "Exposición", "Colectiva", "Muestra", "Concierto", "Recital", "Taller", "Festival", "Homenaje", "Tributo", "Encuentro", "Temporada", "Función", "Estreno", "Posada", "Velada", "Tertulia", "Ensamble", "Compañía", "Colectivo"];
    for (const p of comunes) expect(nombreBuscable(p), p).toBe(false);
    expect(nombreBuscable("La Retrospectiva")).toBe(false);
    expect(nombreBuscable("Muestra Colectiva")).toBe(false);
    expect(nombreBuscable("Colectivo Cal y Canto")).toBe(true);
    expect(nombreBuscable("Ensamble Tlalli")).toBe(true);
  });
  it("normaliza igual que normalizarNombre de lib/lugares", () => {
    for (const t of ["Jaime Galán", "  ÑANDÚ — Peña! ", "Franco Méndez-Calvillo", "café"]) expect(normalizarTexto(t)).toBe(normalizarNombre(t));
  });
});

describe("nombradasEnEvento: título y descripción", () => {
  const indice = indiceDeArtistas(FICHAS);
  const de = (r: { nombre: string; donde: string }[]) => r.map((f) => `${f.nombre} (${f.donde})`);
  it("primero las del título; las de la descripción, sin repetir", () => {
    expect(de(nombradasEnEvento(indice, "Jaime Galán en concierto", "Con Jaime Galán y Grupo ABBACO de invitados.", SLP))).toEqual(["Jaime Galán (titulo)", "Grupo ABBACO (descripcion)"]);
  });
  it("sin las de `fuera` y hasta el tope", () => {
    const t = "Grupo ABBACO, Jaime Galán y Franco Méndez Calvillo";
    expect(nombres(nombradasEnEvento(indice, t, "", SLP, 8, ["galan"]))).toEqual(["Grupo ABBACO", "Franco Méndez Calvillo"]);
    expect(nombres(nombradasEnEvento(indice, t, "", SLP, 1))).toEqual(["Grupo ABBACO"]);
  });
});

describe("nombreSinFicha: la pista de quien se presenta sin ficha", () => {
  it("lo que sigue a «con», «feat.» o «presenta», con mayúscula", () => {
    expect(nombreSinFicha("Noche de blues con Ed Barb")).toBe("Ed Barb");
    expect(nombreSinFicha("CONCIERTO CON ED BARB EN EL TEATRO")).toBe("ED BARB");
    expect(nombreSinFicha("Sesión feat. Los Ángeles de Charly")).toBe("Los Ángeles de Charly");
    expect(nombreSinFicha("El Foro presenta: Banda la Chacota y amigos")).toBe("Banda la Chacota");
  });
  it("nada si no hay nombre que se pueda buscar", () => {
    expect(nombreSinFicha("Festival con Luz")).toBeNull();
    expect(nombreSinFicha("Concierto con la Orquesta Sinfónica")).toBeNull();
    expect(nombreSinFicha("Taller de grabado con linóleo")).toBeNull();
    expect(nombreSinFicha("Recital de guitarra")).toBeNull();
    expect(nombreSinFicha("Cine con")).toBeNull();
  });
});
