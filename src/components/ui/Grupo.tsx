import type { ReactNode } from "react";
import styles from "./Grupo.module.css";

type Props = {
  /** Sin título (lo que sigue una persona, cuando lo separan los chips) es la lista sola, con el mismo aire. */
  titulo?: string;
  /** Cuántos renglones trae el grupo; con más de uno se dice junto al título («Hoy · 2»). */
  cuenta?: number;
  /** La cuenta se dice también cuando es uno («Tu fin de semana · 1»): los bloques de Inicio y los días de una lista. */
  desdeUno?: boolean;
  /** Lo que se dice junto al título en vez de la cuenta («Del 5 al 11 de octubre · 7 días», la semana de Instagram, OL-479). */
  detalle?: string;
  /** El ancla del grupo: la tira de letras salta a ella. */
  id?: string;
  /** Empieza un bloque nuevo de una pantalla de bloques (la portada de Inicio, OL-521): el aire de arriba es el de entre dos carriles
   *  (`--espacio-7`), para que un grupo tras un carril o tras el banner no quede pegado. `"primero"`: el primer bloque bajo la cabecera
   *  (Artistas, OL-528), con el texto del título donde va el del primer carril de Inicio (su título ya trae aire propio arriba). */
  aparte?: boolean | "primero";
  /** Su título se pega arriba al desplazar (sí, salvo que se diga). Las letras del directorio de Artistas no (OL-528): la tira de letras ya se pega
   *  y dice en qué letra vas, y nunca hay tres franjas fijas. */
  fijo?: boolean;
  /** Un botón a la derecha del título («Ver todo», en «Tu fin de semana» de Inicio; OL-548): en su misma línea, sin darle más alto. */
  accion?: ReactNode;
  /** Los renglones (`<li>` de ui/Renglon). */
  children: ReactNode;
};

/**
 * Un grupo de una lista de pantalla raíz: un día en Agenda y Perfil, una letra en Artistas (doc 50, 5.3). Su título se
 * queda pegado bajo lo que esté pegado arriba y los renglones pasan por debajo; un solo estilo para todas las listas (H-10).
 */
export default function Grupo({ titulo, cuenta = 0, desdeUno = false, detalle, id, aparte = false, fijo = true, accion, children }: Props) {
  const clase = [styles.titulo, !fijo && styles.suelto, !!accion && styles.conAccion].filter(Boolean).join(" ");
  const texto = (
    <>
      {titulo}
      {detalle ? <span>· {detalle}</span> : cuenta > (desdeUno ? 0 : 1) && <span>· {cuenta}</span>}
    </>
  );
  return (
    <section id={id} className={aparte === "primero" ? styles.primero : aparte ? styles.aparte : undefined}>
      {titulo &&
        (accion ? (
          <div className={clase}>
            <h2>{texto}</h2>
            {accion}
          </div>
        ) : (
          <h2 className={clase}>{texto}</h2>
        ))}
      <ul className={styles.lista}>{children}</ul>
    </section>
  );
}
