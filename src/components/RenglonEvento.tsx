import type { ReactNode } from "react";
import type { EventoAgenda } from "@/lib/agenda";
import type { Asistencia } from "@/lib/deslizar";
import { festivalComoEvento } from "@/lib/claseEvento";
import { cuandoDeTarjeta, notaDeClase } from "@/lib/destacados";
import { costoEnLista, fotoDeEvento, hrefEvento, sitioEnLista } from "@/lib/eventos";
import { cuandoPorDia, cuandoVariosDias, diaCorto, horasDelEvento } from "@/lib/fechas";
import { textoParte } from "@/lib/ocurrencias";
import BotonRenglon, { type EstadoBotonRenglon } from "./ui/BotonRenglon";
import { Chip } from "./ui/Chip";
import { IconoCalendario, IconoPin, IconoReloj } from "./ui/Iconos";
import Renglon from "./ui/Renglon";
import renglonCss from "./ui/Renglon.module.css";
import SeCancelo from "./ui/SeCancelo";

type Props = {
  evento: EventoAgenda;
  /** En la ficha de un lugar el sitio es obvio: no se repite. */
  sinSitio?: boolean;
  /** Lo que la persona ya decidió (con sesión): "Te interesa" se ve en los datos; "voy" ya lo dice el botón. */
  estado?: Asistencia;
  /** Con botón, "Voy" o "Vas" (OL-104, bitácora 139); sin él, el renglón es un enlace simple. */
  boton?: EstadoBotonRenglon;
  /**
   * Otra acción a la derecha, hermana del enlace: el «···» de Inicio (OL-543). Sin `boton` va en su sitio (una exposición no lleva «Voy»); con él,
   * a su izquierda (un taller en los días: «···» y «Voy», que no se mueve del borde, como en los demás renglones del día).
   */
  accion?: ReactNode;
  /**
   * Muestra el día además de la hora ("jue 8 de oct · 7:00 pm"). Solo lo pide la pestaña Nuevos, donde el encabezado dice
   * cuándo se publicó y no cuándo es el evento. En las listas por día (la agenda y las fichas de lugar y de artista) el
   * día ya lo dice su encabezado, así que ahí se queda como estaba.
   */
  conDia?: boolean;
  /** La línea de cuándo de algo que no es un evento de un día (OL-321: «Hasta el dom 30 de nov», «3 sesiones · …», el programa de un festival);
   *  sin ella, la de siempre, que ya sabe la de una exposición y la del marco de un festival (OL-322, `cuandoDeTarjeta`). La usan «Publicado» y,
   *  en «Para visitar hoy», «Abre 10:00 am–6:00 pm» o «Horario por confirmar» (con `horas`: lleva el reloj, no el calendario). */
  cuando?: string;
  /** El cuándo son las horas de un día («Abre 10:00 am–6:00 pm»): con el icono del reloj. */
  horas?: boolean;
  /** Lo que va tras el cuándo, antes del precio: «hasta el 30 de nov» en «Para visitar hoy», «Abre hoy …» en la lista de exposiciones; sin ella,
   *  lo que añade su clase («Horario por confirmar», el programa de un festival: `notaDeClase`). */
  nota?: string | null;
  /** Por qué está aquí («Sigues este lugar», OL-547): un chip en su propia línea, encima del cuándo; `null` si no hay porqué que decir. Quien lo pasa
   *  («Tu fin de semana») junta día y horas en el cuándo, así que la línea lo lleva entero, como con «···». */
  porque?: string | null;
  /** Ya pasó y se marcó «se canceló» (OL-391; el «Ya pasó» de un festival): la etiqueta delante de la hora, el título tachado y sin `nota`. */
  cancelado?: boolean;
};

/**
 * Lo que dice el cuándo de un evento entero de varios días: sus días y su horario de cada día; con horario por día, sus días y «horarios por
 * día». Lo que se reparte en sus días (la agenda por día) llega ya como un día con su hora y no entra aquí: es null.
 */
function cuandoDeVarios(e: Pick<EventoAgenda, "inicio" | "fin" | "zona" | "sesiones">): string | null {
  if (e.fin && e.sesiones?.length) return cuandoPorDia(e.inicio, e.fin, e.zona);
  const v = cuandoVariosDias(e.inicio, e.fin, new Date(), e.zona);
  return v ? `${v.dias} · ${v.horas}` : null;
}

/**
 * La hora de un renglón: la de inicio y, si termina el mismo día, la de fin («5:30–7:20 pm»; OL-409, «S»: cada función y cada sesión con su hora
 * en su día); una noche que acaba de madrugada, también con su fin («8:00 pm–2:00 am», OL-418: una noche es un día). Sin fin, solo la de inicio
 * (`horasDelEvento`).
 */
const horaDelRenglon = (e: Pick<EventoAgenda, "inicio" | "fin" | "zona">): string => horasDelEvento(e.inicio, e.fin, e.zona);

/**
 * Renglón de evento: foto a la izquierda (la del evento, la del próximo acto de un festival sin imagen o la del lugar: `fotoDeEvento`), el
 * título y dos líneas de datos, cada una cortada con puntos suspensivos (H-09, doc 50: antes crecía hasta 190 px con la dirección postal y cada dato en su renglón). La
 * primera es cuándo —«7:00 pm», con el día si hace falta; en un evento de varios días, «Del 10 al 12 de oct · 8:00–9:00 pm»— y, tras un punto, lo que no es gratis y cuántos van (sin «Gratis» en
 * todos); la segunda, el nombre del sitio, sin su dirección postal (esa vive en la ficha).
 *
 * El renglón de un día de un evento con varios (OL-320, `lib/ocurrencias`) dice la hora de ese día y, tras ella, cuál es: «8:00 pm · Día 2 de 3». El
 * evento entero con horario por día (la pestaña Nuevos, donde sale una sola vez) dice sus días y «horarios por día», como su ficha.
 */
export default function RenglonEvento({ evento: e, sinSitio = false, estado = null, boton, accion, conDia = false, cuando: dado, horas = false, nota = null, porque, cancelado = false }: Props) {
  // Una exposición dice hasta cuándo se visita y el marco de un festival sus días y su programa, nunca «Del … al … · 00:00» (OL-322).
  // Un festival sin programa (OL-413) es un renglón con su hora, como cualquier evento.
  const cuando = dado ?? (e.clase === "exposicion" || (e.clase === "festival" && !festivalComoEvento(e)) ? cuandoDeTarjeta(e) : undefined);
  // Un evento de varios días dice sus días y su horario de cada día; la lista lo ubica en el día en que empieza.
  const varios = cuandoDeVarios(e);
  const dosAcciones = Boolean(boton && accion);
  const ademas = [cancelado ? null : (nota ?? notaDeClase(e)), textoParte(e), costoEnLista(e.precio), e.van !== null && e.van > 0 ? `${e.van} ${e.van === 1 ? "va" : "van"}` : null].filter(Boolean).join(" · ");
  return (
    <Renglon
      href={hrefEvento(e)}
      foto={fotoDeEvento(e)}
      titulo={e.titulo}
      accion={
        boton && accion ? (
          <>
            {accion}
            <BotonRenglon {...boton} />
          </>
        ) : boton ? (
          <BotonRenglon {...boton} />
        ) : (
          accion
        )
      }
    >
      {porque && (
        <span>
          <Chip variante="estado">{porque}</Chip>
        </span>
      )}
      {/* Con «···» (una exposición o un taller en Inicio, OL-543) el cuándo puede ser una nota larga («Últimos días · hasta el sáb 10 de oct») y el botón le quita
          sitio: en un iPhone se recortaba la fecha. Ahí el cuándo va entero (parte renglón solo si él no cabe; lo demás cede como siempre). Con
          algo delante del cuándo («Te interesa», «Se canceló») la línea es texto corrido, que tampoco pierde nada (como OL-528). */}
      <span className={accion || porque !== undefined ? (estado === "me_interesa" || cancelado ? renglonCss.corrido : renglonCss.cuandoEntero) : undefined}>
        {estado === "me_interesa" && <Chip variante="estado">Te interesa</Chip>}
        {!horas && (conDia || varios || cuando) ? <IconoCalendario width={15} height={15} /> : <IconoReloj width={15} height={15} />}
        {cancelado && <SeCancelo />}
        <b>
          {cancelado && "· "}
          {cuando ?? varios ?? `${conDia ? `${diaCorto(e.inicio, new Date(), e.zona)} · ` : ""}${horaDelRenglon(e)}`}
        </b>
        {ademas && !dosAcciones && <span>· {ademas}</span>}
      </span>
      {/* Con dos acciones (un taller: «···» y «Voy») a la línea del cuándo le quedan unos 160 px a 390 y «Sesión 1 de 3» se cortaba en «Sesión 1 de
          …»: lo demás baja a su propia línea, alineado con la hora. */}
      {dosAcciones && ademas && (
        <span className={renglonCss.bajoElCuando}>
          <span>{ademas}</span>
        </span>
      )}
      {!sinSitio && (
        <span>
          <IconoPin width={15} height={15} />
          <span>{sitioEnLista(e)}</span>
        </span>
      )}
    </Renglon>
  );
}
