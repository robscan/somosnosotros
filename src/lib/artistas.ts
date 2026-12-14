import { compararEventos } from "./agenda";
import { CIUDAD_INICIAL, ciudadCanonica } from "./ciudad";
import { esUuid, limpiar } from "./formulario";
import { enlacesDesdeJson, type Enlace } from "./enlaces";
import { formatearCuando } from "./fechas";
import { cuandoDePeriodo } from "./claseEvento";
import type { Clase } from "./eventos";
import { imagenPermitida } from "./imagenes";
import { normalizarNombre } from "./lugares";
import type { NovedadRecienteArtista } from "./novedadesArtista";
import type { Origen } from "./origen";
import { LIMITES_ARTISTA } from "./limites";

/** Qué hace: lista cerrada; "por_completar" es el artista creado con solo el nombre desde el alta de un evento. */
export const DISCIPLINAS = [
  { valor: "musica", etiqueta: "Música" },
  { valor: "teatro", etiqueta: "Teatro" },
  { valor: "danza", etiqueta: "Danza" },
  { valor: "artes_visuales", etiqueta: "Artes visuales" },
  { valor: "letras", etiqueta: "Letras" },
  { valor: "cine", etiqueta: "Cine" },
  { valor: "circo", etiqueta: "Artes circenses" },
  { valor: "otro", etiqueta: "Otro" },
] as const;
export type Disciplina = (typeof DISCIPLINAS)[number]["valor"] | "por_completar";

export const TIPOS_ARTISTA = [
  { valor: "solista", etiqueta: "Solista" },
  { valor: "grupo", etiqueta: "Grupo" },
  { valor: "colectivo", etiqueta: "Colectivo" },
] as const;
export type TipoArtista = (typeof TIPOS_ARTISTA)[number]["valor"];

export { LIMITES_ARTISTA } from "./limites";

/** Umbral a partir del cual aparecen los chips de disciplina (decisión 2). */
export const UMBRAL_CHIPS_ARTISTAS = 12;

export type ArtistaResumen = {
  id: string;
  /** La dirección legible (/artistas/<slug>): se pone sola al crear la ficha y no cambia si cambia el nombre. */
  slug: string;
  nombre: string;
  disciplina: Disciplina;
  detalle: string | null;
  tipo: TipoArtista;
  foto: string | null;
  /** Última publicación visible y vigente, cuando esta lista carga los sellos (OL-275). */
  novedad?: NovedadRecienteArtista | null;
};

/** La fecha más cercana de un artista: qué día y dónde. */
/** `fin` y `clase` (OL-528): una exposición ya abierta no es «próxima», dice hasta cuándo. Opcionales: quien no los lee sigue como antes. */
export type ProximaFecha = { id: string; inicio: string; sitio: string; zona: string; fin?: string | null; clase?: Clase | null };

export type ArtistaLista = ArtistaResumen & { proxima: ProximaFecha | null };

export type Artista = ArtistaResumen & {
  /** Imagen ancha de la cabecera (OL-247); sin ella, el símbolo SN. */
  portada: string | null;
  /** Autor y licencia de la portada, si no es de la ficha (OL-491; `lib/creditoFoto`). Solo llega donde se pide. */
  portada_credito?: string | null;
  descripcion: string | null;
  ciudad: string;
  /** Enlaces y redes reconocidos (lib/enlaces); en la base es JSON. */
  redes: Enlace[];
  creado_por: string | null;
  visible: boolean;
  /** De qué catálogo externo se trajo la ficha (por confirmar), o null si la registró alguien aquí. */
  origen: Origen | null;
};

/** Un artista elegido en el renglón Quién: ya registrado (con id) o por crear con solo el nombre. */
export type QuienItem = { id?: string; nombre: string };

/**
 * La dirección de la ficha: el slug si ya lo trae (todas las fichas nuevas y las 538 existentes lo tienen desde la
 * migración `20260922140000_artistas_slug`), y el UUID solo como respaldo (una fila leída sin ese campo). Las rutas
 * viejas `/artistas/<uuid>` siguen resolviendo con un redirect 308 a esta misma dirección (OL-114, doc 24).
 */
export function hrefArtista(a: { id: string; slug?: string | null }): string {
  return `/artistas/${a.slug || a.id}`;
}

/** La página del letrero para imprimir, junto a la ficha (OL-159, doc 40e). */
export function hrefLetreroArtista(a: { id: string; slug?: string | null }): string {
  return `${hrefArtista(a)}/letrero`;
}

/** El nombre del archivo cuando se descarga el QR de la ficha como PNG (OL-159, doc 40e): siempre `<slug>-qr.png`,
 * para que quien lo reciba sepa de quién es sin abrirlo. */
export function nombreArchivoQr(slug: string): string {
  return `${slug}-qr.png`;
}

/** Los dos textos fijos del letrero para imprimir (OL-159, doc 40e): "Soy <nombre>" y la invitación a seguir. */
export function textoLetrero(nombre: string): { titulo: string; subtitulo: string } {
  return { titulo: `Soy ${nombre}`, subtitulo: "Sígueme en somosnosotros.org" };
}

export function etiquetaDisciplina(d: string): string {
  return DISCIPLINAS.find((x) => x.valor === d)?.etiqueta ?? "Por completar";
}

/**
 * OL-206, docs/rediseno/15 (decisión 11): la pregunta de la subcategoría lleva el nombre propio de la
 * disciplina elegida — "¿Qué tipo de artes visuales?", "¿Qué tipo de música?" — en vez de una genérica.
 */
export function preguntaSubcategoria(d: Disciplina): string {
  return `¿Qué tipo de ${etiquetaDisciplina(d).toLowerCase()}?`;
}
export function etiquetaTipoArtista(t: string): string {
  return TIPOS_ARTISTA.find((x) => x.valor === t)?.etiqueta ?? "Solista";
}

/** "Son huasteco · Grupo" · "Música · Solista" · "Ficha por completar" (creado solo con el nombre). */
export function etiquetaArtista(a: Pick<ArtistaResumen, "disciplina" | "detalle" | "tipo">): string {
  if (a.disciplina === "por_completar" && !a.detalle) return "Ficha por completar";
  const hace = a.detalle ? a.detalle.charAt(0).toUpperCase() + a.detalle.slice(1) : etiquetaDisciplina(a.disciplina);
  return `${hace} · ${etiquetaTipoArtista(a.tipo)}`;
}

/** «Mis artistas» en Mi perfil (OL-154, doc 40b): sin ninguno ligado, el bloque entero no se pinta. */
export function conArtistasLigados<T>(artistas: T[]): T[] | null {
  return artistas.length > 0 ? artistas : null;
}

/** Del nombre se deduce si es grupo o colectivo (decisión 4): "Los Vecinos", "Trío Xochitl", "Colectivo Barro Vivo". */
export function deducirTipoArtista(nombre: string): TipoArtista | null {
  const n = normalizarNombre(nombre);
  if (/^colectivo\b/.test(n)) return "colectivo";
  if (/^(los|las|trio|cuarteto|quinteto|banda|compania|orquesta|ensamble|dueto|duo|coro|grupo|sonora|mariachi|conjunto|ballet)\b/.test(n)) return "grupo";
  return null;
}

/**
 * Del nombre se deduce qué hace (decisión 4 de docs/rediseno/15): "Ballet Folclórico" baila, "Compañía de Teatro" actúa,
 * "Coro", "Orquesta" o "Mariachi" tocan. Sin pista, null: no se adivina (OL-299; un pintor que solo escribe su nombre no
 * es músico) y quien registra elige la disciplina.
 */
export function deducirDisciplina(nombre: string): Disciplina | null {
  const n = normalizarNombre(nombre);
  if (/\b(teatro|teatral|titeres|clown|payas[oa]s?)\b/.test(n)) return "teatro";
  if (/\b(danza|ballet|bailarin[a]?|bailes?)\b/.test(n)) return "danza";
  if (/\b(cine|cineclub|filmes?|documental(es)?)\b/.test(n)) return "cine";
  if (/\b(circo|circense|malabar(es|istas?)|acrobat[ai]s?)\b/.test(n)) return "circo";
  if (/\b(grabado|grafica|pintura|escultura|fotografia|ceramica|muralis[mt][oa]s?|ilustracion)\b/.test(n)) return "artes_visuales";
  if (/\b(poesia|poetas?|letras|literari[oa]|narrador(a|es)?|cuentacuentos)\b/.test(n)) return "letras";
  if (/\b(musica|musical(es)?|orquesta|coro|mariachi|banda|trio|cuarteto|quinteto|sonora|ensamble|cantautor(a|es)?|cantante|rock|jazz)\b/.test(n)) return "musica";
  return null;
}

/** Cuántos artistas trae cada página de la lista; "Ver más" suma otros tantos. */
export const PAGINA_ARTISTAS = 100;

/**
 * Lo que va en la URL de /artistas: la ciudad (slug; ausente = la inicial), qué hacen (`hace`), qué en concreto
 * (`que`) y cuántos se ven (`n`). La letra de la tira no filtra ni vive en la URL (corrección del founder, 2026-09-19):
 * es un acceso directo, no un filtro; tocarla puede pedir más `n` para que su grupo esté cargado. Buscar por nombre es
 * la lupa de la barra (`/buscar`).
 */
export type FiltroUrlArtistas = { ciudad?: string | null; hace?: string | null; que?: string | null; n?: number | null };

/** La URL de la lista con un filtro; sin parámetros vacíos, para que el enlace sea limpio y compartible. */
export function hrefArtistas(f: FiltroUrlArtistas): string {
  const p = new URLSearchParams();
  if (f.ciudad && f.ciudad !== CIUDAD_INICIAL.slug) p.set("ciudad", f.ciudad);
  if (f.hace) p.set("hace", f.hace);
  if (f.que) p.set("que", f.que);
  if (f.n && f.n > PAGINA_ARTISTAS) p.set("n", String(f.n));
  const s = p.toString();
  return s ? `/artistas?${s}` : "/artistas";
}

/** Lee el filtro de la URL con valores seguros: la disciplina debe existir; `n` es un múltiplo de la página. */
export type FiltroLeido = { hace: string | null; que: string | null; n: number };
export function filtroDesdeUrl(p: { hace?: string; que?: string; n?: string }): FiltroLeido {
  const hace = p.hace && DISCIPLINAS.some((d) => d.valor === p.hace) ? p.hace : null;
  const n = Number(p.n);
  return { hace, que: hace && p.que?.trim() ? p.que.trim().slice(0, 60) : null, n: Number.isInteger(n) && n > PAGINA_ARTISTAS ? Math.min(n, 5000) : PAGINA_ARTISTAS };
}

/** Una subcategoría (detalle) ya usada en una disciplina, tal como la trae `subcategorias_de` (migración OL-101). */
export type Subcategoria = { detalle: string; artistas: number };

/**
 * Al escribir una subcategoría nueva, ¿ya existe una parecida? (OL-101, docs/rediseno/27): evita "foto",
 * "Fotografia" y "fotografía" como tres subcategorías distintas. Compara formas normalizadas (sin acentos
 * ni mayúsculas, el mismo criterio que evita artistas duplicados): igual, o una es el principio de la otra
 * (mínimo 3 letras, para no confundir "cine" con "circo"). Con exactamente lo mismo ya escrito, no hay nada
 * que sugerir.
 */
export function subcategoriaParecida<T extends Subcategoria>(existentes: T[], escrito: string): T | null {
  const norm = normalizarNombre(escrito);
  if (norm.length < 2) return null;
  let mejor: T | null = null;
  let mejorPeso = -1;
  for (const e of existentes) {
    const en = normalizarNombre(e.detalle);
    if (!en) continue;
    let peso = -1;
    if (en === norm) peso = 100;
    else if (norm.length >= 3 && (en.startsWith(norm) || norm.startsWith(en))) peso = 50 - Math.abs(en.length - norm.length);
    if (peso > mejorPeso) {
      mejorPeso = peso;
      mejor = e;
    }
  }
  if (mejor && normalizarNombre(mejor.detalle) === norm && mejor.detalle === escrito.trim()) return null;
  return mejor;
}

/**
 * "Qué hace" en dos pasos (OL-206, docs/rediseno/15 decisión 11): paso 1 = elegir la disciplina entre todas;
 * paso 2 = con una ya elegida, se ocultan las demás, queda su ✕ y, bajo una línea, se
 * pregunta la subcategoría. Estas funciones son la lógica pura del cambio de paso, sin nada de React, para
 * poder probarla sin montar el formulario.
 */
export type PasoQueHace = 1 | 2;

/** El renglón está en el paso 2 en cuanto hay una disciplina elegida a mano (por tocar un chip o, al editar,
 *  la que ya traía la ficha); sin elegir a mano, aunque el nombre deduzca una, sigue en el paso 1. */
export function pasoQueHace(disciplinaElegida: Disciplina | ""): PasoQueHace {
  return disciplinaElegida ? 2 : 1;
}

/**
 * Cuántas subcategorías ya usadas se ofrecen como chips en «¿Qué tipo de …?» del alta por pasos (OL-316; prototipo firmado
 * `lugar-artista-por-pasos.html`, decisión 5 del acta, bitácora 342): las más usadas, que caben en una pantalla de 320 sin empujar el pie.
 * Las demás (hasta las 40 de `subcategorias_de`) siguen sirviendo a «Otra…» para sugerir una parecida antes de crear otra.
 */
export const SUBCATEGORIAS_A_LA_VISTA = 8;

/**
 * La subcategoría que el nombre ya dice, entre las ya usadas en su disciplina (OL-316): «Compañía de Teatro La Rendija» es «Compañía de
 * teatro», «Los Títeres de Ana» es «Títeres». Solo una subcategoría escrita entera como palabras del nombre (de 4 letras o más) y que no es el
 * nombre de la disciplina misma («Teatro» en teatro no dice nada nuevo); la primera, que es la más usada. Sin coincidencia, null: no se adivina.
 */
export function deducirSubcategoria(nombre: string, disciplina: Disciplina, subcategorias: readonly Subcategoria[]): string | null {
  const n = ` ${normalizarNombre(nombre)} `;
  const propia = normalizarNombre(etiquetaDisciplina(disciplina));
  for (const s of subcategorias) {
    const clave = normalizarNombre(s.detalle);
    if (clave.length >= 4 && clave !== propia && n.includes(` ${clave} `)) return s.detalle;
  }
  return null;
}

/** Lo que se comparte de un artista: su dirección en el sitio y «Nombre · Qué hace · Solista». El mismo en la ficha y en «Publicado» (OL-316). */
export function compartirArtista(a: Pick<ArtistaResumen, "id" | "slug" | "nombre" | "disciplina" | "detalle" | "tipo">): { url: string; texto: string } {
  return { url: `https://somosnosotros.org${hrefArtista(a)}`, texto: `${a.nombre} · ${etiquetaArtista(a)}` };
}

/** Al tocar un chip de disciplina en el paso 1: la elige y suelta cualquier subcategoría de una anterior. */
export function alElegirDisciplina(d: Disciplina): { disciplinaElegida: Disciplina; detalle: string; otraAbierta: boolean } {
  return { disciplinaElegida: d, detalle: "", otraAbierta: false };
}

/** La ✕ del chip elegido (paso 2): deshace los dos pasos completos — vuelven todas las disciplinas y se
 *  borra la subcategoría, exactamente como si no se hubiera tocado nada. */
export function alQuitarDisciplina(): { disciplinaElegida: ""; detalle: string; otraAbierta: boolean } {
  return { disciplinaElegida: "", detalle: "", otraAbierta: false };
}

/** Elegir una subcategoría ya usada (un chip, o "Usar esa" sobre una parecida): fija el detalle y suelta
 *  "Otra…" si estaba abierta. Quien la llama cierra además el renglón (mismo resultado en toda disciplina
 *  que tenga subcategorías: el valor del renglón queda, por ejemplo, "Artes visuales · Grabado"). */
export function alElegirSubcategoria(detalle: string): { detalle: string; otraAbierta: false } {
  return { detalle, otraAbierta: false };
}

/** El registrado cuyo nombre es igual al escrito (sin acentos ni mayúsculas), si lo hay. */
export function artistaIgual<T extends { nombre: string }>(artistas: T[], nombre: string): T | null {
  const q = normalizarNombre(nombre);
  if (!q) return null;
  return artistas.find((a) => normalizarNombre(a.nombre) === q) ?? null;
}

/** "Próximo: hoy · 19:30 · Casa Ocho Ventanas", con la hora de la zona del evento. */
export function textoProximaFecha(f: ProximaFecha, ahora: Date = new Date()): string {
  // «Próximo:» es solo para lo que no ha empezado (OL-528). Una exposición o un festival ya abiertos dicen hasta cuándo, como en «Con eventos esta
  // semana» («Hasta el vie 8 de ene»); un evento que ya empezó, su día y su hora, sin «Próximo».
  if (Date.parse(f.inicio) <= ahora.getTime()) {
    const enCurso = f.clase === "exposicion" || f.clase === "festival" ? cuandoDePeriodo({ inicio: f.inicio, fin: f.fin ?? null, zona: f.zona, clase: f.clase }, ahora) : formatearCuando(f.inicio, null, ahora, f.zona);
    return `${enCurso} · ${f.sitio}`;
  }
  const cuando = formatearCuando(f.inicio, null, ahora, f.zona);
  return `Próximo: ${cuando.charAt(0).toLowerCase()}${cuando.slice(1)} · ${f.sitio}`;
}

/** Una fecha de un artista como llega de la base: el evento, con el título que desempata, y dónde es. */
export type FechaDeArtista = { artista_id: string; evento: ProximaFecha & { titulo: string } };

/**
 * Une artistas con su fecha más próxima: la primera en orden de agenda (hora, título, id), llegue como llegue de la base.
 * Tomar la primera fila que llegaba no bastaba: la base no garantiza ese orden y un artista con dos fechas podía mostrar
 * la que no es la más próxima (bitácora 063).
 */
export function conProximaFecha<T extends { id: string }>(artistas: T[], fechas: FechaDeArtista[]): (T & { proxima: ProximaFecha | null })[] {
  const proxima = new Map<string, ProximaFecha>();
  for (const { artista_id, evento: e } of [...fechas].sort((a, b) => compararEventos(a.evento, b.evento))) if (!proxima.has(artista_id)) proxima.set(artista_id, { id: e.id, inicio: e.inicio, sitio: e.sitio, zona: e.zona, fin: e.fin ?? null, clase: e.clase ?? null });
  return artistas.map((a) => ({ ...a, proxima: proxima.get(a.id) ?? null }));
}

/** "Con Los Vecinos y Trío Xochitl" (los nombres se enlazan en la página; aquí solo la unión). */
export function unirNombres(nombres: string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? "";
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/** El renglón Quién viaja como JSON en un campo oculto: se valida, se limpia y se quitan repetidos. */
export function quienDesdeJson(texto: FormDataEntryValue | string | null | undefined): QuienItem[] {
  if (typeof texto !== "string" || !texto.trim()) return [];
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return [];
  }
  if (!Array.isArray(crudo)) return [];
  const vistos = new Set<string>();
  const out: QuienItem[] = [];
  for (const x of crudo) {
    if (!x || typeof x !== "object") continue;
    const nombre = String((x as { nombre?: unknown }).nombre ?? "").trim().replace(/\s+/g, " ").slice(0, LIMITES_ARTISTA.nombre);
    const id = (x as { id?: unknown }).id;
    const clave = normalizarNombre(nombre);
    if (!clave || vistos.has(clave)) continue;
    vistos.add(clave);
    out.push(esUuid(id) ? { id, nombre } : { nombre });
    if (out.length === 6) break;
  }
  return out;
}

export type DatosArtista = {
  nombre: string;
  disciplina: Disciplina;
  detalle: string | null;
  tipo: TipoArtista;
  descripcion: string | null;
  foto: string | null;
  portada: string | null;
  redes: Enlace[];
  /** La ciudad del renglón Ciudad (de entrada, la elegida en Artistas); vacía, la inicial. */
  ciudad: string;
};
export type ErroresArtista = Partial<Record<"nombre" | "disciplina" | "tipo" | "detalle" | "descripcion" | "foto" | "portada" | "credito" | "enlaces", string>>;


/** `esAdmin` viene siempre del rol real de la sesión (la acción de servidor lo comprueba); `fotoActual` es la
 *  que ya estaba guardada, para no romper una edición que reenvía sin tocarla la foto de una ficha importada
 *  de otro dominio (S-01, docs/rediseno/46); `alta` es el alta de una ficha nueva, que exige la disciplina (OL-299). */
export type OpcionesValidarArtista = { esAdmin?: boolean; fotoActual?: string | null; portadaActual?: string | null; alta?: boolean };

export function validarArtista(
  entrada: Record<string, FormDataEntryValue | null | undefined>,
  opciones: OpcionesValidarArtista = {},
): { datos: DatosArtista; errores: ErroresArtista } {
  const redes = enlacesDesdeJson(entrada.enlaces);
  const disciplina = (limpiar(entrada.disciplina) || "por_completar") as Disciplina;
  const tipo = (limpiar(entrada.tipo) || "solista") as TipoArtista;
  const datos: DatosArtista = {
    nombre: limpiar(entrada.nombre),
    disciplina,
    detalle: limpiar(entrada.detalle) || null,
    tipo,
    descripcion: limpiar(entrada.descripcion) || null,
    foto: limpiar(entrada.foto) || null,
    portada: limpiar(entrada.portada) || null,
    redes,
    ciudad: ciudadCanonica(limpiar(entrada.ciudad)) || CIUDAD_INICIAL.nombre,
  };
  const errores: ErroresArtista = {};
  if (!datos.nombre) errores.nombre = "Escribe el nombre de artista o grupo.";
  else if (datos.nombre.length > LIMITES_ARTISTA.nombre) errores.nombre = `Máximo ${LIMITES_ARTISTA.nombre} caracteres.`;
  if (!DISCIPLINAS.some((d) => d.valor === disciplina)) {
    // Editar una ficha por completar la deja como está; solo el alta exige elegir (OL-299).
    if (disciplina !== "por_completar") errores.disciplina = "Elige qué hace.";
    else if (opciones.alta) errores.disciplina = "Falta la disciplina.";
  }
  if (!TIPOS_ARTISTA.some((t) => t.valor === tipo)) errores.tipo = "Elige si es solista, grupo o colectivo.";
  if (datos.detalle && datos.detalle.length > LIMITES_ARTISTA.detalle) errores.detalle = `Máximo ${LIMITES_ARTISTA.detalle} caracteres.`;
  if (datos.descripcion && datos.descripcion.length > LIMITES_ARTISTA.descripcion) errores.descripcion = `Máximo ${LIMITES_ARTISTA.descripcion} caracteres.`;
  if (datos.foto && !imagenPermitida(datos.foto, { esAdmin: !!opciones.esAdmin, actual: opciones.fotoActual })) errores.foto = "La foto no se subió bien. Intenta de nuevo.";
  if (datos.portada && !imagenPermitida(datos.portada, { esAdmin: !!opciones.esAdmin, actual: opciones.portadaActual })) errores.portada = "La portada no se subió bien. Intenta de nuevo.";
  if (redes.some((e) => e.url.length > 300)) errores.enlaces = "Hay un enlace demasiado largo.";
  return { datos, errores };
}
