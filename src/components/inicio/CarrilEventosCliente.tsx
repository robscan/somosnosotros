"use client";

import type { Decididas } from "@/components/useAsistenciaEnLista";
import { useAsistenciaEnLista } from "@/components/useAsistenciaEnLista";
import { useCanalDePantalla } from "@/components/useCanalDeListas";
import type { AvisosLista } from "@/components/useSeguirEnLista";
import type { TarjetaConFecha } from "@/lib/destacados";
import Destacados from "@/components/Destacados";
import type { TamanoTarjeta } from "./TarjetaEvento";

/**
 * Un carril de tarjetas de eventos de Inicio, ya en el cliente (desde OL-521 solo queda «Recién anunciado», `CarrilNuevos`): de `useAsistenciaEnLista`
 * solo se usa lo que la persona decidió (`estado`), para el marcador «Te interesa» de la tarjeta (OL-382, I1). Sin tarjetas no se pinta.
 */
export default function CarrilEventosCliente({ tarjetas, asistencias, avisos, titulo, tamano, memoria, verTodos }: { tarjetas: TarjetaConFecha[]; asistencias: Decididas; avisos: AvisosLista | null; titulo: string; tamano: TamanoTarjeta; memoria: string; verTodos?: { href: string; etiqueta: string } }) {
  const canal = useCanalDePantalla();
  const asistencia = useAsistenciaEnLista(asistencias, avisos, canal);
  if (tarjetas.length === 0) return null;
  return <Destacados tarjetas={tarjetas} forma={tamano} memoria={memoria} encabezado={titulo} verTodos={verTodos} estadoDe={asistencia.estado} />;
}
