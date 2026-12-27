import { useState, type ReactNode } from "react";
import BloqueFestival from "@/components/BloqueFestival";
import comun from "@/components/Lista.module.css";
import RenglonEvento from "@/components/RenglonEvento";
import { MenuExposicion } from "@/components/inicio/RespuestasExposicion";
import Boton from "@/components/ui/Boton";
import CargarMas from "@/components/ui/CargarMas";
import Grupo from "@/components/ui/Grupo";
import type { useAsistenciaEnLista } from "@/components/useAsistenciaEnLista";
import type { useRespuestasEvento } from "@/components/useRespuestasEvento";
import { agruparPorDia, queDeFiltros, type EventoAgenda, type FiltrosAgenda } from "@/lib/agenda";
import { componerDia, marcosDe } from "@/lib/agendaPorClase";
import { festivalComoEvento, soloInteres } from "@/lib/claseEvento";
import { claveDe } from "@/lib/ocurrencias";
import { cuandoDeExposicion, momentoDeExposicion } from "@/lib/portadaInicio";
import { puedeDecirYaFui } from "@/lib/respuestasEvento";
import { cuantos, resultadoDe, textoDe, type Datos, type Puesto } from "./filtros";
import css from "./propuesta.module.css";

type Props = {
  datos: Datos;
  filtros: FiltrosAgenda;
  hay: readonly Puesto[];
  hoy: string;
  /** «Tu fin de semana» con los que cumplen, y sus ids: no se repiten abajo. */
  bloque: ReactNode;
  enBloque: ReadonlySet<string>;
  asistencia: ReturnType<typeof useAsistenciaEnLista>;
  contestado: ReturnType<typeof useRespuestasEvento>;
  onCambiar: (valor: FiltrosAgenda) => void;
  onQuitarTodo: () => void;
};

/** Exposiciones a la vista en una lista mezclada: las demás, con «Ver N más». */
const EXPOS = 3;

/** Lo que cumple los filtros: cuántos son, los tres del fin de semana que cumplen, lo que tiene día y, al final, las exposiciones. */
export default function ListaFiltrada({ datos, filtros, hay, hoy, bloque, enBloque, asistencia, contestado, onCambiar, onQuitarTodo }: Props) {
  const [todas, setTodas] = useState(false);
  const ahora = new Date();
  const resultado = resultadoDe(datos, filtros, ahora);
  if (!cuantos(resultado)) return <SinNada datos={datos} hay={hay} ahora={ahora} onCambiar={onCambiar} onQuitarTodo={onQuitarTodo} />;

  const marcos = marcosDe(datos.eventos);
  const eventos = resultado.eventos.filter((e) => !enBloque.has(e.id));
  const expos = resultado.expos.filter((e) => !enBloque.has(e.id));
  const soloExpos = queDeFiltros(filtros) === "exposiciones";
  const vista = soloExpos || todas ? expos : expos.slice(0, EXPOS);
  const menu = (e: EventoAgenda) => <MenuExposicion titulo={e.titulo} yaFui={puedeDecirYaFui(e, ahora)} onResponder={(valor) => contestado.responder(e, valor, asistencia.estado(e.id) === "me_interesa")} />;

  return (
    <>
      <p className={css.resultado}>
        <span role="status">{textoDe(resultado)}</span>
        {hay.length > 1 && (
          <button type="button" onClick={onQuitarTodo}>
            Quitar todo
          </button>
        )}
      </p>
      {bloque}
      {agruparPorDia(eventos, ahora, filtros.cuando?.desde).map((g) => (
        <Grupo key={g.clave} titulo={g.titulo} cuenta={g.eventos.length} detalle={g.eventos.length === 1 ? "1" : undefined}>
          {componerDia(g.eventos, marcos).map((p) =>
            p.tipo === "festival" ? (
              <BloqueFestival key={`${p.marco.id}:${g.clave}`} marco={p.marco} actos={p.actos} esHoy={g.clave === hoy} estado={asistencia.estado} boton={asistencia.boton} />
            ) : (
              <RenglonEvento key={claveDe(p.evento)} evento={p.evento} estado={asistencia.estado(p.evento.id)} boton={soloInteres(p.evento.clase, festivalComoEvento(p.evento)) ? undefined : asistencia.boton(p.evento)} />
            ),
          )}
        </Grupo>
      ))}
      {expos.length > 0 && (
        <Grupo titulo="Exposiciones" cuenta={expos.length} detalle={expos.length === 1 ? "1" : undefined}>
          {vista.map((e) => (
            <RenglonEvento key={e.id} evento={e} cuando={cuandoDeExposicion(e, momentoDeExposicion(e, ahora) ?? "cierraAntes", ahora) ?? undefined} estado={asistencia.estado(e.id)} accion={menu(e)} />
          ))}
        </Grupo>
      )}
      <CargarMas hayMas={vista.length < expos.length} esqueleto={false} texto={`Ver ${expos.length - vista.length} más`} onVerMas={() => setTodas(true)} />
    </>
  );
}

/** Sin resultados: qué filtro estorba y cuánto aparece al quitarlo, ahí mismo. */
function SinNada({ datos, hay, ahora, onCambiar, onQuitarTodo }: { datos: Datos; hay: readonly Puesto[]; ahora: Date; onCambiar: Props["onCambiar"]; onQuitarTodo: () => void }) {
  const salidas = hay.map((p) => ({ ...p, da: resultadoDe(datos, p.sin, ahora) })).filter((p) => cuantos(p.da) > 0).sort((a, b) => cuantos(b.da) - cuantos(a.da));
  return (
    <div className={`${comun.vacio} ${css.vacio}`}>
      <h2>{hay.length > 1 ? "Nada con todo esto a la vez" : `Nada para «${hay[0]?.etiqueta}»`}</h2>
      {salidas.map((p) => (
        <Boton key={p.clave} variante="secundario" forma="pildora" alto="control" ancho="contenido" onClick={() => onCambiar(p.sin)}>
          Quitar {p.etiqueta} · {textoDe(p.da)}
        </Boton>
      ))}
      {salidas.length === 0 && (
        <Boton variante="secundario" forma="pildora" alto="control" ancho="contenido" onClick={onQuitarTodo}>
          Quitar todo
        </Boton>
      )}
    </div>
  );
}
