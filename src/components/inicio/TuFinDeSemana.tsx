"use client";

import { use, type ReactNode } from "react";
import type { Agenda } from "@/lib/cargarAgenda";
import { soloInteres } from "@/lib/claseEvento";
import { recortar } from "@/lib/deslizar";
import { pieDelFinde, porqueDe, renglonDelPlan } from "@/lib/finDeSemana";
import type { FindeGuardado } from "@/lib/finDeSemanaServidor";
import { etiquetaRespuesta, puedeDecirYaFui } from "@/lib/respuestasEvento";
import RenglonEvento from "../RenglonEvento";
import Grupo from "../ui/Grupo";
import { useAsistenciaEnLista } from "../useAsistenciaEnLista";
import { useCanalDePantalla } from "../useCanalDeListas";
import { useRespuestasEvento } from "../useRespuestasEvento";
import type { AvisosLista } from "../useSeguirEnLista";
import { MenuExposicion } from "./RespuestasExposicion";
import estilos from "./RespuestasExposicion.module.css";

type Props = {
  finde: Promise<FindeGuardado | null>;
  agenda: Promise<Agenda>;
  avisos: AvisosLista | null;
  /** «Ver todo el fin de semana»: Inicio con el Cuándo «Fin de semana» puesto. */
  onVerTodo: () => void;
  /** El Inicio de siempre: lo que se ve si no hay planes que enseñar (el aviso es de otra semana, otra cuenta, o ninguno sigue publicado). */
  children: ReactNode;
};

/**
 * Inicio abierto desde el aviso del jueves (OL-547; prototipo firmado de la bitácora 579, captura 22): «Tu fin de semana · 3» con los tres planes que
 * decía el aviso, los mismos aunque se toque el sábado, cada uno con el control que ya lleva en Inicio («Voy», o el «···» de una exposición o un taller).
 * Lo contestado se queda en su sitio y lo dice su chip, que gana al porqué; un evento que ya terminó dice «Ya pasó» y no ofrece «Voy». Debajo, por qué
 * estos tres y «Ver todo el fin de semana». El Inicio de siempre está en su pestaña, a un toque.
 */
export default function TuFinDeSemana({ finde, agenda, avisos, onVerTodo, children }: Props) {
  const guardado = use(finde);
  const datos = use(agenda);
  const ahora = new Date();
  const canal = useCanalDePantalla();
  const asistencia = useAsistenciaEnLista(datos.asistencias, avisos, canal);
  const contestado = useRespuestasEvento(datos.respuestas, avisos?.cuenta ?? null, canal);
  const planes = guardado?.planes.flatMap(({ plan, evento }) => (evento ? [{ plan, evento }] : [])) ?? [];
  if (!guardado || !planes.length) return children;

  return (
    <>
      <Grupo titulo="Tu fin de semana" aparte cuenta={planes.length} detalle={planes.length === 1 ? "1" : undefined}>
        {planes.map(({ plan, evento: e }) => {
          const { evento, cuando, paso } = renglonDelPlan(plan, e, ahora);
          const estado = asistencia.estado(e.id);
          const respuesta = contestado.respuestas[e.id];
          const porque = porqueDe(plan);
          const conMenu = e.clase === "exposicion" || e.clase === "taller";
          return (
            <RenglonEvento
              key={e.id}
              evento={evento}
              cuando={cuando ?? undefined}
              horas={cuando !== null && e.clase !== "exposicion"}
              conDia={cuando === null}
              porque={respuesta ? etiquetaRespuesta(respuesta) : estado === "me_interesa" ? "Te interesa" : porque && recortar(porque, 26)}
              boton={paso || soloInteres(e.clase) ? undefined : asistencia.boton(e)}
              accion={conMenu ? <MenuExposicion titulo={e.titulo} yaFui={puedeDecirYaFui(e, ahora)} onResponder={(valor) => contestado.responder(e, valor, estado === "me_interesa")} /> : undefined}
            />
          );
        })}
      </Grupo>
      <p className={estilos.pie}>
        {pieDelFinde(guardado.planes.map((p) => p.plan), planes.length)}{" "}
        <button type="button" onClick={onVerTodo}>
          Ver todo el fin de semana
        </button>
      </p>
      {asistencia.extras}
    </>
  );
}
