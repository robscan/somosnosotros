"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Filtros, Opcion } from "@/lib/filtros";
import { sinMovimiento } from "@/lib/movimiento";
import BotonIcono from "./BotonIcono";
import { Chip, ChipOpcion } from "./Chip";
import { IconoArriba } from "./Iconos";
import { TiraDeChips, type Tira } from "./tiraDeChips";
import { useTiraQueSigue } from "./useTiraQueSigue";
import styles from "./Cabecera.module.css";

type Props<F> = {
  /** La primera fila, siempre igual: la ciudad y lo que abre una hoja (Cuándo, Filtros). Cabe sin deslizar porque cede el nombre de la ciudad. */
  contexto: ReactNode;
  /** Los filtros de la pantalla: cada cosa puesta lleva su ✕ en una segunda fila, que solo sale si hay algo (OL-548 y OL-550). */
  filtros?: Filtros<F>;
  /** En esa segunda fila, tras lo puesto: lo que todavía acorta la lista, a un toque (`queAcortan`). */
  opciones?: readonly Opcion<F>[];
  /** Al final de esa fila: qué hacer con lo puesto (guardarlo como grupo, en Showcase). */
  accion?: ReactNode;
  /** El segundo nivel de la pantalla (las pestañas de Agenda), entre las dos filas. */
  children?: ReactNode;
  /** Las pantallas que no se desplazan con la ventana (la hoja de Lugares) dicen ellas si ya se bajó una pantalla y cómo volver al principio. */
  volverArriba?: { lejos: boolean; volver: () => void };
};

/**
 * La cabecera única de Inicio, Agenda, Lugares y Artistas (docs/rediseno/prototipos/cabeceras.html, OL-087): la fila de contexto y, si la pantalla lo
 * trae, su segundo nivel; se queda pegada arriba, justo bajo la barra de la app (o arriba del todo cuando la barra se recoge: `--barra-vista`, del
 * armazón) y forma con ella una sola región, con la raya común solo abajo. La lupa no vive aquí: es la de la barra de la app y lleva a Buscar.
 * Publica en `--alto-cabecera` lo que mide, que es donde se pegan los títulos de día. Si los chips de una fila no caben, la fila se desliza de lado y
 * su borde derecho se desvanece mientras haya más (H-11). Tras bajar una pantalla aparece el botón para volver arriba: el de la ventana, o el de la
 * pantalla que se desplaza por su cuenta (`volverArriba`).
 *
 * Un filtro se pone con un toque y se quita con un toque (OL-550; prototipo firmado, bitácora 583): lo puesto va en la segunda fila, cada cosa con su ✕,
 * y se nota al entrar y al salir (`ui/Chip`, `TiraDeChips`). Al bajar, lo de encima se va con la barra de la app y se queda esa fila: con el título del
 * día son dos franjas fijas, nunca tres (la regla de Artistas, OL-528). Al subir un poco vuelve todo, como la barra.
 */
export default function Cabecera<F>({ contexto, filtros, opciones = [], accion, children, volverArriba }: Props<F>) {
  const ref = useRef<HTMLElement>(null);
  const segunda = useRef<HTMLDivElement>(null);
  const lejosDeLaVentana = useMideYVigilaLejos(ref, segunda);
  const yaPintada = useYaPintada();
  const lejos = volverArriba ? volverArriba.lejos : lejosDeLaVentana;
  const volver = volverArriba?.volver ?? (() => window.scrollTo({ top: 0, behavior: "smooth" }));
  return (
    <>
      <header ref={ref} className={styles.cabecera} data-cambiando={filtros?.cambiando || undefined}>
        <Fila yaPintada={yaPintada} className={styles.contexto}>
          {contexto}
        </Fila>
        {children}
        {!!filtros?.puestos.length && (
          <Fila caja={segunda} yaPintada={yaPintada} className={styles.puestos}>
            {filtros.puestos.map((p) => (
              <Chip key={p.clave} variante="quitar" onClick={() => filtros.onCambiar(p.sin)}>
                {p.etiqueta}
              </Chip>
            ))}
            {opciones.map((o) => (
              <ChipOpcion key={`mas-${o.clave}`} opcion={o} onElegir={filtros.onCambiar} />
            ))}
            {accion}
          </Fila>
        )}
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

/** Lo que queda a la vista de lo de encima cuando se va al bajar: el aire de arriba de la fila de lo puesto. */
const AIRE_AL_BAJAR = 4;

/**
 * Publica en `--alto-cabecera` lo que mide la cabecera (donde se pegan los títulos de día) y en `--fila-recogida` lo que sube al bajar cuando hay algo
 * puesto (todo lo que va encima de esa fila, con la barra de la app: `Armazon.module.css`). Devuelve si ya se bajó una pantalla (el botón de volver arriba).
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
