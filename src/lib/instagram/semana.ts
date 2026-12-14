import { diaConMes, diaLocal, horaDeReloj, localAIso, reloj24 } from "../fechas";
import { porSenal, type Senal } from "./elegir";

/**
 * La semana de Instagram (OL-479; firmada en el prototipo de OL-477, bitácora 509): la regla de cada día, cómo se llena una semana con los
 * candidatos de la base y lo que dice cada renglón. Puro (lo prueba `semana.test.ts`); lo usan la pantalla, sus acciones y la página de la bio.
 *
 *   Lunes      Artista (ficha completa)                   7:00 pm
 *   Martes     Evento del día                             9:00 am
 *   Miércoles  Lugar (ficha completa)                     7:00 pm
 *   Jueves     «Esta semana»: carrusel con los 3 del fin  9:00 am
 *   Viernes    Artista con fecha el fin                   7:00 pm
 *   Sábado     Evento del día                             9:00 am
 *   Domingo    Evento del día                             9:00 am
 *
 * Siete publicaciones, ninguna encima de otra, en la hora de la ciudad. OL-539 (2026-12-14): el domingo deja de descansar («si publica los
 * domingos»: el fin de semana es lo más fuerte); sale el evento del día y, sin eventos ese domingo, descansa y lo dice, como el martes y el
 * sábado. El tipo `descanso` sigue: es lo de un día sin nadie y lo de los domingos ya guardados antes de OL-539. Entra quien tiene la ficha completa (la base lo filtra:
 * `instagram_candidatos`); primero quien tiene fecha en los próximos 30 días, luego los de la ciudad, luego quien lleva más tiempo sin salir; nadie
 * que haya salido en los últimos 6 meses ni que haya dicho que no.
 */

export type TipoDia = "artista" | "evento" | "lugar" | "semana" | "descanso";

export type ReglaDia = { tipo: TipoDia; hora: string | null; nombre: string; fin?: boolean };

/** La regla, por día de la semana ISO (1 = lunes … 7 = domingo). */
export const REGLA: Record<number, ReglaDia> = {
  1: { tipo: "artista", hora: "19:00", nombre: "Artista" },
  2: { tipo: "evento", hora: "09:00", nombre: "Evento del día" },
  3: { tipo: "lugar", hora: "19:00", nombre: "Lugar" },
  4: { tipo: "semana", hora: "09:00", nombre: "Esta semana" },
  5: { tipo: "artista", hora: "19:00", nombre: "Artista con fecha el fin", fin: true },
  6: { tipo: "evento", hora: "09:00", nombre: "Evento del día" },
  7: { tipo: "evento", hora: "09:00", nombre: "Evento del día" },
};

/** «Esta semana» lleva los 3 eventos del fin con más señal. */
export const EVENTOS_SEMANA = 3;

const sumar = (dia: string, n: number): string => {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
};
/** 1 = lunes … 7 = domingo, de un día AAAA-MM-DD. */
export const diaIso = (dia: string): number => {
  const [a, m, d] = dia.split("-").map(Number);
  return ((new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7) + 1;
};
/** El lunes de la semana de un día. */
export const lunesDe = (dia: string): string => sumar(dia, 1 - diaIso(dia));
/** Los siete días de la semana que empieza en `lunes`. */
export const diasDe = (lunes: string): string[] => Array.from({ length: 7 }, (_, i) => sumar(lunes, i));
/** El lunes de «esta» semana o de «la que viene», en la zona de la ciudad. */
export function lunesDeLaSemana(cual: "esta" | "viene", ahora: Date, zona: string): string {
  const hoy = diaLocal(ahora, zona);
  return sumar(lunesDe(hoy), cual === "viene" ? 7 : 0);
}
/**
 * OL-487: «la que viene» se arma sola los miércoles entre las 9:00 y las 9:59 de la hora de la ciudad (el latido de redes pasa cada minuto). La
 * base mira lo mismo para despertar al latido (`instagram_semana_por_armar`, migración 20261029230000): las dos reglas van juntas.
 */
export const SE_ARMA = { dia: 3, hora: 9 } as const;
/** ¿Toca armar «la que viene» en este instante, en la hora de la ciudad? */
export function tocaArmarLaQueViene(ahora: Date, zona: string): boolean {
  return diaIso(diaLocal(ahora, zona)) === SE_ARMA.dia && Number(reloj24(ahora.toISOString(), zona).slice(0, 2)) === SE_ARMA.hora;
}
/**
 * La parte de la línea de la portada sobre «la que viene»: «la que viene, armada el mié 7» (cuándo se guardó su primer día, la armara la pestaña
 * o el latido); sin armar, «la que viene se arma el miércoles» hasta que pasa la hora del miércoles, y después «la que viene no se armó» (toca
 * abrirla para armarla).
 */
export function lineaDeLaQueViene(armadaEn: string | null, ahora: Date, zona: string): string {
  if (armadaEn) return `la que viene, armada el ${diaConMes(armadaEn, ahora, zona).replace(/ de .*$/, "")}`;
  const n = diaIso(diaLocal(ahora, zona));
  const hora = Number(reloj24(ahora.toISOString(), zona).slice(0, 2));
  return n < SE_ARMA.dia || (n === SE_ARMA.dia && hora <= SE_ARMA.hora) ? "la que viene se arma el miércoles" : "la que viene no se armó";
}
/** El momento en que sale un día (su fecha y la hora de la regla, en la zona de la ciudad). */
export const salePara = (fecha: string, hora: string, zona: string): string => localAIso(`${fecha}T${hora.slice(0, 5)}`, zona) ?? `${fecha}T${hora}`;

/** Un artista o un lugar que puede salir (una fila de `instagram_candidatos`). */
export type Candidato = {
  id: string;
  slug: string;
  nombre: string;
  ciudad: string;
  ciudad_slug: string | null;
  clase: string;
  detalle: string | null;
  foto: string | null;
  portada: string | null;
  descripcion: string | null;
  redes: unknown;
  direccion: string | null;
  proxima_id: string | null;
  proxima_titulo: string | null;
  proxima_inicio: string | null;
  proxima_zona: string | null;
  proxima_lugar: string | null;
  proxima_lugar_redes: unknown;
  eventos_semana: number;
  ultima_vez: string | null;
  ocupado_en: string | null;
};

/** Un evento que puede salir (una fila de `instagram_sugerencias`, lo que la base deja publicar). */
export type EventoCandidato = { id: string; slug?: string | null; titulo: string; inicio: string; zona: string; clase: string; imagen: string | null; lugar_nombre: string | null; sitio_texto: string | null; lugar_redes: unknown; van: number; interesa: number; destacado: boolean; publicado_en: string | null };

/** Un día armado, como lo guarda `instagram_semana_guardar`. */
export type CasillaNueva = { fecha: string; tipo: TipoDia; hora: string | null; artista_id?: string; lugar_id?: string; evento_id?: string; eventos?: string[]; motivo: string | null };

/** La señal de un evento; `conCartel` dice si su cartel es material (OL-488: uno que la app no puede bajar cuenta como sin cartel). */
const senal = (e: EventoCandidato, conCartel: (e: EventoCandidato) => boolean = (x) => !!x.imagen): Senal => ({ destacado: e.destacado, van: e.van, interesa: e.interesa, conCartel: conCartel(e), inicio: e.inicio });

/**
 * OL-518: lo que dice el motivo (y el renglón de la semana) cuando lo elegido no tiene cartel: sale con el cartel que dibuja la app (el diseño de
 * «Crear cartel», `armarImagen`). El founder, el 2026-11-28: «Si los eventos no tienen cartel publicamos con el nuestro.»
 */
export const CON_CARTEL_DE_LA_APP = "con el cartel de la app";

/** «hace 8 meses», «nunca»: cuándo salió por última vez en Instagram. */
export function ultimaVezTexto(iso: string | null, ahora: Date): string {
  if (!iso) return "nunca en Instagram";
  const meses = Math.max(1, Math.round((ahora.getTime() - new Date(iso).getTime()) / (30.4 * 86_400_000)));
  return `en Instagram hace ${meses === 1 ? "1 mes" : `${meses} meses`}`;
}

/** OL-515: «Salió en Instagram hoy», «… ayer», «… hace 9 días», «… hace 3 semanas», «… hace 4 meses»: la línea de una ficha que ya salió, en «Publicar en Instagram» de su ficha. */
export function lineaYaSalio(iso: string, ahora: Date): string {
  const dias = Math.max(0, Math.floor((ahora.getTime() - new Date(iso).getTime()) / 86_400_000));
  const hace = dias === 0 ? "hoy" : dias === 1 ? "ayer" : dias < 14 ? `hace ${dias} días` : dias < 61 ? `hace ${Math.round(dias / 7)} semanas` : `hace ${Math.round(dias / 30.4)} meses`;
  return `Salió en Instagram ${hace}`;
}

/** Por qué lo eligió el sistema, en una línea: «Artista con fecha ese mismo viernes en el Teatro de la Paz, de San Luis Potosí, nunca en Instagram.» */
export function motivoDe(c: Candidato, tipo: "artista" | "lugar", fecha: string, ahora: Date): string {
  const ciudad = `de ${c.ciudad}`;
  const ultima = ultimaVezTexto(c.ultima_vez, ahora);
  if (tipo === "lugar") {
    const n = c.eventos_semana;
    return `Lugar ${n ? `con ${n === 1 ? "1 evento" : `${n} eventos`} esta semana` : "sin eventos esta semana"}, ${ciudad}, ${ultima}.`;
  }
  if (c.proxima_inicio && c.proxima_zona) {
    const dia = diaLocal(new Date(c.proxima_inicio), c.proxima_zona);
    const cuando = dia === fecha ? "ese mismo día" : `el ${diaConMes(c.proxima_inicio, ahora, c.proxima_zona)}`;
    return `Artista con fecha ${cuando}${c.proxima_lugar ? ` en ${c.proxima_lugar}` : ""}, ${ciudad}, ${ultima}.`;
  }
  return `Artista sin fecha próxima, ${ciudad}, ${ultima}.`;
}

/** La línea de un candidato en «Cambiar»: «Con fecha el vie 16 · nunca en Instagram» o «Sin fecha próxima · en Instagram hace 8 meses». */
export function lineaCandidato(c: Candidato, ahora: Date): string {
  const fecha = c.proxima_inicio && c.proxima_zona ? `Con fecha el ${diaConMes(c.proxima_inicio, ahora, c.proxima_zona)}` : c.eventos_semana ? `${c.eventos_semana === 1 ? "1 evento" : `${c.eventos_semana} eventos`} esta semana` : "Sin fecha próxima";
  return `${fecha} · ${ultimaVezTexto(c.ultima_vez, ahora)}`;
}

/** ¿Su próxima fecha cae del viernes al domingo de esa semana? (el artista del viernes). */
const conFechaElFin = (c: Candidato, lunes: string) => !!c.proxima_inicio && !!c.proxima_zona && (() => {
  const dia = diaLocal(new Date(c.proxima_inicio!), c.proxima_zona!);
  return dia >= sumar(lunes, 4) && dia <= sumar(lunes, 6);
})();

/**
 * El evento del día: el de ese día con más señal (destacado, «Voy», «Me interesa», con cartel), que no esté ya en Instagram ni en la semana. OL-518:
 * uno sin cartel también entra (sale con el cartel de la app); a igual señal gana el que tiene cartel.
 */
function eventoDelDia(eventos: readonly EventoCandidato[], fecha: string, usados: Set<string>, conCartel: (e: EventoCandidato) => boolean): EventoCandidato | null {
  return eventos.filter((e) => !usados.has(e.id) && !e.publicado_en && e.clase !== "festival" && diaLocal(new Date(e.inicio), e.zona) === fecha).sort((a, b) => porSenal(senal(a, conCartel), senal(b, conCartel)))[0] ?? null;
}

/** «El evento de ese día con más señal: destacado, 4 les interesa.» (sin lo que vale cero). */
export function motivoDeEvento(e: Pick<EventoCandidato, "destacado" | "van" | "interesa">, sinCartel = false): string {
  const partes = [e.destacado ? "destacado" : null, e.van ? `${e.van} van` : null, e.interesa ? `${e.interesa} les interesa` : null].filter(Boolean);
  const motivo = partes.length ? `El evento de ese día con más señal: ${partes.join(", ")}.` : "El evento de ese día con más señal.";
  // OL-518: sin cartel (o con uno que la app no puede bajar), lo dice en llano.
  return sinCartel ? `${motivo} No tiene cartel: sale ${CON_CARTEL_DE_LA_APP}.` : motivo;
}

/** OL-518: el motivo de «Esta semana»: «Carrusel de 4 imágenes: la portada y los carteles de los 3 eventos con más señal del fin.» (y cuántos
 *  salen con el cartel de la app). */
export function motivoDeSemana(n: number, sinCartel: number): string {
  const base = `Carrusel de ${n + 1} imágenes: la portada y ${n === 1 ? "el cartel del evento" : `los carteles de los ${n} eventos`} con más señal del fin.`;
  if (!sinCartel) return base;
  const cuantos = sinCartel === n ? (n === 1 ? "No tiene cartel: sale" : "Ninguno tiene cartel: salen") : sinCartel === 1 ? "Uno no tiene cartel: sale" : `${sinCartel} no tienen cartel: salen`;
  return `${base} ${cuantos} ${CON_CARTEL_DE_LA_APP}.`;
}

/**
 * Arma los días que faltan de una semana (los que ya están en la base no se tocan: `existentes`). Un día cuya hora ya pasó no se arma (no saldría:
 * el renglón dice que no se programó). Sin nadie para un día de artista o de lugar, o sin eventos para el del evento o «Esta semana», ese día
 * descansa y lo dice.
 */
export function armarSemana(o: {
  lunes: string;
  zona: string;
  ahora: Date;
  artistas: readonly Candidato[];
  lugares: readonly Candidato[];
  eventos: readonly EventoCandidato[];
  /** Los días que ya tienen su fila (AAAA-MM-DD) y las fichas y eventos que ya van en la semana. */
  existentes: ReadonlySet<string>;
  usados?: ReadonlySet<string>;
  /** OL-488: los días que se arman aunque su hora ya haya pasado (la sugerencia de un día sin publicación, para «Publicar ahora»). */
  forzar?: ReadonlySet<string>;
  /** OL-488: ¿el cartel del evento es material que se puede publicar (del Storage de la app)? Por omisión, que tenga cartel. OL-518: el que no
   *  lo es ya no se descarta: sale con el cartel de la app y pesa menos. */
  conCartel?: (e: EventoCandidato) => boolean;
}): CasillaNueva[] {
  const usados = new Set(o.usados ?? []);
  const libre = (c: Candidato) => !c.ocupado_en && !usados.has(c.id);
  const dias = diasDe(o.lunes);
  const porHacer = (fecha: string, hora: string | null) => !o.existentes.has(fecha) && (!hora || !!o.forzar?.has(fecha) || new Date(salePara(fecha, hora, o.zona)) > o.ahora);
  // OL-518: todos los eventos son candidatos. Uno sin cartel (o con uno que la app no puede bajar, OL-488) sale con el cartel de la app y, a
  // igual señal, pierde ante uno con cartel.
  const conCartel = o.conCartel ?? ((e: EventoCandidato) => !!e.imagen);
  const eventos = o.eventos;
  const casillas: CasillaNueva[] = [];
  const poner = (c: CasillaNueva) => casillas.push(c);
  const descanso = (fecha: string, motivo: string | null): CasillaNueva => ({ fecha, tipo: "descanso", hora: null, motivo });
  // Primero el viernes (pide fecha el fin), luego el lunes con los que quedan; los eventos del día (martes, sábado y, desde OL-539, domingo)
  // antes que «Esta semana», que lleva otros.
  const orden = [5, 1, 3, 2, 6, 7, 4];
  for (const n of orden) {
    const fecha = dias[n - 1];
    const r = REGLA[n];
    if (!porHacer(fecha, r.hora)) continue;
    if (r.tipo === "artista") {
      const libres = o.artistas.filter(libre);
      const elegido = (r.fin ? libres.find((c) => conFechaElFin(c, o.lunes)) : undefined) ?? libres[0];
      if (!elegido) poner(descanso(fecha, NADIE_ARTISTA));
      else {
        usados.add(elegido.id);
        poner({ fecha, tipo: "artista", hora: r.hora, artista_id: elegido.id, motivo: motivoDe(elegido, "artista", fecha, o.ahora) });
      }
    } else if (r.tipo === "lugar") {
      const elegido = [...o.lugares.filter(libre)].sort((a, b) => Number(b.eventos_semana > 0) - Number(a.eventos_semana > 0))[0];
      if (!elegido) poner(descanso(fecha, NADIE_LUGAR));
      else {
        usados.add(elegido.id);
        poner({ fecha, tipo: "lugar", hora: r.hora, lugar_id: elegido.id, motivo: motivoDe(elegido, "lugar", fecha, o.ahora) });
      }
    } else if (r.tipo === "semana") {
      const fin = [sumar(o.lunes, 4), sumar(o.lunes, 5), sumar(o.lunes, 6)];
      const delFin = eventos
        .filter((e) => e.clase !== "festival" && !usados.has(e.id) && fin.includes(diaLocal(new Date(e.inicio), e.zona)))
        .sort((a, b) => porSenal(senal(a, conCartel), senal(b, conCartel)))
        .slice(0, EVENTOS_SEMANA)
        .sort((a, b) => a.inicio.localeCompare(b.inicio));
      if (!delFin.length) poner(descanso(fecha, "No hay eventos el fin de semana."));
      else poner({ fecha, tipo: "semana", hora: r.hora, eventos: delFin.map((e) => e.id), motivo: motivoDeSemana(delFin.length, delFin.filter((e) => !conCartel(e)).length) });
    } else {
      const e = eventoDelDia(eventos, fecha, usados, conCartel);
      if (!e) poner(descanso(fecha, "No hay eventos ese día."));
      else {
        usados.add(e.id);
        poner({ fecha, tipo: "evento", hora: r.hora, evento_id: e.id, motivo: motivoDeEvento(e, !conCartel(e)) });
      }
    }
  }
  return casillas.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** OL-488: los motivos con que descansa un día de artista o de lugar porque nadie tiene la ficha completa (con material). */
export const NADIE_ARTISTA = "No hay artistas con la ficha completa por salir.";
export const NADIE_LUGAR = "No hay lugares con la ficha completa por salir.";

/**
 * OL-488: lo que sugiere la regla para un día que no tiene publicación (no se armó porque su hora ya había pasado, o descansaba porque nadie
 * tenía material), para «Programar» o «Publicar ahora»: la misma `armarSemana`, solo para ese día y aunque su hora haya pasado (OL-539: también
 * el domingo). Devuelve un descanso (con su motivo) si sigue sin haber nadie con material.
 */
export function sugerirDia(o: Omit<Parameters<typeof armarSemana>[0], "existentes" | "forzar"> & { fecha: string }): CasillaNueva | null {
  const dias = diasDe(o.lunes);
  if (!dias.includes(o.fecha)) return null;
  const [c] = armarSemana({ ...o, existentes: new Set(dias.filter((d) => d !== o.fecha)), forzar: new Set([o.fecha]) });
  return c ?? null;
}

/** OL-488: el renglón de un día que no sale nada porque nadie tiene material: «Nadie con material para hoy» o «… para el vie 30». */
export function nadieConMaterial(fecha: string, ahora: Date, zona: string): string {
  const n = nombreDelDia(fecha, ahora, zona);
  return `Nadie con material para ${n === "Hoy" ? "hoy" : `el ${n.toLowerCase()}`}`;
}

/** OL-488: la línea gris de un día que ya pasó sin publicación: «Mié 7 · antes de armar la semana» (o «· nadie con material», «· quitado»). */
export function lineaDelPasado(fecha: string, porQue: "sin-armar" | "nadie" | "quitado" | "sin" | "fallido", ahora: Date, zona: string): string {
  const que = { "sin-armar": "antes de armar la semana", nadie: "nadie con material", quitado: "quitado", sin: "no se programó", fallido: "no se publicó" }[porQue];
  return `${nombreDelDia(fecha, ahora, zona)} · ${que}`;
}

/** Lo que le falta a una ficha (las claves de `instagram_falta_material`). */
export type Falta = "foto" | "portada" | "foto_ajena" | "portada_ajena";

/** OL-488: «Falta la foto», «Su foto es de otra página: hay que subirla a la app» (desde OL-505 solo falta la foto del artista; las claves de la
 *  portada se siguen diciendo por si llegan de un pedido viejo). */
export function queFalta(falta: readonly string[]): string {
  const sin = (["foto", "portada"] as const).filter((x) => falta.includes(x));
  const ajenas = (["foto", "portada"] as const).filter((x) => falta.includes(`${x}_ajena`));
  const partes: string[] = [];
  if (sin.length) partes.push(`Falta ${sin.map((x) => `la ${x}`).join(" y ")}`);
  if (ajenas.length) {
    const cual = ajenas.map((x) => x).join(" y ");
    partes.push(`${partes.length ? "su" : "Su"} ${cual} ${ajenas.length > 1 ? "son" : "es"} de otra página: hay que subir${ajenas.length > 1 ? "las" : "la"} a la app`);
  }
  return partes.join("; ") || "Le falta material";
}

/** OL-488 y OL-505: el resumen del renglón «Falta material»: «3 artistas con fecha se quedaron fuera por falta de foto» (los lugares ya no se
 *  quedan fuera por material; si llegara alguno, se cuenta igual). */
export function resumenDeLaFalta(artistas: number, lugares: number): string | null {
  if (!artistas && !lugares) return null;
  const a = artistas ? `${artistas} ${artistas === 1 ? "artista" : "artistas"}` : null;
  const l = lugares ? `${lugares} ${lugares === 1 ? "lugar" : "lugares"}` : null;
  const uno = artistas + lugares === 1;
  return `${[a, l].filter(Boolean).join(" y ")} con fecha ${uno ? "se quedó" : "se quedaron"} fuera por falta de foto`;
}

/**
 * OL-505: lo demás que dice «Falta material» de una ficha (`otros` de `instagram_falta_material`): lo que también le falta para entrar («También
 * le falta la descripción y su Instagram para entrar») y la portada, que ya no es obligatoria («La portada es opcional»). Null si no hay nada.
 */
export function otrosDeLaFalta(otros: readonly string[] | null | undefined): string | null {
  const nombre: Record<string, string> = { descripcion: "la descripción", instagram: "su Instagram" };
  const obligatorios = (otros ?? []).filter((o) => o in nombre).map((o) => nombre[o]);
  const partes = [obligatorios.length ? `También le falta ${obligatorios.join(" y ")} para entrar` : null, otros?.includes("portada") ? "La portada es opcional" : null];
  return partes.filter(Boolean).join(". ") || null;
}

/**
 * OL-488 y OL-505: la razón del aviso de «Pedírselo» (el título es el nombre de la ficha): «Completa tu foto y te presentamos en Instagram». Lo
 * obligatorio es la foto; si también le falta la portada, se sugiere («La portada es opcional»). Lenguaje llano e incluyente: «te presentamos»,
 * no «serás publicado».
 */
export function razonDelPedido(falta: readonly string[]): string {
  const portada = falta.includes("portada") || falta.includes("portada_ajena");
  return `Completa tu foto y te presentamos en Instagram${portada ? ". La portada es opcional" : ""}`;
}

/** Cómo va un día, para el renglón y la hoja. */
export type EstadoDia = "publicado" | "programado" | "hoy" | "publicando" | "quitado" | "descanso" | "fallido" | "sin";

/** El estado del día: lo guardado y su trabajo en la cola (en camino si ya le toca o se está publicando). */
export function estadoDelDia(d: { estado: string; tipo: string; fecha: string; programado_para: string | null; trabajo: { estado: string; siguiente_en: string } | null }, ahora: Date, zona: string): EstadoDia {
  if (d.tipo === "descanso" || d.estado === "descanso") return "descanso";
  if (d.estado === "publicado" || d.trabajo?.estado === "publicado") return "publicado";
  if (d.estado === "quitado") return "quitado";
  if (d.estado === "fallido" || d.trabajo?.estado === "fallido") return "fallido";
  if (d.trabajo?.estado === "publicando" || (d.trabajo?.estado === "en_cola" && new Date(d.trabajo.siguiente_en).getTime() <= ahora.getTime() + 60_000)) return "publicando";
  if (!d.trabajo) return "sin";
  return d.fecha === diaLocal(ahora, zona) ? "hoy" : "programado";
}

/** «Lun 5» u «Hoy» (el día del renglón, como en el prototipo firmado: mañana también lleva su día). */
export function nombreDelDia(fecha: string, ahora: Date, zona: string): string {
  const hoy = diaLocal(ahora, zona);
  if (fecha === hoy) return "Hoy";
  const iso = localAIso(`${fecha}T12:00`, zona) ?? `${fecha}T18:00:00Z`;
  const d = diaConMes(iso, ahora, zona).replace(/ de .*$/, "");
  return d[0].toLocaleUpperCase("es-MX") + d.slice(1);
}

/** «Lun 5 · 7:00 pm · Artista»: la primera línea del renglón (sin hora en un descanso). */
export function cuandoDelDia(d: { fecha: string; hora: string | null; tipo: TipoDia }, ahora: Date, zona: string, carrusel = 0): string {
  const n = diaIso(d.fecha);
  const nombre = d.tipo === "descanso" ? "Descanso" : d.tipo === "semana" ? `Esta semana${carrusel ? ` · carrusel de ${carrusel}` : ""}` : d.tipo === REGLA[n].tipo ? REGLA[n].nombre : d.tipo === "lugar" ? "Lugar" : d.tipo === "artista" ? "Artista" : "Evento del día";
  return [nombreDelDia(d.fecha, ahora, zona), d.hora ? horaDeReloj(d.hora) : null, nombre].filter(Boolean).join(" · ");
}

/** Lo que dice el estado en el renglón. */
export function lineaDelEstado(e: EstadoDia, hora: string | null, motivoSinNada: string | null): string {
  switch (e) {
    case "publicado":
      return "Publicado";
    case "hoy":
      return `Sale hoy a las ${hora ? horaDeReloj(hora) : ""}`.trim();
    case "programado":
      return "Programado";
    case "publicando":
      return "Publicando…";
    case "quitado":
      return "Quitado: este día no se publica";
    case "fallido":
      return "No se publicó";
    case "sin":
      return "No se programó";
    default:
      return motivoSinNada ?? "La cuenta descansa";
  }
}

/** El aviso previo en el renglón: «Falta avisarle» (violeta) o «Avisado el lun 5 · sin respuesta». Solo a fichas con Instagram que no han salido. */
export function lineaDelAviso(d: { tipo: TipoDia; cuenta: string | null; aviso_en: string | null; reemplaza: string | null }, e: EstadoDia, ahora: Date, zona: string): { texto: string; falta: boolean } | null {
  if ((d.tipo !== "artista" && d.tipo !== "lugar") || !d.cuenta || !["programado", "hoy"].includes(e)) return null;
  const en = d.reemplaza ? ` · en lugar de ${d.reemplaza.replace(/\s*\(demo\)\s*$/i, "")}` : "";
  if (!d.aviso_en) return { texto: `Falta avisarle${en}`, falta: true };
  const dia = diaLocal(new Date(d.aviso_en), zona) === diaLocal(ahora, zona) ? "hoy" : `el ${diaConMes(d.aviso_en, ahora, zona).replace(/ de .*$/, "")}`;
  return { texto: `Avisado ${dia} · sin respuesta${en}`, falta: false };
}

/** El resumen de arriba: «2 publicadas · 5 programadas» o «7 programadas · 2 por avisar» (OL-539: el domingo ya no descansa por regla). */
export function resumenSemana(estados: readonly { estado: EstadoDia; fecha: string; falta: boolean }[]): string {
  const n = (e: EstadoDia[]) => estados.filter((x) => e.includes(x.estado)).length;
  const pub = n(["publicado"]);
  const prog = n(["programado", "hoy", "publicando"]);
  const avisar = estados.filter((x) => x.falta).length;
  return [
    pub ? `${pub} ${pub === 1 ? "publicada" : "publicadas"}` : null,
    prog ? `${prog} ${prog === 1 ? "programada" : "programadas"}` : null,
    avisar ? `${avisar} por avisar` : null,
  ].filter(Boolean).join(" · ") || "Nada programado";
}

/** «Del 5 al 11 de octubre» (o «Del 28 de septiembre al 4 de octubre»). */
export function rangoDeLaSemana(lunes: string): string {
  const domingo = sumar(lunes, 6);
  const fmt = (dia: string, mes: boolean) =>
    new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", day: "numeric", ...(mes ? { month: "long" } : {}) }).format(new Date(`${dia}T12:00:00Z`));
  const mismoMes = lunes.slice(0, 7) === domingo.slice(0, 7);
  return mismoMes ? `Del ${fmt(lunes, false)} al ${fmt(domingo, true)}` : `Del ${fmt(lunes, true)} al ${fmt(domingo, true)}`;
}

/** La página de la bio: el enlace a una ficha con su marca de origen (de Instagram, desde la bio, de esa semana y de esa ficha). */
export function enlaceDeLaBio(ruta: string, lunes: string, slug: string): string {
  const q = new URLSearchParams({ utm_source: "instagram", utm_medium: "bio", utm_campaign: `semana-${lunes}`, utm_content: slug });
  return `${ruta}?${q}`;
}
