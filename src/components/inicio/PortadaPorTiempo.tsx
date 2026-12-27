"use client";

import type { ReactNode } from "react";
import { listarAgenda, SIN_FILTROS, type EventoAgenda } from "@/lib/agenda";
import { marcosDe, type PiezaDelDia } from "@/lib/agendaPorClase";
import { enlaceAltaEvento } from "@/lib/armazon";
import type { Agenda } from "@/lib/cargarAgenda";
import type { Ciudad } from "@/lib/ciudad";
import { festivalComoEvento, soloInteres } from "@/lib/claseEvento";
import { nombreDeFestival } from "@/lib/destacados";
import { claveDe } from "@/lib/ocurrencias";
import {
  cuandoDeExposicion,
  destacadosVigentes,
  diaAbierto,
  diasDeLaPortada,
  diasSinLoContestado,
  MINIMO_EXPOSICIONES_A_LA_VISTA,
  exposicionesDeLaPortada,
  MINIMO_HOY_CARRIL,
  partirDia,
  piezasDelDia,
  recienAnunciado,
  resumenDeFestival,
  resumenDelDia,
  tarjetasRecien,
  textoExposiciones,
  ventanaDeDias,
} from "@/lib/portadaInicio";
import { puedeDecirYaFui } from "@/lib/respuestasEvento";
import { tarjetaDeInicio } from "@/lib/tarjetaInicio";
import BloqueFestival from "../BloqueFestival";
import Destacados from "../Destacados";
import RenglonEvento from "../RenglonEvento";
import Boton from "../ui/Boton";
import CargarMas from "../ui/CargarMas";
import Grupo from "../ui/Grupo";
import { IconoMas } from "../ui/Iconos";
import Plegado from "../ui/Plegado";
import type { useAsistenciaEnLista } from "../useAsistenciaEnLista";
import type { useRespuestasEvento } from "../useRespuestasEvento";
import type { AvisosLista } from "../useSeguirEnLista";
import comun from "../Lista.module.css";
import BannerCompartir from "./BannerCompartir";
import CarrilNuevos from "./CarrilNuevos";
import { MenuExposicion, PieRespuestas } from "./RespuestasExposicion";

/**
 * Lo que la persona abrió en la portada, para la memoria de pantalla: los días plegados que abrió (`dias`), «Siguen abiertas» (`siguen`), los
 * festivales abiertos (`festivales`, «id del marco:día»), los días abiertos donde tocó «Ver N más» (`verMas`) y cuántas veces tocó «Ver más días».
 */
export type EstadoPortada = { dias: string[]; siguen: boolean; festivales: string[]; verMas: string[]; semanas: number };
export const PORTADA_INICIAL: EstadoPortada = { dias: [], siguen: false, festivales: [], verMas: [], semanas: 0 };

const textos = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
/** Lo que guardó la memoria de pantalla, sin fiarse de su forma. */
export function portadaRecordada(r: Partial<EstadoPortada>): EstadoPortada {
  return { dias: textos(r.dias), siguen: r.siguen === true, festivales: textos(r.festivales), verMas: textos(r.verMas), semanas: typeof r.semanas === "number" && r.semanas >= 0 ? Math.floor(r.semanas) : 0 };
}
const con = (lista: string[], clave: string, si: boolean) => (si ? [...new Set([...lista, clave])] : lista.filter((x) => x !== clave));

type Props = {
  datos: Agenda;
  /** Lo que ya enseña encima «Tu fin de semana» (`clavesDelBloque`, OL-548): aquí no se repite. */
  arriba: ReadonlySet<string>;
  ciudad: Ciudad;
  hoy: string;
  zona: string;
  avisos: AvisosLista | null;
  /** «Voy» y lo contestado, los de toda la pantalla: el bloque de arriba usa los mismos. */
  asistencia: ReturnType<typeof useAsistenciaEnLista>;
  contestado: ReturnType<typeof useRespuestasEvento>;
  estado: EstadoPortada;
  onEstado: (estado: EstadoPortada) => void;
};

/**
 * La portada de Inicio por tiempo (OL-521; prototipo firmado «Inicio que responde», persona «1 · Primera visita» sin la misión de arriba), en este
 * orden y con piezas que ya existen:
 * 1. **Hoy**: lo de hoy que no ha terminado, agrupado como en Agenda. Con 2 piezas o más, un carril de tarjetas grandes con su sello, cada una un
 *    solo enlace a su ficha, sin botón encima del cartel (founder, 2026-12-07, OL-525: «no se entiende y tapa el espacio del cartel»; «Voy» queda en
 *    la ficha); con 1, el grupo «Hoy · 1» con su renglón y su «Voy», como en Agenda.
 * 2. Solo en una ciudad sin eventos, el llamado a publicar (OL-454).
 * 3. **Exposiciones · N** (founder, 2026-12-07: el bloque se titula por lo que contiene): a la vista, las de sus últimos días, las nuevas, las marcadas
 *    y las destacadas; el resto en «Siguen abiertas» (`ui/Plegado` vigente). A la vista hay siempre al menos tres: si cumplen menos, suben las que
 *    cierran antes (OL-542; founder, 2026-12-22: «no es util de cara al usuario poner un elemento plegado»; «Mínimo fijo de tres»). Cada renglón,
 *    a la vista o plegado, lleva «···» (OL-543; prototipo firmado, regla 4): «Ya fui» y «No me interesa». Lo contestado sale del bloque antes de
 *    contar el mínimo (sube otra), baja la cuenta y avisa con «Deshacer»; el pie dice «Ya fuiste a 1 · quitaste 2 · Ver» (`RespuestasExposicion`).
 * 4. **Recién anunciado**: lo nuevo que pasa después de la semana que se ve (`CarrilNuevos`, con 2 o más).
 * 5. El día siguiente con eventos abierto (y de jueves a domingo, el fin de semana), con «Ver N más» si trae más de 5 piezas; el resto de la semana,
 *    un `Plegado` por día con «9 eventos · 4:00–8:00 pm»; «Ver más días» suma siete más, plegados.
 * 6. Al final, bajo «Ver más días», el banner para compartir la app (OL-542; founder, 2026-12-22: «Hay que bajar ese banner hasta abajo, se ve como
 *    spam»). Iba tras Hoy (OL-387): en un día sin eventos era lo primero de la pantalla, antes de cualquier cosa útil.
 * Lo destacado vigente va primero dentro de su día (`destacadosVigentes`: elegido hace 7 días o menos).
 *
 * De jueves a domingo va debajo de «Tu fin de semana» (`TuFinDeSemana`) y no repite lo que ese bloque ya enseña (`arriba`).
 */
export default function PortadaPorTiempo({ datos, arriba, ciudad, hoy, zona, avisos, asistencia, contestado, estado, onEstado }: Props) {
  const ahora = new Date();
  const marcos = marcosDe(datos.eventos);
  const destacados = destacadosVigentes(datos.destacados, ahora);
  const festival = nombreDeFestival(datos.eventos);
  // Lo que la persona contestó (OL-543) sale de «Exposiciones», de «Recién anunciado» y, un taller, de «Hoy» y de los días con todas las sesiones que
  // le faltan.
  const sinContestar = diasSinLoContestado(listarAgenda(datos, SIN_FILTROS, undefined, ahora).filter((e) => !arriba.has(claveDe(e))), contestado.respuestas);
  const dias = diasDeLaPortada(sinContestar.lista, hoy, ahora);
  const ventana = ventanaDeDias(dias.siguientes.map((g) => g.clave), hoy, estado.semanas);
  const abajo = datos.eventos.filter((e) => !arriba.has(e.id));
  const expos = exposicionesDeLaPortada(abajo, ahora, (id) => asistencia.estado(id) !== null, destacados, MINIMO_EXPOSICIONES_A_LA_VISTA, contestado.respuestas);
  const recien = tarjetasRecien(recienAnunciado(abajo, ventana.primerBloque, ahora).filter((e) => !contestado.respuestas[e.id]), datos.eventos, ahora);
  /**
   * El «···» de una exposición o de un taller: al contestar, si le interesaba, deja de estar entre lo pendiente (y «Deshacer» se lo repone).
   * `yaFui`: si «Ya fui» tiene sentido (`puedeDecirYaFui`: una exposición que ya abrió, un taller que ya empezó); si no, la hoja ofrece solo «No me
   * interesa» (el bloque también trae las exposiciones que abren esta semana).
   */
  const masDe = (e: Pick<EventoAgenda, "id" | "titulo">, yaFui: boolean) => <MenuExposicion titulo={e.titulo} yaFui={yaFui} onResponder={(valor) => contestado.responder(e, valor, asistencia.estado(e.id) === "me_interesa")} />;
  const botonDe = (e: EventoAgenda) => (soloInteres(e.clase, festivalComoEvento(e)) ? undefined : asistencia.boton(e));
  /** El «···» de un taller en un día. El renglón es una sesión, con su propia hora: si el taller ya empezó lo dice el evento entero. */
  function masDeTaller(sesion: Pick<EventoAgenda, "id" | "titulo" | "clase">): ReactNode {
    if (sesion.clase !== "taller") return undefined;
    const taller = datos.eventos.find((x) => x.id === sesion.id);
    return masDe(sesion, taller !== undefined && puedeDecirYaFui(taller, ahora));
  }
  // El pie cuenta todo lo contestado que seguiría saliendo: exposiciones y talleres, cada uno una vez.
  const contestadas = [...expos.contestadas, ...sinContestar.contestadas.filter((c) => !expos.contestadas.some((x) => x.evento.id === c.evento.id))];

  /** Un renglón de un día: el evento con su «Voy» (y, un taller, con su «···»), o el festival con sus actos de ese día, que se abre ahí mismo. */
  function pieza(p: PiezaDelDia<EventoAgenda>, dia: string): ReactNode {
    if (p.tipo === "renglon") return <RenglonEvento key={claveDe(p.evento)} evento={p.evento} estado={asistencia.estado(p.evento.id)} boton={botonDe(p.evento)} accion={masDeTaller(p.evento)} />;
    const clave = `${p.marco.id}:${dia}`;
    return <BloqueFestival key={clave} marco={p.marco} actos={p.actos} esHoy={dia === hoy} estado={asistencia.estado} boton={asistencia.boton} plegado={{ abierto: estado.festivales.includes(clave), onCambiar: (si) => onEstado({ ...estado, festivales: con(estado.festivales, clave, si) }), resumen: resumenDeFestival(p.actos) }} />;
  }

  function bloqueHoy(): ReactNode {
    if (!dias.hoy) return null;
    const piezas = piezasDelDia(dias.hoy.eventos, marcos, destacados);
    if (piezas.length < MINIMO_HOY_CARRIL) {
      const n = dias.hoy.eventos.length;
      return (
        <Grupo titulo="Hoy" aparte={arriba.size > 0} cuenta={n} detalle={n === 1 ? "1" : undefined}>
          {piezas.map((p) => pieza(p, hoy))}
        </Grupo>
      );
    }
    // Una tarjeta por pieza: el evento (en su ocurrencia de hoy) o el festival con varios actos hoy. Sin botón encima del cartel (OL-525): la
    // tarjeta es un solo enlace a la ficha, donde está «Voy».
    const tarjetas = piezas.map((p) => {
      const e = p.tipo === "renglon" ? p.evento : p.marco;
      return { ...tarjetaDeInicio(e, ahora, festival(e)), clave: p.tipo === "renglon" ? claveDe(e) : `festival-${e.id}` };
    });
    return <Destacados tarjetas={tarjetas} forma="grande" encabezado="Hoy" memoria="inicio-hoy" estadoDe={asistencia.estado} enSuOrden />;
  }

  function bloqueExposiciones(): ReactNode {
    // Sin exposiciones, el pie va solo en el mismo sitio (lo contestado fue un taller).
    if (expos.total === 0 && expos.contestadas.length === 0) return <PieRespuestas contestadas={contestadas} onQuitar={contestado.quitar} />;
    return (
      <>
        <Grupo titulo="Exposiciones" aparte cuenta={expos.total} detalle={expos.total === 1 ? "1" : undefined}>
          {expos.aLaVista.map(({ evento: e, motivo }) => (
            <RenglonEvento key={e.id} evento={e} cuando={cuandoDeExposicion(e, motivo, ahora) ?? undefined} estado={asistencia.estado(e.id)} accion={masDe(e, puedeDecirYaFui(e, ahora))} />
          ))}
        </Grupo>
        {expos.plegadas.length > 0 && (
          <Plegado titulo="Siguen abiertas" cuenta={textoExposiciones(expos.plegadas.length)} vigente abierto={estado.siguen} onCambiar={(si) => onEstado({ ...estado, siguen: si })}>
            <ul>
              {expos.plegadas.map((e) => (
                <RenglonEvento key={e.id} evento={e} estado={asistencia.estado(e.id)} accion={masDe(e, puedeDecirYaFui(e, ahora))} />
              ))}
            </ul>
          </Plegado>
        )}
        <PieRespuestas contestadas={contestadas} onQuitar={contestado.quitar} />
      </>
    );
  }

  function bloqueDias(): ReactNode {
    const primero = ventana.dias[0];
    return ventana.dias.map((clave) => {
      const g = dias.siguientes.find((x) => x.clave === clave)!;
      const piezas = piezasDelDia(g.eventos, marcos, destacados);
      if (clave <= ventana.primerBloque && diaAbierto(clave, hoy, primero)) {
        const { vista, resto } = estado.verMas.includes(clave) ? { vista: piezas, resto: [] } : partirDia(piezas);
        const n = g.eventos.length;
        return [
          <Grupo key={clave} titulo={g.titulo} aparte={clave === primero} cuenta={n} detalle={n === 1 ? "1" : undefined}>
            {vista.map((p) => pieza(p, clave))}
          </Grupo>,
          resto.length > 0 && <CargarMas key={`${clave}-mas`} hayMas esqueleto={false} texto={`Ver ${resto.length} más`} onVerMas={() => onEstado({ ...estado, verMas: con(estado.verMas, clave, true) })} />,
        ];
      }
      const vas = g.eventos.filter((e) => asistencia.estado(e.id) === "voy").length;
      return (
        <Plegado key={clave} titulo={g.titulo} cuenta={resumenDelDia(g.eventos, vas)} vigente abierto={estado.dias.includes(clave)} onCambiar={(si) => onEstado({ ...estado, dias: con(estado.dias, clave, si) })}>
          <ul>{piezas.map((p) => pieza(p, clave))}</ul>
        </Plegado>
      );
    });
  }

  const sinEventos = datos.eventos.length === 0;
  return (
    <>
      {bloqueHoy()}
      {sinEventos && <PublicarAqui ciudad={ciudad} />}
      {bloqueExposiciones()}
      <CarrilNuevos ciudad={ciudad.slug} tarjetas={recien.tarjetas} festivales={recien.festivales} titulo="Recién anunciado" tamano="mediana" memoria="inicio-recien" asistencias={datos.asistencias} avisos={avisos} />
      {bloqueDias()}
      <CargarMas hayMas={ventana.hayMas} esqueleto={false} texto="Ver más días" onVerMas={() => onEstado({ ...estado, semanas: estado.semanas + 1 })} />
      {!sinEventos && <BannerCompartir zona={zona} />}
    </>
  );
}

/**
 * El llamado de una ciudad sin eventos (OL-454, prototipo firmado `inicio-vacio.html`, «solo botón»): el aviso de vacío de las listas (su título,
 * al tamaño del de los carriles, y su texto) y un solo `Boton` primario, «+ Publicar un evento», al alta de evento con la ciudad puesta. Su
 * nombre accesible es el texto (el «+» va oculto al lector, como todo `Icono…`); sin sesión, el alta pasa por Entrar y vuelve.
 */
function PublicarAqui({ ciudad }: { ciudad: Ciudad }) {
  return (
    <div className={`${comun.vacio} ${comun.vacioInicio}`}>
      <h2>¿Sabes de algo que pase en {ciudad.nombre}?</h2>
      <p>Aún no hay eventos próximos aquí. Publica el primero.</p>
      <Boton href={enlaceAltaEvento({ ciudad: ciudad.slug })} prefetch={false}>
        <IconoMas width={20} height={20} />
        Publicar un evento
      </Boton>
    </div>
  );
}
