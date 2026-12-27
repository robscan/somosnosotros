"use client";

import { useMemo, useState } from "react";
import ChipCiudad from "@/components/Ciudad";
import Cabecera from "@/components/ui/Cabecera";
import { Chip } from "@/components/ui/Chip";
import HojaFiltros from "@/components/ui/HojaFiltros";
import { IconoFiltros } from "@/components/ui/Iconos";
import type { Ciudad, CiudadConDatos } from "@/lib/ciudad";
import type { Filtros } from "@/lib/filtros";
import { hrefLugares, opcionesDeLugares, porElegirLugares, UMBRAL_CHIPS_LUGARES, type EleccionLugares, type LugarLista } from "@/lib/lugares";

type Props = {
  ciudad: Ciudad;
  ciudades: CiudadConDatos[];
  /** Todos los lugares de la ciudad: de ellos salen los tipos y cuántos da cada opción. */
  lugares: LugarLista[];
  /** Cuántos quedan con lo puesto. */
  total: number;
  /** Hoy en la ciudad, YYYY-MM-DD (lo decide el servidor para que cliente y servidor coincidan). */
  hoy: string;
  /** Los lugares que sigue la persona (null sin sesión o mientras llegan): solo se necesitan para «Solo lo que sigo». */
  seguidos: string[] | null;
  /** ¿Hay sesión? «Solo lo que sigo» solo existe con ella. Es falso mientras llega lo diferido de la pantalla (`VistaLugares`). */
  conSesion: boolean;
  filtros: Filtros<EleccionLugares>;
  volverArriba: { lejos: boolean; volver: () => void };
};

/**
 * La cabecera de Lugares (docs/rediseno/50, P5b y OL-550): la ciudad y Filtros y, debajo, lo puesto con su ✕ y lo que todavía acorta la lista. No lleva
 * Cuándo: «Con eventos» (hoy o esta semana) vive dentro de Filtros. Con pocos lugares filtrar no sirve y no hay Filtros.
 */
export default function CabeceraLugares({ ciudad, ciudades, lugares, total, hoy, seguidos, conSesion, filtros, volverArriba }: Props) {
  const [abierta, setAbierta] = useState(false);
  const { valor, onCambiar } = filtros;
  const opciones = useMemo(() => opcionesDeLugares(lugares, valor, seguidos, hoy, conSesion), [lugares, valor, seguidos, hoy, conSesion]);
  const conFiltros = lugares.length >= UMBRAL_CHIPS_LUGARES;

  return (
    <>
      <Cabecera
        contexto={
          <>
            <ChipCiudad ciudad={ciudad} ciudades={ciudades} seccion="lugares" hrefDe={hrefLugares} />
            {conFiltros && (
              <Chip variante="contexto" icono={<IconoFiltros width={16} height={16} />} onClick={() => setAbierta(true)}>
                Filtros
              </Chip>
            )}
          </>
        }
        filtros={filtros}
        opciones={porElegirLugares(opciones, valor, total)}
        volverArriba={volverArriba}
      />
      {abierta && (
        <HojaFiltros
          titulo="Filtros"
          bloques={[
            { rotulo: "Tipo", opciones: opciones.tipo },
            { rotulo: "Con eventos", opciones: opciones.eventos },
            { rotulo: "Siguiendo", opciones: opciones.siguiendo },
          ]}
          onElegir={onCambiar}
          onCerrar={() => setAbierta(false)}
        />
      )}
    </>
  );
}
