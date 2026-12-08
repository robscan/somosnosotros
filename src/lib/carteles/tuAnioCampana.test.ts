import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import type { ResumenTuAnio } from "../tuAnio";
import { dibujarImagenTuAnioCampana, type NodoTexto } from "./dibujar";
import { FORMATOS, type IdFormato } from "./tokens";

/**
 * La felicitación de «Tu año» que publica la cuenta de la marca (OL-524): sale en publicación (1080×1350) y en historia (1080×1920), con y sin
 * foto, con mucho y con casi nada que decir; ningún texto se sale del lienzo, se encima ni cae en lo que Instagram tapa en una historia; dice
 * «Felicidades,», no dice «fueron», lleva el dominio con x y el pie queda siempre a la misma altura. Con `TU_ANIO_SALIDA=<carpeta>` deja los
 * JPEG ahí para mirarlos.
 */

const SALIDA = process.env.TU_ANIO_SALIDA;
let foto: Buffer;

beforeAll(async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#22335a"/><circle cx="400" cy="300" r="200" fill="#e9b949"/></svg>`;
  foto = await sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
  if (SALIDA) mkdirSync(SALIDA, { recursive: true });
});

// Los tres lugares de las muestras de la bitácora 558, con sus números del 7 de diciembre de 2026.
const MUCHOS: ResumenTuAnio = {
  quien: { nombre: "Teatro de la Paz", foto: "x", tipo: "lugar" },
  periodo: { titulo: "Tu 2026", desde: "del 5 feb al 7 dic" },
  protagonista: { n: 59, frase: "eventos con 34 artistas" },
  secundarios: [
    { n: 34, palabra: "artistas" },
    { n: 3, palabra: "fueron" },
  ],
  mas: { que: "Quien más pasó", quien: "Orquesta Sinfónica de San Luis Potosí", cuantas: "20 veces" },
  color: "#0f5247",
};
const TRES: ResumenTuAnio = {
  quien: { nombre: "Bajo Ceiba", foto: "x", tipo: "lugar" },
  periodo: { titulo: "Tu 2026", desde: "del 8 ago al 7 dic" },
  protagonista: { n: 3, frase: "eventos" },
  secundarios: [],
  mas: { que: "El mes más movido", quien: "Octubre", cuantas: "2 eventos" },
  color: "#7a1f4b",
};
const SIN_FOTO: ResumenTuAnio = {
  quien: { nombre: "Aurora Co-Lab", foto: null, tipo: "lugar" },
  periodo: { titulo: "Tu 2026", desde: "del 10 oct al 7 dic" },
  protagonista: { n: 13, frase: "eventos con 13 artistas" },
  secundarios: [{ n: 13, palabra: "artistas" }],
  mas: { que: "Quien más pasó", quien: "Ballroom SLP", cuantas: "2 veces" },
  color: "#2f4f0f",
};
// El peor caso: nombre a dos renglones, cuatro cifras, un «lo más» que no cabe y «fue» en singular.
const PEOR: ResumenTuAnio = {
  quien: { nombre: "Centro de las Artes de San Luis Potosí Centenario y sus Salas de Exposición (CEART)", foto: "x", tipo: "lugar" },
  periodo: { titulo: "Tu 2026", desde: "del 5 ene al 31 dic" },
  protagonista: { n: 1173, frase: "eventos con 311 artistas" },
  secundarios: [
    { n: 311, palabra: "artistas" },
    { n: 1, palabra: "fue" },
  ],
  mas: { que: "Quien más pasó", quien: "Orquesta Sinfónica de San Luis Potosí con un nombre larguísimo que no cabe en un renglón", cuantas: "48 veces" },
  color: "#0077b6",
};
const UN_EVENTO: ResumenTuAnio = { ...TRES, protagonista: { n: 1, frase: "evento con un artista" }, secundarios: [{ n: 1, palabra: "artista" }], mas: null };

const CASOS = [
  ["muchos", MUCHOS, true],
  ["tres-exactos", TRES, true],
  ["sin-foto", SIN_FOTO, false],
  ["peor-caso", PEOR, true],
  ["un-evento", UN_EVENTO, false],
] as const;
const FORMATO: IdFormato[] = ["4x5", "9x16"];

const TOL = 1;
function encimados(nodos: NodoTexto[]): [NodoTexto, NodoTexto] | null {
  for (let i = 0; i < nodos.length; i++)
    for (let j = i + 1; j < nodos.length; j++) {
      const a = nodos[i],
        b = nodos[j];
      const x = Math.min(a.x + a.ancho, b.x + b.ancho) - Math.max(a.x, b.x);
      const y = Math.min(a.y + a.alto, b.y + b.alto) - Math.max(a.y, b.y);
      if (x > 2 && y > 2) return [a, b];
    }
  return null;
}

async function dibujar(nombre: string, resumen: ResumenTuAnio, conFoto: boolean, formato: IdFormato, ancho?: number) {
  const r = await dibujarImagenTuAnioCampana({ resumen, id: `id-${nombre}`, foto: conFoto ? foto : null, formato, conNodos: true, ancho });
  if (SALIDA) writeFileSync(path.join(SALIDA, `${nombre}-${formato}${ancho ? `-${ancho}` : ""}.jpg`), r.imagen);
  return r;
}

describe("la felicitación de «Tu año» para publicar (OL-524)", () => {
  for (const formato of FORMATO) {
    const f = FORMATOS[formato];
    it.each(CASOS)(`%s en ${formato}: su tamaño, nada fuera de lo seguro ni encimado, y lo que dice`, async (nombre, resumen, conFoto) => {
      const r = await dibujar(nombre, resumen, conFoto, formato);
      expect(r.tipo).toBe("image/jpeg");
      const meta = await sharp(r.imagen).metadata();
      expect([meta.width, meta.height]).toEqual([f.ancho, f.alto]);
      // Ni fuera del lienzo ni en lo que Instagram tapa en una historia (250 arriba y 340 abajo).
      const fuera = (n: NodoTexto) => n.x < -TOL || n.x + n.ancho > f.ancho + TOL || n.y < f.tapaArriba - TOL || n.y + n.alto > f.alto - f.tapaAbajo + TOL;
      expect(r.nodos.filter(fuera)).toEqual([]);
      expect(encimados(r.nodos)).toBeNull();
      const textos = r.nodos.map((n) => n.texto);
      expect(textos).toContain("FELICIDADES,");
      expect(textos).toContain(resumen.protagonista.frase.split(" ")[0]);
      expect(textos.some((t) => t.startsWith(`${resumen.periodo.titulo} · `))).toBe(true);
      expect(textos).toContain("somosnosotrxs.org");
      // Sin «fueron» y sin repetir el dato: la frase larga («eventos con 34 artistas») no va.
      expect(textos.filter((t) => /^FUE(RON)?$/.test(t))).toEqual([]);
      if (resumen.protagonista.frase.includes(" ")) expect(textos).not.toContain(resumen.protagonista.frase);
      for (const s of resumen.secundarios.filter((x) => !x.palabra.startsWith("fue"))) expect(textos).toContain(s.palabra.toLocaleUpperCase("es-MX"));
    });

    it(`el pie queda a la misma altura con mucho y con casi nada que decir (${formato})`, async () => {
      const pie = async (resumen: ResumenTuAnio, conFoto: boolean) => (await dibujarImagenTuAnioCampana({ resumen, id: "x", foto: conFoto ? foto : null, formato, conNodos: true })).nodos.find((n) => n.texto === "somosnosotrxs.org")!;
      const [a, b, c] = [await pie(PEOR, true), await pie(TRES, true), await pie(UN_EVENTO, false)];
      expect(b.y).toBeCloseTo(a.y, 0);
      expect(c.y).toBeCloseTo(a.y, 0);
      // Abajo de verdad: el símbolo (más alto que el dominio) termina en el margen de abajo o en el borde de lo que Instagram tapa.
      expect(a.y + a.alto).toBeGreaterThan(f.alto - f.tapaAbajo - (formato === "4x5" ? 80 : 0) - 120);
    });
  }

  it("con foto, el nombre va después de ella; sin foto, o con una foto que no es imagen, empieza en el margen", async () => {
    const x = async (bytes: Buffer | null) => (await dibujarImagenTuAnioCampana({ resumen: MUCHOS, id: "x", foto: bytes, formato: "4x5", conNodos: true })).nodos.find((n) => n.texto === "Teatro de la Paz")!.x;
    expect(await x(foto)).toBeCloseTo(200, 0);
    expect(await x(null)).toBeCloseTo(80, 0);
    expect(await x(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeCloseTo(80, 0);
  });

  it("el renglón de «lo más» conserva sus espacios y corta un nombre que no cabe", async () => {
    const r = await dibujarImagenTuAnioCampana({ resumen: PEOR, id: "x", foto: null, formato: "4x5", conNodos: true });
    const mas = r.nodos.filter((n) => n.texto.startsWith("Quien más pasó") || n.texto.includes("veces") || n.texto.endsWith("…")).sort((a, b) => a.x - b.x);
    expect(mas.map((n) => n.texto)[0]).toBe("Quien más pasó: ");
    expect(mas.at(-1)!.texto).toBe(" · 48 veces");
    expect(mas.some((n) => n.texto.endsWith("…"))).toBe(true);
    // Pegados uno tras otro, sin huecos ni montarse: donde termina uno empieza el siguiente.
    for (let i = 1; i < mas.length; i++) expect(Math.abs(mas[i].x - (mas[i - 1].x + mas[i - 1].ancho))).toBeLessThan(2);
  });

  it("a 720 de ancho (la vista previa de la hoja) sale proporcionada en los dos formatos", async () => {
    for (const [formato, alto] of [["4x5", 900], ["9x16", 1280]] as const) {
      const meta = await sharp((await dibujar("muchos", MUCHOS, true, formato, 720)).imagen).metadata();
      expect([meta.width, meta.height]).toEqual([720, alto]);
    }
  });
});
