"use client";

import { useState, type ReactNode } from "react";
import { agruparPorDia, type EventoAgenda } from "@/lib/agenda";
import { componerDia, marcosDe } from "@/lib/agendaPorClase";
import { festivalComoEvento, soloInteres } from "@/lib/claseEvento";
import { claveDe } from "@/lib/ocurrencias";
import { siguienteTanda, TANDA_INICIAL } from "@/lib/tandas";
import BloqueFestival from "./BloqueFestival";
import { useMemoriaPantalla } from "./MemoriaPantalla";
import RenglonEvento from "./RenglonEvento";
import CargarMas from "./ui/CargarMas";
import Grupo from "./ui/Grupo";
import type { useAsistenciaEnLista } from "./useAsistenciaEnLista";
import { useCentinela } from "./useCentinela";

type Props = {
  /** Los renglones, cada uno en su día (`listarAgenda`). */
  eventos: EventoAgenda[];
  /** Todo lo cargado: de ahí salen los festivales, que son la cabecera del bloque de sus actos. */
  cargados: readonly EventoAgenda[];
  hoy: string;
  /** El primer día elegido con Cuándo: lo que empezó antes y sigue en curso va en él. */
  desde?: string;
  asistencia: ReturnType<typeof useAsistenciaEnLista>;
  /** Algo que va tras el grupo de hoy; si hoy no tiene renglones, antes del primer día que sigue. */
  trasHoy?: ReactNode;
  /** Algo que va al final: sale cuando ya se cargaron todos los días. */
  alFinal?: ReactNode;
};

/**
 * Los días de una lista de eventos, cada uno un grupo con su título pegado (`ui/Grupo`) y sus renglones, los actos de un festival en su bloque (OL-322):
 * la de Agenda y, con filtros, la de Inicio y Agenda (`ListaFiltrada`). Se carga por tandas (OL-158), y al volver de una ficha se repone hasta dónde iba.
 */
export default function ListaPorDia({ eventos, cargados, hoy, desde, asistencia, trasHoy, alFinal }: Props) {
  const [mostrados, setMostrados] = useState(TANDA_INICIAL);
  useMemoriaPantalla<number>(null, mostrados, (n) => typeof n === "number" && setMostrados(n), "dias");
  const total = eventos.length;
  const hayMas = mostrados < total;
  const verMas = () => setMostrados((m) => siguienteTanda(total, m).mostrados);
  const centinelaRef = useCentinela(hayMas, verMas);
  const marcos = marcosDe(cargados);
  // Ni una exposición ni el marco de un festival llevan «Voy» en la lista (doc 55 §5, punto 2: «Me interesa», en su ficha); un festival sin
  // programa sí (OL-413: pasa un día a una hora).
  const botonDe = (e: EventoAgenda) => (soloInteres(e.clase, festivalComoEvento(e)) ? undefined : asistencia.boton(e));

  const dias = agruparPorDia(eventos.slice(0, mostrados), new Date(), desde);
  const grupos: ReactNode[] = dias.map(({ clave, titulo, eventos: delDia }) => (
    <Grupo key={clave} titulo={titulo} cuenta={delDia.length} detalle={delDia.length === 1 ? "1" : undefined}>
      {componerDia(delDia, marcos).map((p) =>
        p.tipo === "festival" ? (
          <BloqueFestival key={`${p.marco.id}:${clave}`} marco={p.marco} actos={p.actos} esHoy={clave === hoy} estado={asistencia.estado} boton={asistencia.boton} />
        ) : (
          <RenglonEvento key={claveDe(p.evento)} evento={p.evento} estado={asistencia.estado(p.evento.id)} boton={botonDe(p.evento)} />
        ),
      )}
    </Grupo>
  ));
  return (
    <>
      {grupos.toSpliced(dias.findLastIndex((d) => d.clave <= hoy) + 1, 0, trasHoy)}
      <CargarMas hayMas={hayMas} centinelaRef={centinelaRef} onVerMas={verMas} />
      {!hayMas && alFinal}
    </>
  );
}
