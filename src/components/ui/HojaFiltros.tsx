"use client";

import type { ReactNode } from "react";
import type { Bloque } from "@/lib/filtros";
import { ChipOpcion, Chips } from "./Chip";
import Hoja from "./Hoja";
import hoja from "./Hoja.module.css";
import styles from "./HojaFiltros.module.css";

type Props<F> = {
  titulo: string;
  /** Una línea que dice para qué sirve, arriba de los bloques. */
  nota?: string;
  /** Lo que se puede elegir, por bloques; uno sin opciones no sale, y el que se llama como la hoja no repite su nombre. */
  bloques: readonly Bloque<F>[];
  onElegir: (f: F) => void;
  onCerrar: () => void;
  /** Bajo los bloques: lo que no se elige con un chip (el calendario de Cuándo). */
  children?: ReactNode;
  /** Solo si algo de la hoja se aplica sin cerrarla (el calendario): cómo salir. */
  pie?: ReactNode;
};

/**
 * La hoja de las opciones de una pantalla (Cuándo, Filtros), la misma en todas (OL-550; prototipo firmado, bitácora 583, capturas 06 y 07). Un toque
 * aplica la opción y cierra la hoja; tocar una puesta la quita. Cada una dice cuántos resultados da antes de tocarla (`ChipOpcion`): por eso no hay
 * nada que confirmar ni que limpiar aquí. Antes se armaba un borrador, y poner una fecha y dos filtros eran siete toques.
 */
export default function HojaFiltros<F>({ titulo, nota, bloques, onElegir, onCerrar, children, pie }: Props<F>) {
  function elegir(f: F) {
    onCerrar();
    onElegir(f);
  }
  return (
    <Hoja etiqueta={titulo} titulo={titulo} onCerrar={onCerrar} pie={pie}>
      {nota && <p className={hoja.nota}>{nota}</p>}
      {bloques.map(
        ({ rotulo, opciones }) =>
          opciones.length > 0 && (
            <BloqueFiltro key={rotulo} rotulo={rotulo === titulo ? undefined : rotulo}>
              <Chips ariaLabel={rotulo} envuelve>
                {opciones.map((o) => (
                  <ChipOpcion key={o.clave} opcion={o} onElegir={elegir} />
                ))}
              </Chips>
            </BloqueFiltro>
          ),
      )}
      {children}
    </Hoja>
  );
}

/** Un bloque de la hoja: su rótulo chico y, debajo, lo que se elige. */
export function BloqueFiltro({ rotulo, children }: { rotulo?: string; children: ReactNode }) {
  return (
    <section className={styles.bloque}>
      {rotulo && <h4>{rotulo}</h4>}
      {children}
    </section>
  );
}
