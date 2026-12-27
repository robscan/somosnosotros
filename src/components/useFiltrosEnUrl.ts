"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useOptimistic, useTransition } from "react";
import { filtrosDeUrl, puestosDe, SIN_FILTROS, sinSeguirSinSesion, type FiltrosAgenda } from "@/lib/agenda";
import type { Filtros, Puesto } from "@/lib/filtros";

/** La misma pantalla con otra dirección: la reemplaza, sin apilar historial ni pedirle nada al servidor, y empieza arriba. */
export function reemplazarDireccion(href: string) {
  window.history.replaceState(null, "", href);
  window.scrollTo({ top: 0 });
}

/**
 * Los filtros de Inicio y de Agenda viven solo en la dirección y se leen de ella en cada cambio (OL-550): así un toque, un enlace, Atrás, la pestaña
 * Inicio y el logotipo dejan siempre la pantalla como dice su dirección.
 */
export function useFiltrosEnUrl(hoy: string, zona: string, conSesion: boolean, hrefDe: (f: FiltrosAgenda) => string): Filtros<FiltrosAgenda> {
  const params = useSearchParams();
  // El mismo objeto mientras la dirección no cambie: de él depende volver a contar todas las opciones (`CabeceraEventos`).
  const valor = useMemo(() => sinSeguirSinSesion(filtrosDeUrl(Object.fromEntries(params)), conSesion), [params, conSesion]);
  return { valor, vacio: SIN_FILTROS, puestos: puestosDe(valor, hoy, zona), onCambiar: (f) => reemplazarDireccion(hrefDe(f)) };
}

type DelServidor<F> = { valor: F; vacio: F; puestosDe: (f: F) => Puesto<F>[]; hrefDe: (f: F) => string };

/**
 * Los de una lista que filtra el servidor (Artistas y Administración): también viven en la dirección, pero lo puesto cambia al tocar, sin esperarlo
 * (`useOptimistic`). La lista de antes sigue a la vista, atenuada, hasta que llega la nueva (`cambiando`). Empieza arriba.
 */
export function useFiltrosDelServidor<F>({ valor, vacio, puestosDe, hrefDe }: DelServidor<F>): Filtros<F> {
  const router = useRouter();
  const [cambiando, iniciar] = useTransition();
  const [elegido, adelantar] = useOptimistic(valor);
  return {
    valor: elegido,
    vacio,
    puestos: puestosDe(elegido),
    deLaLista: puestosDe(valor),
    onCambiar: (f) => {
      window.scrollTo({ top: 0 });
      iniciar(() => {
        adelantar(f);
        router.replace(hrefDe(f), { scroll: false });
      });
    },
    cambiando,
  };
}
