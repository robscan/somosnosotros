"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import BotonIcono from "./BotonIcono";
import { Chip } from "./Chip";
import { IconoArriba } from "./Iconos";
import { TiraDeChips, type Tira } from "./tiraDeChips";
import { useTiraQueSigue } from "./useTiraQueSigue";
import styles from "./Cabecera.module.css";

/** Un filtro puesto: qué dice su chip y qué hace su ✕. */
export type Puesto = { clave: string; etiqueta: string; quitar: () => void };

type Props = {
  /** La fila de contexto: los chips de ciudad, Cuándo y Filtros y, si la pantalla no los pasa en `puestos`, los filtros puestos con su ✕. */
  contexto: ReactNode;
  /**
   * Todo lo puesto, la fecha también, cada cosa con su ✕ y en una segunda fila que solo sale si hay algo (OL-548, prototipo firmado de la bitácora 583).
   * Quien lo pasa, aunque vaya vacío, deja la primera fila en sus tres chips de siempre: caben sin deslizar porque cede el nombre de la ciudad.
   */
  puestos?: readonly Puesto[];
  /** Debajo de la fila: el segundo nivel (la tira de letras de Artistas). */
  children?: ReactNode;
  /** Las pantallas que no se desplazan con la ventana (la hoja de Lugares) dicen ellas si ya se bajó una pantalla y cómo volver al principio. */
  volverArriba?: { lejos: boolean; volver: () => void };
};

/**
 * La cabecera única de Inicio, Agenda, Lugares y Artistas (docs/rediseno/prototipos/cabeceras.html, OL-087): la fila
 * de contexto y, si la pantalla la trae, la tira de letras debajo; se queda pegada arriba, justo bajo la barra de la app (o
 * arriba del todo cuando la barra se recoge: `--barra-vista`, del armazón) y forma con ella una sola región, con la raya común solo abajo.
 * La lupa no vive aquí: es la de la barra de la app y lleva a Buscar, una pantalla aparte.
 * Publica en `--alto-cabecera` lo que mide, que es donde se pegan los títulos de día. Si los chips de la fila no caben,
 * la fila se desliza de lado y su borde derecho se desvanece mientras haya más (H-11). Tras bajar una pantalla aparece el
 * botón para volver arriba: el de la ventana, o el de la pantalla que se desplaza por su cuenta (`volverArriba`). Los chips que se ponen o
 * se quitan de la fila se notan: cada uno se anima solo (`ui/Chip`) y la fila se desliza para mostrar el que entra (`TiraDeChips`).
 *
 * Con filtros puestos son dos filas (`puestos`). Al bajar, la primera se va con la barra de la app y se queda la de lo puesto: con el título del día son
 * dos franjas fijas, nunca tres (la regla de Artistas, OL-528). Al subir un poco vuelven las dos, como la barra.
 */
export default function Cabecera({ contexto, puestos, children, volverArriba }: Props) {
  const ref = useRef<HTMLElement>(null);
  const segunda = useRef<HTMLDivElement>(null);
  const lejosDeLaVentana = useMideYVigilaLejos(ref, segunda);
  const yaPintada = useYaPintada();
  const lejos = volverArriba ? volverArriba.lejos : lejosDeLaVentana;
  const volver = volverArriba?.volver ?? (() => window.scrollTo({ top: 0, behavior: "smooth" }));
  return (
    <>
      <header ref={ref} className={styles.cabecera}>
        <Fila yaPintada={yaPintada} className={puestos ? `${styles.contexto} ${styles.puertas}` : styles.contexto}>
          {contexto}
        </Fila>
        {!!puestos?.length && (
          <Fila caja={segunda} yaPintada={yaPintada} className={styles.puestos}>
            {puestos.map((p) => (
              <Chip key={p.clave} variante="quitar" onClick={p.quitar}>
                {p.etiqueta}
              </Chip>
            ))}
          </Fila>
        )}
        {children}
      </header>
      {lejos && (
        <BotonIcono tamano="accion" relieve="elevado" className={styles.volver} onClick={volver} aria-label="Volver arriba">
          <IconoArriba width={22} height={22} />
        </BotonIcono>
      )}
    </>
  );
}

/**
 * ¿Pasó ya el primer pintado de la cabecera? Lo que la pantalla trae al abrirse (la URL, la memoria de pantalla, que se repone antes de pintar) ya
 * está en sus filas y no se anima. Es de la cabecera y no de cada fila: la de lo puesto nace con su primer chip, y ese sí se anima.
 */
function useYaPintada(): RefObject<boolean> {
  const pintada = useRef(false);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => {
      pintada.current = true;
    });
    return () => cancelAnimationFrame(cuadro);
  }, []);
  return pintada;
}

/**
 * Una fila de chips: se desliza de lado si no caben y les ofrece a los suyos cómo notarse (`TiraDeChips`). Mostrar desliza la fila, solo de lado y lo
 * justo, hasta que el chip quede entero dentro del aire que la fila deja a sus lados (`scroll-padding-inline`); con «reducir movimiento», de golpe.
 */
function Fila({ caja, yaPintada, className, children }: { caja?: RefObject<HTMLDivElement | null>; yaPintada: RefObject<boolean>; className: string; children: ReactNode }) {
  const fila = useTiraQueSigue<HTMLDivElement>(caja);
  const tira = useMemo<Tira>(
    () => ({
      puesta: () => yaPintada.current,
      mostrar: (chip) => {
        const tira = fila.current;
        if (!tira) return;
        const { left, right } = tira.getBoundingClientRect();
        const aire = getComputedStyle(tira);
        const caja = chip.getBoundingClientRect();
        const sobraDerecha = caja.right - (right - parseFloat(aire.scrollPaddingRight));
        const sobraIzquierda = caja.left - (left + parseFloat(aire.scrollPaddingLeft));
        const falta = sobraDerecha > 0 ? sobraDerecha : Math.min(sobraIzquierda, 0);
        if (falta) tira.scrollBy({ left: falta, behavior: sinMovimiento() ? "auto" : "smooth" });
      },
    }),
    [fila, yaPintada],
  );
  return (
    <div ref={fila} className={className}>
      <TiraDeChips.Provider value={tira}>{children}</TiraDeChips.Provider>
    </div>
  );
}

/** Lo que queda a la vista de la primera fila cuando se va al bajar: el aire de arriba de la de lo puesto. */
const AIRE_AL_BAJAR = 4;

/**
 * Publica en `--alto-cabecera` lo que mide la cabecera (donde se pegan los títulos de día) y en `--fila-recogida` lo que sube al bajar cuando hay una
 * segunda fila (la primera, con la barra de la app: `Armazon.module.css`). Devuelve si ya se bajó una pantalla (el botón de volver arriba).
 */
function useMideYVigilaLejos(ref: RefObject<HTMLElement | null>, segunda: RefObject<HTMLElement | null>) {
  const [lejos, setLejos] = useState(false);
  useEffect(() => {
    const cabecera = ref.current;
    if (!cabecera) return;
    const raiz = document.documentElement.style;
    let cuadro = 0;
    const medir = () => {
      raiz.setProperty("--alto-cabecera", `${cabecera.offsetHeight}px`);
      raiz.setProperty("--fila-recogida", `${segunda.current ? segunda.current.offsetTop - AIRE_AL_BAJAR : 0}px`);
    };
    const alDesplazar = () => {
      cuadro = 0;
      setLejos(window.scrollY > window.innerHeight);
    };
    const programar = () => {
      if (!cuadro) cuadro = requestAnimationFrame(alDesplazar);
    };
    medir();
    programar();
    const observador = new ResizeObserver(medir);
    observador.observe(cabecera);
    window.addEventListener("scroll", programar, { passive: true });
    return () => {
      if (cuadro) cancelAnimationFrame(cuadro);
      observador.disconnect();
      window.removeEventListener("scroll", programar);
      raiz.removeProperty("--alto-cabecera");
      raiz.removeProperty("--fila-recogida");
    };
  }, [ref, segunda]);
  return lejos;
}
