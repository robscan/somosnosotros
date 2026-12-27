"use client";

import { useState, type ReactNode } from "react";
import { queDeFiltros, type EventoAgenda, type FiltrosAgenda } from "@/lib/agenda";
import { cuandoParaVisitar, textoHastaEl } from "@/lib/agendaPorClase";
import type { Agenda } from "@/lib/cargarAgenda";
import type { Filtros } from "@/lib/filtros";
import { cuantosHay, notaSinSeguir, resultadoDe } from "@/lib/filtrosAgenda";
import { claveDe } from "@/lib/ocurrencias";
import { cuandoDeExposicion, momentoDeExposicion } from "@/lib/portadaInicio";
import ListaPorDia from "./ListaPorDia";
import { useMemoriaPantalla } from "./MemoriaPantalla";
import RenglonEvento from "./RenglonEvento";
import Resultados from "./Resultados";
import CargarMas from "./ui/CargarMas";
import Grupo from "./ui/Grupo";
import type { useAsistenciaEnLista } from "./useAsistenciaEnLista";

type Props = {
  agenda: Agenda;
  filtros: Filtros<FiltrosAgenda>;
  hoy: string;
  asistencia: ReturnType<typeof useAsistenciaEnLista>;
  /** Solo en Inicio: «Tu fin de semana» con los planes que cumplen, y lo que ya enseña (`clavesDelBloque`), que abajo no se repite. */
  bloque?: ReactNode;
  enBloque?: ReadonlySet<string>;
  /** Solo en Inicio: el «···» de una exposición. */
  menu?: (expo: EventoAgenda) => ReactNode;
};

/**
 * Lo que cumple los filtros, en Inicio y en Agenda (OL-550; prototipo firmado, bitácora 583, capturas 05, 07 y 08): cuántos resultados hay, los días y, al
 * final, las exposiciones, que no tienen un día suyo. Cuenta y lista salen de `resultadoDe`, como el número de cada opción de las hojas: lo que dice la
 * opción es lo que se ve al tocarla.
 */
export default function ListaFiltrada({ agenda, filtros, hoy, asistencia, bloque, enBloque, menu }: Props) {
  const ahora = new Date();
  const { valor } = filtros;
  const resultado = resultadoDe(agenda, valor, ahora);
  const abajo = (e: EventoAgenda) => !enBloque?.has(claveDe(e));
  const expos = resultado.expos.filter(abajo);
  return (
    <>
      <Resultados filtros={filtros} n={cuantosHay(resultado)} contar={(f) => cuantosHay(resultadoDe(agenda, f, ahora))} nota={notaSinSeguir(agenda, valor)} />
      {bloque}
      <ListaPorDia
        // Con otros filtros es otra lista: empieza por su primera tanda y con sus exposiciones sin abrir.
        key={JSON.stringify(valor)}
        eventos={resultado.eventos.filter(abajo)}
        cargados={agenda.eventos}
        hoy={hoy}
        desde={valor.cuando?.desde}
        asistencia={asistencia}
        alFinal={expos.length > 0 && <Exposiciones expos={expos} filtros={valor} ahora={ahora} asistencia={asistencia} menu={menu} />}
      />
    </>
  );
}

/** Exposiciones a la vista junto a lo que tiene día: las demás, con «Ver N más». */
const A_LA_VISTA = 3;

/** Las exposiciones que cumplen, al final de la lista. Eligiendo Exposiciones salen todas. */
function Exposiciones({ expos, filtros, ahora, asistencia, menu }: Pick<Props, "asistencia" | "menu"> & { expos: EventoAgenda[]; filtros: FiltrosAgenda; ahora: Date }) {
  const [abiertas, setAbiertas] = useState(false);
  useMemoriaPantalla<boolean>(null, abiertas, (r) => setAbiertas(r === true), "exposiciones");
  const { cuando } = filtros;
  const vista = abiertas || queDeFiltros(filtros) === "exposiciones" ? expos : expos.slice(0, A_LA_VISTA);
  // Con un solo día elegido, lo primero es a qué horas abre, como en «Exposiciones para visitar hoy»; sin fecha o con varios días, hasta cuándo está.
  const dia = cuando?.desde === cuando?.hasta ? cuando?.desde : undefined;
  return (
    <>
      <Grupo titulo="Exposiciones" cuenta={expos.length} detalle={expos.length === 1 ? "1" : undefined}>
        {vista.map((e) => (
          <RenglonEvento
            key={e.id}
            evento={e}
            cuando={dia ? cuandoParaVisitar(e, dia) : (cuandoDeExposicion(e, momentoDeExposicion(e, ahora) ?? "cierraAntes", ahora) ?? undefined)}
            horas={!!dia}
            nota={dia && textoHastaEl(e, ahora)}
            estado={asistencia.estado(e.id)}
            accion={menu?.(e)}
          />
        ))}
      </Grupo>
      <CargarMas hayMas={vista.length < expos.length} esqueleto={false} texto={`Ver ${expos.length - vista.length} más`} onVerMas={() => setAbiertas(true)} />
    </>
  );
}
