import { useMemo, useState } from "react";
import ChipCiudad from "@/components/Ciudad";
import Boton from "@/components/ui/Boton";
import Cabecera from "@/components/ui/Cabecera";
import Calendario from "@/components/ui/Calendario";
import { Chip, Chips, Cuenta } from "@/components/ui/Chip";
import Hoja from "@/components/ui/Hoja";
import { BloqueFiltro } from "@/components/ui/HojaFiltros";
import { IconoCalendario, IconoFiltros } from "@/components/ui/Iconos";
import { TiraDeChips, type Tira } from "@/components/ui/tiraDeChips";
import { useTiraQueSigue } from "@/components/ui/useTiraQueSigue";
import type { FiltrosAgenda } from "@/lib/agenda";
import type { Ciudad, CiudadConDatos } from "@/lib/ciudad";
import { elegirEnRango } from "@/lib/cuando";
import { atajosDe, cuantos, diasCon, opcionesDe, puestos, resultadoDe, textoDe, type Datos, type Opcion } from "./filtros";
import css from "./propuesta.module.css";

type Props = {
  ciudad: Ciudad;
  ciudades: CiudadConDatos[];
  hoy: string;
  zona: string;
  datos: Datos;
  conSesion: boolean;
  valor: FiltrosAgenda;
  /** Lo que sigue por elegir, junto a lo puesto y solo mientras se filtra. */
  conAtajos: boolean;
  onCambiar: (valor: FiltrosAgenda) => void;
};

/**
 * La cabecera de los filtros (OL-550). Arriba, siempre igual y siempre a la vista: la ciudad y las dos puertas, Cuándo y Filtros. Debajo, solo si hay
 * algo puesto, cada cosa con su ✕, la fecha también. Un toque pone y un toque quita: en las hojas, tocar una opción la aplica y cierra.
 */
export default function CabeceraFiltros({ ciudad, ciudades, hoy, zona, datos, conSesion, valor, conAtajos, onCambiar }: Props) {
  const [hoja, setHoja] = useState<"cuando" | "filtros" | null>(null);
  const ahora = new Date();
  const opciones = opcionesDe(datos, valor, hoy, conSesion, ahora);
  const resultado = resultadoDe(datos, valor, ahora);
  const hay = puestos(valor, hoy, zona);
  const siguientes = conAtajos && hay.length ? atajosDe(opciones, valor, cuantos(resultado)) : [];
  const cerrar = () => setHoja(null);
  // La salida de una hoja que se queda abierta. Discreta mientras no haga falta: un atajo se aplica y cierra solo.
  const ver = (hace: boolean) => (
    <Boton variante={hace ? "primario" : "secundario"} onClick={cerrar}>
      {cuantos(resultado) ? `Ver ${textoDe(resultado)}` : "Sin resultados"}
    </Boton>
  );

  return (
    <>
      <Cabecera
        contexto={
          <div className={css.puertas}>
            <ChipCiudad ciudad={ciudad} ciudades={ciudades} seccion="eventos" hrefDe={(c) => `/?ciudad=${c.slug}`} />
            <Chip variante="contexto" icono={<IconoCalendario width={16} height={16} />} onClick={() => setHoja("cuando")}>
              Cuándo
            </Chip>
            <Chip variante="contexto" icono={<IconoFiltros width={16} height={16} />} onClick={() => setHoja("filtros")}>
              Filtros
            </Chip>
          </div>
        }
      >
        {hay.length > 0 && (
          <FilaPuestos>
            {hay.map((p) => (
              <Chip key={p.clave} variante="quitar" onClick={() => onCambiar(p.sin)}>
                {p.etiqueta}
              </Chip>
            ))}
            {siguientes.map((o) => (
              <ChipOpcion key={`mas-${o.clave}`} opcion={o} onTocar={() => onCambiar(o.alTocar)} />
            ))}
          </FilaPuestos>
        )}
      </Cabecera>
      {hoja === "cuando" && (
        <Hoja etiqueta="Cuándo" titulo="Cuándo" onCerrar={cerrar} pie={ver(cuantos(resultado) > 0 && !!valor.cuando && !opciones.cuando.some((o) => o.puesta))}>
          <Chips ariaLabel="Cuándo" envuelve>
            {opciones.cuando.map((o) => (
              <ChipOpcion
                key={o.clave}
                opcion={o}
                onTocar={() => {
                  cerrar();
                  onCambiar(o.alTocar);
                }}
              />
            ))}
          </Chips>
          {/* Un día se aplica al tocarlo; la hoja sigue abierta por si son varios (un segundo toque, más adelante, cierra el rango). */}
          <Calendario
            hoy={hoy}
            zona={zona}
            desde={valor.cuando?.desde ?? ""}
            hasta={valor.cuando?.hasta ?? ""}
            diasActivos={diasCon(datos, valor)}
            sinSemanasPasadas
            permiteQuitar
            onElegir={(dia) => onCambiar({ ...valor, cuando: elegirEnRango(opciones.cuando.some((o) => o.puesta) ? null : valor.cuando, dia) })}
          />
        </Hoja>
      )}
      {hoja === "filtros" && (
        <Hoja etiqueta="Filtros" titulo="Filtros" onCerrar={cerrar} pie={conAtajos ? undefined : ver(true)}>
          {(
            [
              ["Qué", opciones.que],
              ["Cuánto", opciones.cuanto],
              ["Siguiendo", opciones.siguiendo],
            ] as const
          ).map(
            ([rotulo, lista]) =>
              lista.length > 0 && (
                <BloqueFiltro key={rotulo} rotulo={rotulo}>
                  <Chips ariaLabel={rotulo} envuelve>
                    {lista.map((o) => (
                      <ChipOpcion
                        key={o.clave}
                        opcion={o}
                        onTocar={() => {
                          if (conAtajos) cerrar();
                          onCambiar(o.alTocar);
                        }}
                      />
                    ))}
                  </Chips>
                </BloqueFiltro>
              ),
          )}
        </Hoja>
      )}
    </>
  );
}

/** Una opción: blanca con cuántos da; puesta, violeta con su ✕, igual aquí que en la fila. Sin nada que dar, apagada. */
function ChipOpcion({ opcion: o, onTocar }: { opcion: Opcion; onTocar: () => void }) {
  if (o.puesta) return <Chip variante="quitar" onClick={onTocar}>{o.etiqueta}</Chip>;
  return (
    <Chip onClick={onTocar} disabled={o.n === 0} className={o.n === 0 ? css.apagada : undefined}>
      {o.etiqueta}
      <Cuenta n={o.n} />
    </Chip>
  );
}

/** La segunda fila: se desliza de lado si no cabe, y muestra entero lo que se acaba de poner. */
function FilaPuestos({ children }: { children: React.ReactNode }) {
  const fila = useTiraQueSigue<HTMLDivElement>();
  const tira = useMemo<Tira>(() => ({ puesta: () => true, mostrar: (chip) => chip.parentElement?.scrollTo({ left: chip.offsetLeft + chip.offsetWidth + 40 - chip.parentElement.clientWidth, behavior: "smooth" }) }), []);
  return (
    <div ref={fila} className={css.puestos}>
      <TiraDeChips.Provider value={tira}>{children}</TiraDeChips.Provider>
    </div>
  );
}
