import "server-only";
import { primerNombre } from "@/lib/comunidad";
import { nombreSitio } from "@/lib/eventos";
import { diaLocal, eventoPaso, formatearCuando, inicioDelDia } from "@/lib/fechas";
import { cartelDescargable } from "@/lib/cartelDescarga";
import { configPublica } from "@/lib/config";
import { razonDelPedido } from "@/lib/instagram/semana";
import { DIAS_NOVEDADES, esNueva, hayNuevas, queCambio, queJuntos, type Novedad } from "@/lib/novedades";
import { clienteServidor } from "@/lib/supabase/servidor";

type EventoBase = { id: string; slug: string; titulo: string; inicio: string; fin: string | null; zona: string; sitio_texto: string | null; sitio_direccion: string | null; sitio_reservado: boolean; lugar: { nombre: string; portada: string | null } | { nombre: string; portada: string | null }[] | null };
/** Una fila de `lo_nuevo_de` (OL-549): el evento con lo público y `motivo`, por qué le toca (`artista:<nombre>` o `lugar:<nombre>`). */
type FilaNueva = { orden: number; nueva: boolean; motivo: string; creado_en: string; evento: EventoBase };
const uno = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
const CAMPOS = "id, slug, titulo, inicio, fin, zona, sitio_texto, sitio_direccion, sitio_reservado, lugar:lugares(nombre, portada)";

/**
 * Las novedades de una persona, calculadas (decisión 1 de docs/rediseno/13): nuevo en lo que sigue, cambios en
 * lo que va (guardados por el servidor), hoy vas y quién más va. Con `sigue` en 0 no hay nada nuevo que buscar.
 */
export async function cargarNovedades(usuarioId: string, vistasEn: string | null, ahora = new Date()): Promise<{ lista: Novedad[]; sigue: number; hay: boolean }> {
  const supabase = await clienteServidor();
  if (!supabase) return { lista: [], sigue: 0, hay: false };
  const desde = new Date(ahora.getTime() - DIAS_NOVEDADES * 86400000).toISOString();
  // Topes explícitos (una sola persona): de sobra para lo que sigue, a lo que va y sus novedades recientes;
  // guardan del corte silencioso de PostgREST en 1 000 filas sin tocar lo que hoy se ve (revisión 2026-09-14, A1).
  const [{ data: seguidos }, { data: nuevos }, { data: van }, { data: cambios }, { data: pedidos }] = await Promise.all([
    supabase.from("seguimientos").select("lugar:lugares(id), artista:artistas(id)").eq("usuario_id", usuarioId).limit(1000),
    // OL-549: qué es nuevo lo dice la base, con la misma regla que el aviso («3 nuevos de lo que sigues»): por eso lo que cuenta el aviso está aquí.
    supabase.rpc("lo_nuevo_de", { p_usuario: usuarioId, p_vistas_en: vistasEn, p_ahora: ahora.toISOString() }).order("orden").limit(500),
    supabase.from("asistencias").select(`evento:eventos!inner(${CAMPOS})`).eq("usuario_id", usuarioId).eq("estado", "voy").limit(1000),
    supabase.from("novedades").select(`detalle, creado_en, evento:eventos!inner(${CAMPOS})`).eq("usuario_id", usuarioId).gte("creado_en", desde).limit(500),
    // OL-488: lo que la administración le pidió completar para presentarla en Instagram («Pedírselo»); la base solo le da lo suyo.
    supabase.from("instagram_material_pedidos").select("id, falta, creado_en, artista:artistas(slug, nombre, foto, portada), lugar:lugares(slug, nombre, portada)").eq("usuario_id", usuarioId).gte("creado_en", desde).limit(50),
  ]);
  const sigue = ((seguidos ?? []) as { lugar: unknown; artista: unknown }[]).filter((s) => uno(s.lugar) || uno(s.artista)).length;
  const misEventos = ((van ?? []) as { evento: EventoBase | EventoBase[] }[]).map((v) => uno(v.evento)).filter((e): e is EventoBase => !!e && !eventoPaso(e.inicio, e.fin, ahora, e.zona));
  const lista: Novedad[] = [];
  const cuandoDe = (e: EventoBase) => `${formatearCuando(e.inicio, e.fin, ahora, e.zona)} · ${nombreSitio({ lugar: uno(e.lugar), sitio_texto: e.sitio_texto, sitio_direccion: e.sitio_direccion, sitio_reservado: e.sitio_reservado })}`;

  // 1. Nuevo en un lugar que sigo o nueva fecha de quien sigo, de los últimos DIAS_NOVEDADES días y sin lo que ya pasó. Con las dos razones, el artista.
  for (const { evento: e, motivo, nueva, orden, creado_en } of (nuevos ?? []) as FilaNueva[]) {
    const nombre = motivo.slice(motivo.indexOf(":") + 1);
    lista.push({ clave: `nuevo-${e.id}`, tipo: "nuevo", que: `${motivo.startsWith("artista:") ? "Nueva fecha de" : "Nuevo en"} ${nombre}`, eventoId: e.id, eventoSlug: e.slug, titulo: e.titulo, cuando: cuandoDe(e), inicio: e.inicio, fecha: creado_en, nueva, orden });
  }
  // 2. Cambió la fecha o el lugar de algo a lo que voy (lo guarda el servidor al editar).
  for (const c of (cambios ?? []) as { detalle: string | null; creado_en: string; evento: EventoBase | EventoBase[] }[]) {
    const e = uno(c.evento);
    if (!e) continue;
    lista.push({ clave: `cambio-${e.id}-${c.creado_en}`, tipo: "cambio", que: queCambio(c.detalle), eventoId: e.id, eventoSlug: e.slug, titulo: e.titulo, cuando: `Ahora es ${cuandoDe(e)}`, inicio: e.inicio, fecha: c.creado_en, nueva: esNueva(c.creado_en, vistasEn) });
  }
  // 2b. OL-488: completa tu ficha y te presentamos en Instagram. Sale de la lista en cuanto la ficha ya tiene lo que le faltaba.
  type Pedida = { slug: string; nombre: string; foto?: string | null; portada: string | null };
  for (const p of (pedidos ?? []) as { id: string; falta: string[]; creado_en: string; artista: Pedida | Pedida[] | null; lugar: Pedida | Pedida[] | null }[]) {
    const a = uno(p.artista);
    const f = a ?? uno(p.lugar);
    if (!f) continue;
    const sigue = p.falta.filter((x) => !cartelDescargable(x === "foto" ? (a?.foto ?? null) : f.portada, configPublica().supabaseUrl));
    // OL-505: lo obligatorio es la foto del artista; la portada es una sugerencia. En cuanto llega la foto (o si era un lugar), sale de la lista.
    if (!a || !sigue.includes("foto")) continue;
    const ruta = `/${a ? "artistas" : "lugares"}/${f.slug}/editar`;
    lista.push({ clave: `material-${p.id}`, tipo: "material", que: razonDelPedido(sigue), eventoId: "", titulo: f.nombre, cuando: "Toca para completar tu ficha", inicio: p.creado_en, fecha: p.creado_en, nueva: esNueva(p.creado_en, vistasEn), href: ruta });
  }
  // 3. Hoy vas: cuenta como novedad del día (nueva hasta que se abre la sección ese día).
  // Hoy es el del evento, en su zona; la novedad cuenta desde las 00:00 de ese día (antes, las 00:00 del reloj del
  // servidor, que en Vercel es UTC: las 18:00 del día anterior en San Luis, y la novedad caía en "Ayer").
  for (const e of misEventos) {
    if (diaLocal(new Date(e.inicio), e.zona) !== diaLocal(ahora, e.zona)) continue;
    const inicioHoy = new Date(inicioDelDia(ahora, e.zona));
    lista.push({ clave: `hoy-${e.id}`, tipo: "hoy", que: "Hoy vas", eventoId: e.id, eventoSlug: e.slug, titulo: e.titulo, cuando: cuandoDe(e), inicio: e.inicio, fecha: inicioHoy.toISOString(), nueva: !vistasEn || new Date(vistasEn) < inicioHoy });
  }
  // 4. Van a lo mismo: quién más dijo "Voy" (perfil público: la política de la base ya esconde a los reservados) en los últimos 14 días.
  if (misEventos.length) {
    // Quién más va a mis próximos eventos, en los últimos días: tope de sobra contra el corte silencioso de PostgREST.
    const { data: otros } = await supabase.from("asistencias").select("evento_id, usuario_id, creado_en, perfil:perfiles(nombre)").in("evento_id", misEventos.map((e) => e.id)).eq("estado", "voy").neq("usuario_id", usuarioId).gte("creado_en", desde).order("creado_en", { ascending: false }).limit(1000);
    const porEvento = new Map<string, { nombres: string[]; fecha: string }>();
    for (const o of (otros ?? []) as { evento_id: string; creado_en: string; perfil: { nombre: string } | { nombre: string }[] | null }[]) {
      const p = uno(o.perfil);
      if (!p) continue;
      const g = porEvento.get(o.evento_id) ?? { nombres: [], fecha: o.creado_en };
      g.nombres.push(primerNombre(p.nombre));
      porEvento.set(o.evento_id, g);
    }
    for (const e of misEventos) {
      const g = porEvento.get(e.id);
      if (!g) continue;
      lista.push({ clave: `juntos-${e.id}`, tipo: "juntos", que: queJuntos(g.nombres), eventoId: e.id, eventoSlug: e.slug, titulo: e.titulo, cuando: cuandoDe(e), inicio: e.inicio, fecha: g.fecha, nueva: esNueva(g.fecha, vistasEn) });
    }
  }
  return { lista, sigue, hay: hayNuevas(lista) };
}
