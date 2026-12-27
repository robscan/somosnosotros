import CarrilEsqueleto from "./CarrilEsqueleto";
import { PLANES } from "@/lib/finDeSemana";
import { CabeceraEsqueleto } from "./ListaEsqueleto";
import esqueleto from "./ListaEsqueleto.module.css";
import { EsqueletoRenglones } from "./ui/Esqueleto";
import plantilla from "@/components/ui/Plantilla.module.css";

/**
 * La portada por tiempo mientras llega la agenda (OL-521): el carril de «Hoy» (tarjetas grandes) y los renglones de lo que sigue, del tamaño de lo
 * que sustituyen. Es el `fallback` de `Inicio.tsx` y lo que pinta `InicioEsqueleto` bajo la cabecera. `conFinde`: del jueves a las 7 pm al domingo, los
 * tres renglones de «Tu fin de semana» van antes (OL-548).
 */
export function PortadaEsqueleto({ conFinde = false }: { conFinde?: boolean }) {
  return (
    <>
      {conFinde && (
        <div className={esqueleto.lista}>
          <EsqueletoRenglones cantidad={PLANES} lineas={2} />
        </div>
      )}
      <CarrilEsqueleto forma="grande" cantidad={2} />
      <div className={esqueleto.lista}>
        <EsqueletoRenglones cantidad={4} />
      </div>
    </>
  );
}

/**
 * Inicio mientras llega (OL-455): lo que pone `app/loading.tsx` en la raíz, en vez del símbolo SN solo. Al abrir la app el primer cuadro ya
 * trae, bajo la barra, la cabecera con sus chips en gris (como `ListaEsqueleto` en Agenda y Artistas) y la portada por tiempo en gris (OL-521:
 * antes, los carriles estelar, «Esta semana» y «Festivales y expos», que ya no existen). Nada propio: piezas que ya existen.
 */
export default function InicioEsqueleto() {
  return (
    <main className={plantilla.raiz} aria-busy="true" aria-live="polite" aria-label="Cargando">
      <div aria-hidden="true">
        <CabeceraEsqueleto />
        <PortadaEsqueleto />
      </div>
    </main>
  );
}
