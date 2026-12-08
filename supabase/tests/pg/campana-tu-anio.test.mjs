import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

/**
 * OL-527 (bitácora 561, migración 20261208100000): la campaña «Tu año» de diciembre. El guion siembra el calendario con la llave de servicio
 * (`instagram_campana_programar`): cada lugar queda en la cola de redes a su hora, con la pieza «tu-anio» y su fila de la campaña. Solo la
 * administración lee la campaña y la cambia («Quitar», «Mover»); un lugar una sola vez; nada en el pasado; dos lugares nunca a la misma hora.
 * Un trabajo de la campaña programado para más tarde NO está «en camino»: no bloquea «Publicar ahora» de su tarjeta ni de «Tu año».
 */
const ADMIN = randomUUID();
const OTRA = randomUUID();
const CIUDAD = "Ciudad Campaña Tu Año Prueba";
const LARGA = "Un foro de prueba con una descripción suficientemente larga para entrar a la semana de Instagram: música, teatro y talleres todo el año.";
const CAMPANA = "tu-anio-prueba";

export async function run({ as, check, expectError, query }) {
  // La migración se puede aplicar dos veces (idempotente).
  await query(readFileSync(new URL("../../migrations/20261208100000_campana_tu_anio.sql", import.meta.url), "utf8"));
  await query("insert into public.admin_correos (correo) values ('campana-tu-anio-admin@local.test')");
  await query("insert into auth.users (id, email) values ($1, 'campana-tu-anio-admin@local.test'), ($2, 'campana-tu-anio-otra@local.test')", [ADMIN, OTRA]);
  const servicio = (sql, valores) => as("service_role", null, async () => (await query(sql, valores)).rows[0]);
  const lugar = async (nombre) =>
    (await servicio("insert into public.lugares (nombre, tipo, lat, lng, ciudad, visible, privado, descripcion) values ($1, 'foro', 22.15, -100.97, $2, true, false, $3) returning id", [nombre, CIUDAD, LARGA])).id;
  const esteAnio = "(date_trunc('year', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City') + interval '3 hours'";
  const evento = (lugarId) =>
    servicio(
      `insert into public.eventos (titulo, inicio, fin, lugar_id, ciudad, zona, creado_por, visible) values ('Función de la campaña', ${esteAnio}, ${esteAnio} + interval '2 hours', $1, $2, 'America/Mexico_City', $3, true) returning id`,
      [lugarId, CIUDAD, ADMIN],
    );

  const A = await lugar("Teatro Campaña Uno");
  const B = await lugar("Foro Campaña Dos");
  const C = await lugar("Foro Campaña Tres");
  const lugares = [A, B, C];
  for (const l of lugares) await evento(l);
  const en = (dias, horas = 0) => new Date(Date.now() + dias * 86_400_000 + horas * 3_600_000).toISOString();
  const programar = (filas, campana = CAMPANA) =>
    as("service_role", null, async () => (await query("select public.instagram_campana_programar($1, 'san-luis-potosi', 3, $2) as r", [campana, JSON.stringify(filas)])).rows[0].r);
  const filas = async () => (await query("select * from public.instagram_campana where campana = $1 order by programado_para", [CAMPANA])).rows;
  const trabajo = async (id) => (await query("select * from public.redes_trabajos where id = $1", [id])).rows[0];
  const comoAdmin = (sql, valores) => as("authenticated", ADMIN, async () => (await query(sql, valores)).rows[0]);

  try {
    // --- Quién siembra: solo la llave de servicio (el guion). Ni una cuenta, ni la administración, ni anon.
    for (const [rol, sujeto, que] of [["anon", null, "anon"], ["authenticated", OTRA, "una cuenta cualquiera"], ["authenticated", ADMIN, "la administración desde la app"]]) {
      await as(rol, sujeto, () => expectError(() => query("select public.instagram_campana_programar($1, 'san-luis-potosi', 3, '[]'::jsonb)", [CAMPANA]), "42501", `${que} no siembra la campaña`));
    }

    // --- Validaciones: todo o nada.
    await as("service_role", null, () => expectError(() => query("select public.instagram_campana_programar('Mal Nombre', 'san-luis-potosi', 3, '[]'::jsonb)"), "22023", "un nombre de campaña raro no entra"));
    await as("service_role", null, () => expectError(() => query("select public.instagram_campana_programar($1, 'san-luis-potosi', 3, $2)", [CAMPANA, JSON.stringify([{ lugar_id: A, programado_para: en(1) }, { lugar_id: B, programado_para: en(-1) }])]), "22023", "nada en el pasado"));
    await as("service_role", null, () => expectError(() => query("select public.instagram_campana_programar($1, 'san-luis-potosi', 3, $2)", [CAMPANA, JSON.stringify([{ lugar_id: randomUUID(), programado_para: en(1) }])]), "23503", "un lugar que no existe no entra"));
    await as("service_role", null, () => expectError(() => query("select public.instagram_campana_programar($1, 'san-luis-potosi', 3, $2)", [CAMPANA, JSON.stringify([{ lugar_id: A, programado_para: en(1) }, { lugar_id: B, programado_para: en(1) }])]), "23505", "dos lugares a la misma hora no"));
    check((await filas()).length === 0, "lo que falló no dejó nada a medias (todo o nada)");

    // --- Sembrar: cada lugar a su hora, en la cola con la pieza y su fila.
    const cuandoA = en(3);
    const cuandoB = en(4);
    const r = await programar([{ lugar_id: A, programado_para: cuandoA }, { lugar_id: B, programado_para: cuandoB }]);
    check(r?.programados?.length === 2 && r.ya_estaban.length === 0, "siembra dos lugares", r);
    const [fa, fb] = await filas();
    check(fa?.lugar_id === A && fa.estado === "programado" && fa.ciudad === "san-luis-potosi" && fa.minimo === 3 && !!fa.trabajo_id, "la fila: programada, con su ciudad, su mínimo y su trabajo", fa);
    const ta = await trabajo(fa.trabajo_id);
    check(ta?.lugar_id === A && ta.estado === "en_cola" && ta.red === "instagram" && ta.formato === "4x5" && new Date(ta.siguiente_en).getTime() === new Date(cuandoA).getTime(), "su trabajo espera en la cola a su hora", ta);
    check(ta?.pedido?.pieza === "tu-anio" && ta.pedido.campana === fa.id && ta.pedido.tipo === "lugar" && ta.pedido.facebook === true && !("casilla" in ta.pedido), "el pedido: la felicitación de «Tu año», su campaña y Facebook", ta?.pedido);
    const deNuevo = await programar([{ lugar_id: A, programado_para: en(5) }]);
    check(deNuevo?.programados?.length === 0 && deNuevo.ya_estaban.length === 1, "un lugar una sola vez por campaña: volver a sembrar lo salta", deNuevo);
    check((await query("select count(*)::int as n from public.redes_trabajos where lugar_id = $1", [A])).rows[0].n === 1, "y no pone otro trabajo");
    await as("service_role", null, () => expectError(() => query("insert into public.instagram_campana (campana, ciudad, lugar_id, programado_para) values ($1, 'san-luis-potosi', $2, now() + interval '9 days')", [CAMPANA, A]), "23505", "la tabla tampoco deja un lugar dos veces"));

    // --- Quién la lee: solo la administración.
    const ve = async (rol, sujeto) => as(rol, sujeto, async () => (await query("select count(*)::int as n from public.instagram_campana")).rows[0].n);
    check((await ve("authenticated", ADMIN)) >= 2, "la administración lee la campaña");
    check((await ve("authenticated", OTRA)) === 0, "una cuenta cualquiera no ve nada");
    await as("anon", null, () => expectError(() => query("select 1 from public.instagram_campana"), "42501", "anon no la lee"));
    await as("authenticated", ADMIN, () => expectError(() => query("update public.instagram_campana set estado = 'quitado'"), "42501", "nadie la escribe directo (ni la administración)"));

    // --- Programado para más tarde no es «en camino»: su tarjeta y su «Tu año» se publican ahora.
    const tarjeta = await comoAdmin("select public.redes_encolar_ficha('lugar', $1, '{}'::jsonb, false) as r", [A]);
    check(typeof tarjeta?.r?.id === "string", "con la campaña programada, «Publicar ahora» de su tarjeta se guarda", tarjeta?.r);
    await query("delete from public.redes_trabajos where id = $1", [tarjeta.r.id]);
    const ahora = await comoAdmin("select public.redes_encolar_tu_anio('lugar', $1, '{}'::jsonb, false) as r", [A]);
    check(typeof ahora?.r?.id === "string", "y «Publicar ahora» de su «Tu año» también", ahora?.r);
    await query("delete from public.redes_trabajos where id = $1", [ahora.r.id]);
    await as("authenticated", ADMIN, () => expectError(() => query("select public.redes_encolar_tu_anio('lugar', $1, $2, false)", [A, JSON.stringify({ campana: fa.id })]), "22023", "la hoja no puede hacerse pasar por la campaña"));
    // Con su hora ya llegada (o publicándose), sí va en camino.
    await query("update public.redes_trabajos set siguiente_en = now() where id = $1", [fa.trabajo_id]);
    const yaToca = await comoAdmin("select public.redes_encolar_tu_anio('lugar', $1, '{}'::jsonb, false) as r", [A]);
    check(yaToca?.r?.duplicado === fa.trabajo_id, "con su hora ya llegada, la campaña sí va en camino (duplicado)", yaToca?.r);
    await query("update public.redes_trabajos set siguiente_en = $2 where id = $1", [fa.trabajo_id, cuandoA]);

    // --- Mover: otra hora libre; la de otro lugar no; el pasado no; vuelve a la cola a la nueva hora.
    await as("authenticated", OTRA, () => expectError(() => query("select public.instagram_campana_mover($1, $2)", [fa.id, en(6)]), "42501", "una cuenta cualquiera no mueve"));
    await as("authenticated", ADMIN, () => expectError(() => query("select public.instagram_campana_mover($1, $2)", [fa.id, cuandoB]), "23505", "no a la hora de otro lugar"));
    await as("authenticated", ADMIN, () => expectError(() => query("select public.instagram_campana_mover($1, $2)", [fa.id, en(-1)]), "22023", "no al pasado"));
    const nueva = en(6, 2);
    const movido = await comoAdmin("select public.instagram_campana_mover($1, $2) as r", [fa.id, nueva]);
    const [despues] = (await query("select * from public.instagram_campana where id = $1", [fa.id])).rows;
    const tMovido = await trabajo(despues.trabajo_id);
    check(movido?.r === fa.trabajo_id && new Date(despues.programado_para).getTime() === new Date(nueva).getTime() && new Date(tMovido.siguiente_en).getTime() === new Date(nueva).getTime(), "«Mover» cambia el día y su trabajo espera a la nueva hora (el mismo trabajo)", { movido, despues, tMovido });

    // --- Quitar: sale de la cola; lo quitado no ocupa su hora; volver a programarlo con «Mover».
    await as("authenticated", OTRA, () => expectError(() => query("select public.instagram_campana_quitar($1)", [fb.id]), "42501", "una cuenta cualquiera no quita"));
    const quitado = await comoAdmin("select public.instagram_campana_quitar($1) as r", [fb.id]);
    const [fbQ] = (await query("select * from public.instagram_campana where id = $1", [fb.id])).rows;
    check(quitado?.r === true && fbQ.estado === "quitado" && fbQ.trabajo_id === null && !(await trabajo(fb.trabajo_id)), "«Quitar»: queda quitado y su trabajo sale de la cola", fbQ);
    check((await comoAdmin("select public.instagram_campana_quitar($1) as r", [fb.id]))?.r === false, "quitar dos veces no hace nada");
    const otroEnSuHora = await programar([{ lugar_id: C, programado_para: cuandoB }]);
    check(otroEnSuHora?.programados?.length === 1, "la hora de un quitado queda libre", otroEnSuHora);
    const vuelve = await comoAdmin("select public.instagram_campana_mover($1, $2) as r", [fb.id, en(8)]);
    const [fbV] = (await query("select * from public.instagram_campana where id = $1", [fb.id])).rows;
    check(typeof vuelve?.r === "string" && fbV.estado === "programado" && fbV.trabajo_id === vuelve.r && (await trabajo(vuelve.r))?.estado === "en_cola", "un quitado vuelve con «Mover» (otro trabajo en la cola)", fbV);

    // --- Lo que ya salió o se está publicando no se quita ni se mueve.
    await query("update public.redes_trabajos set estado = 'publicando' where id = $1", [despues.trabajo_id]);
    await as("authenticated", ADMIN, () => expectError(() => query("select public.instagram_campana_quitar($1)", [fa.id]), "55000", "publicándose, no se quita"));
    await as("authenticated", ADMIN, () => expectError(() => query("select public.instagram_campana_mover($1, $2)", [fa.id, en(10)]), "55000", "publicándose, no se mueve"));
    const encamino = await comoAdmin("select public.redes_encolar_ficha('lugar', $1, '{}'::jsonb, false) as r", [A]);
    check(encamino?.r?.duplicado === despues.trabajo_id, "publicándose, su tarjeta espera (duplicado)", encamino?.r);
    await query("update public.redes_trabajos set estado = 'publicado', terminado_en = now() where id = $1", [despues.trabajo_id]);
    await query("update public.instagram_campana set estado = 'publicado' where id = $1", [fa.id]);
    await as("authenticated", ADMIN, () => expectError(() => query("select public.instagram_campana_quitar($1)", [fa.id]), "55000", "publicado, no se quita"));

    // --- La felicitación de la campaña no gasta el turno de «Lugar de la semana» (se anota con su pieza).
    await as("service_role", null, () => query("insert into public.instagram_publicaciones (lugar_id, formato, imagenes, estado, media_id, pieza) values ($1, '4x5', 1, 'publicada', '17900000000000527', 'tu-anio')", [A]));
    const lunes = (await query("select (date_trunc('week', now() at time zone 'America/Mexico_City'))::date::text as d")).rows[0].d;
    const slug = (await query("select public.ciudad_slug($1) as s", [CIUDAD])).rows[0].s;
    const candidato = await as("authenticated", ADMIN, async () => (await query("select id, ultima_vez from public.instagram_candidatos($1, 'lugar', $2::date)", [slug, lunes])).rows.find((c) => c.id === A));
    check(!!candidato && candidato.ultima_vez === null, "con su felicitación de la campaña publicada, sigue candidato a «Lugar de la semana»", candidato);

    // --- Permisos de las funciones.
    for (const firma of ["instagram_campana_programar(text,text,integer,jsonb)", "instagram_campana_quitar(uuid)", "instagram_campana_mover(uuid,timestamp with time zone)", "instagram_campana_encolar(uuid)", "instagram_campana_cerrada(uuid)"]) {
      const p = (await query(`select prosecdef, proconfig from pg_proc where oid = 'public.${firma}'::regprocedure`)).rows[0];
      check(p?.prosecdef === true && p.proconfig?.includes('search_path=""'), `${firma}: definer con search_path vacío`, p);
    }
    const puede = async (rol, firma) => (await query("select has_function_privilege($1, $2, 'execute') as ok", [rol, `public.${firma}`])).rows[0].ok;
    check(!(await puede("anon", "instagram_campana_programar(text,text,integer,jsonb)")) && !(await puede("authenticated", "instagram_campana_programar(text,text,integer,jsonb)")) && (await puede("service_role", "instagram_campana_programar(text,text,integer,jsonb)")), "sembrar: solo service_role");
    for (const f of ["instagram_campana_quitar(uuid)", "instagram_campana_mover(uuid,timestamp with time zone)"]) check(!(await puede("anon", f)) && (await puede("authenticated", f)), `${f}: authenticated (comprueba la administración), no anon`);
    for (const f of ["instagram_campana_encolar(uuid)", "instagram_campana_cerrada(uuid)"]) check(!(await puede("anon", f)) && !(await puede("authenticated", f)), `${f}: interna`);
  } finally {
    await query("delete from public.instagram_campana where campana = $1", [CAMPANA]);
    await query("delete from public.instagram_publicaciones where lugar_id = any($1::uuid[])", [lugares]);
    await query("delete from public.redes_trabajos where lugar_id = any($1::uuid[])", [lugares]);
    await query("delete from public.eventos where lugar_id = any($1::uuid[])", [lugares]);
  }
}
