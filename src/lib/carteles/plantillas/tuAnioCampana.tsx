import type { ReactElement } from "react";
import { CAJA_SN, TRAZO_SN } from "../../simboloSN";
import { cifra, type ResumenTuAnio } from "../../tuAnio";
import { ajustar, ajustarRenglon, anchoTexto, type Fuente } from "../medir";
import { DOMINIO_CARTEL, FORMATOS, type IdFormato } from "../tokens";
import { renglones } from "./piezas";
import { COLORES_TU_ANIO, figuraTuAnio, tamanoHero } from "./tuAnio";

/**
 * La imagen de «Tu año» que publica la cuenta de la marca (OL-524, bitácora 558): la felicitación a un lugar. Es la composición firmada de «Tu
 * año» (`tuAnio.tsx`: calma sobre crema, el número grande, la figura de las portadas del sistema) con cinco cambios, porque esta no la descarga
 * quien lleva el lugar: la publica Somos Nosotrxs para todo el mundo.
 *  · «Felicidades,» en la ceja, sobre el nombre (una historia no lleva texto: la felicitación va dentro de la imagen);
 *  · sin «fueron»: junto a decenas de eventos, un puñado de «Voy» le resta al lugar en vez de celebrarlo;
 *  · el dato una sola vez: la frase del número dice solo su palabra («eventos») y los artistas van como cifra chica;
 *  · el dominio visible de la marca (`DOMINIO_CARTEL`, con x);
 *  · el pie siempre abajo (en la firmada va 48 px bajo lo último: con pocos datos sube y cada imagen de la serie lo tendría en otro sitio).
 * Dos formatos: la publicación (1080 × 1350, las medidas firmadas) y la historia (1080 × 1920, más grande y repartida, sin nada en lo que
 * Instagram tapa: `tapaArriba` y `tapaAbajo`). Maquetación plana: cabeza, cuerpo y pie, hermanos dentro del lienzo.
 */

const NEGRA: Fuente = "condensada-negra";

type Medidas = { foto: number; ceja: number; nombre: [number, number]; hero: number; figura: number; frase: number; chica: number; palabra: number; mas: [number, number]; simbolo: number; dominio: number };

/** La publicación repite las medidas firmadas; la historia las agranda. El margen de los lados, 80 en las dos. */
const LADO = 80;
const MARGEN_4X5 = 80;
const MEDIDAS: Record<IdFormato, Medidas> = {
  "4x5": { foto: 96, ceja: 26, nombre: [44, 32], hero: 440, figura: 300, frase: 50, chica: 96, palabra: 30, mas: [38, 28], simbolo: 96, dominio: 30 },
  "9x16": { foto: 120, ceja: 30, nombre: [54, 38], hero: 520, figura: 320, frase: 58, chica: 112, palabra: 34, mas: [42, 30], simbolo: 112, dominio: 34 },
};

/** El lado de la foto redonda ya preparada, al doble de lo que mide en el lienzo para que no se vea borrosa. */
export const ladoFotoCampana = (formato: IdFormato): number => MEDIDAS[formato].foto * 2;

/** «Quien más pasó: **Nombre** · 20 veces» en un renglón: el tamaño mayor en que cabe; si ni al menor, el nombre se corta con «…». */
function lineaMas(mas: NonNullable<ResumenTuAnio["mas"]>, ancho: number, [mayor, menor]: [number, number]): ReactElement {
  const { tinta, suave } = COLORES_TU_ANIO;
  const antes = `${mas.que}: `;
  const despues = mas.cuantas ? ` · ${mas.cuantas}` : "";
  const mide = (t: number, quien: string) => anchoTexto(antes, NEGRA, t) + anchoTexto(quien, NEGRA, t) + anchoTexto(despues, NEGRA, t);
  let tamano = menor;
  for (let t = mayor; t >= menor; t -= 2) {
    if (mide(t, mas.quien) <= ancho) {
      tamano = t;
      break;
    }
  }
  const resto = ancho - anchoTexto(antes, NEGRA, tamano) - anchoTexto(despues, NEGRA, tamano);
  const quien = mide(tamano, mas.quien) <= ancho ? mas.quien : (ajustarRenglon(mas.quien, { fuente: NEGRA, ancho: resto, mayor: tamano, menor: tamano }).renglones[0] ?? "…");
  // `pre`: los espacios del borde («Quien más pasó: », « · 20 veces») son parte del renglón y no se pueden perder.
  const parte = (texto: string, color: string) => <div style={{ display: "flex", fontFamily: NEGRA, fontSize: tamano, lineHeight: 1.3, color, whiteSpace: "pre" }}>{texto}</div>;
  return (
    <div style={{ display: "flex", flexDirection: "row", alignItems: "baseline", width: ancho, height: Math.ceil(tamano * 1.3) }}>
      {parte(antes, suave)}
      {parte(quien, tinta)}
      {despues && parte(despues, suave)}
    </div>
  );
}

/** Lo que recibe la plantilla: el resumen (`resumirTuAnio`), el id (la figura), la foto ya recortada en cuadrado (data URL) o nada, y el formato. */
export type ContextoTuAnioCampana = { resumen: ResumenTuAnio; id: string; foto: string | null; formato: IdFormato };

/** El árbol de la imagen para satori. Cada `div` con más de un hijo lleva `display: flex` (satori lo exige). */
export function dibujarTuAnioCampana({ resumen: r, id, foto, formato }: ContextoTuAnioCampana): { elemento: ReactElement } {
  const { fondo, tinta, suave } = COLORES_TU_ANIO;
  const f = FORMATOS[formato];
  const m = MEDIDAS[formato];
  const historia = formato === "9x16";
  const ancho = f.ancho - 2 * LADO;
  const anchoHero = ancho - m.figura - 40;
  const anchoNombre = ancho - (foto ? m.foto + 24 : 0);
  const espaciado = m.ceja / 10;
  const ceja = renglones(ajustarRenglon("FELICIDADES,", { fuente: NEGRA, ancho: anchoNombre, mayor: m.ceja, menor: 22, espaciado }), NEGRA, suave, { interlineado: 1.2, espaciado });
  const nombre = renglones(ajustar(r.quien.nombre, { fuente: NEGRA, ancho: anchoNombre, renglones: 2, parejo: true, mayor: m.nombre[0], menor: m.nombre[1] }), NEGRA, tinta, { interlineado: 1.05 });
  const numero = cifra(r.protagonista.n);
  const tamano = tamanoHero(numero, anchoHero, m.hero);
  // La frase del número, sin el dato que ya va de cifra chica: «eventos con 34 artistas» → «eventos».
  const frase = renglones(ajustarRenglon(r.protagonista.frase.split(" ")[0] ?? "", { fuente: NEGRA, ancho: anchoHero, mayor: m.frase, menor: 36 }), NEGRA, tinta, { interlineado: 1.1 });
  const periodo = renglones(ajustarRenglon(`${r.periodo.titulo} · ${r.periodo.desde}`, { fuente: NEGRA, ancho: anchoHero, mayor: 50, menor: 32 }), NEGRA, suave, { interlineado: 1.1 });
  const chicas = r.secundarios.filter((s) => s.palabra !== "fue" && s.palabra !== "fueron");
  const altoSimbolo = Math.round((m.simbolo * CAJA_SN.alto) / CAJA_SN.ancho);
  const elemento = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: historia ? "space-between" : "flex-start",
        width: f.ancho,
        height: f.alto,
        paddingTop: historia ? f.tapaArriba : MARGEN_4X5,
        paddingBottom: historia ? f.tapaAbajo : MARGEN_4X5,
        paddingLeft: LADO,
        paddingRight: LADO,
        backgroundColor: fondo,
        color: tinta,
        fontFamily: NEGRA,
        overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", flexDirection: "row", alignItems: "center", width: ancho }}>
        {foto && (
          // eslint-disable-next-line @next/next/no-img-element -- no es una página: es el árbol que satori convierte en la imagen
          <img src={foto} width={m.foto} height={m.foto} alt="" style={{ width: m.foto, height: m.foto, borderRadius: m.foto / 2, objectFit: "cover", marginRight: 24 }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", width: anchoNombre }}>
          {ceja.el}
          <div style={{ display: "flex", marginTop: 4 }}>{nombre.el}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", width: ancho, marginTop: historia ? 0 : 88 }}>
        <div style={{ display: "flex", flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", width: ancho }}>
          <div style={{ display: "flex", flexDirection: "column", width: anchoHero }}>
            <div style={{ display: "flex", fontFamily: NEGRA, fontSize: tamano, lineHeight: 0.82, letterSpacing: -0.03 * tamano, height: Math.round(tamano * 0.82), whiteSpace: "nowrap", color: tinta }}>{numero}</div>
            <div style={{ display: "flex", marginTop: 18 }}>{frase.el}</div>
            <div style={{ display: "flex", marginTop: 10 }}>{periodo.el}</div>
          </div>
          {figuraTuAnio(r, id, m.figura)}
        </div>
        {chicas.length > 0 && (
          <div style={{ display: "flex", flexDirection: "row", marginTop: 48 }}>
            {chicas.map((s, i) => (
              <div key={s.palabra} style={{ display: "flex", flexDirection: "column", marginLeft: i === 0 ? 0 : 72 }}>
                <div style={{ display: "flex", fontSize: m.chica, lineHeight: 1, height: m.chica, color: tinta }}>{cifra(s.n)}</div>
                <div style={{ display: "flex", marginTop: 6, fontSize: m.palabra, lineHeight: 1.2, letterSpacing: m.palabra * 0.06, color: suave }}>{s.palabra.toLocaleUpperCase("es-MX")}</div>
              </div>
            ))}
          </div>
        )}
        {r.mas && <div style={{ display: "flex", marginTop: 48 }}>{lineaMas(r.mas, ancho, m.mas)}</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: ancho, ...(historia ? {} : { marginTop: "auto" }) }}>
        <svg width={m.simbolo} height={altoSimbolo} viewBox={`0 0 ${CAJA_SN.ancho} ${CAJA_SN.alto}`}>
          <path fill={tinta} d={TRAZO_SN} />
        </svg>
        <div style={{ display: "flex", fontFamily: NEGRA, fontSize: m.dominio, lineHeight: 1.2, color: suave }}>{DOMINIO_CARTEL}</div>
      </div>
    </div>
  );
  return { elemento };
}
