"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { idGrupo } from "@/lib/indice";
import { recogerBarra } from "./Armazon";
import { useTiraQueSigue } from "./ui/useTiraQueSigue";
import styles from "./TiraLetras.module.css";

/**
 * Cuánto mide, ya pegado, lo que queda arriba y tapa el principio de un grupo al saltar a él: la cabecera de la pantalla (barra incluida si se
 * ve) y, debajo, la tira de letras (OL-528: ya no va dentro de la cabecera, se pega bajo ella). Los títulos de letra no se pegan.
 */
function tapaDeLaCabecera(): number {
  const cabecera = document.querySelector<HTMLElement>("main header");
  const tira = document.querySelector<HTMLElement>("main [role=group][aria-label='Ir a una letra']");
  return (cabecera ? (parseFloat(getComputedStyle(cabecera).top) || 0) + cabecera.offsetHeight : 0) + (tira?.offsetHeight ?? 0);
}

/**
 * Lleva la página al encabezado de una letra, bajo lo que se queda pegado arriba: la cabecera de la pantalla y la tira. Saltar
 * hacia abajo recoge la barra de la app: se recoge ya, sin animar, para medir el alto final. No navega: Atrás no guarda el salto.
 */
export function irAlGrupo(letra: string): boolean {
  const grupo = document.getElementById(idGrupo(letra));
  if (!grupo) return false;
  recogerBarra();
  window.scrollTo({ top: grupo.getBoundingClientRect().top + window.scrollY - tapaDeLaCabecera() });
  return true;
}

/**
 * En qué letra vas: la del último separador que ya cruzó el borde de abajo de lo pegado arriba (la tira incluida),
 * o ninguna antes de llegar a la zona de la primera (founder, 2026-09-19: «A deja de ser un filtro y se tiene que
 * iluminar en cuanto entremos a su zona»). Un listener de scroll pasivo, calculado como mucho una vez por cuadro y
 * solo vuelve a pintar si la letra realmente cambió: no es un IntersectionObserver porque la línea de corte es la
 * propia tira, que se mueve si algo arriba cambia de alto.
 */
export function useLetraActiva(letras: string[], tira: RefObject<HTMLElement | null>, activo: boolean): string | null {
  const [activa, setActiva] = useState<string | null>(null);
  useEffect(() => {
    let cuadro = 0;
    // La medición (y su setState) siempre corre en el siguiente cuadro, nunca de golpe en el cuerpo del efecto.
    const calcular = () => {
      cuadro = 0;
      if (!activo || letras.length === 0) {
        setActiva((anterior) => (anterior === null ? anterior : null));
        return;
      }
      // Un píxel de margen: el salto deja el separador en la línea, pero con fracciones de píxel (100.09 contra 100)
      // la comparación exacta lo dejaba fuera e iluminaba la letra anterior.
      const linea = (tira.current?.getBoundingClientRect().bottom ?? 0) + 1;
      let actual: string | null = null;
      for (const l of letras) {
        const el = document.getElementById(idGrupo(l));
        if (el && el.getBoundingClientRect().top <= linea) actual = l;
        else break; // los separadores van en el orden de la lista: si uno no ha llegado, los siguientes tampoco
      }
      setActiva((anterior) => (anterior === actual ? anterior : actual));
    };
    const alDesplazar = () => {
      if (cuadro) return;
      cuadro = requestAnimationFrame(calcular);
    };
    alDesplazar();
    window.addEventListener("scroll", alDesplazar, { passive: true });
    window.addEventListener("resize", alDesplazar);
    return () => {
      if (cuadro) cancelAnimationFrame(cuadro);
      window.removeEventListener("scroll", alDesplazar);
      window.removeEventListener("resize", alDesplazar);
    };
  }, [letras, tira, activo]);
  return activa;
}

/**
 * Tira horizontal de acceso directo por letra (corrección del founder, 2026-09-19: «no es un filtro, es un anchor
 * point»). Solo lista las letras que tienen elementos, en el orden real de la lista; tocar una lleva a su separador,
 * sin apagar ni encender nada más (no es un filtro: `aria-current`, no `aria-pressed`). Abre el directorio de Artistas y se pega
 * bajo la cabecera al llegar a él (OL-528, prototipo firmado «Artistas vuelve a la barra»; antes era la última fila de ui/Cabecera).
 * Solo las letras, sin círculo ni borde; la iluminada, en el color de acción. Cada letra es un toque
 * de 44×44; si no caben todas, se desliza de lado para que esa letra quede a la vista, sin mover la página en vertical.
 * Se va con la búsqueda.
 */
export default function TiraLetras({ ref, letras, activa, alTocar }: { ref: RefObject<HTMLDivElement | null>; letras: string[]; activa: string | null; alTocar: (letra: string) => void }) {
  useTiraQueSigue(ref);
  if (letras.length === 0) return null;
  return (
    <div ref={ref} role="group" aria-label="Ir a una letra" className={styles.tira}>
      {letras.map((l) => (
        <BotonLetra key={l} letra={l} activa={l === activa} onClick={() => alTocar(l)} />
      ))}
    </div>
  );
}

function BotonLetra({ letra, activa, onClick }: { letra: string; activa: boolean; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Si la letra iluminada queda fuera de lo visible, la tira se desliza sola hasta ella. Solo de lado: desde OL-528 la tira ya no va en la
    // cabecera sino abriendo el directorio, y `scrollIntoView` (aun con `block: "nearest"`) bajaba la página hasta ella al cargar Artistas.
    const boton = ref.current;
    const tira = boton?.parentElement;
    if (!activa || !boton || !tira) return;
    const izquierda = boton.getBoundingClientRect().left - tira.getBoundingClientRect().left + tira.scrollLeft;
    if (izquierda < tira.scrollLeft) tira.scrollLeft = izquierda;
    else if (izquierda + boton.offsetWidth > tira.scrollLeft + tira.clientWidth) tira.scrollLeft = izquierda + boton.offsetWidth - tira.clientWidth;
  }, [activa]);
  return (
    <button ref={ref} type="button" className={styles.letra} onClick={onClick} aria-current={activa ? "true" : undefined} aria-label={letra === "#" ? "Ir a números y símbolos" : `Ir a la letra ${letra}`}>
      {letra}
    </button>
  );
}
