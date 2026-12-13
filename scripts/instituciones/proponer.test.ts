import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { SIN_PARAMETROS } from "../../src/lib/ciudadParametros";
import { localAIso } from "../../src/lib/fechas";
import { etiquetaDeForma } from "../../src/lib/rutinas/formaEvento";
import { baseFalsa, type Fila } from "../../src/lib/rutinas/baseFalsa";
import type { CiudadDeEvento } from "../../src/lib/rutinas/publicarEvento";
import { aceptarCorrida } from "./aceptar-corrida";
import { armarPropuestas, comprobar, esImagenLocal, lineasDeInforme, resumenDeCarga, type ArchivoPropuestas, type Contexto } from "./proponer";

/**
 * OL-462 · El cargador de propuestas desde un JSON, con una base en memoria (sin red ni Storage reales): arma las propuestas con la forma de la
 * rutina, las comprueba como la bandeja y, aceptadas con `aceptar-corrida` tal cual, el festival queda como marco con sus actos colgados, cada
 * acto con su cartel y sus artistas ligados.
 */

const ZONA = "America/Mexico_City";
const local = (x: string) => localAIso(x, ZONA)!;
const AHORA = new Date("2026-10-27T18:00:00Z");
const ADMIN = "00000000-0000-4000-8000-0000000000ad";
const CORRIDA = "c0000000-0000-4000-8000-000000000462";
const AURORA = "f657a798-8b08-49b5-8a1e-7946a35de6e7";
const BALLROOM = "a0000000-0000-4000-8000-0000000000b1";
const OCULTA = "a0000000-0000-4000-8000-0000000000c2";
const SUBIDA = "https://proyecto.supabase.co/storage/v1/object/public/fotos/lugares/x/propuesta-1.jpg";
const SLP: CiudadDeEvento = { slug: "san-luis-potosi", nombre: "San Luis Potosí", alias: ["Soledad de Graciano Sánchez"], lat: 22.1497, lng: -100.9764, zona: ZONA, radioKm: 15, parametros: SIN_PARAMETROS };

const archivo = (): ArchivoPropuestas => ({
  ciudad: "san-luis-potosi",
  fuente: "Carteles del festival, enviados por el founder",
  artistas: [
    { nombre: "Martha Franco", disciplina: "otro", detalle: "Meditación guiada" },
    { nombre: "DJ Afalefe", disciplina: "musica", detalle: "DJ" },
    // Ya tiene ficha: no se propone, se liga a ella.
    { nombre: "ballroom slp", disciplina: "danza", tipo: "colectivo" },
  ],
  eventos: [
    { titulo: "Meditación «Percepciones interiores»", festival: "Cultura Mística", fecha: "2026-10-30", hora: "17:30", hora_fin: "18:15", lugar: "Aurora Co-Lab", precio: "Cooperación voluntaria", artistas: ["Martha Franco"], imagen: "./programa-viernes.jpg" },
    { titulo: "Cultura Mística", clase: "festival", fecha: "2026-10-30", hora: "16:00", lugar: "Aurora Co-Lab", precio: "Entrada libre", descripcion: "Primera emisión.", imagen: "./cartel.jpg", artistas: ["Ballroom SLP"] },
    { titulo: "DJ Afalefe", festival: "Cultura Mística", fecha: "2026-10-31", hora: "21:30", hora_fin: "01:00", lugar: "Aurora Co-Lab", precio: "Sin costo", artistas: ["DJ Afalefe"], imagen: "./programa-sabado.jpg" },
    // OL-533: sin nadie a quien nombrar, el motivo (antes, «Oculta», una ficha oculta, se perdía sin avisar).
    { titulo: "Taller de sahumerios", clase: "taller", festival: "cultura mistica", fecha: "2026-11-01", hora: "14:30", hora_fin: "15:30", lugar: "Aurora Co-Lab", precio: "$130 (cooperación, incluye materiales)", sin_artista: "taller sin tallerista nombrado" },
  ],
});
const contexto = (cambios: Partial<Contexto> = {}): Contexto => ({
  corrida: CORRIDA,
  ciudad: { nombre: "San Luis Potosí", zona: ZONA },
  leida: AHORA.toISOString(),
  artistas: [{ id: BALLROOM, nombre: "Ballroom SLP" }],
  lugares: [{ id: AURORA, nombre: "Aurora Co-Lab" }],
  festivales: [],
  imagenes: new Map([
    ["./cartel.jpg", SUBIDA],
    ["./programa-viernes.jpg", SUBIDA.replace("-1", "-2")],
    ["./programa-sabado.jpg", SUBIDA.replace("-1", "-3")],
  ]),
  ...cambios,
});

describe("armar las propuestas de un JSON (OL-462)", () => {
  it("con la forma de la rutina: el festival como marco con sus actos, cada acto apuntando a él; artistas por propuesta o por ficha", () => {
    const { filas, errores, notas } = armarPropuestas(archivo(), contexto());
    expect(errores).toEqual([]);
    expect(filas.map((f) => [f.tipo, f.datos.titulo ?? f.datos.nombre])).toEqual([
      ["artista", "Martha Franco"],
      ["artista", "DJ Afalefe"],
      // El festival antes que sus actos, aunque en el archivo vaya después de uno.
      ["evento", "Cultura Mística"],
      ["evento", "Meditación «Percepciones interiores»"],
      ["evento", "DJ Afalefe"],
      ["evento", "Taller de sahumerios"],
    ]);
    expect(filas.every((f) => f.corrida_id === CORRIDA && f.estado === "propuesta" && f.fuente === "Carteles del festival, enviados por el founder")).toBe(true);
    const [martha, , festival, meditacion, dj, taller] = filas;
    expect(martha.datos).toMatchObject({ nombre: "Martha Franco", disciplina: "otro", detalle: "Meditación guiada", tipo: "solista", ciudad: "San Luis Potosí", redes: [] });
    // El marco: sus actos, del primero al fin del último (la fiesta hasta la 1:00 del domingo no; el taller del domingo, sí).
    expect(festival.datos).toMatchObject({ clase: "festival", titulo: "Cultura Mística", programa: "Cultura Mística", actos: 3, inicio: local("2026-10-30T16:00"), termina: local("2026-11-01T15:30"), lugar: "Aurora Co-Lab", precio: "Gratis", imagen: SUBIDA });
    expect(festival.datos.artistas).toEqual([{ nombre: "Ballroom SLP", id: BALLROOM }]);
    expect(festival.datos).not.toHaveProperty("fin");
    // Cada acto como `hacerActo` de la rutina.
    expect(meditacion.datos).toMatchObject({ marco_propuesto: festival.id, programa: "Cultura Mística", espera: "Se publica cuando aceptes el festival «Cultura Mística».", clase: "puntual", inicio: local("2026-10-30T17:30"), fin: local("2026-10-30T18:15"), precio: "Cooperación solidaria" });
    expect(meditacion.datos.artistas).toEqual([{ nombre: "Martha Franco", propuesta: martha.id }]);
    // Hasta la 1:00: del día siguiente.
    expect(dj.datos).toMatchObject({ inicio: local("2026-10-31T21:30"), fin: local("2026-11-01T01:00"), precio: "Gratis" });
    expect(dj.datos.artistas).toEqual([{ nombre: "DJ Afalefe", propuesta: filas[1].id }]);
    // El taller sigue siendo taller; su costo con texto queda tal cual (al publicar: $130 y la nota en la descripción).
    expect(taller.datos).toMatchObject({ clase: "taller", marco_propuesto: festival.id, precio: "$130 (cooperación, incluye materiales)" });
    expect(taller.datos).not.toHaveProperty("imagen");
    expect(taller.datos).toMatchObject({ sin_artista: "taller sin tallerista nombrado" });
    expect(taller.datos).not.toHaveProperty("artistas");
    // La tarjeta de la bandeja lo dice como a lo de la rutina.
    expect(etiquetaDeForma(festival.datos, AHORA, ZONA)?.que).toBe("Festival · 3 actos");
    expect(etiquetaDeForma(dj.datos, AHORA, ZONA)?.que).toBe("Acto de «Cultura Mística»");
    expect(notas).toEqual(["«ballroom slp» ya tiene ficha: no se propone; sus eventos se ligan a ella."]);
    expect(resumenDeCarga(filas, "cultura-mistica", 3)).toEqual({ fuente: "carga manual", archivo: "cultura-mistica", lugares: 0, artistas: 2, eventos: 4, festivales: 1, actos: 3, imagenes: 3, propuestos: 6 });
  });

  it("un acto de un festival ya registrado en la ciudad cuelga de él (`marco`); un lugar que ya está no se propone", () => {
    const a: ArchivoPropuestas = {
      ciudad: "san-luis-potosi",
      fuente: "Carga",
      lugares: [{ nombre: "Aurora Co-Lab", tipo: "foro" }, { nombre: "Foro Nuevo", tipo: "foro", lat: 22.15, lng: -100.97, direccion: "Calle 1" }],
      eventos: [{ titulo: "Concierto", festival: "Xantolo 2026", fecha: "2026-11-01", hora: "18:00", lugar: "Foro Nuevo", sin_artista: "por confirmar en el cartel" }],
    };
    const { filas, errores, notas } = armarPropuestas(a, contexto({ festivales: [{ id: "f0000000-0000-4000-8000-000000000001", titulo: "Xantolo 2026" }] }));
    expect(errores).toEqual([]);
    expect(filas.map((f) => f.tipo)).toEqual(["lugar", "evento"]);
    expect(filas[0].datos).toMatchObject({ nombre: "Foro Nuevo", tipo: "foro", lat: 22.15, lng: -100.97, direccion: "Calle 1", ciudad: "San Luis Potosí" });
    expect(filas[1].datos).toMatchObject({ marco: { id: "f0000000-0000-4000-8000-000000000001", titulo: "Xantolo 2026" }, clase: "puntual" });
    expect(filas[1].datos).not.toHaveProperty("marco_propuesto");
    expect(notas).toEqual(["El lugar «Aurora Co-Lab» ya está en el directorio: no se propone."]);
  });

  it("lo que está mal se dice y no se escribe nada", () => {
    const a: ArchivoPropuestas = {
      ciudad: "san-luis-potosi",
      fuente: "",
      artistas: [{ nombre: "Uno", disciplina: "magia" }, { nombre: "uno" }, { nombre: "Dos", detalle: "un detalle que pasa con mucho de las cuarenta letras" }],
      eventos: [
        { titulo: "Sin hora", fecha: "2026-10-30", hora: "tarde", lugar: "Aurora Co-Lab" },
        { titulo: "Al revés", fecha: "2026-10-30", hora: "18:00", hora_fin: "17:00", fecha_fin: "2026-10-30", lugar: "Aurora Co-Lab" },
        { titulo: "Huérfano", festival: "Festival Fantasma", fecha: "2026-10-30", hora: "18:00", lugar: "Aurora Co-Lab" },
        { titulo: "Sin cartel", fecha: "2026-10-30", hora: "18:00", lugar: "Aurora Co-Lab", imagen: "./no-esta.jpg", sin_artista: "x" },
        { titulo: "Cartel ajeno", fecha: "2026-10-31", hora: "18:00", lugar: "Aurora Co-Lab", imagen: "http://inseguro.mx/a.jpg", sin_artista: "x" },
        { titulo: "Antes", festival: "Fest", fecha: "2026-10-29", hora: "18:00", lugar: "Aurora Co-Lab", sin_artista: "x" },
        { titulo: "Fest", clase: "festival", fecha: "2026-10-30", hora: "16:00", lugar: "Aurora Co-Lab" },
      ],
    };
    const { errores } = armarPropuestas(a, contexto());
    expect(errores).toEqual([
      "Falta `fuente` (lo que dice la bandeja como fuente).",
      "artistas[0]: la disciplina «magia» no existe.",
      "artistas[1]: «uno» está dos veces.",
      "artistas[2]: el detalle de «Dos» pasa de 40 letras.",
      "«Sin hora»: la fecha (AAAA-MM-DD) o la hora (HH:MM) no se entienden.",
      "«Al revés»: la hora de fin no se entiende o es antes del inicio.",
      "«Huérfano»: no encontré el festival «Festival Fantasma» en el archivo ni en la ciudad.",
      "«Sin cartel»: no encontré la imagen ./no-esta.jpg.",
      "«Cartel ajeno»: la imagen tiene que ser un archivo de la carpeta o una dirección https pública.",
      "«Antes» empieza antes que su festival «Fest».",
    ]);
    expect(esImagenLocal("./a.jpg")).toBe(true);
    expect(esImagenLocal("cartel.jpg")).toBe(true);
    expect(esImagenLocal("https://x.mx/a.jpg")).toBe(false);
  });
});

// ---------- de punta a punta: proponer → aceptar-corrida (sin tocarlo) ----------
let jpeg: Buffer;
beforeAll(async () => {
  jpeg = await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#7a22dd" } }).jpeg().toBuffer();
});

function mundo(filas: Fila[]) {
  return baseFalsa(
    {
      perfiles: [{ id: ADMIN, rol: "admin" }],
      ciudades: [{ slug: "san-luis-potosi", nombre: "San Luis Potosí", lat: 22.1497, lng: -100.9764, zoom: 13, zona: ZONA, alias: ["Soledad de Graciano Sánchez"], estado: "abierta", parametros: {} }],
      rutinas_corridas: [{ id: CORRIDA, tipo: "agendas", ciudad: "san-luis-potosi", estado: "terminada" }],
      lugares: [{ id: AURORA, nombre: "Aurora Co-Lab", ciudad: "San Luis Potosí", zona: ZONA, direccion: "Xicoténcatl 410", lat: 22.149, lng: -100.98 }],
      artistas: [
        { id: BALLROOM, nombre: "Ballroom SLP", ciudad: "San Luis Potosí", visible: true },
        { id: OCULTA, nombre: "Oculta", ciudad: "San Luis Potosí", visible: false },
      ],
      eventos: [],
      eventos_artistas: [],
      propuestas: filas.map((f, i) => ({ ...f, creado_en: `2026-10-27T17:00:${String(i).padStart(2, "0")}Z` })),
    },
    {
      eventos_parecidos: () => [],
      // `aceptar_propuesta_como` (migración 20261022170000): crea la ficha de un artista y marca la propuesta.
      aceptar_propuesta_como: (args, tablas) => {
        const p = tablas.propuestas.find((x) => x.id === args.p_id)!;
        let fichaId: string | null = null;
        if (p.tipo === "artista") {
          fichaId = randomUUID();
          tablas.artistas.push({ id: fichaId, ...(args.p_ficha as Fila), visible: true, creado_por: args.p_autor });
        }
        Object.assign(p, { estado: "aceptada", ficha_id: fichaId, resuelto_por: args.p_autor, resuelto_en: AHORA.toISOString() });
        return { estado: "aceptada", ficha_id: fichaId, slug: null };
      },
    },
  );
}

describe("de punta a punta: la corrida cargada se acepta con aceptar-corrida (OL-462)", () => {
  it("comprobar dice que todo pasa (un acto, como evento suelto) sin escribir nada", async () => {
    const { filas } = armarPropuestas(archivo(), contexto());
    const base = mundo([]);
    const hechas = await comprobar(base.db, filas, SLP, [{ id: AURORA, nombre: "Aurora Co-Lab", ciudad: "San Luis Potosí", zona: ZONA, direccion: "Xicoténcatl 410" }], ADMIN, AHORA);
    expect(hechas.map((c) => [c.nombre, c.ok, c.motivo])).toEqual([
      ["Martha Franco", true, null],
      ["DJ Afalefe", true, null],
      ["Cultura Mística", true, null],
      ["Meditación «Percepciones interiores»", true, null],
      ["DJ Afalefe", true, null],
      ["Taller de sahumerios", true, null],
    ]);
    // Ballroom SLP ya tiene ficha: el festival la ligaría; la oculta, no.
    expect(hechas[2].artistas).toBe(1);
    expect(hechas[5].artistas).toBe(0);
    expect(base.operaciones.filter((o) => o.op !== "select" && o.op !== "rpc")).toEqual([]);
    const informe = lineasDeInforme({ simular: true, carpeta: "x", ciudad: "San Luis Potosí", zona: ZONA, corrida: null, filas, comprobadas: hechas, errores: [], notas: [] }).join("\n");
    expect(informe).toContain("- Propuestas: 6 (lugar 0 · artista 2 · evento 4)");
    expect(informe).toContain("- FESTIVAL (3 actos, hasta 2026-11-01 15:30) · festival del 2026-10-30 al 2026-11-01 · Cultura Mística · Aurora Co-Lab · Gratis · con cartel · con Ballroom SLP (ficha) · ok · 1 ficha de artista ya existentes");
    expect(informe).toContain("-   acto de «Cultura Mística» · puntual · 2026-10-31 21:30–01:00 · DJ Afalefe · Aurora Co-Lab · Gratis · con cartel · con DJ Afalefe (propuesta) · ok");
  });

  it("artistas, luego el festival, luego sus actos: colgados de él, con su cartel y sus artistas", async () => {
    const { filas } = armarPropuestas(archivo(), contexto());
    const base = mundo(filas as unknown as Fila[]);
    const subidas: string[] = [];
    const pedir = (async (url: string) => (url.startsWith("https://proyecto.supabase.co/") ? new Response(new Uint8Array(jpeg)) : new Response("no", { status: 404 }))) as unknown as typeof fetch;
    const { lineas } = await aceptarCorrida(
      { db: base.db, mapboxToken: null, ahora: () => AHORA, dormir: async () => undefined, pedir, almacen: () => ({ subir: async (ruta: string) => (subidas.push(ruta), `https://fotos.example.com/${ruta}`) }) },
      { corrida: CORRIDA, autor: ADMIN, simular: false, solo: null, limite: null },
    );
    expect(lineas.map((l) => [l.tipo, l.nombre, l.resultado.ok])).toEqual([
      ["artista", "Martha Franco", true],
      ["artista", "DJ Afalefe", true],
      ["evento", "Cultura Mística", true],
      ["evento", "Meditación «Percepciones interiores»", true],
      ["evento", "DJ Afalefe", true],
      ["evento", "Taller de sahumerios", true],
    ]);
    const ev = (t: string) => base.tablas.eventos.find((e) => e.titulo === t)!;
    const festival = ev("Cultura Mística");
    expect(festival).toMatchObject({ clase: "festival", lugar_id: AURORA, creado_por: ADMIN, origen: "rutina-agendas" });
    for (const t of ["Meditación «Percepciones interiores»", "DJ Afalefe", "Taller de sahumerios"]) expect(ev(t)).toMatchObject({ evento_padre_id: festival.id, lugar_id: AURORA });
    expect(ev("Taller de sahumerios")).toMatchObject({ clase: "taller", precio: "$130" });
    expect(String(ev("Taller de sahumerios").descripcion)).toContain("Costo: $130 (cooperación, incluye materiales).");
    // El periodo del festival, de su primer acto al último.
    expect(festival).toMatchObject({ inicio: local("2026-10-30T17:30"), fin: local("2026-11-01T15:30") });
    // Carteles: el del festival y los de los dos actos con imagen.
    expect(subidas).toHaveLength(3);
    expect(ev("DJ Afalefe").imagen).toMatch(/^https:\/\/fotos\.example\.com\/lugares\/.+\/evento-.+\.jpg$/);
    expect(ev("Taller de sahumerios").imagen ?? null).toBeNull();
    // Artistas: los propuestos ya aceptados y la ficha que existía; ni el nombre sin ficha ni la ficha oculta.
    const fichaDe = (n: string) => base.tablas.artistas.find((a) => a.nombre === n)!.id;
    const ligas = (t: string) => base.tablas.eventos_artistas.filter((x) => x.evento_id === ev(t).id).map((x) => [x.artista_id, x.orden]);
    expect(ligas("Cultura Mística")).toEqual([[BALLROOM, 0]]);
    expect(ligas("Meditación «Percepciones interiores»")).toEqual([[fichaDe("Martha Franco"), 0]]);
    expect(ligas("DJ Afalefe")).toEqual([[fichaDe("DJ Afalefe"), 0]]);
    expect(ligas("Taller de sahumerios")).toEqual([]);
    // Cada propuesta, ligada a lo que creó.
    expect(base.tablas.propuestas.every((p) => p.estado === "aceptada" && p.ficha_id)).toBe(true);
  });

  it("OL-533: si los eventos se aceptan antes que sus artistas (la bandeja no obliga a un orden), al aceptar el artista se ligan, sin repetir", async () => {
    const { filas } = armarPropuestas(archivo(), contexto());
    const base = mundo(filas as unknown as Fila[]);
    const pedir = (async () => new Response(new Uint8Array(jpeg))) as unknown as typeof fetch;
    const dep = { db: base.db, mapboxToken: null, ahora: () => AHORA, dormir: async () => undefined, pedir, almacen: () => ({ subir: async (ruta: string) => `https://fotos.example.com/${ruta}` }) };
    await aceptarCorrida(dep, { corrida: CORRIDA, autor: ADMIN, simular: false, solo: "evento", limite: null });
    const ev = (t: string) => base.tablas.eventos.find((e) => e.titulo === t)!;
    const ligas = (t: string) => base.tablas.eventos_artistas.filter((x) => x.evento_id === ev(t).id).map((x) => [x.artista_id, x.orden]);
    expect(ligas("Meditación «Percepciones interiores»")).toEqual([]);
    expect(ligas("Cultura Mística")).toEqual([[BALLROOM, 0]]);
    const { lineas } = await aceptarCorrida(dep, { corrida: CORRIDA, autor: ADMIN, simular: false, solo: "artista", limite: null });
    expect(lineas.map((l) => [l.nombre, l.resultado.ok && l.resultado.nota])).toEqual([
      ["Martha Franco", "se ligó a 1 evento donde se presenta"],
      ["DJ Afalefe", "se ligó a 1 evento donde se presenta"],
    ]);
    const fichaDe = (n: string) => base.tablas.artistas.find((a) => a.nombre === n)!.id;
    expect(ligas("Meditación «Percepciones interiores»")).toEqual([[fichaDe("Martha Franco"), 0]]);
    expect(ligas("DJ Afalefe")).toEqual([[fichaDe("DJ Afalefe"), 0]]);
    // Sin avisos: solo se escribió en `eventos_artistas` (y las propuestas y fichas de los artistas).
    const ligarOps = base.operaciones.filter((o) => o.tabla === "eventos_artistas" && o.op === "insert");
    expect(ligarOps.length).toBe(3);
    expect(base.operaciones.some((o) => o.tabla === "avisos" || o.tabla === "avisos_pendientes")).toBe(false);
  });
});

// ---------- OL-522: lo que se aprueba es lo que se publica ----------
describe("fechas de varios días y precios en rango al proponer (OL-522)", () => {
  // OL-533: cada evento dice por qué va sin artista (aquí no es lo que se prueba).
  const cargar = (eventos: ArchivoPropuestas["eventos"]) =>
    armarPropuestas({ ciudad: "san-luis-potosi", fuente: "Agenda de diciembre (inventada)", eventos: eventos?.map((e) => ({ sin_artista: "prueba", ...e })) }, contexto({ imagenes: new Map() }));
  const LUGARES = [{ id: AURORA, nombre: "Aurora Co-Lab", ciudad: "San Luis Potosí", zona: ZONA, direccion: "Xicoténcatl 410" }];

  it("`fecha_fin` sin `hora_fin` ya no se ignora: dura hasta el final de su último día; con `hora_fin`, a esa hora", () => {
    const { filas, errores } = cargar([
      { titulo: "Pastorela", fecha: "2026-12-12", hora: "19:00", fecha_fin: "2026-12-14", lugar: "Aurora Co-Lab", precio: "$300 - $700" },
      { titulo: "Posada", fecha: "2026-12-16", hora: "19:00", hora_fin: "21:00", fecha_fin: "2026-12-18", lugar: "Aurora Co-Lab" },
      { titulo: "Concierto", fecha: "2026-12-20", hora: "19:00", fecha_fin: "2026-12-20", lugar: "Aurora Co-Lab" },
    ]);
    expect(errores).toEqual([]);
    expect(filas.map((f) => [f.datos.titulo, f.datos.inicio, f.datos.fin ?? null])).toEqual([
      ["Pastorela", local("2026-12-12T19:00"), local("2026-12-14T23:59")],
      ["Posada", local("2026-12-16T19:00"), local("2026-12-18T21:00")],
      ["Concierto", local("2026-12-20T19:00"), null],
    ]);
    // El rango, como se publicará.
    expect(filas[0].datos.precio).toBe("$300 a $700");
  });

  it("`sesiones`: una temporada de jueves a domingo, tres semanas, en `datos.sesiones` como las lee la publicación", () => {
    const dias = ["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"];
    const { filas, errores } = cargar([{ titulo: "Bodas de sangre", lugar: "Aurora Co-Lab", sesiones: dias.map((fecha) => ({ fecha, hora: fecha.endsWith("6") || fecha.endsWith("3") || fecha.endsWith("0") ? "18:00" : "20:00", hora_fin: "22:00" })) }]);
    expect(errores).toEqual([]);
    const d = filas[0].datos;
    expect(d.inicio).toBe(local("2026-12-03T18:00"));
    expect(d.fin).toBe(local("2026-12-03T22:00"));
    expect(d.sesiones).toHaveLength(12);
    expect((d.sesiones as { inicio: string; fin?: string }[])[11]).toEqual({ inicio: local("2026-12-20T18:00"), fin: local("2026-12-20T22:00") });
    expect(etiquetaDeForma(d, AHORA, ZONA)?.que).toBe("Evento de 12 días");
  });

  it("lo mal dicho de las fechas nuevas se dice y no se escribe nada", () => {
    const { errores } = cargar([
      { titulo: "Al revés", fecha: "2026-12-12", hora: "19:00", fecha_fin: "2026-12-10", lugar: "Aurora Co-Lab" },
      { titulo: "Con las dos", fecha: "2026-12-12", hora: "19:00", fecha_fin: "2026-12-14", lugar: "Aurora Co-Lab", sesiones: [{ fecha: "2026-12-12", hora: "19:00" }] },
      { titulo: "Función rota", lugar: "Aurora Co-Lab", sesiones: [{ fecha: "2026-12-12", hora: "19:00" }, { fecha: "12/12", hora: "19:00" }] },
      { titulo: "No coincide", fecha: "2026-12-11", hora: "19:00", lugar: "Aurora Co-Lab", sesiones: [{ fecha: "2026-12-12", hora: "19:00" }, { fecha: "2026-12-13", hora: "19:00" }] },
    ]);
    expect(errores).toEqual([
      "«Al revés»: la fecha de fin (AAAA-MM-DD) no se entiende o es antes del inicio.",
      "«Con las dos»: con `sesiones` no va `fecha_fin`: el fin es el de la última función.",
      "«Función rota»: la función 2 de `sesiones` (12/12 19:00) no se entiende (fecha AAAA-MM-DD, hora HH:MM).",
      "«No coincide»: `fecha` y `hora` no son las de la primera función de `sesiones` (quítalas o corrígelas).",
    ]);
  });

  it("una exposición con `fecha_fin`: con hora, inauguración y exposición hasta el cierre; sin hora, abierta (`visita`)", () => {
    const { filas, errores } = cargar([
      { titulo: "Inauguración: Raíces", clase: "exposicion", fecha: "2026-12-04", hora: "19:00", fecha_fin: "2027-01-31", lugar: "Aurora Co-Lab" },
      { titulo: "Paisajes", clase: "exposicion", fecha: "2026-12-04", fecha_fin: "2027-01-31", lugar: "Aurora Co-Lab" },
    ]);
    expect(errores).toEqual([]);
    expect(filas[0].datos).toMatchObject({ clase: "exposicion", inicio: local("2026-12-04T19:00"), termina: local("2027-01-31T23:59") });
    expect(filas[0].datos).not.toHaveProperty("visita");
    expect(filas[1].datos).toMatchObject({ clase: "exposicion", inicio: local("2026-12-04T00:00"), termina: local("2027-01-31T23:59"), visita: true });
    expect(etiquetaDeForma(filas[1].datos, AHORA, ZONA)?.que).toMatch(/^Exposición · hasta el /);
  });

  it("el informe de --simular dice lo que se publica (el cuándo real y el costo guardado) y avisa lo que difiere de lo escrito", async () => {
    const { filas } = cargar([
      { titulo: "Pastorela", fecha: "2026-12-12", hora: "19:00", hora_fin: "21:00", fecha_fin: "2026-12-14", lugar: "Aurora Co-Lab", precio: "$300 a $700" },
      { titulo: "Lotería navideña", fecha: "2026-12-15", hora: "18:00", lugar: "Aurora Co-Lab" },
      { titulo: "Cena de gala", fecha: "2026-12-16", hora: "20:00", lugar: "Aurora Co-Lab", precio: "$150 general, $100 niños" },
      { titulo: "Concierto solidario", fecha: "2026-12-17", hora: "20:00", lugar: "Aurora Co-Lab", precio: "Donativo de $400 a $800" },
      { titulo: "Maratón de lectura", lugar: "Aurora Co-Lab", sesiones: Array.from({ length: 33 }, (_, i) => ({ fecha: new Date(Date.UTC(2026, 11, 1 + i * 2)).toISOString().slice(0, 10), hora: "10:00" })) },
    ]);
    const hechas = await comprobar(mundo([]).db, filas, SLP, LUGARES, ADMIN, AHORA);
    const informe = lineasDeInforme({ simular: true, carpeta: "x", ciudad: "San Luis Potosí", zona: ZONA, corrida: null, filas, comprobadas: hechas, errores: [], notas: [] }).join("\n");
    expect(informe).toContain("- puntual · del 2026-12-12 al 2026-12-14, 19:00–21:00 cada día · Pastorela · Aurora Co-Lab · $300 a $700 · sin artista: prueba · ok");
    expect(informe).toContain("- puntual · 2026-12-15 18:00 · Lotería navideña · Aurora Co-Lab · Gratis · sin artista: prueba · ok");
    expect(informe).toContain("- puntual · 2026-12-16 20:00 · Cena de gala · Aurora Co-Lab · $150 · sin artista: prueba · ok");
    expect(informe).toContain("- puntual · 2026-12-17 20:00 · Concierto solidario · Aurora Co-Lab · Cooperación: $400 a $800 · sin artista: prueba · ok");
    expect(informe).toContain("- evento · Maratón de lectura: No se publicó: tiene 33 funciones y un evento guarda hasta 31. Pártela en dos propuestas (por ejemplo, una por mes).");
    expect(informe).toContain("## Avisos: lo que se publica no es exactamente lo escrito");
    expect(informe).toContain("- «Pastorela»: se publica como todos los días del 2026-12-12 al 2026-12-14 con el mismo horario; si no es diario, escribe sus funciones en `sesiones`.");
    expect(informe).toContain("- «Lotería navideña»: no trae precio: se publica como «Gratis».");
    expect(informe).toContain("- «Cena de gala»: el costo «$150 general, $100 niños» se guarda como «$150»; el texto completo va al final de la descripción.");
    expect(informe).not.toContain("«Concierto solidario»: ");
  });
});

// ---------- OL-533: toda carga revisa sus artistas ----------
describe("el paso de artistas, obligatorio (OL-533)", () => {
  const GALAN = "a0000000-0000-4000-8000-0000000005a1";
  const OSSLP = "a0000000-0000-4000-8000-0000000005a2";
  const XIADANI = "a0000000-0000-4000-8000-0000000005a3";
  const ROSA_A = "a0000000-0000-4000-8000-0000000005a4";
  const ROSA_B = "a0000000-0000-4000-8000-0000000005a5";
  const OTRA = "a0000000-0000-4000-8000-0000000005a6";
  const PUBLICADO = "e0000000-0000-4000-8000-000000000533";
  const fichas = [
    { id: GALAN, nombre: "Jaime Galán", ciudad: "San Luis Potosí", disciplina: "artes_visuales" },
    { id: OSSLP, nombre: "Orquesta Sinfónica de San Luis Potosí", ciudad: "San Luis Potosí", tipo: "grupo", disciplina: "musica" },
    { id: XIADANI, nombre: "Xiadani Robles", ciudad: "San Luis Potosí", disciplina: "musica" },
    { id: ROSA_A, nombre: "Rosa Pérez", ciudad: "San Luis Potosí" },
    { id: ROSA_B, nombre: "rosa perez", ciudad: "San Luis Potosí" },
    { id: OTRA, nombre: "Grayson Perry", ciudad: "Ciudad de México", disciplina: "artes_visuales" },
  ];
  const ctx = () => contexto({ artistas: fichas, imagenes: new Map() });
  const ev = (titulo: string, extra: Partial<NonNullable<ArchivoPropuestas["eventos"]>[number]> = {}) => ({ titulo, fecha: "2026-12-20", hora: "19:00", lugar: "Aurora Co-Lab", ...extra });
  const cargar = (a: Partial<ArchivoPropuestas>) => armarPropuestas({ ciudad: "san-luis-potosi", fuente: "Carga de prueba", ...a }, ctx());
  const FALTA = "falta quién se presenta. Pon en `artistas` sus fichas (o propónlas en `artistas` del archivo) o, si no hay a quién nombrar, `sin_artista` con el motivo («película», «taller sin tallerista nombrado»…).";

  it("un evento sin `artistas` ni `sin_artista` es un error y no se carga nada; con su motivo, pasa y se cuenta", () => {
    const { errores, artistas, filas } = cargar({ eventos: [ev("Lotería navideña"), ev("Proyección: El expreso polar", { sin_artista: "película" })] });
    expect(errores).toEqual([`«Lotería navideña»: ${FALTA}`]);
    expect(filas[1].datos.sin_artista).toBe("película");
    expect(artistas).toEqual({ eventos: 2, conArtista: 0, existentes: { escritas: 0, cruce: 0, detector: 0 }, nuevas: 0, sinArtista: [{ titulo: "Proyección: El expreso polar", motivo: "película" }] });
  });

  it("un nombre escrito sin ficha ni propuesta es un error (antes se perdía con una nota)", () => {
    const { errores } = cargar({ eventos: [ev("Noche de blues", { artistas: ["Ed Barb"] })] });
    expect(errores).toEqual(["«Noche de blues»: «Ed Barb» no tiene ficha ni está en `artistas`: proponla en `artistas` (o quítala si no se presenta).", `«Noche de blues»: ${FALTA}`]);
  });

  it("sin API: el detector de OL-530 liga la ficha que nombra el título o la descripción; el cruce de OL-440, lo escrito con otra forma", () => {
    const { errores, filas, notas, artistas } = cargar({
      eventos: [
        ev("Altares, exposición de Jaime Galán"),
        ev("Concierto navideño", { descripcion: "Con la Orquesta Sinfónica de San Luis Potosí y su coro.", fecha: "2026-12-21" }),
        ev("Recital de piano", { artistas: ["Orquesta Sinfónica de San Luis", "Xiadani Robles Ugalde"], fecha: "2026-12-22" }),
        // Una ficha de otra ciudad con nombre de dos palabras también se liga (la cercanía ordena, no limita).
        ev("Charla sobre Grayson Perry", { fecha: "2026-12-23" }),
      ],
    });
    expect(errores).toEqual([]);
    expect(filas.map((f) => f.datos.artistas)).toEqual([
      [{ nombre: "Jaime Galán", id: GALAN }],
      [{ nombre: "Orquesta Sinfónica de San Luis Potosí", id: OSSLP }],
      [
        { nombre: "Orquesta Sinfónica de San Luis Potosí", id: OSSLP },
        { nombre: "Xiadani Robles", id: XIADANI },
      ],
      [{ nombre: "Grayson Perry", id: OTRA }],
    ]);
    expect(notas).toContain("«Altares, exposición de Jaime Galán»: se liga a la ficha «Jaime Galán» (la nombra el título).");
    expect(notas).toContain("«Concierto navideño»: se liga a la ficha «Orquesta Sinfónica de San Luis Potosí» (la nombra la descripción).");
    expect(notas).toContain("«Xiadani Robles Ugalde» (en «Recital de piano») se liga a la ficha «Xiadani Robles» (con apellidos de más).");
    expect(artistas.existentes).toEqual({ escritas: 1, cruce: 1, detector: 3 });
    expect(artistas.conArtista).toBe(4);
  });

  it("una ficha por su `id`; dos fichas parecidas no se adivinan; una ficha oculta o un id que no existe, error", () => {
    const { errores, filas } = cargar({
      eventos: [ev("Recital", { artistas: [{ id: ROSA_A }] }), ev("Otro recital", { artistas: ["Rosa Perez"], fecha: "2026-12-21" }), ev("Tercero", { artistas: [{ id: OCULTA }], fecha: "2026-12-22" })],
    });
    expect(filas[0].datos.artistas).toEqual([{ nombre: "Rosa Pérez", id: ROSA_A }]);
    expect(errores).toEqual([
      "«Otro recital»: «Rosa Perez» se parece a «Rosa Pérez» y «rosa perez»: pon la que es por su `id` ({ \"id\": \"…\" }).",
      `«Tercero»: no hay una ficha visible de artista con el id ${OCULTA}.`,
      `«Otro recital»: ${FALTA}`,
      `«Tercero»: ${FALTA}`,
    ]);
    expect(ROSA_B).toBeTruthy();
  });

  it("un artista propuesto con `eventos` ya publicados los lleva en `datos.eventos` (al aceptarse se liga a ellos); uno que ya tiene ficha con otra forma no se propone", () => {
    const { errores, filas, notas, artistas } = cargar({
      artistas: [
        { nombre: "Ed Barb", disciplina: "musica", eventos: [PUBLICADO] },
        { nombre: "Xiadani Robles Ugalde", disciplina: "musica" },
        { nombre: "Rosa Perez", disciplina: "musica", nueva: true },
        { nombre: "Mal", eventos: ["no-es-un-id"] },
      ],
      eventos: [ev("Ed Barb en concierto", { artistas: ["Ed Barb"] })],
    });
    expect(errores).toEqual(["artistas[3]: `eventos` de «Mal» tiene que ser una lista de ids de eventos (uuid), sin repetir."]);
    const ed = filas.find((f) => f.datos.nombre === "Ed Barb")!;
    expect(ed.datos.eventos).toEqual([PUBLICADO]);
    expect(filas.filter((f) => f.tipo === "artista").map((f) => f.datos.nombre)).toEqual(["Ed Barb", "Rosa Perez", "Mal"]);
    expect(notas).toContain("«Xiadani Robles Ugalde» es la ficha «Xiadani Robles» (con apellidos de más): no se propone; sus eventos se ligan a ella.");
    expect(filas.find((f) => f.tipo === "evento")!.datos.artistas).toEqual([{ nombre: "Ed Barb", propuesta: ed.id }]);
    expect(artistas.nuevas).toBe(3);
  });

  it("un artista que se parece a dos fichas no se propone sin `nueva: true`", () => {
    const { errores } = cargar({ artistas: [{ nombre: "Rosa Perez", disciplina: "musica" }], eventos: [] });
    expect(errores).toEqual(["artistas[0]: «Rosa Perez» se parece a «Rosa Pérez» y «rosa perez»: si es una de ellas, liga sus eventos con su `id`; si es otra, ponle `nueva: true`."]);
  });

  it("un festival con sus actos no necesita artistas propios; el informe y el resumen cuentan el paso de artistas", () => {
    const armado = cargar({
      artistas: [{ nombre: "Ed Barb", disciplina: "musica" }],
      eventos: [
        ev("Fiesta de invierno", { clase: "festival", hora: "17:00" }),
        ev("Ed Barb en vivo", { festival: "Fiesta de invierno", artistas: ["Ed Barb"] }),
        ev("Altares, exposición de Jaime Galán", { festival: "Fiesta de invierno", hora: "20:00" }),
        ev("Pastorela", { festival: "Fiesta de invierno", hora: "21:00", sin_artista: "grupo sin nombre en el cartel" }),
      ],
    });
    expect(armado.errores).toEqual([]);
    expect(armado.filas.find((f) => f.datos.clase === "festival")!.datos.sin_artista).toBe("festival: sus artistas van en cada acto");
    const lineas = lineasDeInforme({ simular: true, carpeta: "x", ciudad: "San Luis Potosí", zona: ZONA, corrida: null, filas: armado.filas, comprobadas: [], errores: [], notas: [], artistas: armado.artistas }).join("\n");
    expect(lineas).toContain(
      [
        "## Artistas (OL-533: toda carga revisa sus artistas)",
        "",
        "- Eventos con artista: 2 de 4",
        "- Fichas existentes ligadas: 1 (escritas en el archivo 0 · por el cruce de nombres 0 · por el detector en título o descripción 1)",
        "- Propuestas de artista nuevas: 1",
        "- Eventos sin artista: 2",
        "  - festival: sus artistas van en cada acto (1): Fiesta de invierno",
        "  - grupo sin nombre en el cartel (1): Pastorela",
      ].join("\n"),
    );
    expect(lineas).toContain("· Pastorela · Aurora Co-Lab · sin precio · sin artista: grupo sin nombre en el cartel");
    expect(resumenDeCarga(armado.filas, "x", 0, armado.artistas)).toMatchObject({ paso_artistas: { eventos: 4, con_artista: 2, fichas_ligadas: 1, propuestas_nuevas: 1, sin_artista: 2 } });
  });
});
