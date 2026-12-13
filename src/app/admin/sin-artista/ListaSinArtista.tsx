"use client";

import { useState, useTransition } from "react";
import Grupo from "@/components/ui/Grupo";
import { IconoPersonas } from "@/components/ui/Iconos";
import Renglon, { type EstadoRenglon } from "@/components/ui/Renglon";
import { rutaEditar } from "@/lib/panel";
import type { EventoSinArtista } from "@/lib/sinArtista";
import { ligarArtistaAEvento } from "./acciones";
import styles from "../admin.module.css";
import css from "./sinArtista.module.css";

type Estado = { estado: EstadoRenglon; texto: string };

/**
 * Los renglones de «Eventos sin artista» (OL-530): uno por ficha que nombra el evento, con «Ligar» (un toque la liga; la línea del renglón dice
 * «Ligado a …» y el botón se va), y uno por evento sin sugerencia, con el nombre que se lee en su título si hay. Cada renglón abre la edición del
 * evento. La lista es la que llegó al abrir la pantalla: lo ligado se queda a la vista con su «Ligado» aunque la página vuelva del servidor sin
 * ese evento (la página la monta de nuevo al cambiar de filtro, de ciudad o de página).
 */
export default function ListaSinArtista({ eventos }: { eventos: EventoSinArtista[] }) {
  const [lista] = useState(eventos);
  const [estados, setEstados] = useState<Record<string, Estado>>({});
  const [, iniciar] = useTransition();

  function ligar(e: EventoSinArtista, artista: { id: string; nombre: string }) {
    const clave = `${e.id}:${artista.id}`;
    setEstados((s) => ({ ...s, [clave]: { estado: "en-camino", texto: `Ligando a ${artista.nombre}…` } }));
    iniciar(async () => {
      let r: Awaited<ReturnType<typeof ligarArtistaAEvento>>;
      try {
        r = await ligarArtistaAEvento(e.id, artista.id);
      } catch {
        r = { ok: false, error: "Sin conexión. Intenta de nuevo." };
      }
      setEstados((s) => ({ ...s, [clave]: r.ok ? { estado: "hecho", texto: `Ligado a ${artista.nombre}` } : { estado: "fallido", texto: r.error } }));
    });
  }

  return (
    <Grupo>
      {lista.flatMap((e) =>
        e.sugeridas.length
          ? e.sugeridas.map((s) => {
              const clave = `${e.id}:${s.id}`;
              const estado = estados[clave];
              return (
                <Renglon
                  key={clave}
                  href={rutaEditar("eventos", e.id)}
                  foto={e.imagen}
                  perezosa
                  titulo={e.titulo}
                  estado={estado?.estado}
                  accion={
                    estado?.estado === "hecho" ? undefined : (
                      <button type="button" className={`${styles.pildora} ${css.ligar}`} disabled={estado?.estado === "en-camino"} onClick={() => ligar(e, s)} aria-label={`Ligar a ${s.nombre} con «${e.titulo}»`}>
                        Ligar
                      </button>
                    )
                  }
                >
                  <span>
                    <IconoPersonas width={16} height={16} />
                    <span>
                      {s.nombre} · {s.donde === "titulo" ? "en el título" : "en la descripción"}
                    </span>
                  </span>
                  <span>
                    <span>{e.detalle}</span>
                  </span>
                  {estado && estado.texto}
                </Renglon>
              );
            })
          : [
              <Renglon key={e.id} href={rutaEditar("eventos", e.id)} foto={e.imagen} perezosa titulo={e.titulo}>
                {e.sinFicha && (
                  <span>
                    <IconoPersonas width={16} height={16} />
                    <span>{e.sinFicha} · sin ficha</span>
                  </span>
                )}
                <span>
                  <span>{e.detalle}</span>
                </span>
              </Renglon>,
            ],
      )}
    </Grupo>
  );
}
