"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, use, useEffect, useMemo, useState } from "react";
import { conFiltros, cumpleFiltros, filtrosDeUrl, hrefInicio, puestosDe, SIN_FILTROS, sinSeguirSinSesion, type FiltrosAgenda } from "@/lib/agenda";
import type { Agenda } from "@/lib/cargarAgenda";
import { CIUDAD_INICIAL, type Ciudad, type CiudadConDatos } from "@/lib/ciudad";
import { atajosCuando } from "@/lib/cuando";
import { clavesDelBloque, vigentes, type PlanDelBloque } from "@/lib/finDeSemana";
import type { FindeDeInicio } from "@/lib/finDeSemanaServidor";
import { TANDA_INICIAL } from "@/lib/tandas";
import { ListaPorDia } from "./AgendaInicio";
import FilaEventos from "./FilaEventos";
import { PortadaEsqueleto } from "./InicioEsqueleto";
import { useMemoriaPantalla } from "./MemoriaPantalla";
import Cabecera from "./ui/Cabecera";
import { EsqueletoRenglones } from "./ui/Esqueleto";
import { useAsistenciaEnLista } from "./useAsistenciaEnLista";
import PantallaConAviso, { useCanalDePantalla } from "./useCanalDeListas";
import { useRespuestasEvento } from "./useRespuestasEvento";
import type { AvisosLista } from "./useSeguirEnLista";
import PortadaPorTiempo, { PORTADA_INICIAL, portadaRecordada, type EstadoPortada } from "./inicio/PortadaPorTiempo";
import PreguntaJueves from "./inicio/PreguntaJueves";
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
  /** Los tres planes de «Tu fin de semana», diferidos; null los días que no toca (`semanaDelBloque`). */
  finde: Promise<FindeDeInicio | null> | null;
  conSesion: boolean;
  /** Lo que pide la pregunta de avisos tras el primer «Voy» (sale de la sesión: llega ya resuelto). */
  avisos: AvisosLista | null;
};

/** Lo que Inicio recuerda al salir a una ficha y volver: cuántos renglones iban con filtros y lo abierto de la portada. Los filtros, en la dirección. */
type Recordado = { mostrados: number; portada: EstadoPortada };

/**
 * Inicio por tiempo (OL-521; prototipo firmado el 2026-12-07, «Inicio que responde», bitácoras 554 y 555): bajo la fila de contexto de las pantallas
 * de eventos (`FilaEventos`: ciudad, Cuándo y Filtros), una sola pantalla ordenada por tiempo (`PortadaPorTiempo`). Sustituye a los carriles (founder:
 * «es redundante porque presenta varias veces el mismo contenido»). Del jueves a las 7 pm al domingo la abre «Tu fin de semana» (`TuFinDeSemana`,
 * OL-548), los mismos tres planes del aviso del jueves: por eso el aviso abre Inicio, no una pantalla aparte, y a los tres se vuelve siempre.
 *
 * Con algo puesto, Inicio se filtra a sí mismo: lo de abajo es la lista por día de Agenda (`ListaPorDia`), con los planes que cumplen encima. Los filtros
 * viven solo en la dirección, que se reemplaza sin apilar historial: quitarlos uno por uno (su ✕, en la segunda fila de la cabecera), la pestaña Inicio y
 * el logotipo llegan al mismo sitio, la portada con su bloque. La memoria de pantalla repone los renglones y lo que se abrió (días, «Siguen abiertas»,
 * festivales, «Ver N más» y los días cargados con «Ver más días»); el scroll, `MemoriaScroll`. Todo comparte un solo aviso abajo (`PantallaConAviso`).
 */
export default function Inicio({ ciudad, ciudades, hoy, zona, agenda, finde, conSesion, avisos }: Props) {
  const filtros = sinSeguirSinSesion(filtrosDeUrl(Object.fromEntries(useSearchParams())), conSesion);
  const [mostrados, setMostrados] = useState(TANDA_INICIAL);
  const [portada, setPortada] = useState<EstadoPortada>(PORTADA_INICIAL);
  const [contestados, setContestados] = useState("");
  const sinContestados = useMemo(() => new Set(contestados.split(" ")), [contestados]);

  useMemoriaPantalla<Recordado>("inicio", { mostrados, portada }, (r) => {
    if (typeof r.mostrados === "number") setMostrados(r.mostrados);
    if (r.portada) setPortada(portadaRecordada(r.portada));
  });

  /** Poner o quitar: la misma pantalla, la dirección reemplazada (sin apilar historial) y arriba. */
  function cambiarFiltros(valor: FiltrosAgenda) {
    window.history.replaceState(null, "", hrefInicio(valor, ciudad.slug === CIUDAD_INICIAL.slug ? null : ciudad.slug));
    window.scrollTo({ top: 0 });
  }

  const cargando = conFiltros(filtros) ? (
    <div className={esqueleto.lista}>
      <EsqueletoRenglones cantidad={6} />
    </div>
  ) : (
    <PortadaEsqueleto conFinde={!!finde} />
  );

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
            soloPuertas
            sin={sinContestados}
          />
        }
        puestos={puestosDe(filtros, hoy, zona).map(({ clave, etiqueta, sin }) => ({ clave, etiqueta, quitar: () => cambiarFiltros(sin) }))}
      />
      <Suspense fallback={cargando}>
        <Contenido
          agenda={agenda}
          finde={finde}
          ciudad={ciudad}
          hoy={hoy}
          zona={zona}
          avisos={avisos}
          filtros={filtros}
          onFiltros={cambiarFiltros}
          mostrados={mostrados}
          onMostrados={setMostrados}
          portada={portada}
          onPortada={setPortada}
          onContestados={setContestados}
        />
      </Suspense>
    </PantallaConAviso>
  );
}

type PropsContenido = Pick<Props, "agenda" | "finde" | "ciudad" | "hoy" | "zona" | "avisos"> & {
  filtros: FiltrosAgenda;
  onFiltros: (valor: FiltrosAgenda) => void;
  mostrados: number;
  onMostrados: (actualizar: (m: number) => number) => void;
  portada: EstadoPortada;
  onPortada: (estado: EstadoPortada) => void;
  /** Los ids de lo que la persona ya contestó, separados por espacios: las hojas de la cabecera tampoco lo cuentan. */
  onContestados: (ids: string) => void;
};

/**
 * Lo de debajo de la cabecera, en cuanto llegan la agenda y los planes: el bloque del fin de semana y, bajo él, la portada o la lista con filtros. «Voy» y
 * lo contestado son uno solo para todo: lo que se quita en el bloque sale también de abajo, y al revés.
 */
function Contenido({ agenda, finde, ciudad, hoy, zona, avisos, filtros, onFiltros, mostrados, onMostrados, portada, onPortada, onContestados }: PropsContenido) {
  const todos = use(agenda);
  const delFinde = finde && use(finde);
  const ahora = new Date();
  const canal = useCanalDePantalla();
  const asistencia = useAsistenciaEnLista(todos.asistencias, avisos, canal);
  const contestado = useRespuestasEvento(todos.respuestas, avisos?.cuenta ?? null, canal);
  const { respuestas } = contestado;

  const contestados = Object.keys(respuestas).toSorted().join(" ");
  useEffect(() => onContestados(contestados), [contestados, onContestados]);

  const conSuEvento = (planes: PlanDelBloque[] = []) => planes.flatMap((plan) => todos.eventos.filter((e) => e.id === plan.evento_id).map((evento) => ({ plan, evento })));
  const tres = vigentes(conSuEvento(delFinde?.tres), conSuEvento(delFinde?.suplentes), respuestas, ahora);

  const filtrando = conFiltros(filtros);
  // Con filtros, lo contestado tampoco sale. La portada lo quita ella: su pie lo cuenta.
  const datos = filtrando ? { ...todos, eventos: todos.eventos.filter((e) => !respuestas[e.id]) } : todos;
  const planes = filtrando ? tres.filter((p) => cumpleFiltros(datos, p.evento, p.plan.dia, filtros, ahora)) : tres;
  const arriba = clavesDelBloque(planes, ahora);

  function verTodo() {
    const atajo = atajosCuando(hoy).find((a) => a.etiqueta === "Fin de semana");
    if (atajo) onFiltros({ ...SIN_FILTROS, cuando: atajo.cuando });
  }

  return (
    <>
      {planes.length > 0 && (
        <TuFinDeSemana planes={planes} ahora={ahora} asistencia={asistencia} contestado={contestado} onVerTodo={filtrando ? undefined : verTodo}>
          {!filtrando && avisos && delFinde?.pregunta && <PreguntaJueves semana={delFinde.semana} ciudad={ciudad.slug} yaRecibe={delFinde.pregunta.yaRecibe} avisos={avisos} />}
        </TuFinDeSemana>
      )}
      {filtrando ? (
        <ListaPorDia datos={datos} arriba={arriba} asistencia={asistencia} filtros={filtros} ciudad={ciudad} hoy={hoy} mostrados={mostrados} onMostrados={onMostrados} />
      ) : (
        <PortadaPorTiempo datos={datos} arriba={arriba} asistencia={asistencia} contestado={contestado} ciudad={ciudad} hoy={hoy} zona={zona} avisos={avisos} estado={portada} onEstado={onPortada} />
      )}
      {asistencia.extras}
    </>
  );
}
