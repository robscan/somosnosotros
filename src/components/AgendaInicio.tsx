"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState, type ReactNode } from "react";
import { agruparPiezasPorPublicacion, agruparPorDia, conFiltros, corteNuevos, exposicionesEnAgenda, filtrosRecordados, listarAgenda, listarNuevos, paraVisitarEnAgenda, queDeFiltros, sinSeguirSinSesion, type EventoAgenda, type FiltrosAgenda } from "@/lib/agenda";
import { componerDia, cuandoParaVisitar, marcosDe, notaDeVisita, textoHastaEl, tituloParaVisitar } from "@/lib/agendaPorClase";
import { festivalComoEvento, soloInteres } from "@/lib/claseEvento";
import type { Agenda } from "@/lib/cargarAgenda";
import { CIUDAD_INICIAL, type Ciudad, type CiudadConDatos } from "@/lib/ciudad";
import { ZONA_INICIAL } from "@/lib/fechas";
import { marcarNuevosVisto } from "@/lib/nuevosVisto";
import { claveDe } from "@/lib/ocurrencias";
import { textoActosNuevos, textoDesde, textoFunciones, type Pieza } from "@/lib/series";
import { tandaAcotada, siguienteTanda, TANDA_INICIAL } from "@/lib/tandas";
import { useMemoriaPantalla } from "./MemoriaPantalla";
import { useCentinela } from "./useCentinela";
import { useVisitaNuevos } from "./useMarcaNuevos";
import CargarMas from "./ui/CargarMas";
import { EsqueletoRenglones } from "./ui/Esqueleto";
import FilaEventos from "./FilaEventos";
import Grupo from "./ui/Grupo";
import { Pestana, Pestanas } from "./ui/Pestanas";
import RenglonEvento from "./RenglonEvento";
import Cabecera from "./ui/Cabecera";
import BloqueFestival from "./BloqueFestival";
import { useAsistenciaEnLista } from "./useAsistenciaEnLista";
import { AvisoAbajo, useCanalDeListas } from "./useCanalDeListas";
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
  /** ¿Hay sesión? «Solo lo que sigo» solo existe con ella: sin sesión, ni se ofrece ni cuenta un valor que venga de la URL o de la memoria. */
  conSesion: boolean;
  /** Con qué filtros abrir: los que trae la URL (Cuándo o Filtros elegidos desde Inicio, o un «solo lo que sigo»). */
  filtrosIniciales: FiltrosAgenda;
};
/**
 * Lo que la agenda recuerda al salir a una ficha y volver: sus filtros, cuántos renglones iban (decisión 17 de 02) y la última visita a Nuevos
 * con la que se armó esa pestaña (la pestaña misma vive en la URL, y con ella la memoria de pantalla: una por dirección).
 */
type Recordado = { filtros: FiltrosAgenda; mostrados: number; visita?: string | null };

/**
 * Agenda: la lista por día de todo lo que viene, con la fila de contexto de las pantallas de eventos (`FilaEventos`:
 * ciudad, Cuándo y Filtros) y, debajo, las pestañas Todos · Nuevos, todo en `ui/Cabecera`. Cada día es un grupo con su título
 * pegado (`ui/Grupo`); vacíos por causa. Buscar es la lupa de la barra de la app (`app/buscar`), no un campo de esta pantalla.
 * Nuevos es lo publicado desde la última visita (`AgendaNuevos`). Decisiones en docs/rediseno/02, 23 y 50.
 *
 * Todos pone cada evento en cada día en que pasa algo, con su hora de ese día (OL-320, `lib/ocurrencias`): un taller de tres sábados sale
 * en los tres, con «Sesión 2 de 3»; el día que ya pasó no sale. El grupo de cada día cuenta renglones de ese día.
 *
 * Por clase (OL-322, doc 55 §3): un festival es un bloque con sus actos del día (`BloqueFestival`; el marco no cuenta como renglón); las
 * exposiciones van aparte, en «Para visitar hoy» tras los renglones de hoy (o del primer día elegido con Cuándo): las que abren ese día según
 * su horario y, después, las que no tienen horario conocido, con «Horario por confirmar» (OL-381); con «Qué» en Exposiciones, la lista es
 * «Para visitar» entera.
 */
export default function AgendaInicio({ agenda, ciudad, ciudades, hoy, zona = ZONA_INICIAL, antes, avisos = null, conSesion, filtrosIniciales }: Props) {
  const [guardados, setFiltros] = useState(filtrosIniciales);
  const filtros = sinSeguirSinSesion(guardados, conSesion);
  // La pestaña vive en la URL (`?ver=nuevos`; sin él, Todos): se comparte, y tocar la sección en la que ya se está la deja en Todos. Cambiarla
  // reemplaza la dirección sin apilar historial, como los filtros, y sin pedirle nada al servidor; la lista nueva empieza arriba.
  const ruta = usePathname();
  const params = useSearchParams();
  const nuevos = params.get("ver") === "nuevos";
  function verPestana(pestana: "todos" | "nuevos") {
    const siguiente = new URLSearchParams(params);
    if (pestana === "nuevos") siguiente.set("ver", "nuevos");
    else siguiente.delete("ver");
    const consulta = siguiente.toString();
    window.history.replaceState(null, "", consulta ? `${ruta}?${consulta}` : ruta);
    window.scrollTo({ top: 0 });
  }
  const [visita, setVisita] = useVisitaNuevos(ciudad.slug);
  const nuevosDesde = nuevos && visita !== undefined ? corteNuevos(visita) : undefined;
  // Carga progresiva (OL-158): cuántos renglones van pintados de la lista agrupada por día. La memoria de pantalla
  // repone este número igual que los filtros, para que volver de una ficha no colapse la lista a la
  // primera tanda otra vez. Vive aquí (no en `AgendaLista`, diferida) para que una sola `useMemoriaPantalla` guarde
  // todo junto — dos llamadas con la misma clave se pisarían la una a la otra (OL-161).
  const [mostrados, setMostrados] = useState(TANDA_INICIAL);

  useMemoriaPantalla<Recordado>("agenda", { filtros, mostrados, visita }, (r) => {
    if (r.filtros) setFiltros(filtrosRecordados(r.filtros)); // una memoria de la versión anterior no trae `filtros`: se ignora
    if (typeof r.mostrados === "number") setMostrados(r.mostrados);
    if (r.visita !== undefined) setVisita(r.visita);
  });

  // La lista sí espera su propia consulta (eventos, quién sigue qué, qué decidió la persona): va en su `<Suspense>`, con renglones de esqueleto del
  // mismo alto (OL-161, bitácora 196) — antes, la cabecera de arriba esperaba lo mismo (observado por el gestor en la captura 01 de la bitácora
  // 193). Nuevos también lo enseña mientras no se ha leído la última visita (en el servidor y en el primer pintado): nunca un «nada nuevo» en falso.
  const cargando = (
    <div className={esqueleto.lista}>
      <EsqueletoRenglones cantidad={6} />
    </div>
  );

  return (
    <>
      <Cabecera
        contexto={
          <FilaEventos
            ciudad={ciudad}
            ciudades={ciudades}
            hrefDeCiudad={(c) => (c.slug === CIUDAD_INICIAL.slug ? "/agenda" : `/agenda?ciudad=${c.slug}`)}
            hoy={hoy}
            zona={zona}
            agenda={agenda}
            conSesion={conSesion}
            valor={filtros}
            onCambiar={setFiltros}
            nuevosDesde={nuevosDesde}
          />
        }
      >
        <Pestanas ariaLabel="Eventos">
          <Pestana activa={!nuevos} onClick={() => verPestana("todos")}>
            Todos
          </Pestana>
          <Pestana activa={nuevos} onClick={() => verPestana("nuevos")}>
            Nuevos
          </Pestana>
        </Pestanas>
      </Cabecera>
      {antes}
      <Suspense fallback={cargando}>
        {!nuevos ? (
          <AgendaLista agenda={agenda} filtros={filtros} ciudad={ciudad} hoy={hoy} avisos={avisos} mostrados={mostrados} onMostrados={setMostrados} />
        ) : nuevosDesde === undefined ? (
          cargando
        ) : (
          <AgendaNuevos agenda={agenda} filtros={filtros} desde={nuevosDesde} ciudad={ciudad} avisos={avisos} />
        )}
      </Suspense>
    </>
  );
}

type PropsLista = {
  filtros: FiltrosAgenda;
  ciudad: Ciudad;
  hoy: string;
  mostrados: number;
  onMostrados: (actualizar: (m: number) => number) => void;
};

/** La lista de Agenda: espera la agenda (`use` suspende mientras llega; OL-161, bitácora 196) y lleva su propio «Voy» y su propio aviso abajo. */
function AgendaLista({ agenda, avisos, ...lista }: PropsLista & { agenda: Promise<Agenda>; avisos: AvisosLista | null }) {
  const datos = use(agenda);
  const canal = useCanalDeListas();
  const asistencia = useAsistenciaEnLista(datos.asistencias, avisos, canal);
  return (
    <>
      <ListaPorDia {...lista} datos={datos} asistencia={asistencia} />
      {asistencia.extras}
      <AvisoAbajo canal={canal} />
    </>
  );
}

const NADA: ReadonlySet<string> = new Set();

/**
 * La lista por día, con sus vacíos por causa: la de Agenda y la de Inicio con filtros. Los filtros y cuántos van mostrados son de la pantalla que la
 * usa, por la memoria de pantalla. `arriba`: lo que Inicio ya enseña encima en «Tu fin de semana» (`clavesDelBloque`, OL-548): no se repite, y si no hay
 * nada más, la lista no dice que no hay nada.
 */
export function ListaPorDia({ datos: todos, asistencia, filtros, ciudad, hoy, mostrados, onMostrados, arriba = NADA }: PropsLista & { datos: Agenda; asistencia: ReturnType<typeof useAsistenciaEnLista>; arriba?: ReadonlySet<string> }) {
  const datos = arriba.size ? { ...todos, eventos: todos.eventos.filter((e) => !arriba.has(e.id)) } : todos;
  const { seguidos, eventosSeguidos } = datos;
  const ahora = new Date();
  const lista = listarAgenda(datos, filtros).filter((e) => !arriba.has(claveDe(e)));
  const que = queDeFiltros(filtros);
  const visitar = paraVisitarEnAgenda(datos, filtros, hoy);
  const marcos = marcosDe(datos.eventos);
  // Ni una exposición ni el marco de un festival llevan «Voy» en la lista (doc 55 §5, punto 2: «Me interesa», en su ficha); un festival sin
  // programa sí (OL-413: pasa un día a una hora).
  const botonDe = (e: EventoAgenda) => (soloInteres(e.clase, festivalComoEvento(e)) ? undefined : asistencia.boton(e));

  // Carga progresiva de la lista agrupada por día (OL-158): el total cambia con los filtros o la ciudad;
  // cuando cambia, la tanda se acota de nuevo (nunca menos que la primera, nunca más que lo que hay) en vez de quedarse
  // con un número que ya no aplica. Nunca por debajo de la primera tanda aunque no haya renglones (OL-322: con «Qué» en Exposiciones la lista
  // de renglones queda vacía; al quitarlo, la agenda se pintaba un instante sin sus días y con «Para visitar hoy» arriba).
  const total = lista.length;
  const totalAnteriorRef = useRef(total);
  useEffect(() => {
    if (totalAnteriorRef.current !== total) {
      totalAnteriorRef.current = total;
      onMostrados((m) => Math.max(tandaAcotada(total, m).mostrados, TANDA_INICIAL));
    }
  }, [total, onMostrados]);
  const hayMasEventos = mostrados < total;
  const centinelaRef = useCentinela(hayMasEventos, () => onMostrados((m) => siguienteTanda(total, m).mostrados));

  /** «Para visitar hoy» (o el día que se eligió): las que abren ese día, con sus horas, y las sin horario («Horario por confirmar»); y hasta cuándo. */
  function seccionParaVisitar() {
    if (!visitar || visitar.exposiciones.length === 0) return null;
    return (
      <Grupo key="para-visitar" titulo={tituloParaVisitar(visitar.dia, hoy, ahora, visitar.exposiciones[0].zona)} cuenta={visitar.exposiciones.length}>
        {visitar.exposiciones.map((e) => (
          <RenglonEvento key={e.id} evento={e} cuando={cuandoParaVisitar(e, visitar.dia)} horas nota={textoHastaEl(e, ahora)} estado={asistencia.estado(e.id)} />
        ))}
      </Grupo>
    );
  }

  if (filtros.siguiendo && seguidos !== null && seguidos.length === 0 && eventosSeguidos.length === 0) {
    return <Vacio titulo="Siguiendo" texto="Todavía no sigues lugares ni artistas. En su ficha, toca Seguir y sus eventos aparecerán aquí." />;
  }
  if (que === "exposiciones") {
    // «Qué» en Exposiciones: «Para visitar» entera, la que cierra antes primero, con lo que dice de hoy (o del primer día elegido).
    const exposiciones = exposicionesEnAgenda(datos, filtros);
    const dia = filtros.cuando && filtros.cuando.desde > hoy ? filtros.cuando.desde : hoy;
    if (exposiciones.length === 0) {
      if (arriba.size) return null;
      return <Vacio titulo="Exposiciones" texto={filtros.cuando || filtros.cuanto.length > 0 || filtros.siguiendo ? "No hay exposiciones con lo que elegiste. Cambia o quita algún filtro para ver más." : `Aún no hay exposiciones para visitar en ${ciudad.nombre}.`} />;
    }
    return (
      <Grupo titulo="Exposiciones" cuenta={exposiciones.length}>
        {exposiciones.map((e) => (
          <RenglonEvento key={e.id} evento={e} nota={notaDeVisita(e, dia, hoy)} estado={asistencia.estado(e.id)} />
        ))}
      </Grupo>
    );
  }
  if (total === 0 && visitar?.exposiciones.length) return seccionParaVisitar();
  if (total === 0) {
    if (arriba.size) return null;
    // Vacío por causa: dice qué se puso, y la salida.
    return (
      <Vacio
        titulo={filtros.cuando ? "En esas fechas" : filtros.siguiendo ? "Siguiendo" : "Próximos días"}
        texto={filtros.siguiendo ? "Lo que sigues no tiene eventos próximos." : conFiltros(filtros) ? "No hay nada con lo que elegiste. Cambia o quita algún filtro para ver más." : `Aún no hay eventos próximos en ${ciudad.nombre}. Si sabes de uno, publícalo.`}
      />
    );
  }
  // «Para visitar» va tras el grupo de su día; si ese día no tiene renglones, antes del primer día que sigue.
  const grupos = agruparPorDia(lista.slice(0, mostrados), ahora, filtros.cuando?.desde);
  const despues = visitar ? grupos.findLastIndex((g) => g.clave <= visitar.dia) : -1;
  return (
    <>
      {despues === -1 && seccionParaVisitar()}
      {grupos.flatMap((g, i) => [
        <Grupo key={g.clave} titulo={g.titulo} cuenta={g.eventos.length}>
          {componerDia(g.eventos, marcos).map((p) =>
            p.tipo === "festival" ? (
              <BloqueFestival key={`${p.marco.id}:${g.clave}`} marco={p.marco} actos={p.actos} esHoy={g.clave === hoy} estado={asistencia.estado} boton={asistencia.boton} />
            ) : (
              <RenglonEvento key={claveDe(p.evento)} evento={p.evento} estado={asistencia.estado(p.evento.id)} boton={botonDe(p.evento)} />
            ),
          )}
        </Grupo>,
        ...(i === despues ? [seccionParaVisitar()] : []),
      ])}
      <CargarMas hayMas={hayMasEventos} centinelaRef={centinelaRef} onVerMas={() => onMostrados((m) => siguienteTanda(total, m).mostrados)} />
    </>
  );
}

/**
 * Nuevos (docs/rediseno/23): lo publicado desde la última visita (`desde`, `corteNuevos`: a lo más 7 días y 20 eventos), en grupos por cuándo
 * se publicó y lo último arriba, con los mismos filtros de la fila de contexto que Todos. Como el grupo dice cuándo se publicó y no cuándo
 * es, el renglón lleva el día del evento. Enseñarla cuenta como haberla visto (`marcarNuevosVisto`), salvo con filtros puestos: lo que no
 * se enseñó sigue siendo nuevo.
 *
 * Un renglón por serie (OL-385, `listarNuevos`): los actos nuevos de un festival, en el renglón del festival con «3 actividades nuevas»; las funciones de
 * lo mismo, en el de la más próxima con «6 funciones · desde vie 16 de oct · 8:00 pm» y sin «Voy» (es por función: se elige en su ficha).
 */
function AgendaNuevos({ agenda, filtros, desde, ciudad, avisos }: { agenda: Promise<Agenda>; filtros: FiltrosAgenda; desde: number; ciudad: Ciudad; avisos: AvisosLista | null }) {
  const datos = use(agenda);
  const ahora = new Date();
  const canal = useCanalDeListas();
  const asistencia = useAsistenciaEnLista(datos.asistencias, avisos, canal);
  const lista = listarNuevos(datos, filtros, desde);
  const vistoTodo = !conFiltros(filtros);
  useEffect(() => {
    if (vistoTodo) marcarNuevosVisto(ciudad.slug, datos.eventos);
  }, [vistoTodo, ciudad.slug, datos.eventos]);

  return (
    <>
      {lista.length === 0 ? (
        <div className={comun.vacio}>
          <p>{vistoTodo ? "Nada nuevo desde tu última visita." : "Nada nuevo con lo que elegiste. Cambia o quita algún filtro para ver más."}</p>
        </div>
      ) : (
        agruparPiezasPorPublicacion(lista, ahora).map((g) => (
          <Grupo key={g.clave} titulo={g.titulo} cuenta={g.eventos.length}>
            {g.eventos.map((p) => (
              <RenglonDePieza key={p.tipo === "suelto" ? p.evento.id : `${p.tipo}-${p.tipo === "serie" ? p.cabeza.id : p.marco.id}`} pieza={p} ahora={ahora} asistencia={asistencia} />
            ))}
          </Grupo>
        ))
      )}
      {asistencia.extras}
      <AvisoAbajo canal={canal} />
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

/** Un vacío con su causa. */
export function Vacio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className={comun.vacio}>
      <h2>{titulo}</h2>
      <p>{texto}</p>
    </div>
  );
}
