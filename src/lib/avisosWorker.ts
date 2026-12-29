import "server-only";
import { createClient } from "@supabase/supabase-js";
import { avisoDeFinde, avisoDeResumen, contenidoCorreo, contenidoPush, contenidoPushAdmin, cuerpoPush, type Cambio, type ContenidoFinde, type ContenidoResumen, type EventoParaAviso, type TipoCola } from "./avisos";
import { urlBaja } from "./baja";
import { cuerpoCorreo, enviarCorreoIdempotente, type ResultadoEnvio } from "./correo";
import { elegirFinDeSemana, type EleccionFinde } from "./finDeSemana";
import { cargarFinde, type PersonaFinde } from "./finDeSemanaServidor";
import { slugDeCiudad } from "./ciudad";
import { codigoSeguro, enviarPush } from "./push";
import { clienteAdmin } from "./supabase/admin";
import { configPublica } from "./config";

export type Claim = { id: string; token: string; lease_hasta: string };
export type Entrega = { id: string; job_id: string; usuario_id: string; canal: "correo" | "push";
  cuerpo: string | null; cambio: Cambio;
  creado_en: string; vence: string; suscripcion: unknown;
  /** OL-480: por qué le llega (`artista:<nombre>` o `lugar`, de `avisos_entregas.motivo`), la descripción y la dirección del lugar (públicas). */
  motivo?: string | null; descripcion?: string | null; direccion?: string | null }
  /** «Tu fin de semana» (OL-547) y el resumen de lo que sigue (OL-549) no son de un evento: traen lo de esa persona. */
  & ({ tipo: TipoCola; evento: EventoParaAviso } | { tipo: "fin_de_semana"; evento: null; finde: ContenidoFinde } | { tipo: "resumen"; evento: null; resumen: ContenidoResumen });

/** ¿Va a la app del iPhone (un token APNs) o a un navegador? La entrega lo sabe por la forma de su suscripción. */
export function aparatoDe(suscripcion: unknown): "app" | "web" {
  return !!suscripcion && typeof suscripcion === "object" && "apns" in suscripcion ? "app" : "web";
}
export type DependenciasAvisos = {
  rpc: <T>(nombre: string, args?: Record<string, unknown>, timeoutMs?: number) => Promise<T>;
  correoDe: (id: string, timeoutMs?: number) => Promise<string>;
  correo: typeof enviarCorreoIdempotente;
  // Un endpoint de navegador (Web Push) o, dentro de la app de iPhone, un token APNs (dispositivos_apns): `enviarPush`
  // (push.ts) distingue la forma de `suscripcion` sin que este worker necesite saberlo (OL-213, bitácora 242).
  push: typeof enviarPush;
  baja: (id: string) => string;
  /** OL-547: lo que hay ese fin de semana en una ciudad y qué está destacado. */
  finde: (ciudad: string, zona: string, semana: string, ahora: Date) => Promise<Pick<EleccionFinde, "eventos" | "semana" | "destacados">>;
  ahora: () => number;
};

function dependencias(): DependenciasAvisos {
  const admin = clienteAdmin();
  const url = configPublica().supabaseUrl;
  const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!admin || !url || !llave) throw new Error("avisos_sin_config");
  return {
    rpc: async <T>(nombre: string, args?: Record<string, unknown>, timeoutMs = 5_000) => {
      const { data, error } = await admin.rpc(nombre, args).abortSignal(AbortSignal.timeout(timeoutMs));
      // Qué llamada y qué código de PostgREST/Postgres (p. ej. 57014 = tiempo agotado), nunca el mensaje ni los datos.
      if (error) throw new Error(codigoSeguro(`avisos_base_${nombre.replace(/^avisos_/, "")}${error.code ? `_${error.code}` : ""}`));
      return data as T;
    },
    correoDe: async (id, timeoutMs = 5_000) => {
      // Auth Admin no acepta signal por llamada. Cliente acotado a esta consulta,
      // sin cambiar el fetch compartido de los otros tres workers.
      const signal = AbortSignal.timeout(timeoutMs);
      const auth = createClient(url, llave, { auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: (input, init) => fetch(input, { ...init,
          signal: AbortSignal.any([signal, ...(init?.signal ? [init.signal] : [])]) }) } });
      const resultado = await conPlazo(auth.auth.admin.getUserById(id), timeoutMs);
      if (resultado.error) throw new Error("avisos_auth");
      const user = resultado.data.user;
      if (!user?.email || !user.email_confirmed_at) throw new Error("avisos_sin_correo_confirmado");
      return user.email;
    },
    correo: enviarCorreoIdempotente, push: enviarPush, ahora: Date.now,
    finde: (ciudad, zona, semana, ahora) => cargarFinde(admin, ciudad, zona, semana, ahora),
    baja: (id) => {
      return urlBaja(id, llave);
    },
  };
}

async function conPlazo<T>(promesa: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([promesa, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("avisos_timeout")), ms); })]); }
  finally { clearTimeout(timer); }
}

/**
 * OL-476 (bitácora 508): el motivo real de una excepción, corto y sin datos personales, en vez de `worker_dependencia`
 * (que escondió 12 entregas a la app de iPhone). Los errores propios de este archivo ya traen un código
 * (`avisos_base`, `avisos_auth`, `avisos_timeout`, `avisos_presupuesto`…); cualquier otro queda como `excepcion_<clase>`.
 */
export function codigoDeExcepcion(e: unknown): string {
  const mensaje = e instanceof Error ? e.message : "";
  if (/^[a-z0-9_]{1,60}$/.test(mensaje)) return mensaje;
  return codigoSeguro(`excepcion_${e instanceof Error ? e.name : typeof e}`);
}

/** Al registro va la clase y el mensaje, sin el cuerpo del aviso, correos, tokens ni direcciones (pueden venir citados en el mensaje). */
export function mensajeSeguro(e: unknown): string {
  const nombre = e instanceof Error ? e.name : typeof e;
  const mensaje = e instanceof Error ? e.message : "";
  const limpio = mensaje
    .replace(/"[^"]*"|'[^']*'|`[^`]*`/g, "…")
    .replace(/[^\s@]+@[^\s@]+/g, "…")
    .replace(/https?:\/\/\S+/g, "…")
    .replace(/[0-9a-fA-F-]{32,}/g, "…")
    .slice(0, 200);
  return `${nombre}: ${limpio}`;
}

function plazo(d: DependenciasAvisos, fin: number, reserva = 0, maximo = 5_000) {
  const ms = Math.floor(Math.min(maximo, fin - d.ahora() - reserva));
  if (ms < 1) throw new Error("avisos_presupuesto");
  return ms;
}

export async function procesarEntrega(c: Claim, d: DependenciasAvisos, fin = d.ahora() + 40_000): Promise<boolean> {
  const args = { p_id: c.id, p_token: c.token };
  const rpc = <T>(nombre: string, a: Record<string, unknown>) => d.rpc<T>(nombre, a, plazo(d, fin, 1_000));
  const terminar = (r: ResultadoEnvio) => d.rpc<boolean>("avisos_terminar", { ...args, p_resultado: r.estado, p_codigo: codigoSeguro(r.codigo) }, plazo(d, fin));
  try {
    const entrega = await rpc<Entrega | null>("avisos_autorizar", args);
    if (!entrega) return false;
    let cuerpo = entrega.cuerpo;
    if (entrega.tipo === "fin_de_semana") {
      cuerpo ??= JSON.stringify(avisoDeFinde(entrega.finde, aparatoDe(entrega.suscripcion), entrega.job_id));
    } else if (entrega.tipo === "resumen") {
      cuerpo ??= JSON.stringify(avisoDeResumen(entrega.resumen, aparatoDe(entrega.suscripcion), entrega.job_id, new Date(entrega.creado_en)));
    } else if (entrega.canal === "correo") {
      // Auth falla cerrado en CADA intento, tambien con un cuerpo ya persistido.
      const para = await d.correoDe(entrega.usuario_id, plazo(d, fin, 1_000));
      if (cuerpo && (JSON.parse(cuerpo) as { to: string[] }).to[0] !== para) {
        await terminar({ estado: "descartada", codigo: "correo_cambio" }); return false;
      }
      if (!cuerpo) {
        const bajaUrl = d.baja(entrega.usuario_id);
        cuerpo = cuerpoCorreo({ para, ...contenidoCorreo(entrega.tipo, entrega.evento, entrega.cambio, new Date(entrega.creado_en), bajaUrl), bajaUrl });
      }
    } else if (!cuerpo) {
      const forma = contenidoPush(entrega.tipo, entrega.evento, entrega.cambio, new Date(entrega.creado_en),
        { motivo: entrega.motivo, descripcion: entrega.descripcion, direccion: entrega.direccion });
      cuerpo = JSON.stringify(cuerpoPush(forma, aparatoDe(entrega.suscripcion), entrega.job_id));
    }
    // La confirmacion durable precede a cualquier efecto externo. Un timeout aqui NO envia.
    cuerpo = await rpc<string | null>("avisos_preparar", { ...args, p_cuerpo: cuerpo });
    if (!cuerpo) return false;
    const vigente = await rpc<Entrega | null>("avisos_autorizar", args);
    if (!vigente || d.ahora() >= Date.parse(c.lease_hasta) - 15_000 || d.ahora() >= Date.parse(vigente.vence)) return false;
    const ttl = (Date.parse(vigente.vence) - d.ahora()) / 1000;
    const signal = AbortSignal.timeout(plazo(d, Math.min(fin, Date.parse(c.lease_hasta) - 15_000, Date.parse(vigente.vence)), 1_000, 8_000));
    const resultado = vigente.canal === "correo"
      ? await d.correo(cuerpo, `aviso/${c.id}`, signal)
      : await d.push(vigente.suscripcion, cuerpo, ttl, signal);
    // Si se pierde este ACK, el lease se recupera: misma clave/cuerpo de correo.
    const confirmado = await terminar(resultado);
    return confirmado && resultado.estado === "enviada";
  } catch (e) {
    const codigo = codigoDeExcepcion(e);
    console.error(`avisos: la entrega se aplaza (${codigo}) · ${mensajeSeguro(e)}`);
    try { await terminar({ estado: "reintentar", codigo }); } catch { /* El lease conserva la recuperacion. */ }
    return false;
  }
}

/**
 * OL-547 (bitácora 581): crea los avisos «Tu fin de semana» que tocan ahora. La base dice a quién (`avisos_finde_pendientes`: jueves de 7 a 9 pm en la
 * zona de su ciudad, con la palanca encendida, un aparato vivo y sin el de esta semana), aquí se le eligen los tres planes y la base los crea, uno por
 * persona y semana (`avisos_finde_crear`). Quien no junta tres se vuelve a mirar en la siguiente pasada: si alguien publica a las 7:30, le llega. Lo de
 * cada ciudad se lee una vez por pasada.
 */
export async function crearFinesDeSemana(d: DependenciasAvisos, hasta: number): Promise<number> {
  const deCiudad = new Map<string, Promise<Awaited<ReturnType<DependenciasAvisos["finde"]>> | null>>();
  const ahora = new Date(d.ahora());
  let creados = 0;
  let despues: string | null = null;
  while (d.ahora() < hasta - 1_000) {
    const personas: PersonaFinde[] = await d.rpc<PersonaFinde[]>("avisos_finde_pendientes", { p_despues: despues }, plazo(d, hasta));
    if (!personas?.length) break;
    const avisos: { usuario_id: string; semana: string; ciudad: string; contenido: ContenidoFinde }[] = [];
    for (const p of personas) {
      if (!deCiudad.has(p.ciudad)) deCiudad.set(p.ciudad, d.finde(p.ciudad, p.zona, p.semana, ahora).catch((e) => {
        // Una ciudad que no se pudo leer no deja sin aviso a las demás; se intenta otra vez en cinco minutos.
        console.error(`avisos: no se pudo leer un fin de semana (${codigoDeExcepcion(e)})`);
        return null;
      }));
      const lectura = await deCiudad.get(p.ciudad);
      if (!lectura) continue;
      const planes = elegirFinDeSemana({ ...lectura, motivos: p.motivos, fuera: new Set(p.fuera), ahora });
      if (planes) avisos.push({ usuario_id: p.usuario_id, semana: p.semana, ciudad: p.ciudad, contenido: { ciudad: slugDeCiudad(p.ciudad), planes } });
    }
    if (avisos.length) creados += await d.rpc<number>("avisos_finde_crear", { p_avisos: avisos }, plazo(d, hasta));
    if (personas.length < 100) break;
    despues = personas[personas.length - 1].usuario_id;
  }
  return creados;
}

/**
 * OL-549 (bitácora 582): crea los avisos de lo nuevo de lo que sigue cada quien, uno por persona. A quién, cuándo y qué lo dice todo la base
 * (`avisos_resumen_crear`); aquí solo se le pide seguir, de cien en cien personas.
 */
export async function crearResumenes(d: DependenciasAvisos, hasta: number): Promise<number> {
  let creados = 0;
  let sigue: string | null = null;
  do {
    const r: { creados: number; sigue: string | null } = await d.rpc("avisos_resumen_crear", { p_despues: sigue }, plazo(d, hasta));
    creados += r.creados;
    sigue = r.sigue;
  } while (sigue && d.ahora() < hasta - 1_000);
  return creados;
}

/** Presupuesto local mas cuatro slots SQL globales. No depende de que after sobreviva. */
export async function drenarAvisos(opciones: { ms?: number; recordatorios?: boolean } = {}, inyectadas?: DependenciasAvisos) {
  const d = inyectadas ?? dependencias();
  const fin = d.ahora() + Math.max(3_000, Math.min(40_000, opciones.ms ?? 10_000));
  const trabajoHasta = fin - 1_000; // Informe final; cada entrega reserva otro segundo para su ACK.
  if (opciones.recordatorios) {
    await d.rpc("avisos_recordatorios", undefined, plazo(d, trabajoHasta));
    // Lo elegido para cada quien, en la misma pasada: «Tu fin de semana» y lo nuevo de lo que sigue, cada uno con la mitad del tiempo que quede como mucho.
    // Si uno falla (o la base aún no lo conoce), los demás avisos salen igual.
    for (const [nombre, crear] of [["Tu fin de semana", crearFinesDeSemana], ["Lo que sigo", crearResumenes]] as const) {
      try { await crear(d, d.ahora() + (trabajoHasta - d.ahora()) / 2); }
      catch (e) { console.error(`avisos: «${nombre}» se aplaza (${codigoDeExcepcion(e)}) · ${mensajeSeguro(e)}`); }
    }
  }
  // Cada llamada avanza un cursor durable; el siguiente cron continua, sin truncar destinatarios.
  for (let i = 0; i < 10 && d.ahora() < trabajoHasta - 1_000; i++) if (!await d.rpc<boolean>("avisos_expandir", undefined, plazo(d, trabajoHasta))) break;
  let tomados = 0;
  let enviados = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (d.ahora() < trabajoHasta - 1_000 && tomados < 40) {
      tomados++;
      let c: Claim | null;
      try { c = await d.rpc<Claim | null>("avisos_tomar", undefined, plazo(d, trabajoHasta, 1_000)); }
      catch { break; } // Esperar los demas loops; nunca retornar mientras otro sigue enviando.
      if (!c) break;
      if (await procesarEntrega(c, d, trabajoHasta)) enviados++;
    }
  }));
  return { enviados, estado: await d.rpc<Record<string, number>>("avisos_estado", undefined, plazo(d, fin)) };
}

export async function intentarDrenarAvisos(): Promise<void> {
  try { await drenarAvisos({ ms: 5_000 }); }
  catch { console.error("avisos: drenaje aplazado; cola persistente"); }
}

// ---------- OL-115: aviso al administrador. Mismo cron/endpoint/worker; tablas propias
// (avisos_admin_jobs/entregas, migración 20260922150000), sin tocar avisos_jobs/avisos_entregas. ----------
export type ClaimAdmin = { id: string; token: string };
export type EntregaAdmin = { id: string; job_id: string; usuario_id: string; cuerpo: string | null;
  motivos: Record<string, number>; creado_en: string; suscripcion: unknown };

export async function procesarEntregaAdmin(c: ClaimAdmin, d: DependenciasAvisos, fin = d.ahora() + 15_000): Promise<boolean> {
  const args = { p_id: c.id, p_token: c.token };
  const rpc = <T>(nombre: string, a: Record<string, unknown>) => d.rpc<T>(nombre, a, plazo(d, fin, 500));
  const terminar = (r: ResultadoEnvio) => d.rpc<boolean>("avisos_admin_terminar", { ...args, p_resultado: r.estado, p_codigo: codigoSeguro(r.codigo) }, plazo(d, fin));
  try {
    const entrega = await rpc<EntregaAdmin | null>("avisos_admin_autorizar", args);
    if (!entrega) return false;
    let cuerpo = entrega.cuerpo;
    // Sin datos personales: el cuerpo sale solo de los conteos por motivo, nunca de un nombre o id.
    if (!cuerpo) cuerpo = JSON.stringify({ ...contenidoPushAdmin(entrega.motivos), tag: `aviso-admin-${entrega.job_id}` });
    cuerpo = await rpc<string | null>("avisos_admin_preparar", { ...args, p_cuerpo: cuerpo });
    if (!cuerpo) return false;
    const vigente = await rpc<EntregaAdmin | null>("avisos_admin_autorizar", args);
    if (!vigente) return false;
    const signal = AbortSignal.timeout(plazo(d, fin, 500, 8_000));
    const resultado = await d.push(vigente.suscripcion, cuerpo, 3_600, signal);
    const confirmado = await terminar(resultado);
    return confirmado && resultado.estado === "enviada";
  } catch (e) {
    const codigo = codigoDeExcepcion(e);
    console.error(`avisos (admin): la entrega se aplaza (${codigo}) · ${mensajeSeguro(e)}`);
    try { await terminar({ estado: "reintentar", codigo }); } catch { /* El lease conserva la recuperacion. */ }
    return false;
  }
}

/** Volumen chico (solo administradores): sin los cuatro slots SQL del motor principal, un claim a la vez basta. */
export async function drenarAvisosAdmin(opciones: { ms?: number } = {}, inyectadas?: DependenciasAvisos) {
  const d = inyectadas ?? dependencias();
  const fin = d.ahora() + Math.max(2_000, Math.min(15_000, opciones.ms ?? 8_000));
  const trabajoHasta = fin - 500;
  for (let i = 0; i < 5 && d.ahora() < trabajoHasta - 500; i++) if (!await d.rpc<boolean>("avisos_admin_expandir", undefined, plazo(d, trabajoHasta))) break;
  let enviados = 0;
  for (let tomados = 0; tomados < 10 && d.ahora() < trabajoHasta - 500; tomados++) {
    let c: ClaimAdmin | null;
    try { c = await d.rpc<ClaimAdmin | null>("avisos_admin_tomar", undefined, plazo(d, trabajoHasta, 500)); }
    catch { break; }
    if (!c) break;
    if (await procesarEntregaAdmin(c, d, trabajoHasta)) enviados++;
  }
  return { enviados };
}
