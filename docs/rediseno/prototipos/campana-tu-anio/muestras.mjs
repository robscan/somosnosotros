/**
 * OL-524 · Muestras de la campaña «Tu año» de lugares en redes (bitácora 558). PROTOTIPO: no es código de la app y nada de la app lo importa.
 *
 * Con los datos reales de un lugar (su historial, leído aparte y en solo lectura) dibuja tres imágenes con el motor de la app (satori y sharp,
 * las fuentes y las piezas de `src/lib/carteles`):
 *   · `<slug>-hoy-4x5.png`        lo que hoy genera «Tu año» (`dibujarImagenTuAnio`, sin tocar);
 *   · `<slug>-feed-4x5.png`       la propuesta para la publicación (1080 × 1350);
 *   · `<slug>-historia-9x16.png`  la propuesta para la historia (1080 × 1920, sin texto en lo que tapa Instagram: 250 arriba y 340 abajo).
 * La propuesta es la composición firmada («calma» sobre crema, OL-394) con cinco cambios: «Felicidades,» sobre el nombre, sin «fueron», los
 * artistas como única cifra chica, el dominio visible de la marca y el pie siempre abajo (en la firmada va 48 px bajo lo último: con pocos datos
 * sube y cada imagen de la serie lo tendría en otro sitio). El resumen sale de `resumirTuAnio`: la cuenta es la de la ficha.
 *
 * Uso (desde la raíz del árbol; el historial es un JSON privado, fuera del repo):
 *   npx esbuild docs/rediseno/prototipos/campana-tu-anio/muestras.mjs --bundle --platform=node --format=esm --tsconfig=tsconfig.json \
 *     --alias:server-only=./docs/rediseno/prototipos/campana-tu-anio/vacio.mjs --packages=external --outfile=node_modules/.cache/ol524/muestras.mjs
 *   node node_modules/.cache/ol524/muestras.mjs <historial.json> <carpeta de salida> <slug> [<slug>…]
 */
import { createElement as h } from "react";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import satori from "satori";
import sharp from "sharp";
import { dibujarImagenTuAnio, prepararFotoTuAnio } from "../../../../src/lib/carteles/dibujar";
import { ajustar, ajustarRenglon, anchoTexto, FUENTES } from "../../../../src/lib/carteles/medir";
import { renglones } from "../../../../src/lib/carteles/plantillas/piezas";
import { COLORES_TU_ANIO, figuraTuAnio, tamanoHero } from "../../../../src/lib/carteles/plantillas/tuAnio";
import { DOMINIO_CARTEL, FORMATOS } from "../../../../src/lib/carteles/tokens";
import { CAJA_SN, TRAZO_SN } from "../../../../src/lib/simboloSN";
import { cifra, resumirTuAnio, textoAlternativo } from "../../../../src/lib/tuAnio";

const NEGRA = "condensada-negra";
const { fondo, tinta, suave } = COLORES_TU_ANIO;

/** Las medidas de cada formato. La publicación repite las firmadas; la historia las agranda y reparte el alto libre entre sus tres bloques. */
const MEDIDAS = {
  "4x5": { arriba: 80, abajo: 80, lado: 80, foto: 96, ceja: 26, nombre: [44, 32], hero: 440, figura: 300, frase: 50, periodo: 50, chica: 96, palabra: 30, mas: [38, 28], simbolo: 96, dominio: 30, repartir: false },
  "9x16": { arriba: 250, abajo: 340, lado: 80, foto: 120, ceja: 30, nombre: [54, 38], hero: 520, figura: 320, frase: 58, periodo: 50, chica: 112, palabra: 34, mas: [42, 30], simbolo: 112, dominio: 34, repartir: true },
};

/** «Quien más pasó: **Nombre** · 20 veces» en un renglón: el tamaño mayor en que cabe; si ni al menor, el nombre se corta con «…». */
function lineaMas(mas, ancho, [mayor, menor]) {
  const antes = `${mas.que}: `;
  const despues = mas.cuantas ? ` · ${mas.cuantas}` : "";
  const mide = (t, quien) => anchoTexto(antes, NEGRA, t) + anchoTexto(quien, NEGRA, t) + anchoTexto(despues, NEGRA, t);
  let tamano = menor;
  for (let t = mayor; t >= menor; t -= 2) {
    if (mide(t, mas.quien) <= ancho) {
      tamano = t;
      break;
    }
  }
  const resto = ancho - anchoTexto(antes, NEGRA, tamano) - anchoTexto(despues, NEGRA, tamano);
  const quien = mide(tamano, mas.quien) <= ancho ? mas.quien : (ajustarRenglon(mas.quien, { fuente: NEGRA, ancho: resto, mayor: tamano, menor: tamano }).renglones[0] ?? "…");
  // `pre`: satori quita el espacio del final de «Quien más pasó: » con `nowrap` cuando el árbol se arma con `createElement`.
  const parte = (texto, color, clave) => h("div", { key: clave, style: { display: "flex", fontFamily: NEGRA, fontSize: tamano, lineHeight: 1.3, color, whiteSpace: "pre" } }, texto);
  return h("div", { style: { display: "flex", flexDirection: "row", alignItems: "baseline", width: ancho, height: Math.ceil(tamano * 1.3) } }, [parte(antes, suave, "a"), parte(quien, tinta, "q"), despues ? parte(despues, suave, "d") : null]);
}

/** El árbol de la propuesta, en un formato. Plano: cabeza, cuerpo y pie, hermanos dentro del lienzo. */
function arbolCampana(resumen, id, foto, idFormato) {
  const f = FORMATOS[idFormato];
  const m = MEDIDAS[idFormato];
  const ancho = f.ancho - 2 * m.lado;
  const anchoHero = ancho - m.figura - 40;
  const anchoNombre = ancho - (foto ? m.foto + 24 : 0);
  const artistas = resumen.secundarios.find((s) => s.palabra === "artista" || s.palabra === "artistas") ?? null;
  const ceja = renglones(ajustarRenglon("FELICIDADES,", { fuente: NEGRA, ancho: anchoNombre, mayor: m.ceja, menor: 22, espaciado: m.ceja / 10 }), NEGRA, suave, { interlineado: 1.2, espaciado: m.ceja / 10 });
  const nombre = renglones(ajustar(resumen.quien.nombre, { fuente: NEGRA, ancho: anchoNombre, renglones: 2, parejo: true, mayor: m.nombre[0], menor: m.nombre[1] }), NEGRA, tinta, { interlineado: 1.05 });
  const numero = cifra(resumen.protagonista.n);
  const tamano = tamanoHero(numero, anchoHero, m.hero);
  const frase = renglones(ajustarRenglon(resumen.protagonista.n === 1 ? "evento" : "eventos", { fuente: NEGRA, ancho: anchoHero, mayor: m.frase, menor: 36 }), NEGRA, tinta, { interlineado: 1.1 });
  const periodo = renglones(ajustarRenglon(`${resumen.periodo.titulo} · ${resumen.periodo.desde}`, { fuente: NEGRA, ancho: anchoHero, mayor: m.periodo, menor: 32 }), NEGRA, suave, { interlineado: 1.1 });
  const altoSimbolo = Math.round((m.simbolo * CAJA_SN.alto) / CAJA_SN.ancho);

  const cabeza = h("div", { key: "cabeza", style: { display: "flex", flexDirection: "row", alignItems: "center", width: ancho } }, [
    foto ? h("img", { key: "foto", src: foto, width: m.foto, height: m.foto, style: { width: m.foto, height: m.foto, borderRadius: m.foto / 2, objectFit: "cover", marginRight: 24 } }) : null,
    h("div", { key: "quien", style: { display: "flex", flexDirection: "column", width: anchoNombre } }, [h("div", { key: "c", style: { display: "flex" } }, ceja.el), h("div", { key: "n", style: { display: "flex", marginTop: 4 } }, nombre.el)]),
  ]);
  const cuerpo = h("div", { key: "cuerpo", style: { display: "flex", flexDirection: "column", width: ancho, marginTop: m.repartir ? 0 : 88 } }, [
    h("div", { key: "hero", style: { display: "flex", flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", width: ancho } }, [
      h("div", { key: "n", style: { display: "flex", flexDirection: "column", width: anchoHero } }, [
        h("div", { key: "num", style: { display: "flex", fontFamily: NEGRA, fontSize: tamano, lineHeight: 0.82, letterSpacing: -0.03 * tamano, height: Math.round(tamano * 0.82), whiteSpace: "nowrap", color: tinta } }, numero),
        h("div", { key: "frase", style: { display: "flex", marginTop: 18 } }, frase.el),
        h("div", { key: "periodo", style: { display: "flex", marginTop: 10 } }, periodo.el),
      ]),
      h("div", { key: "figura", style: { display: "flex" } }, figuraTuAnio(resumen, id, m.figura)),
    ]),
    artistas
      ? h("div", { key: "chica", style: { display: "flex", flexDirection: "column", marginTop: 48 } }, [
          h("div", { key: "n", style: { display: "flex", fontSize: m.chica, lineHeight: 1, height: m.chica, color: tinta } }, cifra(artistas.n)),
          h("div", { key: "p", style: { display: "flex", marginTop: 6, fontSize: m.palabra, lineHeight: 1.2, letterSpacing: m.palabra * 0.06, color: suave } }, artistas.palabra.toLocaleUpperCase("es-MX")),
        ])
      : null,
    resumen.mas ? h("div", { key: "mas", style: { display: "flex", marginTop: 48 } }, lineaMas(resumen.mas, ancho, m.mas)) : null,
  ]);
  const pie = h("div", { key: "pie", style: { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: ancho, marginTop: m.repartir ? 0 : "auto" } }, [
    h("svg", { key: "sn", width: m.simbolo, height: altoSimbolo, viewBox: `0 0 ${CAJA_SN.ancho} ${CAJA_SN.alto}` }, h("path", { fill: tinta, d: TRAZO_SN })),
    h("div", { key: "dominio", style: { display: "flex", fontFamily: NEGRA, fontSize: m.dominio, lineHeight: 1.2, color: suave } }, DOMINIO_CARTEL),
  ]);
  return h(
    "div",
    { style: { display: "flex", flexDirection: "column", justifyContent: m.repartir ? "space-between" : "flex-start", width: f.ancho, height: f.alto, paddingTop: m.arriba, paddingBottom: m.abajo, paddingLeft: m.lado, paddingRight: m.lado, backgroundColor: fondo, color: tinta, fontFamily: NEGRA, overflow: "hidden" } },
    [cabeza, cuerpo, pie],
  );
}

const fuentes = FUENTES.map((nombre) => ({ name: nombre, data: readFileSync(path.join(process.cwd(), "src/lib/carteles/fuentes", `bricolage-${nombre}.ttf`)), weight: 400, style: "normal" }));

/** Dibuja la propuesta y devuelve el PNG y dónde quedó cada texto (para comprobar que nada se sale ni pisa lo que tapa Instagram). */
async function dibujarCampana(resumen, id, foto, idFormato) {
  const f = FORMATOS[idFormato];
  const nodos = [];
  const svg = await satori(arbolCampana(resumen, id, foto, idFormato), {
    width: f.ancho,
    height: f.alto,
    fonts: fuentes,
    onNodeDetected: (n) => {
      if (typeof n.textContent === "string" && n.textContent.trim()) nodos.push({ texto: n.textContent, x: Math.round(n.left), y: Math.round(n.top), ancho: Math.round(n.width), alto: Math.round(n.height) });
    },
  });
  return { png: await sharp(Buffer.from(svg), { density: 72 }).flatten({ background: fondo }).png().toBuffer(), nodos };
}

const [, , rutaHistorial, salida, ...slugs] = process.argv;
if (!rutaHistorial || !salida || slugs.length === 0) {
  console.error("Uso: node muestras.mjs <historial.json> <carpeta de salida> <slug> [<slug>…]");
  process.exit(2);
}
const lugares = JSON.parse(readFileSync(rutaHistorial, "utf8"));
mkdirSync(salida, { recursive: true });
const ahora = new Date();
const medidas = {};
for (const slug of slugs) {
  const l = lugares.find((x) => x.slug === slug);
  if (!l) {
    console.error(`No está en el historial: ${slug}`);
    process.exitCode = 1;
    continue;
  }
  const resumen = resumirTuAnio({ tipo: "lugar", id: l.id, nombre: l.nombre, foto: l.portada, eventos: l.eventos, ahora, zona: l.zona });
  // La portada: solo del Storage propio, como hace la app (`traerImagen`); si no baja, la imagen sale sin foto.
  let bytes = null;
  if (l.portada) {
    const r = await fetch(l.portada).catch(() => null);
    if (r?.ok) bytes = Buffer.from(await r.arrayBuffer());
  }
  const hoy = await dibujarImagenTuAnio({ resumen, id: l.id, foto: bytes, png: true });
  writeFileSync(path.join(salida, `${slug}-hoy-4x5.png`), hoy.imagen);
  medidas[slug] = { lee: textoAlternativo(resumen), foto: !!bytes };
  for (const [idFormato, nombre] of [["4x5", "feed-4x5"], ["9x16", "historia-9x16"]]) {
    // Como la app: una portada que sharp no admite (demasiados píxeles, otro formato) no detiene nada; la imagen sale sin foto y se anota.
    const foto = bytes ? await prepararFotoTuAnio(bytes, MEDIDAS[idFormato].foto * 2).catch(() => null) : null;
    if (bytes && !foto) medidas[slug].foto = "no admitida";
    const { png, nodos } = await dibujarCampana(resumen, l.id, foto, idFormato);
    writeFileSync(path.join(salida, `${slug}-${nombre}.png`), png);
    const f = FORMATOS[idFormato];
    const fuera = nodos.filter((n) => n.x < 0 || n.x + n.ancho > f.ancho || n.y < f.tapaArriba || n.y + n.alto > f.alto - f.tapaAbajo);
    medidas[slug][nombre] = { textos: nodos.length, fueraDeLoSeguro: fuera.map((n) => n.texto), arriba: Math.min(...nodos.map((n) => n.y)), abajo: Math.max(...nodos.map((n) => n.y + n.alto)) };
  }
  console.log(slug, "·", medidas[slug].lee);
}
writeFileSync(path.join(salida, "medidas.json"), `${JSON.stringify(medidas, null, 2)}\n`);
