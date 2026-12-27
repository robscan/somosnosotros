import { useSearchParams } from "next/navigation";
import { useState } from "react";
import PortadaPorTiempo, { PORTADA_INICIAL } from "@/components/inicio/PortadaPorTiempo";
import { useAsistenciaEnLista } from "@/components/useAsistenciaEnLista";
import PantallaConAviso, { useCanalDePantalla } from "@/components/useCanalDeListas";
import { useRespuestasEvento } from "@/components/useRespuestasEvento";
import type { AvisosLista } from "@/components/useSeguirEnLista";
import { conFiltros, filtrosDeUrl, hrefInicio, SIN_FILTROS, sinSeguirSinSesion, type FiltrosAgenda } from "@/lib/agenda";
import type { Agenda } from "@/lib/cargarAgenda";
import type { Ciudad, CiudadConDatos } from "@/lib/ciudad";
import { atajosCuando } from "@/lib/cuando";
import CabeceraFiltros from "./CabeceraFiltros";
import { cuantos, puestos, resultadoDe } from "./filtros";
import { vigentes, type PlanVivo } from "./finde";
import ListaFiltrada from "./ListaFiltrada";
import TuFinde, { PreguntaJueves } from "./TuFinde";

type Props = {
  ciudad: Ciudad;
  ciudades: CiudadConDatos[];
  hoy: string;
  zona: string;
  datos: Agenda;
  /** Los tres del fin de semana y los que entran si se quita alguno; vacío fuera de su ventana (de jueves 7 pm a domingo). */
  tres: PlanVivo[];
  suplentes: PlanVivo[];
  conSesion: boolean;
  avisos: AvisosLista | null;
  conAtajos: boolean;
  /** Tiene cuenta y el aviso del jueves apagado. */
  preguntar: boolean;
};

/**
 * Inicio en la propuesta de OL-548 y OL-550 (bitácora 583). El Inicio de siempre con dos cambios: «Tu fin de semana» es su primer bloque de jueves a
 * domingo, y los filtros se ponen y se quitan con un toque. Lo filtrado vive en la dirección: la pestaña Inicio y el logotipo la dejan limpia.
 */
export default function InicioPropuesta(props: Props) {
  return (
    <PantallaConAviso>
      <Pantalla {...props} />
    </PantallaConAviso>
  );
}

function Pantalla({ ciudad, ciudades, hoy, zona, datos, tres, suplentes, conSesion, avisos, conAtajos, preguntar }: Props) {
  const ahora = new Date();
  const canal = useCanalDePantalla();
  const filtros = sinSeguirSinSesion(filtrosDeUrl(Object.fromEntries(useSearchParams())), conSesion);
  const [portada, setPortada] = useState(PORTADA_INICIAL);
  const [pregunta, setPregunta] = useState(preguntar);
  const asistencia = useAsistenciaEnLista(datos.asistencias, avisos, canal);
  const contestado = useRespuestasEvento(datos.respuestas, avisos?.cuenta ?? null, canal);
  const { respuestas } = contestado;

  function cambiar(valor: FiltrosAgenda) {
    window.history.replaceState(null, "", hrefInicio(valor));
    window.scrollTo({ top: 0 });
  }
  const hay = puestos(filtros, hoy, zona);
  function quitarTodo() {
    cambiar(SIN_FILTROS);
    canal?.avisar({ texto: hay.length === 1 ? "Quitaste 1 filtro" : `Quitaste ${hay.length} filtros`, boton: () => cambiar(filtros), de: "filtros" });
  }

  const finde = atajosCuando(hoy).find((a) => a.etiqueta === "Fin de semana");
  const planes = vigentes(tres, suplentes, respuestas, ahora);
  // Lo contestado no sale en Inicio, tampoco con filtros.
  const visibles = { ...datos, eventos: datos.eventos.filter((e) => !respuestas[e.id]) };
  const filtrando = conFiltros(filtros);
  const cumplen = filtrando ? planes.filter(({ evento }) => cuantos(resultadoDe({ ...visibles, eventos: [evento] }, filtros, ahora)) > 0) : planes;

  // La portada de siempre, sin lo que ya está arriba.
  const arriba = new Set(planes.map((p) => p.evento.id));
  const debajo = { ...datos, eventos: datos.eventos.filter((e) => !arriba.has(e.id)) };

  const bloque = (
    <TuFinde planes={cumplen} hoy={hoy} asistencia={asistencia} contestado={contestado} onVerTodo={filtrando || !finde ? undefined : () => cambiar({ ...SIN_FILTROS, cuando: finde.cuando })}>
      {pregunta && !filtrando && (
        <PreguntaJueves
          onNo={() => setPregunta(false)}
          onSi={() => {
            setPregunta(false);
            canal?.avisar({ texto: "Te llegan los jueves a las 7 pm", boton: () => setPregunta(true), de: "jueves" });
          }}
        />
      )}
    </TuFinde>
  );

  return (
    <>
      <CabeceraFiltros ciudad={ciudad} ciudades={ciudades} hoy={hoy} zona={zona} datos={visibles} conSesion={conSesion} valor={filtros} conAtajos={conAtajos} onCambiar={cambiar} />
      {filtrando ? (
        <ListaFiltrada key={hrefInicio(filtros)} datos={visibles} filtros={filtros} hay={hay} hoy={hoy} bloque={bloque} enBloque={new Set(cumplen.map((p) => p.evento.id))} asistencia={asistencia} contestado={contestado} onCambiar={cambiar} onQuitarTodo={quitarTodo} />
      ) : (
        <>
          {bloque}
          <PortadaPorTiempo datos={debajo} arriba={arriba} asistencia={asistencia} contestado={contestado} ciudad={ciudad} hoy={hoy} zona={zona} avisos={avisos} estado={portada} onEstado={setPortada} />
        </>
      )}
      {asistencia.extras}
    </>
  );
}
