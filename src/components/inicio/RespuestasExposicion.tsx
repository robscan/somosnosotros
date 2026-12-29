"use client";

import { useState } from "react";
import { contarRespuestas, etiquetaRespuesta, pieDeRespuestas, type RespuestaEvento } from "@/lib/respuestasEvento";
import Boton from "../ui/Boton";
import BotonIcono from "../ui/BotonIcono";
import Hoja from "../ui/Hoja";
import { IconoOjoTachado, IconoOk, IconoPuntos } from "../ui/Iconos";
import renglon from "../ui/Renglon.module.css";
import estilos from "./RespuestasExposicion.module.css";

/**
 * El «···» de una exposición en Inicio (OL-543; prototipo firmado «Inicio que responde», regla 4 y captura 10): el botón de la derecha del renglón
 * —en el sitio de «Voy», que una exposición no lleva— abre una hoja con el título de la exposición y dos respuestas, cada una en una fila que se
 * toca entera: «Ya fui» y «No me interesa». Al contestar la hoja se cierra y quien la usa saca la exposición de la lista y avisa con «Deshacer».
 * Botón a la vista, sin deslizar (OL-104). Hermano del enlace del renglón, nunca dentro de él.
 *
 * También es el «···» de un taller en los días de Inicio, a la izquierda de su «Voy» (founder, 2026-12-22: «“···” en sus renglones»). `yaFui`
 * en falso quita la primera respuesta: a un taller que todavía no empieza no se puede haber ido, y la hoja ofrece solo «No me interesa».
 */
export function MenuExposicion({ titulo, yaFui = true, onResponder }: { titulo: string; yaFui?: boolean; onResponder: (respuesta: RespuestaEvento) => void }) {
  const [abierto, setAbierto] = useState(false);
  const elegir = (respuesta: RespuestaEvento) => {
    setAbierto(false);
    onResponder(respuesta);
  };
  return (
    <>
      <BotonIcono tamano="control" aria-label={`Más acciones — ${titulo}`} aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        <IconoPuntos width={22} height={22} />
      </BotonIcono>
      {abierto && (
        <Hoja etiqueta="Más acciones" titulo={titulo} onCerrar={() => setAbierto(false)}>
          <ul className={renglon.tarjeta}>
            {yaFui && (
              <li>
                <button type="button" className={renglon.ajuste} onClick={() => elegir("fui")}>
                  <IconoOk />
                  <b>Ya fui</b>
                  <small>Sale de tu Inicio y queda en tu historial.</small>
                </button>
              </li>
            )}
            <li>
              <button type="button" className={renglon.ajuste} onClick={() => elegir("no_me_interesa")}>
                <IconoOjoTachado />
                <b>No me interesa</b>
                <small>Sale de tu Inicio. Sigue en Buscar y en el mapa.</small>
              </button>
            </li>
          </ul>
        </Hoja>
      )}
    </>
  );
}

type Contestada = { evento: { id: string; titulo: string }; respuesta: RespuestaEvento };

/**
 * El pie bajo «Exposiciones» (prototipo firmado, capturas 11 y 17): «Ya fuiste a 1 · quitaste 2 · Ver». Cuenta lo contestado que seguiría saliendo
 * en Inicio: las exposiciones vigentes de la ciudad y los talleres con sesiones por delante que la persona sacó. Sin nada contestado, no pinta nada.
 *
 * «Ver» no estaba diseñado (en el prototipo no navega): por confirmar con el founder. Aquí abre una hoja en el mismo Inicio, sin pantalla nueva,
 * con cada exposición contestada, qué contestó y «Deshacer», que la devuelve al bloque. Al deshacer la última, la hoja se va con el pie.
 */
export function PieRespuestas({ contestadas, onQuitar }: { contestadas: readonly Contestada[]; onQuitar: (evento: { id: string; titulo: string }) => void }) {
  const [abierta, setAbierta] = useState(false);
  const { fui, quitadas } = contarRespuestas(contestadas);
  const texto = pieDeRespuestas(fui, quitadas);
  if (!texto) return null;
  return (
    <>
      <p className={estilos.pie}>
        {texto} ·{" "}
        <Boton variante="suelto" ancho="contenido" aria-haspopup="dialog" aria-label="Ver lo que ya no sale en tu Inicio" onClick={() => setAbierta(true)}>
          Ver
        </Boton>
      </p>
      {abierta && (
        <Hoja etiqueta="Ya no salen en tu Inicio" titulo="Ya no salen en tu Inicio" onCerrar={() => setAbierta(false)}>
          <ul className={renglon.tarjeta}>
            {contestadas.map(({ evento, respuesta }) => (
              <li key={evento.id} className={renglon.ajuste}>
                {respuesta === "fui" ? <IconoOk /> : <IconoOjoTachado />}
                <b>{evento.titulo}</b>
                <small>{etiquetaRespuesta(respuesta)}</small>
                <Boton
                  variante="texto"
                  ancho="contenido"
                  aria-label={`Deshacer — ${evento.titulo}`}
                  onClick={() => {
                    // Al deshacer la última, la hoja se cierra con el pie (y no se reabre sola con la siguiente respuesta).
                    if (contestadas.length === 1) setAbierta(false);
                    onQuitar(evento);
                  }}
                >
                  Deshacer
                </Boton>
              </li>
            ))}
          </ul>
        </Hoja>
      )}
    </>
  );
}
