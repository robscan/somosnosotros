import type { Agenda } from "@/lib/cargarAgenda";

/**
 * Los momentos y las personas del prototipo de OL-548 y OL-550 (bitácora 583). La agenda es la pública de San Luis Potosí
 * (`inicio-filtros-datos.mjs`); lo de cada persona (qué sigue, si tiene cuenta) y qué está destacado es inventado.
 */
export type Momento = "jueves" | "viernes" | "sabado" | "domingo" | "tranquilo";
export type Config = {
  /** `hoy`: el Inicio de producción, sin tocar. `propuesta`: el del prototipo. */
  version: "hoy" | "propuesta";
  momento: Momento;
  /** Cómo llegó: tocando el aviso del jueves o abriendo la app. */
  entra: "aviso" | "app";
  cuenta: boolean;
  /** Los atajos blancos junto a lo puesto, solo mientras se filtra (en la propuesta). */
  atajos: boolean;
};

/** `eleccion`: el jueves a las 7 pm de esa semana, cuando se eligen los tres. */
export const MOMENTOS: Record<Momento, { agenda: "llena" | "tranquila"; ahora: string; eleccion: string; viernes: string; texto: string }> = {
  jueves: { agenda: "llena", ahora: "2026-12-10T19:30:00-06:00", eleccion: "2026-12-10T19:00:00-06:00", viernes: "2026-12-11", texto: "Jueves 10 de diciembre, 7:30 pm" },
  viernes: { agenda: "llena", ahora: "2026-12-11T17:00:00-06:00", eleccion: "2026-12-10T19:00:00-06:00", viernes: "2026-12-11", texto: "Viernes 11 de diciembre, 5:00 pm" },
  sabado: { agenda: "llena", ahora: "2026-12-12T13:00:00-06:00", eleccion: "2026-12-10T19:00:00-06:00", viernes: "2026-12-11", texto: "Sábado 12 de diciembre, 1:00 pm" },
  domingo: { agenda: "llena", ahora: "2026-12-13T10:00:00-06:00", eleccion: "2026-12-10T19:00:00-06:00", viernes: "2026-12-11", texto: "Domingo 13 de diciembre, 10:00 am" },
  tranquilo: { agenda: "tranquila", ahora: "2026-12-26T16:00:00-06:00", eleccion: "2026-12-24T19:00:00-06:00", viernes: "2026-12-25", texto: "Sábado 26 de diciembre, 4:00 pm (fin de semana con poco)" },
};

/** Lo destacado del prototipo, por la dirección pública del evento. */
const DESTACADOS = ["forever-michael-by-omar-jackson", "sueno-de-navidad-tres60-teatro-musical", "ed-barb-en-concierto-hotel-fantasia", "danza-folclorica-en-la-explanada-del-museo-del-ferrocarril-domingo-27"];

/** La persona con cuenta: sigue a un artista y un lugar. */
const SIGUE = {
  artista: { nombre: "Carlos Cuevas", eventos: ["carlos-cuevas-2026-12-12", "carlos-cuevas-el-rey-del-bolero-con-la-rondalla-de-saltillo"] },
  lugares: ["Museo Federico Silva Escultura Contemporánea", "Museo del Ferrocarril Jesús García Corona"],
};

type Eventos = Agenda["eventos"];

/** La agenda como la recibe Inicio, con lo de esa persona puesto encima. */
export function agendaDe(eventos: Eventos, cuenta: boolean, ahora: Date): Agenda {
  const desde = new Date(ahora.getTime() - 2 * 86400000).toISOString();
  const destacados = eventos.filter((e) => DESTACADOS.includes(e.slug ?? "")).map((e) => ({ id: e.id, motivo: "elegido" as const, hasta: null, van: 0, desde }));
  if (!cuenta) return { eventos, seguidos: null, eventosSeguidos: [], artistasSeguidos: null, asistencias: null, respuestas: null, destacados };
  return {
    eventos,
    seguidos: [...new Set(eventos.flatMap((e) => (e.lugar && e.lugar_id && SIGUE.lugares.includes(e.lugar.nombre) ? [e.lugar_id] : [])))],
    eventosSeguidos: eventos.filter((e) => SIGUE.artista.eventos.includes(e.slug ?? "")).map((e) => e.id),
    artistasSeguidos: ["artista-seguido"],
    asistencias: {},
    respuestas: {},
    destacados,
  };
}

/** Por qué le toca cada evento, como lo da la base (`avisos_finde_persona`): el artista antes que el lugar. */
export function motivosDe(agenda: Agenda): Record<string, string> {
  const lugares = new Set(agenda.seguidos ?? []);
  return Object.fromEntries(agenda.eventos.flatMap((e) => (agenda.eventosSeguidos.includes(e.id) ? [[e.id, `artista:${SIGUE.artista.nombre}`]] : e.lugar_id && lugares.has(e.lugar_id) ? [[e.id, "lugar"]] : [])));
}
