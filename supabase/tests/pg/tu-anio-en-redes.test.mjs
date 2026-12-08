import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

/**
 * OL-524 (bitácora 558, migración 20261207100000): «Publicar en Instagram» desde la pantalla «Tu año» de un lugar guarda en la cola de redes la
 * felicitación con las cifras de su año (`redes_encolar_tu_anio`, `pedido.pieza = 'tu-anio'`). Solo la administración; hoy solo un lugar, que
 * exista, se vea, no esté fuera de Instagram y tenga algo ya pasado este año. Sin duplicados (el mismo candado que la tarjeta de la ficha), sin
 * repetir el «Tu año» de este año salvo que se confirme. Y lo publicado se anota con `pieza`, para que la felicitación no cuente como «ya salió» de
 * la tarjeta del lugar ni le quite su turno de «Lugar de la semana».
 */
const ADMIN = randomUUID();
const OTRA = randomUUID();
const CIUDAD = "Ciudad Tu Año En Redes Prueba";
const LARGA = "Un foro de prueba con una descripción suficientemente larga para entrar a la semana de Instagram: música, teatro y talleres todo el año.";

export async function run({ as, check, expectError, query, connection }) {
  // La migración se puede aplicar dos veces (idempotente).
  await query(readFileSync(new URL("../../migrations/20261207100000_tu_anio_en_redes.sql", import.meta.url), "utf8"));
  await query("insert into public.admin_correos (correo) values ('tu-anio-redes-admin@local.test')");
  await query("insert into auth.users (id, email) values ($1, 'tu-anio-redes-admin@local.test'), ($2, 'tu-anio-redes-otra@local.test')", [ADMIN, OTRA]);
  const servicio = (sql, valores) => as("service_role", null, async () => (await query(sql, valores)).rows[0]);
  const lugar = async (nombre, o = {}) =>
    (await servicio("insert into public.lugares (nombre, tipo, lat, lng, ciudad, visible, privado, descripcion) values ($1, 'foro', 22.15, -100.97, $2, $3, $4, $5) returning id", [nombre, CIUDAD, o.visible ?? true, o.privado ?? false, LARGA])).id;
  // Un evento del lugar: `hace` días atrás (negativo, por venir), con dos horas de duración.
  const evento = async (lugarId, titulo, inicio, o = {}) =>
    (
      await servicio(
        `insert into public.eventos (titulo, inicio, fin, lugar_id, ciudad, zona, creado_por, visible, cancelado)
         values ($1, ${inicio}, ${inicio} + interval '2 hours', $2, $3, 'America/Mexico_City', $4, $5, $6) returning id`,
        [titulo, lugarId, CIUDAD, ADMIN, o.visible ?? true, o.cancelado ?? false],
      )
    ).id;
  const esteAnio = "(date_trunc('year', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City') + interval '3 hours'";

  const L = await lugar("Teatro Tu Año En Redes");
  const L_SIN_ANIO = await lugar("Foro Sin Año En Redes");
  const L_SOLO_FUTURO = await lugar("Foro Solo Por Venir En Redes");
  const L_SOLO_CANCELADO = await lugar("Foro Solo Cancelado En Redes");
  const L_OCULTO = await lugar("Foro Oculto Tu Año", { visible: false });
  const L_PRIVADO = await lugar("Casa Privada Tu Año", { privado: true });
  const L_FUERA = await lugar("Foro Fuera Tu Año");
  const L_CARRERA = await lugar("Foro A La Vez Tu Año");
  const A = (await servicio("insert into public.artistas (nombre, disciplina, ciudad, visible) values ('Artista Tu Año En Redes', 'musica', $1, true) returning id", [CIUDAD])).id;
  const lugares = [L, L_SIN_ANIO, L_SOLO_FUTURO, L_SOLO_CANCELADO, L_OCULTO, L_PRIVADO, L_FUERA, L_CARRERA];
  for (const l of [L, L_OCULTO, L_PRIVADO, L_FUERA, L_CARRERA]) await evento(l, "Función pasada de este año", esteAnio);
  await evento(L_SIN_ANIO, "Función del año pasado", `${esteAnio} - interval '40 days'`);
  await evento(L_SOLO_FUTURO, "Función por venir", "now() + interval '3 days'");
  await evento(L_SOLO_CANCELADO, "Función que se canceló", esteAnio, { cancelado: true });
  await evento(L_SOLO_CANCELADO, "Función oculta", esteAnio, { visible: false });
  await servicio("insert into public.instagram_fuera (lugar_id) values ($1) returning id", [L_FUERA]);

  const encolar = (sujeto, ficha, pedido = {}, repetir = false, tipo = "lugar") =>
    as("authenticated", sujeto, async () => (await query("select public.redes_encolar_tu_anio($1, $2, $3, $4) as r", [tipo, ficha, JSON.stringify(pedido), repetir])).rows[0].r);
  const error = (sujeto, tipo, ficha, pedido, codigo, etiqueta) =>
    as(sujeto ? "authenticated" : "anon", sujeto, () => expectError(() => query("select public.redes_encolar_tu_anio($1, $2, $3, false)", [tipo, ficha, JSON.stringify(pedido ?? {})]), codigo, etiqueta));
  const trabajos = async (ficha) => (await query("select id, artista_id, lugar_id, evento_id, red, formato, estado, pedido, pedido_por from public.redes_trabajos where lugar_id = $1 order by creado_en", [ficha])).rows;
  const tarjeta = (sujeto, ficha, repetir = false) =>
    as("authenticated", sujeto, async () => (await query("select public.redes_encolar_ficha('lugar', $1, '{}'::jsonb, $2) as r", [ficha, repetir])).rows[0].r);
  const anotar = (ficha, pieza, formato = "4x5") =>
    as("service_role", null, () => query("insert into public.instagram_publicaciones (lugar_id, formato, imagenes, estado, media_id, pieza) values ($1, $2, 1, 'publicada', '17900000000000524', $3)", [ficha, formato, pieza]));

  try {
    // --- Quién.
    await error(null, "lugar", L, {}, "42501", "sin sesión no guarda");
    await error(OTRA, "lugar", L, {}, "42501", "una cuenta cualquiera no guarda");
    check((await trabajos(L)).length === 0, "nada guardado por quien no es la administración");

    // --- La ficha y su año.
    await error(ADMIN, "artista", A, {}, "22023", "hoy solo un lugar: un artista no entra");
    await error(ADMIN, "evento", L, {}, "22023", "ni otra cosa");
    await error(ADMIN, "lugar", randomUUID(), {}, "23503", "un lugar que no existe no entra");
    await error(ADMIN, "lugar", L_OCULTO, {}, "22023", "un lugar oculto no se publica");
    await error(ADMIN, "lugar", L_PRIVADO, {}, "22023", "un lugar privado no se publica");
    await error(ADMIN, "lugar", L_FUERA, {}, "22023", "un lugar que dijo que no (fuera de Instagram) no se publica");
    await error(ADMIN, "lugar", L_SIN_ANIO, {}, "22023", "sin nada pasado este año (solo del año pasado) no hay «Tu año» que publicar");
    await error(ADMIN, "lugar", L_SOLO_FUTURO, {}, "22023", "lo que está por venir no cuenta");
    await error(ADMIN, "lugar", L_SOLO_CANCELADO, {}, "22023", "lo cancelado y lo oculto no cuentan");
    await error(ADMIN, "lugar", L, { casilla: randomUUID() }, "22023", "el pedido no acepta `casilla` (eso es de un día de la semana)");
    await error(ADMIN, "lugar", L, { eventos: [] }, "22023", "ni `eventos`");
    await as("authenticated", ADMIN, () => expectError(() => query("select public.redes_encolar_tu_anio('lugar', $1, '[]'::jsonb, false)", [L]), "22023", "el pedido es un objeto"));
    for (const l of lugares) check((await trabajos(l)).length === 0, "nada guardado por lo que no se pudo", l);

    // --- La administración: el pedido limpio, con su pieza, a su nombre, sin evento ni día de la semana.
    const uno = await encolar(ADMIN, L, { facebook: false, texto: "  Felicidades  ", quitadas: ["teatro", 3, "otra"], pieza: "otra-cosa", recorte: true, raro: "x" });
    check(typeof uno?.id === "string", "la administración guarda la felicitación de un lugar", uno);
    const [t] = await trabajos(L);
    check(t?.lugar_id === L && t.artista_id === null && t.evento_id === null && t.red === "instagram" && t.formato === "4x5" && t.estado === "en_cola" && t.pedido_por === ADMIN, "un trabajo de Instagram 4:5 del lugar, en cola, a nombre de quien lo pidió", t);
    check(
      JSON.stringify(t?.pedido) === JSON.stringify({ tipo: "lugar", pieza: "tu-anio", texto: "Felicidades", facebook: false, quitadas: ["teatro", "otra"] }),
      "el pedido lleva solo tipo, pieza (siempre tu-anio), facebook, texto y quitadas",
      t?.pedido,
    );

    // --- Duplicado: una ficha con algo en camino (su felicitación o su tarjeta) no guarda otra cosa, en ninguno de los dos sentidos.
    const dos = await encolar(ADMIN, L, {});
    check(dos?.duplicado === uno.id && !dos.id, "el segundo toque dice cuál va en camino y no guarda otro", dos);
    check((await encolar(ADMIN, L, {}, true))?.duplicado === uno.id, "tampoco con «publicar otra vez»: ya va en camino");
    check((await tarjeta(ADMIN, L))?.duplicado === uno.id, "con la felicitación en camino, su tarjeta tampoco se guarda");
    await query("update public.redes_trabajos set estado = 'publicando' where id = $1", [uno.id]);
    check((await encolar(ADMIN, L, {}))?.duplicado === uno.id, "publicándose, también es duplicado");
    check((await trabajos(L)).length === 1, "sigue habiendo uno solo");

    // --- Lo publicado se anota con su pieza; solo en un lugar y solo esa pieza.
    await query("update public.redes_trabajos set estado = 'publicado', terminado_en = now() where id = $1", [uno.id]);
    await anotar(L, "tu-anio");
    await anotar(L, "tu-anio", "9x16");
    await as("service_role", null, () => expectError(() => query("insert into public.instagram_publicaciones (lugar_id, formato, imagenes, estado, media_id, pieza) values ($1, '4x5', 1, 'publicada', '1', 'otra')", [L]), "23514", "una pieza que no existe no se anota"));
    await as("service_role", null, () => expectError(() => query("insert into public.instagram_publicaciones (artista_id, formato, imagenes, estado, media_id, pieza) values ($1, '4x5', 1, 'publicada', '1', 'tu-anio')", [A]), "23514", "«Tu año» de un artista todavía no se anota"));

    // --- Repetido: el «Tu año» de este año ya salió; sin confirmar no guarda y dice cuándo; confirmando, sí.
    const rep = await encolar(ADMIN, L, {});
    check(typeof rep?.repetido === "string" && !rep.id, "ya salió su «Tu año» de este año: dice cuándo y no guarda", rep);
    const otraVez = await encolar(ADMIN, L, {}, true);
    check(typeof otraVez?.id === "string", "«Sí, publicar otra vez»: se guarda", otraVez);
    await query("delete from public.redes_trabajos where id = $1", [otraVez.id]);

    // --- La felicitación no es la tarjeta: no cuenta como «ya salió» de la ficha, ni al revés.
    const suTarjeta = await tarjeta(ADMIN, L);
    check(typeof suTarjeta?.id === "string" && !suTarjeta.repetido, "con solo la felicitación publicada, su tarjeta se guarda sin preguntar «¿otra vez?»", suTarjeta);
    await query("delete from public.redes_trabajos where id = $1", [suTarjeta.id]);
    await anotar(L_CARRERA, null);
    check(typeof (await tarjeta(ADMIN, L_CARRERA))?.repetido === "string", "con su tarjeta publicada, la tarjeta sí dice «ya salió» (como antes)");
    const feliz = await encolar(ADMIN, L_CARRERA, {});
    check(typeof feliz?.id === "string" && !feliz.repetido, "y su felicitación se guarda: la tarjeta no es su «Tu año»", feliz);
    await query("delete from public.redes_trabajos where id = $1", [feliz.id]);
    await query("delete from public.instagram_publicaciones where lugar_id = $1", [L_CARRERA]);

    // --- El «Tu año» del año pasado no es el de este año.
    await query("update public.instagram_publicaciones set creado_en = (date_trunc('year', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City') - interval '5 days' where lugar_id = $1", [L]);
    const nuevoAnio = await encolar(ADMIN, L, {});
    check(typeof nuevoAnio?.id === "string", "lo que salió el año pasado no impide el de este año", nuevoAnio);
    await query("delete from public.redes_trabajos where id = $1", [nuevoAnio.id]);
    await query("update public.instagram_publicaciones set creado_en = now() - interval '1 hour' where lugar_id = $1", [L]);

    // --- La semana de Instagram: la felicitación no gasta el turno de «Lugar de la semana»; su tarjeta, sí (seis meses).
    const lunes = (await query("select (date_trunc('week', now() at time zone 'America/Mexico_City'))::date::text as d")).rows[0].d;
    const slug = (await query("select public.ciudad_slug($1) as s", [CIUDAD])).rows[0].s;
    const candidatos = () => as("authenticated", ADMIN, async () => (await query("select id, ultima_vez from public.instagram_candidatos($1, 'lugar', $2::date)", [slug, lunes])).rows);
    const conFelicitacion = (await candidatos()).find((c) => c.id === L);
    check(!!conFelicitacion && conFelicitacion.ultima_vez === null, "un lugar con solo su felicitación publicada sigue siendo candidato y sin «última vez»", conFelicitacion);
    await anotar(L, null);
    check(!(await candidatos()).some((c) => c.id === L), "con su tarjeta publicada hoy, deja de ser candidato (como antes)");

    // --- Dos toques a la vez (dos conexiones): solo uno se guarda.
    const aLaVez = () =>
      connection(async (c) => {
        await c.query("begin");
        await c.query("set local role authenticated");
        await c.query("select set_config('request.jwt.claim.sub', $1, true)", [ADMIN]);
        const r = (await c.query("select public.redes_encolar_tu_anio('lugar', $1, '{}'::jsonb, false) as r", [L_CARRERA])).rows[0].r;
        await c.query("select pg_sleep(0.3)");
        await c.query("commit");
        return r;
      });
    const [r1, r2] = await Promise.all([aLaVez(), aLaVez()]);
    const n = (await trabajos(L_CARRERA)).length;
    check([r1, r2].filter((r) => r.id).length === 1 && n === 1 && [r1, r2].some((r) => r.duplicado), "dos toques a la vez guardan un solo trabajo", { r1, r2, n });

    // --- Los permisos de la función.
    const p = (await query("select prosecdef, proconfig from pg_proc where oid = 'public.redes_encolar_tu_anio(text,uuid,jsonb,boolean)'::regprocedure")).rows[0];
    check(p?.prosecdef === true && p.proconfig?.includes('search_path=""'), "security definer con search_path vacío", p);
    const puede = async (rol) => (await query("select has_function_privilege($1, 'public.redes_encolar_tu_anio(text,uuid,jsonb,boolean)', 'execute') as ok", [rol])).rows[0].ok;
    check(!(await puede("anon")) && (await puede("authenticated")) && (await puede("service_role")), "solo authenticated y service_role la ejecutan");
  } finally {
    await query("delete from public.instagram_publicaciones where lugar_id = any($1::uuid[])", [lugares]);
    await query("delete from public.redes_trabajos where lugar_id = any($1::uuid[])", [lugares]);
    await query("delete from public.instagram_fuera where lugar_id = any($1::uuid[])", [lugares]);
    await query("delete from public.eventos where lugar_id = any($1::uuid[])", [lugares]);
  }
}
