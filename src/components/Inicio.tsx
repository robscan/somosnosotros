"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { conFiltros, filtrosRecordados, hrefInicio, SIN_FILTROS, sinSeguirSinSesion, type FiltrosAgenda } from "@/lib/agenda";
import type { Agenda } from "@/lib/cargarAgenda";
import { CIUDAD_INICIAL, type Ciudad, type CiudadConDatos } from "@/lib/ciudad";
import { atajosCuando } from "@/lib/cuando";
import { VER_FINDE } from "@/lib/finDeSemana";
import type { FindeGuardado } from "@/lib/finDeSemanaServidor";
import { TANDA_INICIAL } from "@/lib/tandas";
import { AgendaLista } from "./AgendaInicio";
import FilaEventos from "./FilaEventos";
import { PortadaEsqueleto } from "./InicioEsqueleto";
import { useMemoriaPantalla } from "./MemoriaPantalla";
import Cabecera from "./ui/Cabecera";
import { EsqueletoRenglones } from "./ui/Esqueleto";
import PantallaConAviso from "./useCanalDeListas";
import type { AvisosLista } from "./useSeguirEnLista";
import PortadaPorTiempo, { PORTADA_INICIAL, portadaRecordada, type EstadoPortada } from "./inicio/PortadaPorTiempo";
import TuFinDeSemana from "./inicio/TuFinDeSemana";
import esqueleto from "./ListaEsqueleto.module.css";

type Props = {
  ciudad: Ciudad;
  ciudades: CiudadConDatos[];
  /** Hoy en la ciudad, YYYY-MM-DD, y su zona: los atajos de Cuándo y los días de la portada se cuentan desde ahí. */
  hoy: string;
  zona: string;
  /** La agenda de la ciudad, diferida: la cabecera pinta al instante y solo lo de abajo la espera, en su `<Suspense>`. */
  agenda: Promise<Agenda>;
  /** Los tres planes del aviso del jueves, si se abrió desde él (`?ver=tu-fin-de-semana`, OL-547); null en el Inicio de siempre. */
  finde: Promise<FindeGuardado | null> | null;
  conSesion: boolean;
  /** Lo que pide la pregunta de avisos tras el primer «Voy» (sale de la sesión: llega ya resuelto). */
  avisos: AvisosLista | null;
  /** Con qué filtros abrir: los que trae la dirección (`/?desde=…`, o un enlace viejo `/agenda?…`, que sigue en Agenda). */
  filtrosIniciales: FiltrosAgenda;
};

/** Lo que Inicio recuerda al salir a una ficha y volver: sus filtros, cuántos renglones iban con filtros y lo abierto de la portada. */
type Recordado = { filtros: FiltrosAgenda; mostrados: number; portada: EstadoPortada };

/**
 * Inicio por tiempo (OL-521; prototipo firmado el 2026-12-07, «Inicio que responde», bitácoras 554 y 555): bajo la fila de contexto de las pantallas
 * de eventos (`FilaEventos`: ciudad, Cuándo y Filtros), una sola pantalla ordenada por tiempo (`PortadaPorTiempo`): Hoy, el banner de compartir o el
 * llamado a publicar, las exposiciones, lo recién anunciado, el día siguiente con eventos abierto y el resto de la semana plegado. Sustituye a los
 * carriles (founder: «es redundante porque presenta varias veces el mismo contenido»).
 *
 * Con Cuándo o Filtros puestos, Inicio se filtra a sí mismo (ya no manda a Agenda): la dirección se reemplaza sin apilar historial y lo de abajo es la
 * lista por día de Agenda con esos filtros (`AgendaLista`, con sus vacíos por causa). Al limpiarlos vuelve la portada. La memoria de pantalla repone
 * filtros, renglones y todo lo que se abrió (días, «Siguen abiertas», festivales, «Ver N más» y los días cargados con «Ver más días»); el scroll lo
 * repone `MemoriaScroll`. Abierto desde el aviso del jueves (`?ver=tu-fin-de-semana`), en vez de la portada van sus tres planes (`TuFinDeSemana`): manda la
 * dirección, así que volver de una ficha los repone y la pestaña Inicio o cualquier filtro los deja. Todo comparte un solo aviso abajo (`PantallaConAviso`).
 */
export default function Inicio({ ciudad, ciudades, hoy, zona, agenda, finde, conSesion, avisos, filtrosIniciales }: Props) {
  const esCiudadInicial = ciudad.slug === CIUDAD_INICIAL.slug;
  const [guardados, setFiltros] = useState(filtrosIniciales);
  const filtros = sinSeguirSinSesion(guardados, conSesion);
  const [mostrados, setMostrados] = useState(TANDA_INICIAL);
  const [portada, setPortada] = useState<EstadoPortada>(PORTADA_INICIAL);

  const deAviso = useSearchParams().get("ver") === VER_FINDE ? finde : null;

  useMemoriaPantalla<Recordado>("inicio", { filtros, mostrados, portada }, (r) => {
    if (r.filtros && !deAviso) setFiltros(filtrosRecordados(r.filtros));
    if (typeof r.mostrados === "number") setMostrados(r.mostrados);
    if (r.portada) setPortada(portadaRecordada(r.portada));
  });

  /** Cuándo y Filtros: la misma pantalla, la dirección reemplazada (sin apilar historial) y arriba. */
  function cambiarFiltros(valor: FiltrosAgenda) {
    setFiltros(valor);
    window.history.replaceState(null, "", hrefInicio(valor, esCiudadInicial ? null : ciudad.slug));
    window.scrollTo({ top: 0 });
  }

  function verTodoElFinde() {
    const atajo = atajosCuando(hoy).find((a) => a.etiqueta === "Fin de semana");
    if (atajo) cambiarFiltros({ ...SIN_FILTROS, cuando: atajo.cuando });
  }

  const cargando = (
    <div className={esqueleto.lista}>
      <EsqueletoRenglones cantidad={6} />
    </div>
  );

  const porTiempo = <PortadaPorTiempo agenda={agenda} ciudad={ciudad} hoy={hoy} zona={zona} avisos={avisos} estado={portada} onEstado={setPortada} />;

  return (
    <PantallaConAviso>
      <Cabecera
        contexto={
          <FilaEventos
            ciudad={ciudad}
            ciudades={ciudades}
            hrefDeCiudad={(c) => `/${c.slug === CIUDAD_INICIAL.slug ? "" : `?ciudad=${c.slug}`}`}
            hoy={hoy}
            zona={zona}
            agenda={agenda}
            conSesion={conSesion}
            valor={filtros}
            onCambiar={cambiarFiltros}
          />
        }
      />
      {conFiltros(filtros) ? (
        <Suspense fallback={cargando}>
          <AgendaLista agenda={agenda} filtros={filtros} ciudad={ciudad} hoy={hoy} avisos={avisos} mostrados={mostrados} onMostrados={setMostrados} />
        </Suspense>
      ) : deAviso ? (
        <Suspense fallback={cargando}>
          <TuFinDeSemana finde={deAviso} agenda={agenda} avisos={avisos} onVerTodo={verTodoElFinde}>
            {porTiempo}
          </TuFinDeSemana>
        </Suspense>
      ) : (
        <Suspense fallback={<PortadaEsqueleto />}>{porTiempo}</Suspense>
      )}
    </PantallaConAviso>
  );
}
