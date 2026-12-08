import { describe, expect, it } from "vitest";
import type { ResumenTuAnio } from "../tuAnio";
import { revisarTexto } from "./texto";
import { datosDelTexto, textoTuAnio, type LugarDelTexto, type TuAnioEnTexto } from "./tuAnio";

const TEATRO: TuAnioEnTexto = {
  nombre: "Teatro de la Paz",
  slug: "teatro-de-la-paz",
  tipo: "foro",
  ciudad: "San Luis Potosí",
  cuenta: "teatrodelapazslp",
  anio: "2026",
  eventos: 59,
  artistas: 34,
  mas: { que: "Quien más pasó", quien: "Orquesta Sinfónica de San Luis Potosí", cuantas: "20 veces" },
  desde: "5 de febrero",
  hasta: "7 de diciembre",
};

describe("textoTuAnio (OL-524): la felicitación de «Tu año» de un lugar", () => {
  it("dice lo firmado en la bitácora 558, renglón por renglón", () => {
    expect(textoTuAnio(TEATRO)).toBe(
      [
        "Felicidades, Teatro de la Paz (@teatrodelapazslp).",
        "",
        "Tu 2026 en Somos Nosotrxs: 59 eventos con 34 artistas.",
        "Quien más pasó: Orquesta Sinfónica de San Luis Potosí, 20 veces.",
        "",
        "Gracias por abrir la puerta este año.",
        "",
        "Foro · San Luis Potosí",
        "Lee su ficha en somosnosotrxs.org/lugares/teatro-de-la-paz (enlace en la bio).",
        "",
        "Contamos los eventos que pasaron por nuestra agenda del 5 de febrero al 7 de diciembre.",
        "",
        "Sigue a @smsnstrsapp para conocer más lugares de tu ciudad.",
        "",
        "#SanLuisPotosi #Tu2026 #EspaciosCulturales #Foro #SomosNosotrxs",
      ].join("\n"),
    );
  });

  it("sin artistas no dice «con N artistas» y el mes va en minúscula", () => {
    const t = textoTuAnio({ ...TEATRO, nombre: "Bajo Ceiba", slug: "bajo-ceiba", cuenta: "bajoceiba_salas", eventos: 3, artistas: 0, mas: { que: "El mes más movido", quien: "Octubre", cuantas: "2 eventos" } });
    expect(t).toContain("Tu 2026 en Somos Nosotrxs: 3 eventos.\nEl mes más movido: octubre, 2 eventos.");
    expect(t).not.toContain("artista");
  });

  it("con uno de cada cosa lo dice en singular y sin «lo más» no hay renglón", () => {
    const t = textoTuAnio({ ...TEATRO, eventos: 1, artistas: 1, mas: null });
    expect(t).toContain("Tu 2026 en Somos Nosotrxs: 1 evento con 1 artista.\n\nGracias por abrir la puerta este año.");
  });

  it("sin cuenta en la ficha, o si la administración la quitó, no hay paréntesis ni mención del lugar", () => {
    const sin = textoTuAnio({ ...TEATRO, cuenta: null });
    const quitada = textoTuAnio(TEATRO, ["teatrodelapazslp"]);
    for (const t of [sin, quitada]) {
      expect(t.split("\n")[0]).toBe("Felicidades, Teatro de la Paz.");
      expect(revisarTexto(t).menciones).toBe(1);
    }
  });

  it("un tipo sin etiqueta propia («otro») dice su detalle y no inventa etiqueta", () => {
    const t = textoTuAnio({ ...TEATRO, tipo: "otro", detalle: "librería" });
    expect(t).toContain("Librería · San Luis Potosí");
    expect(t.split("\n").at(-1)).toBe("#SanLuisPotosi #Tu2026 #EspaciosCulturales #SomosNosotrxs");
  });

  it("si el primer evento es de hoy no dice «del 7 al 7»", () => {
    expect(textoTuAnio({ ...TEATRO, desde: "7 de diciembre" })).toContain("por nuestra agenda hasta el 7 de diciembre.");
  });

  it("con crédito en la portada, «Foto: …» va tras «Lee su ficha…»", () => {
    const t = textoTuAnio({ ...TEATRO, credito: "Pablo Pérez · CC BY-SA 4.0" });
    expect(t).toContain("(enlace en la bio).\nFoto: Pablo Pérez · CC BY-SA 4.0\n\nContamos");
  });

  it("cabe de sobra en lo que deja Instagram, hasta con el nombre más largo", () => {
    const largo = textoTuAnio({ ...TEATRO, nombre: "Centro de las Artes de San Luis Potosí Centenario, Museo Leonora Carrington y Teatro Polivalente", eventos: 1173, artistas: 311 });
    const r = revisarTexto(largo);
    expect(r.problema).toBeNull();
    expect(r.caracteres).toBeLessThan(700);
    expect(r.hashtags).toBe(5);
    expect(r.menciones).toBe(2);
  });
});

describe("datosDelTexto (OL-524): del resumen de la imagen a lo que dice el texto", () => {
  const LUGAR: LugarDelTexto = { nombre: "Aurora Co-Lab", slug: "aurora-co-lab", tipo: "colectivo", detalle: null, ciudad: "San Luis Potosí", cuenta: "aurora.co_lab", credito: null };
  const resumen = (cambios: Partial<ResumenTuAnio> = {}): ResumenTuAnio => ({
    quien: { nombre: "Aurora Co-Lab", foto: null, tipo: "lugar" },
    periodo: { titulo: "Tu 2026", desde: "del 10 oct al 7 dic" },
    protagonista: { n: 13, frase: "eventos con 13 artistas" },
    secundarios: [
      { n: 13, palabra: "artistas" },
      { n: 4, palabra: "fueron" },
    ],
    mas: { que: "Quien más pasó", quien: "Ballroom SLP", cuantas: "2 veces" },
    color: "#123456",
    ...cambios,
  });
  const AHORA = new Date("2026-12-07T18:00:00Z");

  it("saca las cifras de lo que pinta la imagen y el periodo con el mes entero, en la zona del lugar", () => {
    const d = datosDelTexto(LUGAR, resumen(), "2026-10-11T02:00:00Z", AHORA, "America/Mexico_City");
    expect(d).toMatchObject({ anio: "2026", eventos: 13, artistas: 13, desde: "10 de octubre", hasta: "7 de diciembre", mas: { quien: "Ballroom SLP" } });
    expect(textoTuAnio(d)).toContain("Tu 2026 en Somos Nosotrxs: 13 eventos con 13 artistas.\nQuien más pasó: Ballroom SLP, 2 veces.");
    expect(textoTuAnio(d)).toContain("Colectivo · San Luis Potosí");
  });

  it("los que fueron no son artistas: sin el chico «artistas», cero", () => {
    const d = datosDelTexto(LUGAR, resumen({ protagonista: { n: 3, frase: "eventos" }, secundarios: [{ n: 9, palabra: "fueron" }], mas: null }), "2026-08-08T20:00:00Z", AHORA, "America/Mexico_City");
    expect(d).toMatchObject({ eventos: 3, artistas: 0, mas: null, desde: "8 de agosto" });
  });

  it("un solo artista también cuenta («artista» en singular)", () => {
    expect(datosDelTexto(LUGAR, resumen({ secundarios: [{ n: 1, palabra: "artista" }] }), null, AHORA, "America/Mexico_City")).toMatchObject({ artistas: 1, desde: "7 de diciembre", hasta: "7 de diciembre" });
  });
});
