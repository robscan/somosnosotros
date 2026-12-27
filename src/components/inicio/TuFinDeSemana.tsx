import type { ReactNode } from "react";
import { festivalComoEvento, soloInteres } from "@/lib/claseEvento";
import { recortar } from "@/lib/deslizar";
import { cuandoDeTarjeta, notaDeClase } from "@/lib/destacados";
import { costoEnLista, fotoDeEvento, hrefEvento, sitioEnLista } from "@/lib/eventos";
import { porqueDe, renglonDelPlan, type PlanVivo } from "@/lib/finDeSemana";
import { puedeDecirYaFui } from "@/lib/respuestasEvento";
import Boton from "../ui/Boton";
import BotonRenglon from "../ui/BotonRenglon";
import { Chip } from "../ui/Chip";
import Grupo from "../ui/Grupo";
import { IconoCalendario, IconoPin, IconoReloj } from "../ui/Iconos";
import Renglon from "../ui/Renglon";
import lineas from "../ui/Renglon.module.css";
import type { useAsistenciaEnLista } from "../useAsistenciaEnLista";
import type { useRespuestasEvento } from "../useRespuestasEvento";
import { MenuExposicion } from "./RespuestasExposicion";

type Props = {
  /** Los que hay que enseñar ahora mismo (`vigentes`), en su orden. */
  planes: readonly PlanVivo[];
  ahora: Date;
  asistencia: ReturnType<typeof useAsistenciaEnLista>;
  contestado: ReturnType<typeof useRespuestasEvento>;
  /** «Ver todo»: Inicio con «Fin de semana» puesto. Sin él, el bloque encabeza una lista con filtros. */
  onVerTodo?: () => void;
  /** La pregunta del pie (`PreguntaJueves`). */
  children?: ReactNode;
};

/**
 * «Tu fin de semana», el primer bloque de Inicio del jueves a las 7 pm al domingo (OL-548; prototipo firmado de la bitácora 583, capturas 02 a 05 y 09 a
 * 15): los tres planes del aviso, con cuenta o sin ella, cada uno con por qué te toca, cuándo, cuánto y dónde. El precio va junto a la hora: en su
 * propia línea los tres medían 70 px más y «Hoy» se salía de la primera pantalla. Una exposición de la que no se sabe el horario lo dice, en su línea
 * («Horario por confirmar»; OL-552). «···» quita un plan y entra otro (`vigentes`, en `lib/finDeSemana`).
 */
export default function TuFinDeSemana({ planes, ahora, asistencia, contestado, onVerTodo, children }: Props) {
  return (
    <>
      <Grupo
        titulo="Tu fin de semana"
        aparte={onVerTodo && "primero"}
        cuenta={planes.length}
        detalle={planes.length === 1 ? "1" : undefined}
        accion={
          onVerTodo && (
            <Boton variante="texto" alto="control" ancho="contenido" aria-label="Ver todo el fin de semana" onClick={onVerTodo}>
              Ver todo
            </Boton>
          )
        }
      >
        {planes.map(({ plan, evento: e }) => {
          const { evento, cuando } = renglonDelPlan(plan, e, ahora);
          const interesa = asistencia.estado(e.id) === "me_interesa";
          const porque = interesa ? "Te interesa" : porqueDe(plan);
          const costo = costoEnLista(e.precio);
          const nota = notaDeClase(e);
          return (
            <Renglon
              key={e.id}
              href={hrefEvento(e)}
              foto={fotoDeEvento(e)}
              titulo={e.titulo}
              accion={
                <>
                  <MenuExposicion titulo={e.titulo} yaFui={puedeDecirYaFui(e, ahora)} onResponder={(valor) => contestado.responder(e, valor, interesa)} />
                  {!soloInteres(e.clase, festivalComoEvento(e)) && <BotonRenglon {...asistencia.boton(e)} />}
                </>
              }
            >
              {porque && (
                <span>
                  <Chip variante="estado">{recortar(porque, 26)}</Chip>
                </span>
              )}
              <span className={`${lineas.corrido} ${lineas.sangrado}`}>
                {e.clase === "exposicion" ? <IconoCalendario width={15} height={15} /> : <IconoReloj width={15} height={15} />}
                <b>{cuando ?? cuandoDeTarjeta(evento, ahora)}</b>
                {costo && <span>· {costo}</span>}
              </span>
              {nota && (
                <span>
                  <IconoReloj width={15} height={15} />
                  <span>{nota}</span>
                </span>
              )}
              <span>
                <IconoPin width={15} height={15} />
                <span>{sitioEnLista(e)}</span>
              </span>
            </Renglon>
          );
        })}
      </Grupo>
      {children}
    </>
  );
}
