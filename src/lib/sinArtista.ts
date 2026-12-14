import { nombradasEnEvento, nombreSinFicha, type Donde, type FichaNombrable, type IndiceArtistas } from "./artistasEnTexto";
import { cuandoVariosDias, formatearCuando } from "./fechas";
import { normalizarNombre } from "./lugares";
import { unir } from "./panel";

/**
 * «Eventos sin artista» de Administración (OL-530, bitácora 564): los eventos próximos y las exposiciones abiertas que no tienen ninguna ficha de
 * artista ligada, cada uno con lo que nombra su texto (`artistasEnTexto`) para ligarlo con un toque. Lo puro: quien llama lee las filas.
 */

/** Lo que se lee de cada evento (`sin-artista/consultas.ts`). */
export type EventoCandidato = {
  id: string;
  slug: string | null;
  titulo: string;
  descripcion: string | null;
  inicio: string;
  fin: string | null;
  zona: string | null;
  /** «exposicion» enseña sus días sin hora (abre a las 00:00: la hora no dice nada). */
  clase?: string | null;
  imagen: string | null;
  ciudad: string | null;
  sitio_texto: string | null;
  lugar: { nombre: string } | null;
  eventos_artistas: { artista_id: string }[] | null;
};

/** Lo que pinta la sugerencia: el nombre, la foto y dónde lo nombra el evento. */
export type Sugerida = { id: string; nombre: string; foto: string | null; donde: Donde };

export type EventoSinArtista = {
  id: string;
  titulo: string;
  imagen: string | null;
  /** Cuándo y dónde, en una línea («Sáb 13 dic · 19:00 · Teatro de la Paz»). */
  detalle: string;
  sugeridas: Sugerida[];
  /** Sin sugerencia: el nombre que se lee en el título (`nombreSinFicha`), o null. */
  sinFicha: string | null;
};

/** Cuántas sugerencias por evento, como mucho (un cartel con más nombres se liga a mano). */
const TOPE_SUGERIDAS = 4;

/** Cuándo: el de las listas (`formatearCuando`); una exposición, solo sus días («Del 3 de dic al 15 de ene de 2027»). */
function cuando(e: EventoCandidato, ahora: Date): string {
  const zona = e.zona ?? undefined;
  if (e.clase === "exposicion") {
    const varios = cuandoVariosDias(e.inicio, e.fin, ahora, zona);
    if (varios) return varios.dias;
  }
  return formatearCuando(e.inicio, e.fin, ahora, zona);
}

export function armarSinArtista<T extends FichaNombrable & { foto?: string | null }>(eventos: readonly EventoCandidato[], indice: IndiceArtistas<T>, ahora: Date = new Date()): EventoSinArtista[] {
  return eventos
    .filter((e) => !e.eventos_artistas?.length)
    .map((e) => {
      const sugeridas = nombradasEnEvento(indice, e.titulo, e.descripcion ?? "", e.ciudad, TOPE_SUGERIDAS).map((f) => ({ id: f.id, nombre: f.nombre, foto: f.foto ?? null, donde: f.donde }));
      return {
        id: e.id,
        titulo: e.titulo,
        imagen: e.imagen,
        detalle: unir([cuando(e, ahora), e.lugar?.nombre ?? e.sitio_texto]),
        sugeridas,
        sinFicha: sugeridas.length ? null : nombreSinFicha(e.titulo),
      };
    });
}

export type FiltroSinArtista = "todos" | "con_sugerencia" | "sin_sugerencia";

export function conteosSinArtista(lista: readonly EventoSinArtista[]): Record<FiltroSinArtista, number> {
  const con = lista.filter((e) => e.sugeridas.length).length;
  return { todos: lista.length, con_sugerencia: con, sin_sugerencia: lista.length - con };
}

/** El filtro y la búsqueda (por el título o por el nombre sugerido), sin acentos ni mayúsculas. */
export function filtrarSinArtista(lista: readonly EventoSinArtista[], filtro: string, q: string | null): EventoSinArtista[] {
  const buscado = q ? normalizarNombre(q) : "";
  return lista.filter(
    (e) =>
      (filtro === "con_sugerencia" ? e.sugeridas.length > 0 : filtro === "sin_sugerencia" ? e.sugeridas.length === 0 : true) &&
      (!buscado || normalizarNombre(e.titulo).includes(buscado) || e.sugeridas.some((s) => normalizarNombre(s.nombre).includes(buscado))),
  );
}
