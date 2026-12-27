import type { ReactNode } from "react";
import { MenuExposicion } from "@/components/inicio/RespuestasExposicion";
import Boton from "@/components/ui/Boton";
import BotonIcono from "@/components/ui/BotonIcono";
import BotonRenglon from "@/components/ui/BotonRenglon";
import { Chip } from "@/components/ui/Chip";
import Grupo from "@/components/ui/Grupo";
import { IconoCalendario, IconoCerrar, IconoPin, IconoReloj } from "@/components/ui/Iconos";
import Renglon from "@/components/ui/Renglon";
import lineas from "@/components/ui/Renglon.module.css";
import type { useAsistenciaEnLista } from "@/components/useAsistenciaEnLista";
import type { useRespuestasEvento } from "@/components/useRespuestasEvento";
import { sumarDiasIso } from "@/lib/calendario";
import { soloInteres } from "@/lib/claseEvento";
import { recortar } from "@/lib/deslizar";
import { cuandoDeTarjeta } from "@/lib/destacados";
import { costoEnLista, fotoDeEvento, hrefEvento, sitioEnLista } from "@/lib/eventos";
import { porqueDe, renglonDelPlan } from "@/lib/finDeSemana";
import { puedeDecirYaFui } from "@/lib/respuestasEvento";
import type { PlanVivo } from "./finde";
import css from "./propuesta.module.css";

type Props = {
  planes: readonly PlanVivo[];
  hoy: string;
  asistencia: ReturnType<typeof useAsistenciaEnLista>;
  contestado: ReturnType<typeof useRespuestasEvento>;
  /** «Ver todo»: Inicio con «Fin de semana» puesto. Sin él, el bloque va entre resultados y no bajo la cabecera. */
  onVerTodo?: () => void;
  /** La pregunta del pie. */
  children?: ReactNode;
};

/**
 * El bloque: el grupo de siempre y el renglón de siempre, con el precio junto a la hora (en su propia línea, los tres medían 70 px más y «Hoy» se
 * salía de la primera pantalla). El día que toca dice «Hoy» o «Mañana»; los demás, «sáb 12».
 */
export default function TuFinde({ planes, hoy, asistencia, contestado, onVerTodo, children }: Props) {
  const ahora = new Date();
  if (!planes.length) return null;
  return (
    <div className={css.bloque}>
      <Grupo titulo="Tu fin de semana" aparte={onVerTodo ? "primero" : false} cuenta={planes.length} detalle={planes.length === 1 ? "1" : undefined}>
        {planes.map(({ plan, evento: e }) => {
          const { evento, cuando } = renglonDelPlan(plan, e, ahora);
          const cerca = plan.dia === hoy ? "Hoy" : plan.dia === sumarDiasIso(hoy, 1) ? "Mañana" : null;
          const expo = e.clase === "exposicion";
          const interesa = asistencia.estado(e.id) === "me_interesa";
          const porque = interesa ? "Te interesa" : porqueDe(plan);
          const costo = costoEnLista(e.precio);
          return (
            <Renglon
              key={e.id}
              href={hrefEvento(e)}
              foto={fotoDeEvento(e)}
              titulo={e.titulo}
              accion={
                <span className={css.dos}>
                  <MenuExposicion titulo={e.titulo} yaFui={puedeDecirYaFui(e, ahora)} onResponder={(valor) => contestado.responder(e, valor, interesa)} />
                  {!soloInteres(e.clase) && <BotonRenglon {...asistencia.boton(e)} />}
                </span>
              }
            >
              {porque && (
                <span>
                  <Chip variante="estado">{recortar(porque, 26)}</Chip>
                </span>
              )}
              <span className={lineas.corrido}>
                {expo ? <IconoCalendario width={15} height={15} /> : <IconoReloj width={15} height={15} />}
                <b>{(cerca && !expo ? cuando?.replace(/^\S+ \d+/, cerca) : cuando) ?? cuandoDeTarjeta(evento)}</b>
                {costo && <span>· {costo}</span>}
              </span>
              <span>
                <IconoPin width={15} height={15} />
                <span>{sitioEnLista(e)}</span>
              </span>
            </Renglon>
          );
        })}
      </Grupo>
      {onVerTodo && (
        <button type="button" aria-label="Ver todo el fin de semana" onClick={onVerTodo}>
          Ver todo
        </button>
      )}
      {children}
    </div>
  );
}

/** Al pie, una sola vez, a quien tiene cuenta y no enciende el aviso del jueves. */
export function PreguntaJueves({ onSi, onNo }: { onSi: () => void; onNo: () => void }) {
  return (
    <div className={css.pregunta}>
      <p>¿Te los mando los jueves a las 7&nbsp;pm?</p>
      <Boton variante="texto" alto="control" ancho="contenido" onClick={onSi}>
        Sí
      </Boton>
      <BotonIcono tamano="control" aria-label="No, gracias" onClick={onNo}>
        <IconoCerrar width={18} height={18} />
      </BotonIcono>
    </div>
  );
}
