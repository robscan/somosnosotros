import type { ReactNode } from "react";
import { IconoCaret } from "./Iconos";
import styles from "./Plegado.module.css";

type Props = {
  /** El `id` de la sección: un número de la ficha baja aquí con `ui/Salto`, que la abre. */
  id?: string;
  /** El título del bloque («Trayectoria», «Historial», «Ya pasó»). */
  titulo: string;
  /** La cuenta, en gris bajo el título («3 fechas · 2 lugares»). */
  cuenta?: string;
  /** Cuántos hay, junto al título como en `ui/Grupo` («Siguen en exposición · 4», OL-528: la cuenta se escribe igual en todos los grupos de la
   *  pantalla). Va en vez de `cuenta`. */
  numero?: number;
  /** Lo de dentro sigue vigente (OL-521: «Siguen abiertas» y los días de la semana en Inicio): a color, no apagado como lo pasado, y con el aire a
   *  los lados de una lista raíz (el bloque va a todo lo ancho de la pantalla). */
  vigente?: boolean;
  /** Abierto o no, cuando quien lo usa lo recuerda (la memoria de pantalla de Inicio); sin él, el `<details>` se abre solo y no se recuerda. */
  abierto?: boolean;
  onCambiar?: (abierto: boolean) => void;
  /** Lo de dentro, hijos directos del bloque (maquetación plana): cada grupo con su `h3` y su lista de renglones. */
  children: ReactNode;
};

/**
 * Lo que ya pasó, plegado bajo lo que viene (OL-383 en el festival; OL-390 en las fichas de artista y de lugar): un `<details>` que se abre sin
 * JavaScript. Su renglón dice qué es y cuánto hay; dentro, los renglones se ven pasados (`Plegado.module.css`). Con `vigente` (OL-521), lo mismo para
 * lo que sigue en pie (exposiciones abiertas, los días de la semana): dentro, a color.
 */
export default function Plegado({ id, titulo, cuenta, numero, vigente = false, abierto, onCambiar, children }: Props) {
  return (
    <details id={id} className={vigente ? `${styles.plegado} ${styles.vigente}` : styles.plegado} aria-label={titulo} open={abierto} onToggle={onCambiar ? (e) => { if (e.currentTarget.open !== abierto) onCambiar(e.currentTarget.open); } : undefined}>
      <summary>
        <h2>
          {titulo}
          {numero != null && <span>· {numero}</span>}
        </h2>
        {cuenta && <small>{cuenta}</small>}
        <IconoCaret />
      </summary>
      {children}
    </details>
  );
}
