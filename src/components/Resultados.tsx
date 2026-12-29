"use client";

import { useEffect } from "react";
import { contarCon, salidasDe, type Filtros, type Nombres } from "@/lib/filtros";
import comun from "./Lista.module.css";
import styles from "./Resultados.module.css";
import Boton from "./ui/Boton";
import { useCanalDePantalla } from "./useCanalDeListas";

type Props<F> = {
  filtros: Filtros<F>;
  /** Cuántos hay con lo puesto. */
  n: number;
  /** Cuántos habría con otra cosa puesta: sin resultados, cada salida dice cuánto aparece. */
  contar: (f: F) => number;
  nombres?: Nombres;
  /** Sin resultados, lo que quitar un filtro no arregla (quien todavía no sigue nada). */
  nota?: string | null;
};

/**
 * Lo primero bajo la cabecera mientras se filtra (OL-550; prototipo firmado, bitácora 583, capturas 05 y 08): cuántos resultados hay y, con dos cosas
 * puestas o más, «Quitar todo». Sin ninguno, qué filtro estorba y cuánto aparece al quitarlo, ahí mismo.
 */
export default function Resultados<F>({ n, ...props }: Props<F>) {
  const quitarTodo = useQuitarTodo(props.filtros);
  if (n === 0) return <SinResultados {...props} />;
  return (
    <p className={styles.linea}>
      <span role="status">{contarCon(n, props.nombres)}</span>
      {props.filtros.puestos.length > 1 && (
        <Boton variante="suelto" alto="control" ancho="contenido" onClick={quitarTodo}>
          Quitar todo
        </Boton>
      )}
    </p>
  );
}

/** Sin ninguno: qué filtro quitar y cuánto aparece. Con `sinTitulo`, solo las salidas: la pantalla ya dice arriba que no hay ninguno (la hoja de Lugares).
 *  `className`, para que quien lo pone lo coloque. */
export function SinResultados<F>({ filtros, contar, nombres, nota, sinTitulo = false, className }: Omit<Props<F>, "n"> & { sinTitulo?: boolean; className?: string }) {
  // Lo de la lista que se ve: al tocar una salida, hasta que llegue la nueva, no dice que tampoco hay nada sin ese filtro.
  const { onCambiar, deLaLista: puestos = filtros.puestos } = filtros;
  const quitarTodo = useQuitarTodo(filtros);
  const salidas = salidasDe(puestos, contar);
  return (
    <div className={[comun.vacio, styles.salidas, className].filter(Boolean).join(" ")}>
      {!sinTitulo && <h2>{puestos.length > 1 ? "Nada con todo esto a la vez" : `Nada para «${puestos[0]?.etiqueta}»`}</h2>}
      {nota && <p>{nota}</p>}
      {salidas.map((s) => (
        <Boton key={s.clave} variante="secundario" forma="pildora" alto="control" ancho="contenido" onClick={() => onCambiar(s.sin)}>
          Quitar {s.etiqueta} · {contarCon(s.n, nombres)}
        </Boton>
      ))}
      {salidas.length === 0 && (
        <Boton variante="secundario" forma="pildora" alto="control" ancho="contenido" onClick={quitarTodo}>
          Quitar todo
        </Boton>
      )}
    </div>
  );
}

/** Quita todo al momento y lo dice abajo con «Deshacer», que repone lo que había; al poner otra cosa, ese aviso ya no vale y se va. */
export function useQuitarTodo<F>({ valor, vacio, puestos, onCambiar }: Filtros<F>): () => void {
  const canal = useCanalDePantalla();
  const limpiar = canal?.limpiar;
  const hay = puestos.length > 0;
  useEffect(() => {
    if (hay) limpiar?.("filtros");
  }, [hay, limpiar]);
  return () => {
    onCambiar(vacio);
    canal?.avisar({ texto: `Quitaste ${contarCon(puestos.length, ["filtro", "filtros"])}`, boton: () => onCambiar(valor), de: "filtros" });
  };
}
