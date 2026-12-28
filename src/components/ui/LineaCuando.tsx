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
  /** Lo que va detrás, en gris: el precio y cuántos van, o el sitio de un artista. Es lo único que cede con «…». */
  despues?: string | null;
};

/**
 * Las piezas del cuándo: la línea parte entre ellas, tras cada « · », y no por dentro. La primera fecha suelta además su año si algo la sigue (la hora,
 * o lo de después): en un teléfono angosto quedan dos líneas, «Próximo: dom 24 de ene» y «de 2027 · 9:00 pm», y no tres con la hora sola.
 */
export function piezasDeCuando(texto: string, sigue = false): string[] {
  const partes = texto.split(" · ");
  const [primera, ...resto] = partes.map((p, i) => (i < partes.length - 1 ? `${p} ·` : p));
  const anio = resto.length || sigue ? primera.search(/ de \d{4}( ·)?$/) : -1;
  return anio < 0 ? [primera, ...resto] : [primera.slice(0, anio), primera.slice(anio + 1), ...resto];
}

/**
 * La línea del cuándo de un renglón de lista (OL-555): la fecha y la hora nunca se cortan. Mientras quepa es una línea; si no («vie 22 de ene de
 * 2027 · 8:00–9:30 pm» junto a un botón), la hora baja entera, alineada con la fecha, y lo de después la sigue. La usan los renglones de evento, de
 * lugar y de artista, el historial y «¿Es este?»; cómo se reparte está en `.cuando` (ui/Renglon).
 */
export default function LineaCuando({ texto, reloj = false, etiqueta, sello, despues }: Props) {
  const Icono = reloj ? IconoReloj : IconoCalendario;
  const icono = <Icono width={15} height={15} />;
  const fechas = piezasDeCuando(texto, !!despues);
  const piezas: ReactNode[] = sello ? [<Fragment key="sello">{sello} ·</Fragment>, ...fechas] : fechas;
  return (
    <span className={styles.cuando}>
      {etiqueta || icono}
      {piezas.map((pieza, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <b>
            {i === 0 && etiqueta && icono}
            {pieza}
          </b>
        </Fragment>
      ))}{" "}
      {despues && <span>· {despues}</span>}
    </span>
  );
}
