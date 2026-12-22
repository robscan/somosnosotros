"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { responderEvento } from "@/app/eventos/acciones";
import { corregirRespuestas, guardarDecisionAsistencia, guardarDecisionRespuesta, limpiarRespuestasResueltas } from "@/lib/decisionesVisita";
import { recortar } from "@/lib/deslizar";
import { guardarRespuestaEnTelefono, textoRespuesta, textoVuelve, type RespuestaEvento, type Respuestas } from "@/lib/respuestasEvento";
import { alRecibir, elegir, esElUltimo, siSigueSiendoElUltimo, tocar, trasGuardar, type Elegidas, type Toques } from "@/lib/toques";
import { useCanalDeListas, type CanalDeListas } from "./useCanalDeListas";
import { useRespuestasDelTelefono } from "./useRespuestasDelTelefono";

type EventoRespondido = { id: string; titulo: string };

/**
 * «Ya fui» y «No me interesa» en una lista (OL-543; el «···» de las exposiciones de Inicio): lo contestado ahora mismo, contestar con su aviso y
 * «Deshacer», y quitar lo contestado. Hermano de `useAsistenciaEnLista`, con sus mismas reglas:
 *
 * - **Con cuenta** (`cuenta`), lo que llega del servidor manda y lo elegido aquí se superpone mientras se guarda (`responderEvento`, con `diferir`:
 *   la pantalla ya se ve al día sola). Cada toque lleva su número por evento (`lib/toques`): lo que trae un guardado viejo se ignora. Si no se pudo
 *   guardar, lo mostrado se deshace y el aviso ofrece Reintentar. Una página vieja (Next la reutiliza hasta 60 s, y siempre con Atrás) se corrige
 *   con lo contestado en esta visita (`lib/decisionesVisita`): lo que la persona quitó no vuelve al regresar de una ficha.
 * - **Sin cuenta**, se guarda en el teléfono (`lib/respuestasEvento`), al momento.
 * - Lo que el teléfono guardó antes de entrar con una cuenta sigue contando en ese teléfono: lo que alguien quitó no reaparece por entrar.
 *
 * `interesaba`: la persona tenía «Me interesa» en ese evento. Al contestar, el servidor se lo quita (Y1: «sale de “Tus planes”») y «Deshacer» se lo
 * repone; aquí se anota en el recuerdo de la visita para que las listas lo pinten igual sin esperar otra carga.
 */
export function useRespuestasEvento(
  servidor: Respuestas | null | undefined,
  cuenta: string | null,
  canal?: CanalDeListas,
): { respuestas: Respuestas; responder: (e: EventoRespondido, valor: RespuestaEvento, interesaba?: boolean) => void; quitar: (e: EventoRespondido) => void } {
  const [, iniciar] = useTransition();
  const [elegidas, setElegidas] = useState<Elegidas<RespuestaEvento | null>>({});
  const [recibidas, setRecibidas] = useState(servidor);
  if (servidor !== recibidas) {
    setRecibidas(servidor);
    setElegidas(alRecibir);
  }
  const delServidor = cuenta ? (servidor ?? null) : null;
  const corregidas = corregirRespuestas(cuenta, delServidor);
  useEffect(() => {
    limpiarRespuestasResueltas(cuenta, delServidor);
  }, [cuenta, delServidor]);
  const locales = useRespuestasDelTelefono();
  const toques = useRef<Toques>({});
  const propio = useCanalDeListas();
  const { avisar } = canal ?? propio;
  const de = useId();

  const respuestas: Record<string, RespuestaEvento> = { ...locales, ...corregidas };
  for (const [id, e] of Object.entries(elegidas)) {
    if (e.valor) respuestas[id] = e.valor;
    else delete respuestas[id];
  }

  /**
   * Un toque: muestra `valor` al momento y lo guarda donde toca. `interes`: qué pasa con su «Me interesa» si se guarda (se quita al contestar, se
   * repone al deshacer). Devuelve el número del toque.
   */
  function guardar(e: EventoRespondido, valor: RespuestaEvento | null, interes: "quitar" | "reponer" | null, reintentar: () => void): number {
    const vez = tocar(toques.current, e.id);
    const fallo = () => avisar({ texto: `No se pudo guardar «${recortar(e.titulo)}»`, boton: siSigueSiendoElUltimo(toques.current, e.id, vez, reintentar), etiqueta: "Reintentar", fallo: true, de });
    // En el teléfono: sin cuenta, todo; con cuenta, solo quitar lo que el teléfono guardó antes de entrar.
    const enTelefono = !cuenta || (valor === null && e.id in locales);
    if (enTelefono && !guardarRespuestaEnTelefono(e.id, valor) && !cuenta) {
      // El aviso de lo hecho sale justo después de este toque: el del fallo, tras él, para que sea el que quede.
      queueMicrotask(fallo);
      return vez;
    }
    if (!cuenta) return vez;
    setElegidas((x) => elegir(x, e.id, valor, vez));
    iniciar(async () => {
      let guardado = false;
      try {
        guardado = await responderEvento(e.id, valor, { diferir: true, reponerInteres: interes === "reponer" });
      } catch {
        guardado = false;
      }
      if (guardado) {
        guardarDecisionRespuesta(cuenta, e.id, valor);
        if (interes) guardarDecisionAsistencia(cuenta, e.id, interes === "quitar" ? null : "me_interesa");
      }
      if (!esElUltimo(toques.current, e.id, vez)) return;
      setElegidas((x) => trasGuardar(x, e.id, vez, guardado));
      if (!guardado) fallo();
    });
    return vez;
  }

  /** Contesta, con el aviso de lo hecho y «Deshacer» (vuelve a lo de antes: sin respuesta o con la otra, y con su «Me interesa» si lo tenía). */
  function responder(e: EventoRespondido, valor: RespuestaEvento, interesaba = false) {
    const previa = respuestas[e.id] ?? null;
    const vez = guardar(e, valor, interesaba ? "quitar" : null, () => responder(e, valor, interesaba));
    const deshacer = () => {
      guardar(e, previa, interesaba ? "reponer" : null, deshacer);
    };
    avisar({ texto: textoRespuesta(valor, e.titulo), boton: siSigueSiendoElUltimo(toques.current, e.id, vez, deshacer), de });
  }

  /** Quita lo contestado (desde la lista de lo contestado): el evento vuelve a Inicio y el aviso lo dice, sin botón. */
  function quitar(e: EventoRespondido) {
    guardar(e, null, null, () => quitar(e));
    avisar({ texto: textoVuelve(e.titulo), de });
  }

  return { respuestas, responder, quitar };
}
