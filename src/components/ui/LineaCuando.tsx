import { Fragment, type ReactNode } from "react";
import { IconoCalendario, IconoReloj } from "./Iconos";
import styles from "./Renglon.module.css";

type Props = {
  /** El cuándo de corrido: «vie 22 de ene de 2027 · 8:00–9:30 pm». */
  texto: string;
  /** Con el icono del reloj (una hora, o las horas de un día); si no, el del calendario. */
  reloj?: boolean;
  /** Una etiqueta delante de todo: «Te interesa». */
  etiqueta?: ReactNode;
  /** Un sello entre el icono y la fecha: «Se canceló». */
  sello?: ReactNode;
  /** Lo que va detrás, en gris: el precio y cuántos van («$660 · 2 van»), o el sitio de un artista. */
  despues?: string | null;
};

const PUNTO = " · ";

/**
 * Los trozos del cuándo: sus piezas y, entre ellas, lo que las separa (« · » o, antes del año, un espacio). La línea parte solo entre piezas, nunca
 * por dentro. Una fecha suelta su año si algo la sigue (la hora, o lo de después): en un teléfono angosto quedan dos líneas, «Próximo: dom 24 de
 * ene» y «de 2027 · 9:00 pm», y no tres con la hora sola. Juntos son el texto tal cual.
 */
export function trozosDeCuando(texto: string, sigue = false): string[] {
  const piezas = texto.split(PUNTO);
  return piezas.flatMap((pieza, i) => {
    const anio = i < piezas.length - 1 || sigue ? pieza.search(/ de \d{4}$/) : -1;
    return [...(i > 0 ? [PUNTO] : []), ...(anio < 0 ? [pieza] : [pieza.slice(0, anio), " ", pieza.slice(anio + 1)])];
  });
}

/**
 * La línea del cuándo de un renglón de lista (OL-555 y OL-562): texto corrido con su icono delante, hecho de piezas que ni se cortan ni se parten (la
 * fecha, la hora, el precio, cuántos van). Mientras quepa es una línea; si no, la pieza que no cabe baja entera, alineada con la fecha. El punto
 * entre dos piezas (`<i>`) es un espacio con el punto pintado encima: si cae al borde de un renglón, el navegador lo quita, y ningún renglón empieza
 * ni termina en « · ». La usan los renglones de evento, de lugar y de artista, «Tu fin de semana», el historial y «¿Es este?»; cómo se reparte está
 * en `.cuando` (ui/Renglon).
 */
export default function LineaCuando({ texto, reloj = false, etiqueta, sello, despues }: Props) {
  const Icono = reloj ? IconoReloj : IconoCalendario;
  const icono = <Icono width={15} height={15} />;
  const detras = despues ? despues.split(PUNTO) : [];
  const trozos: ReactNode[] = [...(sello ? [sello, PUNTO] : []), ...trozosDeCuando(texto, detras.length > 0)];
  return (
    <span className={styles.cuando}>
      {etiqueta || icono}
      {trozos.map((trozo, i) =>
        trozo === PUNTO ? (
          <i key={i}> </i>
        ) : trozo === " " ? (
          " "
        ) : (
          <b key={i}>
            {/* Con una etiqueta delante, el icono va con la fecha: si ella baja de renglón, baja con ella. */}
            {i === 0 && etiqueta && icono}
            {trozo}
          </b>
        ),
      )}
      {detras.map((pieza, i) => (
        <Fragment key={i}>
          <i> </i>
          <span>{pieza}</span>
        </Fragment>
      ))}
    </span>
  );
}
