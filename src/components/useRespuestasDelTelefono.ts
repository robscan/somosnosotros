"use client";

import { useSyncExternalStore } from "react";
import { crudoRespuestasTelefono, respuestasDeCrudo, suscribirseRespuestasTelefono, type Respuestas } from "@/lib/respuestasEvento";

const enServidor = () => "";

/**
 * Lo contestado en este teléfono (sin cuenta; OL-543): se lee al pintar y se vuelve a pintar con cada cambio, también el de otra pestaña. En el
 * servidor y en el primer pintado de la hidratación, vacío (sin desajuste: el teléfono lo completa enseguida). Aparte de `useRespuestasEvento`
 * para que la ficha lo lea sin cargar lo de las listas.
 */
export function useRespuestasDelTelefono(): Respuestas {
  return respuestasDeCrudo(useSyncExternalStore(suscribirseRespuestasTelefono, crudoRespuestasTelefono, enServidor));
}
