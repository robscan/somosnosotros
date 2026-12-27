"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { FiltrosAgenda } from "@/lib/agenda";
import type { Agenda } from "@/lib/cargarAgenda";
import type { Ciudad, CiudadConDatos } from "@/lib/ciudad";
import { elegirEnRango } from "@/lib/cuando";
import { contarCon, type Filtros } from "@/lib/filtros";
import { cuantosHay, diasConAlgo, opcionesDe, porElegir, resultadoDe } from "@/lib/filtrosAgenda";
import ChipCiudad from "./Ciudad";
import Boton from "./ui/Boton";
import Cabecera from "./ui/Cabecera";
import Calendario from "./ui/Calendario";
import { Chip } from "./ui/Chip";
import HojaFiltros from "./ui/HojaFiltros";
import { IconoCalendario, IconoFiltros } from "./ui/Iconos";
import { useResuelta } from "./useResuelta";

type Props = {
  ciudad: Ciudad;
  ciudades: CiudadConDatos[];
  /** A dónde lleva cada ciudad (Inicio o la agenda). */
  hrefDeCiudad: (c: Ciudad) => string;
  /** Hoy en la ciudad, YYYY-MM-DD (lo decide el servidor para que cliente y servidor coincidan) y su zona. */
  hoy: string;
  zona: string;
  /** La agenda, diferida como la lista: de ella salen los puntos del calendario y cuántos resultados da cada opción. */
  agenda: Promise<Agenda>;
  /** ¿Hay sesión? «Solo lo que sigo» solo existe con ella: sin sesión no se ofrece. */
  conSesion: boolean;
  filtros: Filtros<FiltrosAgenda>;
  /** Lo que la pantalla no enseña porque la persona ya lo contestó («Ya fui», «No me interesa»): tampoco cuenta. */
  sin?: ReadonlySet<string>;
  /** Solo en la pestaña Nuevos de Agenda, desde cuándo cuenta como nuevo (`corteNuevos`): las opciones y los puntos cuentan lo de esa pestaña. */
  nuevosDesde?: number;
  /** El segundo nivel: las pestañas de Agenda. */
  children?: ReactNode;
};

/**
 * La cabecera de las pantallas de eventos (Inicio y Agenda; docs/rediseno/50, P5 y OL-550): la ciudad, Cuándo y Filtros, siempre iguales, y debajo lo
 * puesto con su ✕ y las opciones que todavía acortan la lista. Un toque pone y un toque quita: en las hojas, tocar una opción la aplica y cierra.
 */
export default function CabeceraEventos({ ciudad, ciudades, hrefDeCiudad, hoy, zona, agenda, conSesion, filtros, sin, nuevosDesde, children }: Props) {
  const [hoja, setHoja] = useState<"cuando" | "filtros" | null>(null);
  const { valor, puestos, onCambiar } = filtros;
  const llego = useResuelta(agenda);
  const datos = useMemo(() => (llego && sin?.size ? { ...llego, eventos: llego.eventos.filter((e) => !sin.has(e.id)) } : llego), [llego, sin]);
  // Contar cada opción repasa la agenda entera: solo cuando se van a ver, y una vez por cambio.
  const seVen = hoja !== null || puestos.length > 0;
  const { opciones, total } = useMemo(() => {
    const ahora = new Date();
    return seVen ? { opciones: opcionesDe(datos, valor, hoy, conSesion, ahora, nuevosDesde), total: datos && cuantosHay(resultadoDe(datos, valor, ahora, nuevosDesde)) } : { opciones: null, total: null };
  }, [seVen, datos, valor, hoy, conSesion, nuevosDesde]);
  const cerrar = () => setHoja(null);
  const conAtajo = !!opciones?.cuando.some((o) => o.puesta);

  return (
    <>
      <Cabecera
        contexto={
          <>
            <ChipCiudad ciudad={ciudad} ciudades={ciudades} seccion="eventos" hrefDe={hrefDeCiudad} />
            <Chip variante="contexto" icono={<IconoCalendario width={16} height={16} />} onClick={() => setHoja("cuando")}>
              Cuándo
            </Chip>
            <Chip variante="contexto" icono={<IconoFiltros width={16} height={16} />} onClick={() => setHoja("filtros")}>
              Filtros
            </Chip>
          </>
        }
        filtros={filtros}
        opciones={opciones && total !== null ? porElegir(opciones, valor, total) : undefined}
      >
        {children}
      </Cabecera>
      {hoja === "cuando" && opciones && (
        <HojaFiltros
          titulo="Cuándo"
          bloques={[{ rotulo: "Cuándo", opciones: opciones.cuando }]}
          onElegir={onCambiar}
          onCerrar={cerrar}
          // La salida de lo que se elige con el calendario, y discreta mientras no haga falta: un atajo se aplica y cierra solo.
          pie={
            <Boton variante={total && valor.cuando && !conAtajo ? "primario" : "secundario"} onClick={cerrar}>
              {total === null ? "Ver resultados" : total ? `Ver ${contarCon(total)}` : "Sin resultados"}
            </Boton>
          }
        >
          {/* Un día se aplica al tocarlo; la hoja sigue abierta por si son varios (un segundo toque, más adelante, cierra el rango). */}
          <Calendario
            hoy={hoy}
            zona={zona}
            desde={valor.cuando?.desde ?? ""}
            hasta={valor.cuando?.hasta ?? ""}
            diasActivos={datos ? diasConAlgo(datos, valor, nuevosDesde) : undefined}
            sinSemanasPasadas
            permiteQuitar
            enfocar={false}
            onElegir={(dia) => onCambiar({ ...valor, cuando: elegirEnRango(conAtajo ? null : valor.cuando, dia) })}
          />
        </HojaFiltros>
      )}
      {hoja === "filtros" && opciones && (
        <HojaFiltros
          titulo="Filtros"
          bloques={[
            { rotulo: "Qué", opciones: opciones.que },
            { rotulo: "Cuánto", opciones: opciones.cuanto },
            { rotulo: "Siguiendo", opciones: opciones.siguiendo },
          ]}
          onElegir={onCambiar}
          onCerrar={cerrar}
        />
      )}
    </>
  );
}
