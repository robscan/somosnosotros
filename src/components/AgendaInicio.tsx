"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, use, useEffect, type ReactNode } from "react";
import { agruparPiezasPorPublicacion, corteNuevos, hrefAgenda, listarAgenda, listarNuevos, SIN_FILTROS, type EventoAgenda, type FiltrosAgenda } from "@/lib/agenda";
import { cuandoParaVisitar, paraVisitarEseDia, textoHastaEl } from "@/lib/agendaPorClase";
import type { Agenda } from "@/lib/cargarAgenda";
import { CIUDAD_INICIAL, type Ciudad, type CiudadConDatos } from "@/lib/ciudad";
import { festivalComoEvento, soloInteres } from "@/lib/claseEvento";
import { ZONA_INICIAL } from "@/lib/fechas";
import type { Filtros } from "@/lib/filtros";
import { notaSinSeguir } from "@/lib/filtrosAgenda";
import { marcarNuevosVisto } from "@/lib/nuevosVisto";
import { textoActosNuevos, textoDesde, textoFunciones, type Pieza } from "@/lib/series";
import CabeceraEventos from "./CabeceraEventos";
import ListaFiltrada from "./ListaFiltrada";
import ListaPorDia from "./ListaPorDia";
import { useMemoriaPantalla } from "./MemoriaPantalla";
import RenglonEvento from "./RenglonEvento";
import Resultados from "./Resultados";
import { EsqueletoRenglones } from "./ui/Esqueleto";
import Grupo from "./ui/Grupo";
import { Pestana, Pestanas } from "./ui/Pestanas";
import { useAsistenciaEnLista } from "./useAsistenciaEnLista";
import PantallaConAviso, { useCanalDePantalla } from "./useCanalDeListas";
import { reemplazarDireccion, useFiltrosEnUrl } from "./useFiltrosEnUrl";
import { useVisitaNuevos } from "./useMarcaNuevos";
import type { AvisosLista } from "./useSeguirEnLista";
import esqueleto from "./ListaEsqueleto.module.css";
import comun from "./Lista.module.css";

type Props = {
  /** Eventos, quién sigue qué y qué decidió la persona: una sola consulta pesada, diferida (OL-161, bitácora 196).
   *  Sin `await` en la página: llega como promesa para que la cabecera (ciudad, Cuándo, Filtros) pinte al instante y
   *  solo la lista espere, en su propio `<Suspense>`. */
  agenda: Promise<Agenda>;
  ciudad: Ciudad;
  ciudades: CiudadConDatos[];
  /** Hoy en la ciudad, YYYY-MM-DD (lo decide el servidor para que cliente y servidor coincidan). */
  hoy: string;
  /** Zona horaria de la ciudad (la de "hoy" y el chip de Cuándo); cada evento se agrupa en el día de la suya. */
  zona?: string;
  /** Lo que va entre la cabecera y la lista: la tarjeta "Activa los avisos" de la app instalada (docs/rediseno/17, decisión 4). */
  antes?: ReactNode;
  /** Lo que pide la pregunta de avisos tras el primer Voy al deslizar (como en la ficha): no depende de la consulta
   *  pesada (sale de la sesión), así que llega ya resuelto. */
  avisos?: AvisosLista | null;
  /** ¿Hay sesión? «Solo lo que sigo» solo existe con ella: sin ella, ni se ofrece ni cuenta en la dirección. */
  conSesion: boolean;
};

/**
 * Agenda: la lista por día de todo lo que viene, con la cabecera de las pantallas de eventos (`CabeceraEventos`: ciudad, Cuándo y Filtros) y, en ella,
 * las pestañas Todos · Nuevos. Los filtros y la pestaña viven en la dirección (`?ver=nuevos`; sin él, Todos): se comparten, y cambiarlos la reemplaza.
 * Buscar es la lupa de la barra de la app (`app/buscar`), no un campo de esta pantalla. Decisiones en docs/rediseno/02, 23 y 50.
 *
 * Todos pone cada evento en cada día en que pasa algo, con su hora de ese día (OL-320, `lib/ocurrencias`): un taller de tres sábados sale
 * en los tres, con «Sesión 2 de 3»; el día que ya pasó no sale. El grupo de cada día cuenta renglones de ese día.
 *
 * Por clase (OL-322, doc 55 §3): un festival es un bloque con sus actos del día (`BloqueFestival`; el marco no cuenta como renglón); las exposiciones
 * van aparte, en «Exposiciones para visitar hoy» tras los renglones de hoy: las que abren hoy según su horario y, después, las que no tienen horario
 * conocido, con «Horario por confirmar» (OL-381). Con filtros la lista es la de Inicio (`ListaFiltrada`).
 */
export default function AgendaInicio({ agenda, ciudad, ciudades, hoy, zona = ZONA_INICIAL, antes, avisos = null, conSesion }: Props) {
  const nuevos = useSearchParams().get("ver") === "nuevos";
  const hrefDe = (f: FiltrosAgenda, enNuevos: boolean) => hrefAgenda(f, ciudad.slug === CIUDAD_INICIAL.slug ? null : ciudad.slug, enNuevos);
  const filtros = useFiltrosEnUrl(hoy, zona, conSesion, (f) => hrefDe(f, nuevos));
  const verPestana = (enNuevos: boolean) => reemplazarDireccion(hrefDe(filtros.valor, enNuevos));
  // La última visita con la que se arma Nuevos: al volver de una ficha se repone, para que la pestaña no se vacíe.
  const [visita, setVisita] = useVisitaNuevos(ciudad.slug);
  useMemoriaPantalla<{ visita?: string | null }>("agenda", { visita }, (r) => {
    if (r.visita !== undefined) setVisita(r.visita);
  });
  const nuevosDesde = nuevos && visita !== undefined ? corteNuevos(visita) : undefined;

  // La lista sí espera su propia consulta (eventos, quién sigue qué, qué decidió la persona): va en su `<Suspense>`, con renglones de esqueleto del
  // mismo alto (OL-161, bitácora 196) — antes, la cabecera de arriba esperaba lo mismo (observado por el gestor en la captura 01 de la bitácora
  // 193). Nuevos también lo enseña mientras no se ha leído la última visita (en el servidor y en el primer pintado): nunca un «nada nuevo» en falso.
  const cargando = (
    <div className={esqueleto.lista}>
      <EsqueletoRenglones cantidad={6} />
    </div>
  );
  const lista = { agenda, filtros, ciudad, avisos };

  return (
    <PantallaConAviso>
      <CabeceraEventos
        ciudad={ciudad}
        ciudades={ciudades}
        hrefDeCiudad={(c) => hrefAgenda(SIN_FILTROS, c.slug === CIUDAD_INICIAL.slug ? null : c.slug)}
        hoy={hoy}
        zona={zona}
        agenda={agenda}
        conSesion={conSesion}
        filtros={filtros}
        nuevosDesde={nuevosDesde}
      >
        <Pestanas ariaLabel="Eventos">
          <Pestana activa={!nuevos} onClick={() => verPestana(false)}>
            Todos
          </Pestana>
          <Pestana activa={nuevos} onClick={() => verPestana(true)}>
            Nuevos
          </Pestana>
        </Pestanas>
      </CabeceraEventos>
      {antes}
      <Suspense fallback={cargando}>{!nuevos ? <AgendaTodos {...lista} hoy={hoy} /> : nuevosDesde === undefined ? cargando : <AgendaNuevos {...lista} desde={nuevosDesde} />}</Suspense>
    </PantallaConAviso>
  );
}

type PropsLista = { agenda: Promise<Agenda>; filtros: Filtros<FiltrosAgenda>; ciudad: Ciudad; avisos: AvisosLista | null };

/** La pestaña Todos: espera la agenda (`use` suspende mientras llega; OL-161, bitácora 196) y la enseña entera por día o, con filtros, lo que cumple. */
function AgendaTodos({ agenda, filtros, ciudad, avisos, hoy }: PropsLista & { hoy: string }) {
  const datos = use(agenda);
  const asistencia = useAsistenciaEnLista(datos.asistencias, avisos, useCanalDePantalla());
  return (
    <>
      {filtros.puestos.length ? <ListaFiltrada agenda={datos} filtros={filtros} hoy={hoy} asistencia={asistencia} /> : <AgendaEntera datos={datos} ciudad={ciudad} hoy={hoy} asistencia={asistencia} />}
      {asistencia.extras}
    </>
  );
}

function AgendaEntera({ datos, ciudad, hoy, asistencia }: { datos: Agenda; ciudad: Ciudad; hoy: string; asistencia: ReturnType<typeof useAsistenciaEnLista> }) {
  const ahora = new Date();
  const eventos = listarAgenda(datos, SIN_FILTROS, undefined, ahora);
  const paraVisitar = paraVisitarEseDia(datos.eventos, hoy);
  if (eventos.length + paraVisitar.length === 0) {
    return (
      <div className={comun.vacio}>
        <h2>Próximos días</h2>
        <p>Aún no hay eventos próximos en {ciudad.nombre}. Si sabes de uno, publícalo.</p>
      </div>
    );
  }
  return (
    <ListaPorDia
      eventos={eventos}
      cargados={datos.eventos}
      hoy={hoy}
      asistencia={asistencia}
      trasHoy={
        paraVisitar.length > 0 && (
          <Grupo key="para-visitar" titulo="Exposiciones para visitar hoy" cuenta={paraVisitar.length} detalle={paraVisitar.length === 1 ? "1" : undefined}>
            {paraVisitar.map((e) => (
              <RenglonEvento key={e.id} evento={e} cuando={cuandoParaVisitar(e, hoy)} horas nota={textoHastaEl(e, ahora)} estado={asistencia.estado(e.id)} />
            ))}
          </Grupo>
        )
      }
    />
  );
}

/**
 * Nuevos (docs/rediseno/23): lo publicado desde la última visita (`desde`, `corteNuevos`: a lo más 7 días y 20 eventos), en grupos por cuándo
 * se publicó y lo último arriba, con los mismos filtros que Todos. Como el grupo dice cuándo se publicó y no cuándo
 * es, el renglón lleva el día del evento. Enseñarla cuenta como haberla visto (`marcarNuevosVisto`), salvo con filtros puestos: lo que no
 * se enseñó sigue siendo nuevo.
 *
 * Un renglón por serie (OL-385, `listarNuevos`): los actos nuevos de un festival, en el renglón del festival con «3 actividades nuevas»; las funciones de
 * lo mismo, en el de la más próxima con «6 funciones · desde vie 16 de oct · 8:00 pm» y sin «Voy» (es por función: se elige en su ficha).
 */
function AgendaNuevos({ agenda, filtros, ciudad, avisos, desde }: PropsLista & { desde: number }) {
  const datos = use(agenda);
  const ahora = new Date();
  const asistencia = useAsistenciaEnLista(datos.asistencias, avisos, useCanalDePantalla());
  const contar = (f: FiltrosAgenda) => listarNuevos(datos, f, desde).length;
  const lista = listarNuevos(datos, filtros.valor, desde);
  const vistoTodo = filtros.puestos.length === 0;
  useEffect(() => {
    if (vistoTodo) marcarNuevosVisto(ciudad.slug, datos.eventos);
  }, [vistoTodo, ciudad.slug, datos.eventos]);

  return (
    <>
      {!vistoTodo && <Resultados filtros={filtros} n={lista.length} contar={contar} nota={notaSinSeguir(datos, filtros.valor)} />}
      {vistoTodo && lista.length === 0 && (
        <div className={comun.vacio}>
          <p>Nada nuevo desde tu última visita.</p>
        </div>
      )}
      {agruparPiezasPorPublicacion(lista, ahora).map((g) => (
        <Grupo key={g.clave} titulo={g.titulo} cuenta={g.eventos.length}>
          {g.eventos.map((p) => (
            <RenglonDePieza key={p.tipo === "suelto" ? p.evento.id : `${p.tipo}-${p.tipo === "serie" ? p.cabeza.id : p.marco.id}`} pieza={p} ahora={ahora} asistencia={asistencia} />
          ))}
        </Grupo>
      ))}
      {asistencia.extras}
    </>
  );
}

/** El renglón de una pieza de Nuevos (OL-385): el evento suelto como siempre; el festival con sus actos nuevos; la serie con sus funciones. */
function RenglonDePieza({ pieza: p, ahora, asistencia }: { pieza: Pieza<EventoAgenda>; ahora: Date; asistencia: ReturnType<typeof useAsistenciaEnLista> }) {
  if (p.tipo === "festival") return <RenglonEvento evento={p.marco} conDia estado={asistencia.estado(p.marco.id)} nota={p.nuevos ? textoActosNuevos(p.nuevos) : null} />;
  if (p.tipo === "serie") return <RenglonEvento evento={p.cabeza} cuando={`${textoFunciones(p.funciones)} · ${textoDesde(p.cabeza, ahora, true)}`} />;
  const e = p.evento;
  return <RenglonEvento evento={e} conDia estado={asistencia.estado(e.id)} boton={soloInteres(e.clase, festivalComoEvento(e)) ? undefined : asistencia.boton(e)} />;
}
