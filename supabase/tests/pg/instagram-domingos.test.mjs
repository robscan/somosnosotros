import { randomUUID } from "node:crypto";

/**
 * OL-539 (bitácora 573, migración 20261214100000): la semana de Instagram también publica los domingos. El founder, el 2026-12-14: «si publica
 * los domingos». La app arma el domingo como el martes y el sábado (el evento del día, 9:00 am en la hora de la ciudad; sin eventos, descansa y
 * lo dice) y la base ya no lo rechaza al «Programar». El tipo `descanso` sigue (filas de antes y días sin nadie).
 *
 * No depende del día en que corre (OL-538, bitácora 572): todo cae dos semanas o más adelante del lunes de esta semana en la hora de la ciudad,
 * así que cada domingo y cada hora de prueba quedan siempre en el futuro.
 */
const ADMIN = randomUUID();
const OTRA = randomUUID();
const MX = "America/Mexico_City";
const MADRID = "Europe/Madrid";
const CIUDAD = "ciudad-domingos-prueba";
const NOMBRE_CIUDAD = "Ciudad Domingos Prueba";
const CIUDAD_MAD = "ciudad-domingos-madrid";
const NOMBRE_MAD = "Ciudad Domingos Madrid";
const FOTOS = "https://viesoxgrfvftkgpjbnml.supabase.co/storage/v1/object/public/fotos/";
const LARGA = "Una descripción bastante larga para la prueba de los domingos de Instagram: la ficha tiene que decir algo de sí misma, al menos ciento veinte letras.";

export async function run({ as, check, expectError, query }) {
  const uno = async (sql, valores) => (await query(sql, valores)).rows[0];
  await query("insert into public.admin_correos (correo) values ('domingos-admin@local.test')");
  await query("insert into auth.users (id, email) values ($1, 'domingos-admin@local.test'), ($2, 'domingos-otra@local.test')", [ADMIN, OTRA]);
  await query("insert into public.ciudades (slug, nombre, zona, estado) values ($1, $2, $3, 'abierta'), ($4, $5, $6, 'abierta') on conflict do nothing", [CIUDAD, NOMBRE_CIUDAD, MX, CIUDAD_MAD, NOMBRE_MAD, MADRID]);
  const servicio = (sql, valores) => as("service_role", null, () => query(sql, valores));
  const artista = async (nombre) =>
    (await servicio("insert into public.artistas (nombre, disciplina, ciudad, foto, portada, descripcion, redes) values ($1, 'musica', $2, $3, $4, $5, '[]') returning id", [nombre, NOMBRE_CIUDAD, `${FOTOS}f.jpg`, `${FOTOS}p.jpg`, LARGA])).rows[0].id;
  const A1 = await artista("Domingos Uno");
  const A2 = await artista("Domingos Dos");
  const L = (await servicio("insert into public.lugares (nombre, tipo, lat, lng, ciudad, portada, descripcion, redes) values ('Foro Domingos', 'foro', 22.15, -100.97, $1, null, $2, '[]') returning id", [NOMBRE_CIUDAD, LARGA])).rows[0].id;

  // El lunes de dentro de dos semanas en la hora de la ciudad: todo lo de abajo cae en el futuro, corra el día que corra.
  const hoy = (await uno("select (now() at time zone $1)::date::text as d", [MX])).d;
  const lunes = (await uno("select (date_trunc('week', $1::date)::date + 14)::text as d", [hoy])).d;
  const dia = async (n) => (await uno("select ($1::date + $2::int)::text as d", [lunes, n])).d;
  const isodow = async (d) => Number((await uno("select extract(isodow from $1::date)::int as n", [d])).n);
  const en = async (fecha, hora, zona = MX) => (await uno("select (($1::date + $2::time) at time zone $3) as t", [fecha, hora, zona])).t;
  const evento = async (titulo, fecha, hora = "20:00", ciudad = NOMBRE_CIUDAD, zona = MX) =>
    (await uno("insert into public.eventos (lugar_id, titulo, inicio, ciudad, creado_por) values ($1, $2, $3, $4, $5) returning id", [L, titulo, await en(fecha, hora, zona), ciudad, OTRA])).id;
  const domingo = await dia(6);
  check((await isodow(domingo)) === 7, "el día 6 de la semana es domingo", domingo);
  const E_MAR = await evento("Domingos Martes", await dia(1));
  const E_VIE = await evento("Domingos Viernes", await dia(4));
  const E_SAB = await evento("Domingos Sábado", await dia(5));
  const E_DOM = await evento("Domingos Domingo", domingo, "13:00");

  const rpc = (sujeto, sql, valores) => as("authenticated", sujeto, async () => (await query(sql, valores)).rows);
  const guardar = (casillas, ciudad = CIUDAD) => rpc(ADMIN, "select public.instagram_semana_guardar($1, $2) as n", [ciudad, JSON.stringify(casillas)]);
  const programar = (casilla, ciudad = CIUDAD) => rpc(ADMIN, "select public.instagram_semana_programar($1, $2::jsonb, false) as t", [ciudad, JSON.stringify(casilla)]);
  const casilla = (fecha, ciudad = CIUDAD) => uno("select * from public.instagram_semana where ciudad = $1 and fecha = $2", [ciudad, fecha]);
  const trabajo = (id) => uno("select * from public.redes_trabajos where id = $1", [id]);

  try {
    // --- 1. La semana entera, siete días: el domingo lleva su evento a las 9:00 am y espera en la cola como los demás.
    const semana = [
      { fecha: await dia(0), tipo: "artista", hora: "19:00", artista_id: A1, motivo: "Artista sin fecha próxima." },
      { fecha: await dia(1), tipo: "evento", hora: "09:00", evento_id: E_MAR, motivo: "El evento de ese día con más señal." },
      { fecha: await dia(2), tipo: "lugar", hora: "19:00", lugar_id: L, motivo: "Lugar con 4 eventos esta semana." },
      { fecha: await dia(3), tipo: "semana", hora: "09:00", eventos: [E_VIE], motivo: "Carrusel." },
      { fecha: await dia(4), tipo: "artista", hora: "19:00", artista_id: A2, motivo: "Artista con fecha el fin." },
      { fecha: await dia(5), tipo: "evento", hora: "09:00", evento_id: E_SAB, motivo: "El evento de ese día con más señal." },
      { fecha: domingo, tipo: "evento", hora: "09:00", evento_id: E_DOM, motivo: "El evento de ese día con más señal." },
    ];
    check((await guardar(semana))[0].n === 7, "la administración guarda los siete días, domingo incluido");
    const filas = (await query("select s.fecha::text, s.tipo, s.estado, s.trabajo_id, t.estado as t_estado, t.siguiente_en, s.programado_para from public.instagram_semana s left join public.redes_trabajos t on t.id = s.trabajo_id where s.ciudad = $1 and s.fecha between $2::date and $2::date + 6 order by s.fecha", [CIUDAD, lunes])).rows;
    check(filas.length === 7 && filas.every((f) => f.estado === "programado" && f.trabajo_id && f.t_estado === "en_cola"), "siete días programados, cada uno con su trabajo en la cola", filas.map((f) => `${f.fecha} ${f.tipo} ${f.estado}`));
    check(filas.every((f) => new Date(f.siguiente_en).getTime() === new Date(f.programado_para).getTime() && new Date(f.siguiente_en) > new Date()), "cada uno, a su hora (ninguno le toca todavía al latido)");
    const dom = await casilla(domingo);
    const hora = (await uno("select to_char($1::timestamptz at time zone $2, 'ID YYYY-MM-DD HH24:MI') as h", [dom.programado_para, MX])).h;
    check(dom.tipo === "evento" && dom.evento_id === E_DOM && dom.hora === "09:00:00" && hora === `7 ${domingo} 09:00`, "el domingo: el evento del día, a las 9:00 am en la hora de la ciudad", { tipo: dom.tipo, hora });
    const tDom = await trabajo(dom.trabajo_id);
    check(tDom.evento_id === E_DOM && tDom.pedido.casilla === dom.id && tDom.pedido.tipo === "evento", "su trabajo es del evento del domingo", tDom.pedido);
    check((await guardar(semana))[0].n === 0, "otra vez: los días que ya están no se tocan");

    // --- 2. «Programar» un domingo: la base ya no lo rechaza. Uno que descansaba (guardado antes de OL-539, sin motivo) se toma.
    const domingo2 = (await uno("select ($1::date + 13)::text as d", [lunes])).d;
    const E_DOM2 = await evento("Domingos Domingo Dos", domingo2, "18:00");
    await guardar([{ fecha: domingo2, tipo: "descanso", motivo: null }]);
    const antes = await casilla(domingo2);
    check(antes.tipo === "descanso" && antes.estado === "descanso" && !antes.programado_para && !antes.trabajo_id, "el tipo `descanso` sigue: el domingo de antes, sin hora ni trabajo", antes);
    const t2 = (await programar({ fecha: domingo2, tipo: "evento", hora: "09:00", evento_id: E_DOM2, motivo: "El evento de ese día con más señal." }))[0].t;
    const d2 = await casilla(domingo2);
    const tr2 = await trabajo(t2);
    const sale2 = await en(domingo2, "09:00");
    check(d2.id === antes.id && d2.tipo === "evento" && d2.estado === "programado" && d2.evento_id === E_DOM2 && d2.trabajo_id === t2, "«Programar» el domingo que descansaba: pasa a su evento, en la misma fila", d2);
    check(tr2.estado === "en_cola" && new Date(tr2.siguiente_en).getTime() === new Date(sale2).getTime() && tr2.pedido_por === ADMIN, "y queda en la cola a las 9:00 am de su ciudad, a nombre de quien lo programó", tr2);
    await as("authenticated", ADMIN, () => expectError(() => query("select public.instagram_semana_programar($1, $2::jsonb, false)", [CIUDAD, JSON.stringify({ fecha: domingo2, tipo: "lugar", hora: "19:00", lugar_id: L })]), "23505", "un domingo que ya tiene su publicación no se pisa"));
    await as("authenticated", OTRA, () => expectError(() => query("select public.instagram_semana_programar($1, $2::jsonb, false)", [CIUDAD, JSON.stringify({ fecha: domingo, tipo: "lugar", hora: "19:00", lugar_id: L })]), "42501", "una cuenta cualquiera no programa el domingo"));

    // --- 3. Un domingo sin candidato: descansa y dice por qué; la administración puede poner un lugar (a su hora) o programarlo.
    const domingo3 = (await uno("select ($1::date + 20)::text as d", [lunes])).d;
    await guardar([{ fecha: domingo3, tipo: "descanso", motivo: "No hay eventos ese día." }]);
    const d3 = await casilla(domingo3);
    check(d3.tipo === "descanso" && d3.estado === "descanso" && d3.motivo === "No hay eventos ese día." && !d3.trabajo_id, "un domingo sin eventos descansa y lo dice, sin trabajo en la cola", d3);
    const t3 = (await rpc(ADMIN, "select public.instagram_semana_cambiar($1, 'lugar', $2, 'Un lugar más') as r", [d3.id, L]))[0].r;
    const d3b = await casilla(domingo3);
    check(!!t3 && d3b.tipo === "lugar" && d3b.estado === "programado" && d3b.hora === "19:00:00", "«Poner un lugar este día»: el domingo sin eventos pasa a lugar a las 7:00 pm", d3b);

    // --- 4. En la hora de cada ciudad: un domingo de Madrid sale a las 9:00 de Madrid.
    const E_MAD = await evento("Domingos Madrid", domingo, "12:00", NOMBRE_MAD, MADRID);
    const tMad = (await programar({ fecha: domingo, tipo: "evento", hora: "09:00", evento_id: E_MAD, motivo: "x" }, CIUDAD_MAD))[0].t;
    const dMad = await casilla(domingo, CIUDAD_MAD);
    const hMad = (await uno("select to_char($1::timestamptz at time zone $2, 'ID HH24:MI') as h", [dMad.programado_para, MADRID])).h;
    check(!!tMad && hMad === "7 09:00" && new Date(dMad.programado_para).getTime() === new Date(await en(domingo, "09:00", MADRID)).getTime(), "Madrid: el domingo a las 9:00 de Madrid", hMad);
  } finally {
    await query("delete from public.instagram_semana where ciudad = any($1::text[])", [[CIUDAD, CIUDAD_MAD]]);
    await query("delete from public.redes_trabajos where lugar_id = $1 or artista_id = any($2::uuid[]) or evento_id in (select id from public.eventos where lugar_id = $1)", [L, [A1, A2]]);
  }
}
