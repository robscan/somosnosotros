"use client";

import { useState } from "react";
import { useConfirmacion } from "@/components/ui/Confirmacion";
import { IconoInstagram } from "@/components/ui/Iconos";
import vista from "@/components/VistaTuAnio.module.css";
import HojaFicha from "./HojaFicha";

/**
 * «Publicar en Instagram» en la pantalla «Tu año» de un lugar (OL-524; founder, 2026-12-07: «así como lo puedo hacer desde cualquier evento,
 * también publicar directamente desde la ficha de tu año […] la puedo publicar como publicación y como historia»). Solo la
 * administración (lo decide `PantallaTuAnio`). No es un publicador nuevo: abre la hoja de «Publicar en Instagram» de la ficha (`HojaFicha`,
 * OL-515) con la pieza «Tu año»: la felicitación con las cifras del año del lugar, a 4:5 y como historia 9:16, su texto editable, la etiqueta,
 * la ubicación y Facebook. Al mandarla a la cola, lo dice.
 */
export default function PublicarTuAnio({ id }: { id: string }) {
  const [abierta, setAbierta] = useState(false);
  const { avisar, nodo } = useConfirmacion();
  return (
    <>
      <button type="button" className={`${vista.secundario} ${vista.entero}`} onClick={() => setAbierta(true)}>
        <IconoInstagram width={22} height={22} />
        Publicar en Instagram
      </button>
      {abierta && <HojaFicha tipo="lugar" id={id} pieza="tu-anio" onCerrar={() => setAbierta(false)} onPublicado={() => avisar({ texto: "Publicación en camino" })} />}
      {nodo}
    </>
  );
}
