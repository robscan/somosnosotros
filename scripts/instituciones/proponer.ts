/**
 * OL-462 · Cargar a mano propuestas desde un JSON (lugares, artistas, eventos; un festival con sus actos) como una corrida más de la bandeja.
 * El founder mandó los carteles del festival «Cultura Mística» y pidió: «revisa este festival de varios días con sus eventos y créalo en la
 * plataforma». En vez de publicarlo a mano, se carga como lo que deja una rutina: una corrida `agendas` de la ciudad, ya terminada y sin gasto,
 * con sus propuestas en la bandeja, con la MISMA forma de `datos` que deja la rutina (`src/lib/rutinas/agendas.ts` → `proponer`,
 * `src/lib/rutinas/formaEvento.ts`, `src/lib/propuestas.ts`), así `aceptar-corrida` (OL-453) o la bandeja las aceptan sin cambiar nada:
 *   · lugar   { nombre, tipo, detalle?, direccion?, lat?, lng?, ciudad, redes, url?, leida }
 *   · artista { nombre, disciplina, detalle?, tipo, ciudad, redes, url?, leida, municipio?, obra? }
 *   · evento  { titulo, inicio, fin?, lugar, direccion?, precio?, descripcion?, clase, ciudad, url?, imagen?, leida, artistas? }
 *     - un festival con actos es un marco: `clase: festival`, `actos` (cuántos), `termina` (el fin de su último acto, `finEnPrograma`) y
 *       `programa` (su título);
 *     - un acto de un festival del mismo JSON: `marco_propuesto` (el id de la propuesta del festival), `programa` y `espera`, como los deja la
 *       rutina; de un festival ya registrado en la ciudad: `marco` { id, titulo };
 *     - `artistas` [{ nombre, id? | propuesta? }]: la ficha que ya existe (`id`) o la propuesta de este JSON que la crea; al publicarse el
 *       evento se ligan (`publicarEvento.ts`, OL-462);
 *     - `imagen`: una imagen local del JSON («./cartel.jpg») se prepara como un cartel del teléfono (`prepararCartel`), se sube como JPEG
 *       público al bucket `fotos` (`lugares/<autor>/propuesta-<uuid>.jpg`) y queda su URL: al aceptar el evento, `ponerCartel` la pone de cartel.
 *   Cuándo (OL-522: lo que se aprueba es lo que se publica; antes el fin de varios días se perdía y todo salía de un día):
 *     - un día: `fecha` y `hora`; `hora_fin` (si es menor o igual que la de inicio, del día siguiente: una fiesta hasta la 1:00);
 *     - días seguidos con el mismo horario («del 4 al 6, de 19:00 a 21:00»): además `fecha_fin` (el último día) y, si la hay, `hora_fin` (la de
 *       cada día). Sin `hora_fin`, dura hasta el final de su último día (como el alta «sin hora de fin» en varios días). Se publica como «todos
 *       los días»: si no es diario, van `sesiones`;
 *     - funciones en días sueltos (una temporada de jueves a domingo, un taller): `sesiones` [{ fecha, hora, hora_fin? }], una por día y en hora
 *       de la ciudad; quedan en `datos.sesiones` [{ inicio, fin? }] y el evento empieza con la primera. Con ellas `fecha` y `hora` pueden faltar
 *       (si están, son las de la primera) y `fecha_fin` no va. Hasta 31 con horarios distintos o días sueltos (lo que guarda la app): más, la
 *       comprobación lo dice y no se escribe nada;
 *     - una exposición con su periodo: `clase: exposicion` y `fecha_fin` (el día de cierre) → `datos.termina`. Con `hora`, esa hora es su
 *       inauguración (un evento ligado a la exposición; `hora_fin`, la de la inauguración); sin `hora`, es una exposición abierta (`datos.visita`)
 *       del primer al último día.
 *   `precio`: como lo dice la agenda; un rango («$300 a $700») o una cooperación con cifras se guardan enteros (`costoDeAgenda`, OL-522).
 *   Artistas (OL-533; founder, 12 de diciembre de 2026: «Siempre se revisan artistas y se crean sus fichas»): ninguna carga se da por terminada
 *   sin el paso de artistas. Cada evento trae `artistas` (fichas que ya existen, por su nombre o `{ "id": … }`, o artistas propuestos en este
 *   archivo) o `sin_artista` con su motivo corto («película», «taller sin tallerista nombrado», «colectiva sin nombres»); un festival con sus
 *   actos en el archivo no lo necesita (van en cada acto). Antes de exigirlo, el cargador liga solo (sin API, `src/lib/artistasDeEvento.ts`)
 *   las fichas que nombran el título o la descripción (detector de OL-530) y las que el cruce de nombres de OL-440 reconoce en lo escrito
 *   («Orquesta Sinfónica de San Luis» = «… de San Luis Potosí»). Un nombre escrito sin ficha ni propuesta es un error (antes se perdía sin
 *   avisar). Un artista propuesto puede traer `eventos` [ids de eventos ya publicados]: al aceptarlo, la ficha nace ligada a ellos (OL-440).
 *   El informe cuenta eventos con artista, fichas ligadas, propuestas nuevas y eventos sin artista con su motivo.
 *
 * La forma del archivo (`<carpeta>/propuestas.json`): ver `ArchivoPropuestas`. Las horas son de la ciudad; una `hora_fin` menor o igual que la
 * de inicio es del día siguiente (una fiesta hasta la 1:00).
 *
 * Con --simular: lee la base solo para leer, comprueba cada propuesta como la comprobaría la bandeja (`validarLugar`, `validarArtista`,
 * `prepararEvento`; un acto, como evento suelto, porque su festival aún no existe) y cada imagen (sin subirla), e imprime lo que crearía: de
 * cada evento, su cuándo y su costo como se publicarán (no como vienen en el archivo) y, en «Avisos», en qué difiere lo publicado de lo
 * escrito (un costo que se recorta, días seguidos que se publican como diarios, un evento sin precio que sale «Gratis»; OL-522). Sin
 * --simular hace lo mismo y, si nada falla, sube las imágenes y escribe la corrida con sus propuestas. Si algo falla, no escribe nada. Si la
 * ciudad ya tiene propuestas con esa fuente, no vuelve a cargarlas (correrlo dos veces no repite nada).
 *
 * Con --simular --llave-publica (o simulando sin la llave de servicio en el entorno) lee como un visitante, con la llave pública: lo publicado;
 * no comprueba que --autor sea admin ni si la fuente ya se cargó (OL-533: así se ensaya un archivo sin la llave de servicio).
 *
 * Uso: node scripts/instituciones/correr.mjs proponer <carpeta> --autor <id del admin> [--simular [--llave-publica]] [--salida <carpeta>]
 * Después: node scripts/instituciones/correr.mjs aceptar-corrida <corrida_id> --autor <id del admin> [--simular]
 */
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DISCIPLINAS, TIPOS_ARTISTA, validarArtista } from "../../src/lib/artistas";
import { cruzarEscrito, fichasParaLigar, ligadasPorTexto, type FichaParaLigar } from "../../src/lib/artistasDeEvento";
import { COMO_CRUCE } from "../../src/lib/cruceArtistas";
import { precioDeAgenda } from "../../src/lib/cargaEventos";
import { FIN_DEL_DIA } from "../../src/lib/calendario";
import { finEnPrograma } from "../../src/lib/claseEvento";
import { leerParametrosCiudad } from "../../src/lib/ciudadParametros";
import { esClase, type Clase } from "../../src/lib/eventos";
import { isoALocal, localAIso, zonaSegura } from "../../src/lib/fechas";
import { LIMITES_ARTISTA, LIMITES_EVENTO, LIMITES_LUGAR } from "../../src/lib/limites";
import { normalizarNombre, validarLugar } from "../../src/lib/lugares";
import { entradaDeArtista, entradaDeLugar, urlSegura } from "../../src/lib/propuestas";
import { almacenDeSupabase, prepararCartel } from "../../src/lib/rutinas/aceptarCartel";
import { claseDeActo, mismoPrograma, sumarDias } from "../../src/lib/rutinas/formaEvento";
import { direccionPublica } from "../../src/lib/rutinas/imagenWeb";
import { radioDeCiudadKm } from "../../src/lib/rutinas/filtros";
import { artistasPreparados, lugaresDeCiudad, prepararEvento, type CiudadDeEvento, type LugarDeCiudad } from "../../src/lib/rutinas/publicarEvento";
import { soloLectura } from "./cartelera-cdmx";
import { guardarInforme, requerida } from "./entorno";

const USO = "node scripts/instituciones/correr.mjs proponer <carpeta> --autor <id del admin> [--simular [--llave-publica]] [--salida <carpeta>]";
export const ARCHIVO = "propuestas.json";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{1,2}:\d{2}$/;
/** OL-533: el motivo de un festival con actos sin artistas propios (van en cada acto). */
export const MOTIVO_FESTIVAL = "festival: sus artistas van en cada acto";

// ---------- la forma del archivo ----------
export type LugarJson = { nombre: string; tipo?: string; detalle?: string; direccion?: string; lat?: number; lng?: number; redes?: string[]; url?: string };
export type ArtistaJson = {
  nombre: string;
  disciplina?: string;
  detalle?: string;
  tipo?: string;
  redes?: string[];
  url?: string;
  municipio?: string;
  obra?: string;
  /** OL-533: los eventos YA PUBLICADOS donde se presenta (sus ids): al aceptar la propuesta, la ficha nace ligada a ellos, sin avisos (OL-440). */
  eventos?: string[];
  /** OL-533: es otra persona aunque su nombre se parezca al de dos fichas (sin esto, no se propone: no se adivina). */
  nueva?: boolean;
};
/** Quién se presenta (OL-533): su nombre (una ficha que ya existe o un artista de este archivo) o, si hay dos parecidas, la ficha por su `id`. */
export type QuienJson = string | { nombre?: string; id: string };
/** Una función de una temporada o una sesión de un taller (OL-522), en la hora de la ciudad. */
export type SesionJson = { fecha: string; hora: string; hora_fin?: string | null };
export type EventoJson = {
  titulo: string;
  /** El día y la hora de inicio, en la hora de la ciudad. Con `sesiones` pueden faltar; sin `hora`, una exposición con `fecha_fin` es abierta. */
  fecha?: string;
  hora?: string;
  /** La hora de fin (si es menor o igual que la de inicio, del día siguiente). */
  hora_fin?: string | null;
  /** El último día de un evento de días seguidos o el de cierre de una exposición (OL-522). Sin `hora_fin`, hasta el final de ese día. */
  fecha_fin?: string | null;
  /** Las funciones en días sueltos (OL-522): una por día. */
  sesiones?: SesionJson[];
  /** El lugar registrado (su nombre exacto) o el sitio. */
  lugar: string;
  direccion?: string;
  precio?: string;
  descripcion?: string;
  /** puntual · taller · exposicion · festival (por omisión, puntual). */
  clase?: string;
  url?: string;
  /** Una imagen local de la carpeta («./cartel.jpg») o una dirección https. */
  imagen?: string;
  /** Es un acto de este festival: el título de un festival del mismo archivo o uno ya registrado en la ciudad. */
  festival?: string;
  /** Quién se presenta (OL-533, obligatorio salvo `sin_artista`): los artistas de este archivo o fichas que ya existen. */
  artistas?: QuienJson[];
  /** OL-533: por qué no hay a quién ligar, en corto («película», «taller sin tallerista nombrado», «colectiva sin nombres»). */
  sin_artista?: string;
};
export type ArchivoPropuestas = {
  /** El slug de la ciudad («san-luis-potosi»). */
  ciudad: string;
  /** Lo que dice la bandeja como fuente (hasta 120). */
  fuente: string;
  /** La página de la fuente, si la hay (https). */
  url?: string;
  lugares?: LugarJson[];
  artistas?: ArtistaJson[];
  eventos?: EventoJson[];
};

// ---------- de la base, lo que hace falta para armar ----------
export type FichaExistente = { id: string; nombre: string };
export type FestivalRegistrado = { id: string; titulo: string };
export type Contexto = {
  corrida: string;
  ciudad: { nombre: string; zona: string; alias?: readonly string[] };
  leida: string;
  /** Las fichas visibles de artista (OL-533: de todas las ciudades, con la suya; una sin ciudad cuenta como de esta). */
  artistas: readonly FichaParaLigar[];
  lugares: readonly FichaExistente[];
  festivales: readonly FestivalRegistrado[];
  /** De cada imagen local del archivo («./x.jpg»), su URL ya subida (o la que tendría, simulando). */
  imagenes: ReadonlyMap<string, string>;
};
export type FilaPropuesta = { id: string; corrida_id: string; tipo: "lugar" | "artista" | "evento"; fuente: string; datos: Record<string, unknown>; estado: "propuesta" };
/**
 * OL-533 · El paso de artistas, contado: de cada evento, con quién se liga y cómo, o por qué va sin artista. Lo dice el informe (y la bitácora de
 * cada carga): «eventos con artista, fichas existentes ligadas, propuestas de artista nuevas, eventos sin artista con su motivo».
 */
export type ArtistasDeCarga = {
  eventos: number;
  conArtista: number;
  /** Fichas que ya existen, ligadas: escritas en el archivo (por su nombre o su id), por el cruce de OL-440 o por el detector de OL-530. */
  existentes: { escritas: number; cruce: number; detector: number };
  /** Propuestas de artista nuevas de este archivo, y a cuántos eventos (de este archivo o ya publicados) van ligadas. */
  nuevas: number;
  sinArtista: { titulo: string; motivo: string }[];
};
export type Armado = { filas: FilaPropuesta[]; errores: string[]; notas: string[]; artistas: ArtistasDeCarga };

const texto = (v: unknown, tope: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, tope) : "");
const redesDe = (v: unknown): string[] => (Array.isArray(v) ? v.map((r) => urlSegura(r)).filter((u): u is string => !!u).slice(0, 8) : []);
/** ¿Es una imagen de la carpeta (no una dirección)? */
export const esImagenLocal = (v: unknown): boolean => typeof v === "string" && !!v.trim() && !/^[a-z]+:\/\//i.test(v.trim());

/** El instante (ISO) de un día y una hora de la ciudad. */
function instante(fecha: string, hora: string, zona: string): string | null {
  if (!FECHA.test(fecha) || !HORA.test(hora.trim())) return null;
  return localAIso(`${fecha}T${hora.trim().padStart(5, "0")}`, zona);
}

/** El fin de una función de un día: su `hora_fin` ese día, o el siguiente si es menor o igual que la de inicio. Sin `hora_fin`, null. */
function finDelDia(fecha: string, hora: string, horaFin: unknown, zona: string): string | null | "mal" {
  const hf = texto(horaFin, 5);
  if (!hf) return null;
  if (!HORA.test(hf)) return "mal";
  const dia = hf.padStart(5, "0") > hora.padStart(5, "0") ? fecha : sumarDias(fecha, 1);
  return instante(dia, hf, zona) ?? "mal";
}

/**
 * El fin de un evento (OL-522): sin `fecha_fin` (o el mismo día), el de su día (`finDelDia`); con un `fecha_fin` posterior, ese día a la
 * `hora_fin` o, sin ella, al final de ese día (`FIN_DEL_DIA`, como el alta «sin hora de fin» en varios días). Antes, `fecha_fin` sin
 * `hora_fin` se ignoraba sin avisar.
 */
function finDe(e: EventoJson, zona: string): string | null | "mal" {
  const fecha = texto(e.fecha, 10);
  const ultimo = texto(e.fecha_fin, 10);
  if (!ultimo) return finDelDia(fecha, texto(e.hora, 5), e.hora_fin, zona);
  if (!FECHA.test(ultimo) || ultimo < fecha) return "mal";
  const hf = texto(e.hora_fin, 5);
  if (hf && !HORA.test(hf)) return "mal";
  // El mismo día dicho con `fecha_fin`: la hora de fin es de ese día (no de la madrugada siguiente); sin ella, sin fin.
  if (ultimo === fecha) return hf ? (instante(ultimo, hf, zona) ?? "mal") : null;
  return instante(ultimo, hf || FIN_DEL_DIA, zona) ?? "mal";
}

/** Las funciones de `sesiones` en orden (ISO), o el error de la primera que no se entiende. */
function sesionesDe(lista: readonly SesionJson[], de: string, zona: string): { inicio: string; fin: string | null }[] | string {
  const salida: { inicio: string; fin: string | null }[] = [];
  for (const [i, s] of lista.entries()) {
    const fecha = texto(s?.fecha, 10);
    const hora = texto(s?.hora, 5);
    const inicio = instante(fecha, hora, zona);
    const fin = inicio ? finDelDia(fecha, hora, s?.hora_fin, zona) : null;
    if (!inicio || fin === "mal") return `«${de}»: la función ${i + 1} de \`sesiones\` (${fecha || "sin fecha"} ${hora || "sin hora"}) no se entiende (fecha AAAA-MM-DD, hora HH:MM).`;
    salida.push({ inicio, fin });
  }
  return salida.sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
}

/**
 * El cuándo de un evento del archivo como lo deja la rutina en `datos` (OL-522): `inicio`, `fin` y, según el caso, `forma` con `sesiones`
 * (funciones en días sueltos) o con `termina` y `visita` (el periodo de una exposición). O la frase de lo que está mal.
 */
export function cuandoDe(e: EventoJson, de: string, zona: string): { inicio: string; fin: string | null; forma: Record<string, unknown> } | string {
  const fecha = texto(e.fecha, 10);
  const hora = texto(e.hora, 5);
  const ultimo = texto(e.fecha_fin, 10);
  const lista = Array.isArray(e.sesiones) ? e.sesiones : [];
  if (lista.length) {
    if (ultimo) return `«${de}»: con \`sesiones\` no va \`fecha_fin\`: el fin es el de la última función.`;
    const funciones = sesionesDe(lista, de, zona);
    if (typeof funciones === "string") return funciones;
    const [primera] = funciones;
    if ((fecha || hora) && instante(fecha, hora, zona) !== primera.inicio) return `«${de}»: \`fecha\` y \`hora\` no son las de la primera función de \`sesiones\` (quítalas o corrígelas).`;
    const sesiones = funciones.length > 1 ? { sesiones: funciones.map((s) => (s.fin ? { inicio: s.inicio, fin: s.fin } : { inicio: s.inicio })) } : {};
    return { inicio: primera.inicio, fin: primera.fin, forma: sesiones };
  }
  if (ultimo && (!FECHA.test(ultimo) || ultimo < fecha)) return `«${de}»: la fecha de fin (AAAA-MM-DD) no se entiende o es antes del inicio.`;
  // Una exposición con su periodo: con hora, su inauguración y la exposición hasta el cierre; sin hora, abierta del primer al último día.
  if (e.clase === "exposicion" && ultimo && ultimo > fecha) {
    const termina = instante(ultimo, FIN_DEL_DIA, zona);
    const abre = instante(fecha, hora || "00:00", zona);
    if (!termina || !abre) return `«${de}»: la fecha (AAAA-MM-DD) o la hora (HH:MM) no se entienden.`;
    if (!hora) return { inicio: abre, fin: null, forma: { termina, visita: true } };
    const fin = finDelDia(fecha, hora, e.hora_fin, zona);
    if (fin === "mal") return `«${de}»: la hora de fin no se entiende o es antes del inicio.`;
    return { inicio: abre, fin, forma: { termina } };
  }
  const inicio = instante(fecha, hora, zona);
  if (!inicio) return `«${de}»: la fecha (AAAA-MM-DD) o la hora (HH:MM) no se entienden.`;
  const fin = finDe(e, zona);
  if (fin === "mal" || (fin && Date.parse(fin) <= Date.parse(inicio))) return `«${de}»: la hora de fin no se entiende o es antes del inicio.`;
  return { inicio, fin, forma: {} };
}

/**
 * Las propuestas del archivo, con la forma que deja la rutina; o lo que está mal (`errores`: entonces no se escribe nada). `notas`: lo que no
 * impide cargar pero conviene leer (un artista que ya tiene ficha y no se propone, un nombre sin ficha que no se ligará).
 */
export function armarPropuestas(archivo: ArchivoPropuestas, ctx: Contexto): Armado {
  const errores: string[] = [];
  const notas: string[] = [];
  const filas: FilaPropuesta[] = [];
  const fuente = texto(archivo.fuente, 120);
  if (!fuente) errores.push("Falta `fuente` (lo que dice la bandeja como fuente).");
  const urlFuente = urlSegura(archivo.url);
  const base = { corrida_id: ctx.corrida, fuente, estado: "propuesta" as const };
  const ciudad = ctx.ciudad.nombre;
  const zona = ctx.ciudad.zona;
  const mismo = (a: string, b: string) => normalizarNombre(a) === normalizarNombre(b);

  // Lugares: uno que ya está en el directorio no se propone (los eventos lo usan por su nombre).
  for (const [i, l] of (archivo.lugares ?? []).entries()) {
    const nombre = texto(l.nombre, LIMITES_LUGAR.nombre);
    if (!nombre) {
      errores.push(`lugares[${i}]: falta el nombre.`);
      continue;
    }
    if (ctx.lugares.some((x) => mismo(x.nombre, nombre))) {
      notas.push(`El lugar «${nombre}» ya está en el directorio: no se propone.`);
      continue;
    }
    const datos: Record<string, unknown> = { nombre, tipo: texto(l.tipo, 40) || "otro", ciudad, redes: redesDe(l.redes), leida: ctx.leida };
    if (texto(l.detalle, LIMITES_LUGAR.detalle)) datos.detalle = texto(l.detalle, LIMITES_LUGAR.detalle);
    if (texto(l.direccion, LIMITES_LUGAR.direccion)) datos.direccion = texto(l.direccion, LIMITES_LUGAR.direccion);
    if (typeof l.lat === "number" && typeof l.lng === "number") Object.assign(datos, { lat: l.lat, lng: l.lng });
    const url = urlSegura(l.url) ?? urlFuente;
    if (url) datos.url = url;
    filas.push({ id: randomUUID(), tipo: "lugar", ...base, datos });
  }

  // Artistas: uno que ya tiene ficha en la ciudad (el mismo nombre o, por el cruce de OL-440, con apellidos de más, parte de un alias, el mismo
  // grupo) no se propone; los eventos se ligan a su ficha. Uno que se parece a dos fichas no se adivina: o se liga por `id` o va `nueva: true`.
  const fichas = fichasParaLigar(ctx.artistas, ciudad, ctx.ciudad.alias ?? []);
  const cuenta: ArtistasDeCarga = { eventos: 0, conArtista: 0, existentes: { escritas: 0, cruce: 0, detector: 0 }, nuevas: 0, sinArtista: [] };
  const porNombre = new Map<string, { nombre: string; id?: string; propuesta?: string }>();
  for (const [i, a] of (archivo.artistas ?? []).entries()) {
    const nombre = texto(a.nombre, LIMITES_ARTISTA.nombre);
    if (!nombre) {
      errores.push(`artistas[${i}]: falta el nombre.`);
      continue;
    }
    if (porNombre.has(normalizarNombre(nombre))) {
      errores.push(`artistas[${i}]: «${nombre}» está dos veces.`);
      continue;
    }
    const cruce = a.nueva === true ? [] : cruzarEscrito(nombre, fichas);
    const unica = cruce.length === 1 ? cruce[0] : null;
    if (unica?.ficha) {
      const igual = normalizarNombre(unica.ficha.nombre) === normalizarNombre(nombre);
      notas.push(igual ? `«${nombre}» ya tiene ficha: no se propone; sus eventos se ligan a ella.` : `«${nombre}» es la ficha «${unica.ficha.nombre}» (${COMO_CRUCE[unica.como]}): no se propone; sus eventos se ligan a ella.`);
      if (Array.isArray(a.eventos) && a.eventos.length) notas.push(`«${nombre}» ya tiene ficha: sus eventos publicados (\`eventos\`) se ligan desde la ficha de cada evento («Quién») o en Administración › Eventos sin artista.`);
      porNombre.set(normalizarNombre(nombre), { nombre: unica.ficha.nombre, id: unica.ficha.id });
      continue;
    }
    if (unica?.ambiguas) {
      errores.push(`artistas[${i}]: «${nombre}» se parece a ${unica.ambiguas.map((f) => `«${f.nombre}»`).join(" y ")}: si es una de ellas, liga sus eventos con su \`id\`; si es otra, ponle \`nueva: true\`.`);
      continue;
    }
    const disciplina = texto(a.disciplina, 40) || "por_completar";
    if (disciplina !== "por_completar" && !DISCIPLINAS.some((d) => d.valor === disciplina)) errores.push(`artistas[${i}]: la disciplina «${disciplina}» no existe.`);
    const tipo = texto(a.tipo, 20) || "solista";
    if (!TIPOS_ARTISTA.some((t) => t.valor === tipo)) errores.push(`artistas[${i}]: el tipo «${tipo}» no existe (solista, grupo o colectivo).`);
    const detalle = texto(a.detalle, 200);
    if (detalle.length > LIMITES_ARTISTA.detalle) errores.push(`artistas[${i}]: el detalle de «${nombre}» pasa de ${LIMITES_ARTISTA.detalle} letras.`);
    const datos: Record<string, unknown> = { nombre, disciplina, tipo, ciudad, redes: redesDe(a.redes), leida: ctx.leida };
    if (detalle) datos.detalle = detalle;
    if (texto(a.municipio, 80)) datos.municipio = texto(a.municipio, 80);
    if (texto(a.obra, 300)) datos.obra = texto(a.obra, 300);
    const url = urlSegura(a.url) ?? urlFuente;
    if (url) datos.url = url;
    // OL-533: los eventos ya publicados donde se presenta; al aceptarla, `aceptar_propuesta` la liga a ellos (OL-440, migración 20261021190000).
    if (a.eventos !== undefined) {
      const ids = Array.isArray(a.eventos) ? [...new Set(a.eventos.filter((x): x is string => typeof x === "string").map((x) => x.trim()))] : [];
      if (!Array.isArray(a.eventos) || ids.length !== a.eventos.length || ids.some((x) => !UUID.test(x))) errores.push(`artistas[${i}]: \`eventos\` de «${nombre}» tiene que ser una lista de ids de eventos (uuid), sin repetir.`);
      else if (ids.length) datos.eventos = ids;
    }
    const id = randomUUID();
    filas.push({ id, tipo: "artista", ...base, datos });
    cuenta.nuevas++;
    porNombre.set(normalizarNombre(nombre), { nombre, propuesta: id });
  }
  /**
   * Quién se presenta en un evento (OL-533): lo escrito en `artistas` (un artista de este archivo, la ficha del mismo nombre o la del cruce de
   * OL-440; o la ficha por su `id`) y, además, lo que el detector de OL-530 encuentra en el título y la descripción. Lo escrito que no tiene ficha
   * ni propuesta es un error: el nombre se perdía al publicar (así dejaron de crearse las fichas desde el 28 de noviembre, bitácora 565).
   */
  const artistasDe = (e: EventoJson, titulo: string, descripcion: string, de: string): { nombre: string; id?: string; propuesta?: string }[] => {
    const salida: { nombre: string; id?: string; propuesta?: string }[] = [];
    const ya = new Set<string>();
    const sumar = (x: { nombre: string; id?: string; propuesta?: string }) => {
      const clave = x.id ?? x.propuesta ?? normalizarNombre(x.nombre);
      if (ya.has(clave)) return false;
      ya.add(clave);
      salida.push(x);
      return true;
    };
    for (const q of Array.isArray(e.artistas) ? e.artistas : []) {
      if (q && typeof q === "object") {
        const id = typeof q.id === "string" ? q.id.trim() : "";
        const ficha = fichas.porId.get(id);
        if (!ficha) errores.push(`«${de}»: no hay una ficha visible de artista con el id ${id || "(vacío)"}.`);
        else if (sumar({ nombre: ficha.nombre, id: ficha.id })) cuenta.existentes.escritas++;
        continue;
      }
      const nombre = texto(q, LIMITES_ARTISTA.nombre);
      if (!nombre) continue;
      const conocido = porNombre.get(normalizarNombre(nombre));
      if (conocido) {
        if (sumar(conocido) && conocido.id) cuenta.existentes.escritas++;
        continue;
      }
      const cruce = cruzarEscrito(nombre, fichas);
      for (const u of cruce) {
        if (u.ficha) {
          if (sumar({ nombre: u.ficha.nombre, id: u.ficha.id })) {
            if (u.como === "igual") cuenta.existentes.escritas++;
            else {
              cuenta.existentes.cruce++;
              notas.push(`«${u.nombre}» (en «${de}») se liga a la ficha «${u.ficha.nombre}» (${COMO_CRUCE[u.como]}).`);
            }
          }
        } else if (u.ambiguas) errores.push(`«${de}»: «${u.nombre}» se parece a ${u.ambiguas.map((f) => `«${f.nombre}»`).join(" y ")}: pon la que es por su \`id\` ({ "id": "…" }).`);
        else errores.push(`«${de}»: «${u.nombre}» no tiene ficha ni está en \`artistas\`: proponla en \`artistas\` (o quítala si no se presenta).`);
      }
    }
    // El detector de OL-530 (y el tramo del título y la pista «con …» de OL-440): fichas que ya existen y el texto nombra.
    for (const l of ligadasPorTexto({ titulo, descripcion }, fichas, [...ya])) {
      if (!sumar({ nombre: l.nombre, id: l.id })) continue;
      cuenta.existentes.detector++;
      notas.push(`«${de}»: se liga a la ficha «${l.nombre}» (la nombra ${l.donde === "descripcion" ? "la descripción" : "el título"}).`);
    }
    return salida;
  };

  // Eventos: primero los festivales (los actos apuntan a ellos), luego lo demás en el orden del archivo.
  const eventos = archivo.eventos ?? [];
  const festivales = new Map<number, FilaPropuesta>();
  const imagenDe = (e: EventoJson, de: string): string | null => {
    if (!e.imagen) return null;
    if (esImagenLocal(e.imagen)) {
      const url = ctx.imagenes.get(e.imagen.trim());
      if (!url) errores.push(`«${de}»: no encontré la imagen ${e.imagen}.`);
      return url ?? null;
    }
    const url = direccionPublica(e.imagen.trim())?.href ?? null;
    if (!url) errores.push(`«${de}»: la imagen tiene que ser un archivo de la carpeta o una dirección https pública.`);
    return url;
  };
  const vistos = new Set<string>();
  const comun = (e: EventoJson, i: number): Record<string, unknown> | null => {
    const titulo = texto(e.titulo, LIMITES_EVENTO.titulo);
    const de = titulo || `eventos[${i}]`;
    const lugar = texto(e.lugar, LIMITES_EVENTO.sitio);
    if (!titulo) errores.push(`eventos[${i}]: falta el título.`);
    if (!lugar) errores.push(`«${de}»: falta el lugar.`);
    if (e.clase && !esClase(e.clase)) errores.push(`«${de}»: la clase «${e.clase}» no existe (puntual, taller, exposicion, festival).`);
    if (texto(e.descripcion, 5000).length > LIMITES_EVENTO.descripcion) errores.push(`«${de}»: la descripción pasa de ${LIMITES_EVENTO.descripcion} letras.`);
    const cuando = cuandoDe(e, de, zona);
    if (typeof cuando === "string") errores.push(cuando);
    if (!titulo || !lugar || typeof cuando === "string") return null;
    const clave = `${normalizarNombre(titulo)}|${isoALocal(cuando.inicio, zona).slice(0, 10)}`;
    if (vistos.has(clave)) errores.push(`«${de}» está dos veces el mismo día.`);
    vistos.add(clave);
    const datos: Record<string, unknown> = { titulo, inicio: cuando.inicio, lugar, ciudad, leida: ctx.leida };
    if (cuando.fin) datos.fin = cuando.fin;
    Object.assign(datos, cuando.forma);
    if (texto(e.direccion, LIMITES_EVENTO.direccion)) datos.direccion = texto(e.direccion, LIMITES_EVENTO.direccion);
    const precio = precioDeAgenda(texto(e.precio, 120));
    if (precio) datos.precio = precio;
    if (texto(e.descripcion, LIMITES_EVENTO.descripcion)) datos.descripcion = texto(e.descripcion, LIMITES_EVENTO.descripcion);
    const url = urlSegura(e.url) ?? urlFuente;
    if (url) datos.url = url;
    const imagen = imagenDe(e, de);
    if (imagen) datos.imagen = imagen;
    const artistas = artistasDe(e, titulo, texto(e.descripcion, LIMITES_EVENTO.descripcion), de);
    if (artistas.length) datos.artistas = artistas;
    const motivo = texto(e.sin_artista, 120);
    if (motivo && !artistas.length) datos.sin_artista = motivo;
    else if (motivo) notas.push(`«${de}» trae \`sin_artista\` («${motivo}») pero se liga a ${artistas.map((a) => a.nombre).join(", ")}: se queda con sus artistas.`);
    return datos;
  };
  for (const [i, e] of eventos.entries()) {
    if (e.clase !== "festival") continue;
    const datos = comun(e, i);
    if (!datos) continue;
    Object.assign(datos, { clase: "festival", actos: 0, programa: datos.titulo });
    const fila: FilaPropuesta = { id: randomUUID(), tipo: "evento", ...base, datos };
    festivales.set(i, fila);
    filas.push(fila);
  }
  for (const [i, e] of eventos.entries()) {
    if (e.clase === "festival") continue;
    const datos = comun(e, i);
    if (!datos) continue;
    const clase: Clase = esClase(e.clase) ? e.clase : "puntual";
    const nombre = texto(e.festival, 120);
    if (!nombre) {
      datos.clase = clase;
      filas.push({ id: randomUUID(), tipo: "evento", ...base, datos });
      continue;
    }
    // Un acto: de un festival de este archivo (como lo deja la rutina, `hacerActo`) o de uno ya registrado en la ciudad.
    datos.clase = claseDeActo(clase);
    const propio = [...festivales.values()].find((f) => mismo(String(f.datos.titulo), nombre) || mismoPrograma(String(f.datos.titulo), nombre));
    if (propio) {
      const titulo = String(propio.datos.titulo);
      Object.assign(datos, { marco_propuesto: propio.id, programa: titulo, espera: `Se publica cuando aceptes el festival «${titulo}».` });
      propio.datos.actos = Number(propio.datos.actos) + 1;
      // Hasta su última función (OL-522: un acto con `sesiones` o de días seguidos llega hasta ahí).
      const ultima = (Array.isArray(datos.sesiones) ? (datos.sesiones as { inicio: string; fin?: string }[]) : []).at(-1);
      const hasta = ultima ? finEnPrograma(ultima.inicio, ultima.fin ?? null, zona) : finEnPrograma(String(datos.inicio), typeof datos.fin === "string" ? datos.fin : null, zona);
      if (Date.parse(String(datos.inicio)) < Date.parse(String(propio.datos.inicio))) errores.push(`«${datos.titulo}» empieza antes que su festival «${titulo}».`);
      if (!propio.datos.termina || Date.parse(hasta) > Date.parse(String(propio.datos.termina))) propio.datos.termina = hasta;
    } else {
      const registrado = ctx.festivales.find((f) => mismo(f.titulo, nombre) || mismoPrograma(f.titulo, nombre));
      if (!registrado) {
        errores.push(`«${datos.titulo}»: no encontré el festival «${nombre}» en el archivo ni en la ciudad.`);
        continue;
      }
      datos.marco = { id: registrado.id, titulo: registrado.titulo };
    }
    filas.push({ id: randomUUID(), tipo: "evento", ...base, datos });
  }
  // Un festival sin actos es un evento de un día (con su fin, si lo dice); con actos, su periodo llega al fin de su último acto o al suyo.
  for (const f of festivales.values()) {
    if (!Number(f.datos.actos)) {
      delete f.datos.actos;
      continue;
    }
    if (typeof f.datos.fin === "string" && Date.parse(f.datos.fin) > Date.parse(String(f.datos.termina))) f.datos.termina = f.datos.fin;
    delete f.datos.fin;
  }
  // OL-533: cada evento dice quién se presenta o por qué no; sin una cosa ni otra, no se carga nada.
  for (const f of filas) {
    if (f.tipo !== "evento") continue;
    const d = f.datos;
    cuenta.eventos++;
    if (Array.isArray(d.artistas) && d.artistas.length) {
      cuenta.conArtista++;
      continue;
    }
    // Un festival con sus actos en este archivo: los artistas van en cada acto.
    if (!d.sin_artista && d.clase === "festival" && Number(d.actos) > 0) d.sin_artista = MOTIVO_FESTIVAL;
    if (typeof d.sin_artista === "string") cuenta.sinArtista.push({ titulo: String(d.titulo), motivo: d.sin_artista });
    else errores.push(`«${d.titulo}»: falta quién se presenta. Pon en \`artistas\` sus fichas (o propónlas en \`artistas\` del archivo) o, si no hay a quién nombrar, \`sin_artista\` con el motivo («película», «taller sin tallerista nombrado»…).`);
  }
  return { filas, errores, notas, artistas: cuenta };
}

/** El resumen que queda en la corrida (lo lee la bandeja y Corridas). */
export function resumenDeCarga(filas: readonly FilaPropuesta[], archivo: string, imagenes: number, artistas?: ArtistasDeCarga): Record<string, unknown> {
  const eventos = filas.filter((f) => f.tipo === "evento");
  // OL-533: el paso de artistas, contado (sin nombres): lo lee Corridas como el resto del resumen.
  const paso = artistas
    ? { paso_artistas: { eventos: artistas.eventos, con_artista: artistas.conArtista, fichas_ligadas: artistas.existentes.escritas + artistas.existentes.cruce + artistas.existentes.detector, propuestas_nuevas: artistas.nuevas, sin_artista: artistas.sinArtista.length } }
    : {};
  return {
    ...paso,
    fuente: "carga manual",
    archivo,
    lugares: filas.filter((f) => f.tipo === "lugar").length,
    artistas: filas.filter((f) => f.tipo === "artista").length,
    eventos: eventos.length,
    festivales: eventos.filter((f) => f.datos.clase === "festival").length,
    actos: eventos.filter((f) => f.datos.marco_propuesto || f.datos.marco).length,
    imagenes,
    propuestos: filas.length,
  };
}

// ---------- comprobar como la bandeja ----------
/** `cuando`, `costo` y `avisos` (OL-522): de un evento, lo que se publicará y en qué difiere de lo escrito (`prepararEvento`). */
export type Comprobacion = { id: string; tipo: FilaPropuesta["tipo"]; nombre: string; ok: boolean; motivo: string | null; artistas?: number; cuando?: string; costo?: string; avisos?: string[] };

/**
 * Cada propuesta, comprobada como la comprobaría la bandeja al aceptarla, sin escribir nada: un lugar y un artista con su validación del alta;
 * un evento con `prepararEvento` (un acto, sin su festival, como evento suelto: el festival aún no existe). `artistas`: las fichas que ya
 * existen y se ligarían (las propuestas de este archivo se ligan al aceptarse).
 */
export async function comprobar(db: SupabaseClient, filas: readonly FilaPropuesta[], ciudad: CiudadDeEvento, lugares: readonly LugarDeCiudad[], autor: string, ahora: Date): Promise<Comprobacion[]> {
  const salida: Comprobacion[] = [];
  for (const f of filas) {
    const nombre = String(f.datos.titulo ?? f.datos.nombre ?? "");
    if (f.tipo === "lugar") {
      const primero = Object.values(validarLugar(entradaDeLugar(f, ciudad.nombre), { esAdmin: true }).errores)[0];
      salida.push({ id: f.id, tipo: f.tipo, nombre, ok: !primero, motivo: primero ?? null });
    } else if (f.tipo === "artista") {
      const primero = Object.values(validarArtista(entradaDeArtista(f, ciudad.nombre), { esAdmin: true }).errores)[0];
      salida.push({ id: f.id, tipo: f.tipo, nombre, ok: !primero, motivo: primero ?? null });
    } else {
      const { marco_propuesto: _m, espera: _e, ...suelto } = f.datos;
      void _m;
      void _e;
      const p = await prepararEvento({ db, mapbox: null, ahora }, f.datos.marco_propuesto ? suelto : f.datos, ciudad, lugares, autor);
      if (!p.ok) salida.push({ id: f.id, tipo: f.tipo, nombre, ok: false, motivo: p.error, artistas: 0 });
      else salida.push({ id: f.id, tipo: f.tipo, nombre, ok: true, motivo: p.nota ?? null, artistas: artistasPreparados(p.fila), cuando: p.cuando, costo: p.costo, avisos: p.avisos ?? [] });
    }
  }
  return salida;
}

/** El informe: qué se crearía (o se creó), por tipo; cada evento con su cuándo; lo que falló y las notas. */
/** OL-533: las líneas del paso de artistas (lo cuenta toda carga): eventos con artista, fichas ligadas, propuestas nuevas y lo que va sin artista. */
export function lineasDeArtistas(a: ArtistasDeCarga): string[] {
  const ligadas = a.existentes.escritas + a.existentes.cruce + a.existentes.detector;
  const lineas = [
    "## Artistas (OL-533: toda carga revisa sus artistas)",
    "",
    `- Eventos con artista: ${a.conArtista} de ${a.eventos}`,
    `- Fichas existentes ligadas: ${ligadas} (escritas en el archivo ${a.existentes.escritas} · por el cruce de nombres ${a.existentes.cruce} · por el detector en título o descripción ${a.existentes.detector})`,
    `- Propuestas de artista nuevas: ${a.nuevas}`,
    `- Eventos sin artista: ${a.sinArtista.length}`,
  ];
  if (a.sinArtista.length) {
    // Por motivo, de más a menos: así se ve de un vistazo si «sin artista» se está usando de más.
    const porMotivo = new Map<string, string[]>();
    for (const s of a.sinArtista) porMotivo.set(s.motivo, [...(porMotivo.get(s.motivo) ?? []), s.titulo]);
    for (const [motivo, titulos] of [...porMotivo].sort((x, y) => y[1].length - x[1].length)) lineas.push(`  - ${motivo} (${titulos.length}): ${titulos.join(" · ")}`);
  }
  return lineas;
}

export function lineasDeInforme(o: { simular: boolean; carpeta: string; ciudad: string; zona: string; corrida: string | null; filas: readonly FilaPropuesta[]; comprobadas: readonly Comprobacion[]; errores: readonly string[]; notas: readonly string[]; artistas?: ArtistasDeCarga }): string[] {
  const cuenta = (t: string) => o.filas.filter((f) => f.tipo === t).length;
  const hora = (iso: unknown) => (typeof iso === "string" ? isoALocal(iso, o.zona).replace("T", " ").slice(0, 16) : "—");
  const comp = new Map(o.comprobadas.map((c) => [c.id, c]));
  const estado = (id: string) => {
    const c = comp.get(id);
    return !c ? "" : c.ok ? ` · ok${c.motivo ? ` (${c.motivo})` : ""}${c.artistas ? ` · ${c.artistas} ficha${c.artistas === 1 ? "" : "s"} de artista ya existentes` : ""}` : ` · NO: ${c.motivo}`;
  };
  const lineas = [
    `# Cargar propuestas · ${o.simular ? "simulación (no se escribió nada)" : o.corrida ? "hecho" : "no se escribió nada"} · ${new Date().toISOString().slice(0, 16)}`,
    "",
    `- Carpeta: ${o.carpeta} · ciudad ${o.ciudad} · horas en ${o.zona}${o.corrida ? ` · corrida ${o.corrida}` : ""}`,
    `- Propuestas: ${o.filas.length} (lugar ${cuenta("lugar")} · artista ${cuenta("artista")} · evento ${cuenta("evento")})`,
  ];
  if (o.errores.length) lineas.push("", "## Errores (no se escribe nada hasta corregirlos)", "", ...o.errores.map((e) => `- ${e}`));
  if (o.artistas) lineas.push("", ...lineasDeArtistas(o.artistas));
  const malas = o.comprobadas.filter((c) => !c.ok);
  if (malas.length) lineas.push("", "## No pasan la comprobación de la bandeja", "", ...malas.map((c) => `- ${c.tipo} · ${c.nombre}: ${c.motivo}`));
  for (const tipo of ["lugar", "artista"] as const)
    if (cuenta(tipo)) lineas.push("", `## ${tipo === "lugar" ? "Lugares" : "Artistas"}`, "", ...o.filas.filter((f) => f.tipo === tipo).map((f) => `- ${f.datos.nombre}${f.datos.disciplina ? ` · ${f.datos.disciplina}` : ""}${f.datos.detalle ? ` · ${f.datos.detalle}` : ""}${estado(f.id)}`));
  if (cuenta("evento")) {
    lineas.push("", "## Eventos", "", "Cada evento con su cuándo y su costo como se publicarán (no como vienen en el archivo).", "");
    for (const f of o.filas.filter((x) => x.tipo === "evento")) {
      const d = f.datos;
      const c = comp.get(f.id);
      const que = d.clase === "festival" ? `FESTIVAL (${d.actos ?? 0} actos, hasta ${hora(d.termina)})` : d.marco_propuesto || d.marco ? `  acto de «${d.programa ?? (d.marco as { titulo?: string })?.titulo}» · ${d.clase}` : String(d.clase);
      const quienes = Array.isArray(d.artistas)
        ? (d.artistas as { nombre: string; id?: string; propuesta?: string }[]).map((a) => `${a.nombre}${a.id ? " (ficha)" : a.propuesta ? " (propuesta)" : " (sin ficha)"}`).join(", ")
        : "";
      const sin = typeof d.sin_artista === "string" ? ` · sin artista: ${d.sin_artista}` : "";
      // Sin comprobar (el archivo tiene errores), lo que trae el archivo.
      const cuando = c?.cuando ?? `${hora(d.inicio)}${d.fin ? `–${hora(d.fin).slice(11)}` : ""}`;
      const costo = c?.costo ?? String(d.precio ?? "sin precio");
      lineas.push(`- ${que} · ${cuando} · ${d.titulo} · ${d.lugar} · ${costo}${d.imagen ? " · con cartel" : ""}${quienes ? ` · con ${quienes}` : ""}${sin}${estado(f.id)}`);
    }
  }
  // Lo que se publica distinto de lo escrito (OL-522): se lee antes del «sí», nunca después.
  const avisos = o.filas.flatMap((f) => (comp.get(f.id)?.avisos ?? []).map((a) => `- «${f.datos.titulo ?? f.datos.nombre}»: ${a}.`));
  if (avisos.length) lineas.push("", "## Avisos: lo que se publica no es exactamente lo escrito", "", ...avisos);
  if (o.notas.length) lineas.push("", "## Notas", "", ...o.notas.map((n) => `- ${n}`));
  return lineas;
}

// ---------- el guion ----------
/** Todas las filas de una consulta, de mil en mil (PostgREST no da más de mil de una vez). */
async function todas<T>(consulta: (desde: number, hasta: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const salida: T[] = [];
  for (let desde = 0; ; desde += 1000) {
    const r = await consulta(desde, desde + 999);
    if (r.error) throw new Error("No se pudo leer la base");
    const filas = (r.data ?? []) as T[];
    salida.push(...filas);
    if (filas.length < 1000) return salida;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const opcion = (nombre: string): string | undefined => {
    const k = args.indexOf(`--${nombre}`);
    return k >= 0 ? args[k + 1] : undefined;
  };
  const carpeta = resolve(requerida(args[0] && !args[0].startsWith("--") ? args[0] : undefined, "la carpeta", USO));
  const autor = requerida(opcion("autor"), "--autor", USO);
  if (!UUID.test(autor)) requerida(undefined, "--autor con el id (uuid) de una cuenta de administración", USO);
  const simular = args.includes("--simular");
  const salida = opcion("salida") ?? "scripts/instituciones/salida";
  const ruta = join(carpeta, ARCHIVO);
  if (!existsSync(ruta)) requerida(undefined, `${ruta}`, USO);
  const archivo = JSON.parse(readFileSync(ruta, "utf8")) as ArchivoPropuestas;
  const url = requerida(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL en .env", USO);
  // OL-533: con --llave-publica (o simulando sin la llave de servicio) lee como cualquier visitante: lo publicado, nada más, y solo simula. No
  // puede comprobar que --autor sea admin ni si la fuente ya se cargó (las corridas y las propuestas solo las lee la administración).
  const publica = args.includes("--llave-publica") || (simular && !process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (publica && !simular) requerida(undefined, "--simular: con la llave pública solo se simula", USO);
  const llave = publica ? requerida(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "NEXT_PUBLIC_SUPABASE_ANON_KEY", USO) : requerida(process.env.SUPABASE_SERVICE_ROLE_KEY, "SUPABASE_SERVICE_ROLE_KEY en .env", USO);
  const crudo = createClient(url, llave, { auth: { persistSession: false, autoRefreshToken: false } });
  const aviso = (e: { op: string; tabla: string }) => console.error(`(simulación: no se escribió ${e.op} en ${e.tabla})`);
  // Simulando, nada se escribe aunque algo lo intente; con la llave pública, ni siquiera lo que el guion lee para sí.
  const real = publica ? soloLectura(crudo, aviso) : crudo;
  const db = simular ? soloLectura(crudo, aviso) : crudo;
  const ahora = new Date();
  const sinComprobar: string[] = [];

  if (publica) sinComprobar.push("Con la llave pública: no se comprobó que --autor sea admin ni si esta fuente ya se cargó en la ciudad (lo comprueba la carga de verdad).");
  else {
    const perfil = await real.from("perfiles").select("rol").eq("id", autor).maybeSingle();
    if ((perfil.data as { rol?: string } | null)?.rol !== "admin") throw new Error("--autor tiene que ser una cuenta de administración");
  }
  const c = await real.from("ciudades").select("slug, nombre, lat, lng, zoom, zona, alias, parametros").eq("slug", texto(archivo.ciudad, 80)).maybeSingle();
  if (c.error || !c.data) throw new Error(`No hay una ciudad «${archivo.ciudad}»`);
  const f = c.data as Record<string, unknown>;
  const parametros = leerParametrosCiudad(f.parametros);
  const ciudad: CiudadDeEvento = {
    slug: String(f.slug),
    nombre: String(f.nombre),
    alias: Array.isArray(f.alias) ? f.alias.filter((a): a is string => typeof a === "string") : [],
    lat: typeof f.lat === "number" ? f.lat : null,
    lng: typeof f.lng === "number" ? f.lng : null,
    zona: zonaSegura(typeof f.zona === "string" ? f.zona : null),
    radioKm: parametros.radio_km ?? radioDeCiudadKm(typeof f.zoom === "number" ? f.zoom : 13),
    parametros,
  };
  const nombres = [ciudad.nombre, ...ciudad.alias];

  // ¿Ya se cargó? Las propuestas de la ciudad con esta fuente (con la llave pública no se ven: la lista sale vacía).
  const corridas = publica ? [] : await todas<{ id: string }>((a, b) => real.from("rutinas_corridas").select("id").eq("ciudad", ciudad.slug).range(a, b));
  const fuente = texto(archivo.fuente, 120);
  const ya = corridas.length ? await real.from("propuestas").select("corrida_id").eq("fuente", fuente).in("corrida_id", corridas.map((x) => x.id)).limit(1) : { data: [], error: null };
  if (ya.error) throw new Error("No se pudieron leer las propuestas de la ciudad");
  const previa = (ya.data as { corrida_id: string }[] | null)?.[0]?.corrida_id;
  if (previa) {
    console.error(`Ya hay propuestas de «${fuente}» en ${ciudad.nombre} (corrida ${previa}): no se vuelven a cargar. Acéptalas con aceptar-corrida ${previa}.`);
    process.exit(1);
  }

  // OL-533: todas las fichas visibles (el detector de OL-530 liga también las de otra ciudad con nombre de dos palabras o más), con lo que usa el
  // cruce de OL-440 (tipo, disciplina, detalle y descripción para los integrantes de un grupo).
  const artistas = await todas<FichaParaLigar>((a, b) => real.from("artistas").select("id, nombre, ciudad, tipo, disciplina, detalle, descripcion").eq("visible", true).order("id").range(a, b));
  const lugares = await lugaresDeCiudad(real, ciudad);
  if (!lugares) throw new Error("No se pudieron leer los lugares de la ciudad");
  const fest = await real.from("eventos").select("id, titulo").eq("clase", "festival").in("ciudad", nombres).gte("termina", ahora.toISOString()).limit(200);
  if (fest.error) throw new Error("No se pudieron leer los festivales de la ciudad");

  // Las imágenes de la carpeta: cada una se prepara como un cartel del teléfono (y, de verdad, se sube una vez).
  const locales = [...new Set((archivo.eventos ?? []).map((e) => e.imagen).filter((i): i is string => esImagenLocal(i)).map((i) => i.trim()))];
  const preparadas = new Map<string, Buffer>();
  const erroresImagen: string[] = [];
  for (const nombre of locales) {
    const archivoImagen = resolve(carpeta, nombre);
    if (!archivoImagen.startsWith(carpeta) || !existsSync(archivoImagen)) {
      erroresImagen.push(`No encontré la imagen ${nombre} en la carpeta.`);
      continue;
    }
    const listo = await prepararCartel(readFileSync(archivoImagen));
    if (!listo) erroresImagen.push(`La imagen ${nombre} no se pudo preparar como cartel.`);
    else preparadas.set(nombre, listo);
  }
  const imagenes = new Map([...preparadas.keys()].map((n) => [n, `https://pendiente.invalid/${encodeURIComponent(n)}`]));

  const corridaId = randomUUID();
  const armado = armarPropuestas(archivo, { corrida: corridaId, ciudad: { nombre: ciudad.nombre, zona: ciudad.zona, alias: ciudad.alias }, leida: ahora.toISOString(), artistas, lugares, festivales: (fest.data ?? []) as FestivalRegistrado[], imagenes });
  armado.errores.unshift(...erroresImagen);
  armado.notas.push(...sinComprobar);
  // OL-533: los eventos publicados que trae una propuesta de artista (`eventos`) existen y son de la ciudad.
  const pedidos = [...new Set(armado.filas.flatMap((x) => (x.tipo === "artista" && Array.isArray(x.datos.eventos) ? (x.datos.eventos as string[]) : [])))];
  if (pedidos.length) {
    const r = await real.from("eventos").select("id, ciudad").in("id", pedidos);
    if (r.error) throw new Error("No se pudieron leer los eventos que traen los artistas");
    const vistos = new Map(((r.data ?? []) as { id: string; ciudad: string | null }[]).map((e) => [e.id, e.ciudad]));
    for (const x of armado.filas.filter((y) => y.tipo === "artista" && Array.isArray(y.datos.eventos)))
      for (const id of x.datos.eventos as string[]) {
        if (!vistos.has(id)) armado.errores.push(`«${x.datos.nombre}»: no encontré el evento ${id} (\`eventos\`): ¿está publicado y visible?`);
        else if (!nombres.some((n) => normalizarNombre(n) === normalizarNombre(vistos.get(id) ?? ""))) armado.notas.push(`«${x.datos.nombre}»: el evento ${id} es de ${vistos.get(id)}, no de ${ciudad.nombre}.`);
      }
  }
  const comprobadas = armado.errores.length ? [] : await comprobar(db, armado.filas, ciudad, lugares, autor, ahora);
  const falla = armado.errores.length > 0 || comprobadas.some((x) => !x.ok);

  let escrita: string | null = null;
  if (!simular && !falla) {
    // Las imágenes: JPEG público en la carpeta del admin; su URL sustituye a la local.
    const almacen = almacenDeSupabase(real);
    const subidas = new Map<string, string>();
    for (const [nombre, bytes] of preparadas) {
      const destino = `lugares/${autor}/propuesta-${randomUUID()}.jpg`;
      const publica = await almacen.subir(destino, bytes, "image/jpeg");
      if (!publica) throw new Error(`No se pudo subir ${nombre}: no se escribió nada (las que ya subieron quedan en ${`lugares/${autor}/`}).`);
      subidas.set(publica, destino);
      for (const fila of armado.filas) if (fila.datos.imagen === imagenes.get(nombre)) fila.datos.imagen = publica;
    }
    const fin = new Date().toISOString();
    const r = await real
      .from("rutinas_corridas")
      .insert({ id: corridaId, tipo: "agendas", ciudad: ciudad.slug, tope_usd: 0.01, gasto_usd: 0, creado_por: autor, parametros: { carga: "manual", fuente }, estado: "terminada", inicio: ahora.toISOString(), fin, resumen: resumenDeCarga(armado.filas, basename(carpeta), preparadas.size, armado.artistas) })
      .select("id")
      .single();
    if (r.error) throw new Error(`No se pudo crear la corrida: ${r.error.message}`);
    const p = await real.from("propuestas").insert(armado.filas);
    if (p.error) {
      await real.from("rutinas_corridas").delete().eq("id", corridaId);
      for (const destino of subidas.values()) await almacen.borrar?.(destino);
      throw new Error(`No se pudieron guardar las propuestas (no quedó nada): ${p.error.message}`);
    }
    escrita = corridaId;
  }

  const lineas = lineasDeInforme({ simular, carpeta, ciudad: ciudad.nombre, zona: ciudad.zona, corrida: escrita, filas: armado.filas, comprobadas, errores: armado.errores, notas: armado.notas, artistas: armado.artistas });
  if (escrita) lineas.push("", "## Siguiente paso", "", "```", `node scripts/instituciones/correr.mjs aceptar-corrida ${escrita} --autor ${autor} --simular`, `node scripts/instituciones/correr.mjs aceptar-corrida ${escrita} --autor ${autor}`, "```");
  else if (!simular && falla) lineas.push("", "No se escribió nada: corrige lo de arriba y vuelve a correr.");
  console.log(lineas.join("\n"));
  const entraron = escrita ? armado.filas.map((x) => ({ id: x.id, nombre: String(x.datos.titulo ?? x.datos.nombre ?? "") })) : [];
  console.log(`\nInforme: ${guardarInforme(salida, "proponer", lineas, entraron, simular || !escrita)}`);
  if (falla) process.exit(1);
}

if (/^proponer\.(m?js|ts)$/.test(basename(process.argv[1] ?? ""))) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
