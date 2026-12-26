// OL-549 (bitácora 582): los avisos de hoy, a su hora (migración 20261226180000_avisos_a_su_hora.sql).
// Silencio de 9 pm a 9 am; el recordatorio el día a las 9 am (o la víspera a las 7 pm); lo nuevo de lo que sigues, de lunes a jueves a las 9 am, uno por
// persona; un elegido al día y cinco a la semana; nada dos veces. Los textos son de la app (`src/lib/avisos.test.ts`).
// RELOJ FIJO: ninguna prueba mira qué hora es. Todo pasa en una semana futura, que empieza el lunes de dentro de una o dos semanas, y la hora entra como
// parámetro (`a(2, "09:00")` es el miércoles de esa semana a las 9:00). Cada escenario tiene sus personas y sus lugares.
import { randomUUID } from "node:crypto";

const LLAVE = Buffer.concat([Buffer.from([4]), Buffer.alloc(64)]).toString("base64url"), AUTENTICA = Buffer.alloc(16).toString("base64url");
const CENTRO = "America/Mexico_City", CANCUN = "America/Cancun";
const CIUDAD = "Prueba a su hora", LEJOS = "Cancún a su hora";

export async function run({ as, check, connection, expectError, query }) {
  const uno = async (sql, args) => (await query(sql, args)).rows[0].r;
  const servicio = (sql, args) => as("service_role", null, () => query(sql, args));
  const igual = (x, y) => new Date(x).getTime() === new Date(y).getTime();
  const lunes = await uno("select (current_date + 15 - extract(isodow from current_date)::int)::text as r");
  const a = (dia, hora, zona = CENTRO) => uno("select (($1::date + $2::int + $3::time) at time zone $4) as r", [lunes, dia, hora, zona]);
  // Los avisos de los bancos anteriores no son de aquí: solo se aparta su cola en esta base efímera.
  await query("update public.avisos_jobs set estado='obsoleto',expandido=true");
  check(await uno("select resumen_desde between clock_timestamp()-interval '1 hour' and clock_timestamp() as r from public.avisos_config"), "la migración deja el arranque en el instante en que se aplica");
  await query("update public.avisos_config set capturar=true,corte=clock_timestamp(),entregar=true,recordatorios_desde=clock_timestamp(),resumen_desde=clock_timestamp()");
  await query("insert into public.admin_correos values('hora-admin@local.test')");

  // ---------- piezas ----------
  const persona = async (nombre, { app = false, web = true, finde = null, sigo = null, planes = null, ciudad = CIUDAD } = {}) => {
    const id = randomUUID();
    await query("insert into auth.users(id,email) values($1,$2)", [id, `hora-${nombre}@local.test`]);
    await query("update public.perfiles set avisos_push=true,nombre=$2 where id=$1", [id, `Hora ${nombre}`]);
    if (web) await query("insert into public.suscripciones_push(endpoint,usuario_id,p256dh,auth) values($1,$2,$3,$4)", [`https://fcm.googleapis.com/fcm/send/hora-${id}`, id, LLAVE, AUTENTICA]);
    if (app) await query("insert into public.dispositivos_apns(token,entorno,usuario_id) values($1,'produccion',$2)", [id.replaceAll("-", "").repeat(2), id]);
    await poner(id, { finde, sigo, planes, ciudad });
    return id;
  };
  const poner = (id, { finde = null, sigo = null, planes = null, ciudad = CIUDAD }) => query(
    `insert into public.avisos_preferencias(usuario_id,mi_fin_de_semana,lo_que_sigo,mis_planes,ciudad) values($1,$2,$3,$4,$5) on conflict(usuario_id) do update
      set mi_fin_de_semana=excluded.mi_fin_de_semana,lo_que_sigo=excluded.lo_que_sigo,mis_planes=excluded.mis_planes,ciudad=excluded.ciudad`, [id, finde, sigo, planes, ciudad]);
  const AUTORA = await persona("autora"), ADMIN = await persona("admin");
  check(await uno("select rol='admin' as r from public.perfiles where id=$1", [ADMIN]), "la administración de la prueba lo es");
  const lugar = (nombre, { ciudad = CIUDAD, zona = CENTRO, visible = true, privado = false } = {}) => uno(
    "insert into public.lugares(nombre,tipo,lat,lng,direccion,ciudad,zona,creado_por,visible,privado) values($1,'foro',22.15,-100.98,'Calle 1',$2,$3,$4,$5,$6) returning id as r",
    [nombre, ciudad, zona, ADMIN, visible, privado]);
  const artista = (nombre, visible = true) => uno("insert into public.artistas(nombre,disciplina,creado_por,visible) values($1,'musica',$2,$3) returning id as r", [nombre, ADMIN, visible]);
  const evento = async (titulo, inicio, creado, donde, { por = AUTORA, origen = null, fin = null, padre = null, clase = "puntual", visible = true, artistas = [] } = {}) => {
    const id = await uno(`insert into public.eventos(titulo,inicio,fin,ciudad,lugar_id,creado_por,creado_en,origen,evento_padre_id,clase,visible)
      select $1,$2,$3,l.ciudad,l.id,$5,$6,$7,$8,$9,$10 from public.lugares l where l.id=$4 returning id as r`, [titulo, inicio, fin, donde, por, creado, origen, padre, clase, visible]);
    for (const [i, x] of artistas.entries()) await query("insert into public.eventos_artistas(evento_id,artista_id,orden) values($1,$2,$3)", [id, x, i]);
    return id;
  };
  const antes = await a(-40, "12:00");
  const seguir = async (p, { l = null, ar = null }, desde = antes) => query("insert into public.seguimientos(usuario_id,lugar_id,artista_id,creado_en) values($1,$2,$3,$4)", [p, l, ar, desde]);
  // Un «Voy» dicho a una hora del reloj fijo: la base siempre pone la de verdad (`asistencias_voy_en`), así que aquí se escribe sin sus triggers.
  const voy = async (p, e, cuando = antes) => {
    await query("set session_replication_role=replica");
    try { await query("insert into public.asistencias(usuario_id,evento_id,estado,creado_en,voy_en) values($1,$2,'voy',$3,$3)", [p, e, cuando]); }
    finally { await query("set session_replication_role=origin"); }
  };

  // Una pasada del servidor a esa hora: recordatorios y expansión. Los resúmenes, con `crear`.
  const expandir = async (cuando) => { for (let i = 0; i < 200; i++) if (!await uno("select public.avisos_expandir_en($1) as r", [cuando])) return; throw new Error("la expansión no termina"); };
  const pasada = async (cuando) => { const n = await uno("select public.avisos_recordatorios_en($1) as r", [cuando]); await expandir(cuando); return n; };
  const entregas = async (e, tipo) => (await query(`select d.*,j.cuando,j.donde from public.avisos_entregas d join public.avisos_jobs j on j.id=d.job_id
    where j.evento_id=$1 and j.tipo=$2 and j.estado<>'obsoleto' order by d.usuario_id`, [e, tipo])).rows;
  const quienes = async (e, tipo) => (await entregas(e, tipo)).map((d) => d.usuario_id);
  const son = (lista, ...esperadas) => lista.length === esperadas.length && esperadas.every((x) => lista.includes(x));
  const tomar = (cuando) => uno("select public.avisos_tomar_en($1) as r", [cuando]);
  const autorizar = async (c) => (await servicio("select public.avisos_autorizar($1,$2) as r", [c.id, c.token])).rows[0].r;
  const preparar = async (c, cuerpo) => (await servicio("select public.avisos_preparar($1,$2,$3) as r", [c.id, c.token, cuerpo])).rows[0].r;
  const terminar = async (c, como = "enviada") => (await servicio("select public.avisos_terminar($1,$2,$3,'prueba') as r", [c.id, c.token, como])).rows[0].r;
  // Como si Apple o el navegador los hubiera aceptado a esa hora.
  const salieron = (job, cuando) => query("update public.avisos_entregas set estado='enviada',primer_intento=$2,terminado_en=$2 where job_id=$1", [job, cuando]);
  const apartar = () => query("update public.avisos_jobs set estado='obsoleto',expandido=true where estado in ('pendiente','activo')");
  const resumenes = async (p) => (await query(`select j.id,j.vence,j.contenido,j.contenido_en,array(select x->>'titulo' from jsonb_array_elements(j.contenido->'eventos') x) as titulos,
      array(select d.endpoint from public.avisos_entregas d where d.job_id=j.id) as destinos
    from public.avisos_jobs j where j.usuario_id=$1 and j.tipo='resumen' and j.estado<>'obsoleto' order by j.contenido_en`, [p])).rows;
  const crear = async (cuando) => {
    for (let sigue = null; ;) {
      const r = (await servicio("select public.avisos_resumen_crear($1,$2) as r", [sigue, cuando])).rows[0].r;
      if (!(sigue = r.sigue)) return;
    }
  };
  /** Los títulos del aviso que esa persona recibe en esa pasada, ya mandado; nulo si no recibe ninguno. */
  const recibe = async (p, cuando) => {
    const habia = new Set((await resumenes(p)).map((j) => j.id));
    await crear(cuando);
    const nuevos = (await resumenes(p)).filter((j) => !habia.has(j.id));
    check(nuevos.length <= 1, "nunca dos avisos en una pasada", nuevos);
    if (!nuevos.length) return null;
    await salieron(nuevos[0].id, cuando);
    return nuevos[0].titulos;
  };
  const lista = (x) => x?.join(" | ") ?? null;
  /** Lo que Novedades le enseña a esa persona a esa hora, con su sesión. */
  const enNovedades = async (p, vistasEn, cuando, deQuien = null) => (await as("authenticated", p, () => query(
    "select evento->>'titulo' as t,nueva from public.lo_nuevo_de($1,$2,$3) order by orden", [deQuien, vistasEn, cuando]))).rows;

  // ---------- 1. El silencio: de 9 pm a 9 am, en cada zona ----------
  const permitida = (cuando, zona = CENTRO) => uno("select public.avisos_hora_permitida($2,$1) as r", [cuando, zona]);
  for (const [dia, hora, sale, aLas] of [[0, "20:59", 0, "20:59"], [0, "21:00", 1, "09:00"], [0, "23:30", 1, "09:00"], [1, "00:10", 1, "09:00"], [1, "08:59", 1, "09:00"], [1, "09:00", 1, "09:00"], [1, "15:20", 1, "15:20"]])
    check(igual(await permitida(await a(dia, hora)), await a(sale, aLas)), `lo de las ${hora} sale a las ${aLas}`, await permitida(await a(dia, hora)));
  check(igual(await permitida(await a(0, "20:30"), CANCUN), await a(1, "09:00", CANCUN)), "a las 8:30 pm del centro, en Cancún ya son las 9:30: espera a las 9 de Cancún");
  check(igual(await permitida("2027-03-27T21:30:00Z", "Europe/Madrid"), "2027-03-28T07:00:00Z"), "las 9 son las 9 aunque esa noche cambie el horario");
  const horaRecordatorio = (inicio, zona = CENTRO) => uno("select public.avisos_hora_recordatorio($1,$2) as r", [inicio, zona]);
  check(igual(await horaRecordatorio(await a(3, "10:59")), await a(2, "19:00")), "empieza a las 10:59: la víspera a las 7 pm");
  check(igual(await horaRecordatorio(await a(3, "11:00")), await a(3, "09:00")), "empieza a las 11:00: el día a las 9 am");
  check(igual(await horaRecordatorio(await a(3, "00:30")), await a(2, "19:00")), "empieza pasada la medianoche: la víspera a las 7 pm");

  // ---------- 2. Desde cuándo dices «Voy» ----------
  const foro = await lugar("Foro a su hora");
  {
    const p = await persona("dice"), e = await evento("Dice voy", await a(4, "20:00"), antes, foro);
    const decir = (estado) => as("authenticated", p, () => query(`insert into public.asistencias(usuario_id,evento_id,estado) values(auth.uid(),$1,$2)
      on conflict(usuario_id,evento_id) do update set estado=excluded.estado returning voy_en::text,voy_en>creado_en as despues`, [e, estado])).then((r) => r.rows[0]);
    const interesa = await decir("me_interesa"), va = await decir("voy"), otraVez = await decir("voy"), ya = await decir("me_interesa");
    check(interesa.voy_en === null && va.despues && otraVez.voy_en === va.voy_en && ya.voy_en === null,
      "de «Me interesa» a «Voy» cuenta desde el «Voy», no desde antes; repetirlo no lo mueve", { interesa, va, otraVez, ya });
    await as("authenticated", p, () => query("update public.asistencias set estado='voy',voy_en='2000-01-01' where evento_id=$1", [e]));
    check(await uno("select voy_en>now()-interval '1 hour' as r from public.asistencias where usuario_id=$1 and evento_id=$2", [p, e]), "y la hora la pone la base, no el teléfono");
    await query("delete from public.asistencias where evento_id=$1", [e]);
  }

  // ---------- 3. El recordatorio ----------
  const VA = await persona("va"), TARDE = await persona("tarde"), VIEJO = await persona("viejo"), INTERES = await persona("interes"), CALLA = await persona("calla", { planes: false });
  // La hora la cambia una persona (nace un aviso de cambio) o la corrige una agenda (sin sesión: no avisa a nadie).
  const corregir = (e, inicio) => query("update public.eventos set inicio=$2 where id=$1", [e, inicio]);
  const mover = async (e, inicio, cuando, que = "cuando") => {
    await corregir(e, inicio);
    await query(`insert into public.avisos_jobs(evento_id,clave,tipo,actor,${que},revision,vence,creado_en) values($1,$2,'cambio',$3,true,now(),$4,$5)`, [e, `mover:${cuando}`, ADMIN, inicio, cuando]);
  };
  // Ese aviso ya salió, en la pasada de esa hora (y de entonces es su trabajo).
  const salio = async (e, tipo, cuando) => {
    const [d] = await entregas(e, tipo);
    if (!d) return;
    await salieron(d.job_id, cuando);
    if (tipo === "recordatorio") await query("update public.avisos_jobs set creado_en=$2 where id=$1", [d.job_id, cuando]);
  };
  const dice = async (e, tipo) => (await query("select distinct contenido->>'inicio' as i from public.avisos_jobs where evento_id=$1 and tipo=$2 and estado='activo'", [e, tipo])).rows.map((r) => r.i);
  {
    const e = await evento("Noche de danzón", await a(2, "20:00"), antes, foro);
    for (const p of [VA, AUTORA, VIEJO, CALLA]) await voy(p, e);
    await voy(TARDE, e, await a(2, "09:01"));
    await query("insert into public.asistencias(usuario_id,evento_id,estado) values($1,$2,'me_interesa')", [INTERES, e]);
    // A la manera vieja: 24 horas antes, y su trabajo ya no vive.
    const viejo = await uno(`insert into public.avisos_jobs(evento_id,clave,tipo,revision,vence,estado,expandido,recordatorio_inicio,creado_en)
      values($1,'rec:vieja','recordatorio',now(),$2,'obsoleto',true,$2,$3) returning id as r`, [e, await a(2, "20:00"), await a(1, "20:00")]);
    await query("insert into public.avisos_entregas(job_id,usuario_id,canal,endpoint) values($1,$2,'push','https://fcm.googleapis.com/fcm/send/vieja')", [viejo, VIEJO]);
    await salieron(viejo, await a(1, "20:00"));
    check(await pasada(await a(2, "08:59")) === 0 && (await entregas(e, "recordatorio")).length === 0, "a las 8:59 todavía no");
    check(await pasada(await a(2, "09:00")) === 1 && son(await quienes(e, "recordatorio"), VA, AUTORA), "a las 9:00, a quien va, también a quien publicó; no a quien lo dijo después, ni a quien ya le llegó a la manera vieja, ni a «Me interesa», ni con «Mis planes» apagada",
      await quienes(e, "recordatorio"));
    const nueve = await a(2, "09:00");
    check((await entregas(e, "recordatorio")).every((d) => igual(d.disponible, nueve) && d.estado === "pendiente"), "y puede salir ya");
    check(await pasada(await a(2, "09:05")) === 0, "la siguiente pasada no crea otro");
    await salieron((await entregas(e, "recordatorio"))[0].job_id, await a(2, "09:00"));
    await query("update public.eventos set titulo='Noche de danzón y son' where id=$1", [e]);
    check(await pasada(await a(2, "09:10")) === 0, "corregir el título no lo rehace");
    // Una agenda corrige el lugar: el recordatorio se rehace, pero a quien ya le llegó no se le repite.
    await query("update public.eventos set lugar_id=$2 where id=$1", [e, await lugar("Otro foro")]);
    check(await pasada(await a(2, "10:00")) === 1 && (await entregas(e, "recordatorio")).length === 0, "uno por persona, evento y hora de inicio, aunque el aviso se rehaga", await entregas(e, "recordatorio"));
    // Una agenda corrige la hora cuando el recordatorio ya salió: nadie ha dicho la nueva, así que sale en la pasada siguiente.
    const diezYMedia = await a(2, "10:30");
    await corregir(e, await a(2, "20:30"));
    check(await pasada(diezYMedia) === 1 && son(await quienes(e, "recordatorio"), VA, AUTORA, VIEJO), "si una agenda corrige la hora, sale otro a todos los que decían «Voy» a tiempo, también a quien ya recibió el de las 9; a quien lo dijo tarde, no",
      await quienes(e, "recordatorio"));
    check(igual((await dice(e, "recordatorio"))[0], await a(2, "20:30")) && (await entregas(e, "recordatorio")).every((d) => igual(d.disponible, diezYMedia) && d.estado === "pendiente"), "con la hora nueva, y puede salir ya", await dice(e, "recordatorio"));
    await salio(e, "recordatorio", diezYMedia);
    check(await pasada(await a(2, "10:35")) === 0, "y la pasada siguiente no crea otro");
    // La mueve una persona: el aviso de cambio ya dice la nueva.
    await mover(e, await a(2, "19:00"), await a(2, "11:00"));
    check(await pasada(await a(2, "11:05")) === 0 && (await quienes(e, "cambio")).length === 4, "si la mueve una persona, el aviso de cambio ya la dice: ni a quien dijo «Voy» tarde le llega otro recordatorio", await quienes(e, "cambio"));
    check((await quienes(e, "cambio")).includes(AUTORA), "el cambio que hizo otra persona sí le llega a quien publicó");
    await salio(e, "cambio", await a(2, "11:05"));
    check(await pasada(await a(2, "11:10")) === 0, "ni en la pasada siguiente, con el cambio ya mandado");
    // Y después la corrige una agenda: el cambio dijo otra.
    await corregir(e, await a(2, "19:30"));
    check(await pasada(await a(2, "11:30")) === 1 && son(await quienes(e, "recordatorio"), VA, AUTORA, VIEJO) && igual((await dice(e, "recordatorio"))[0], await a(2, "19:30")), "si después la corrige una agenda, el cambio dijo otra hora: sale el recordatorio con la última",
      await quienes(e, "recordatorio"));
    await salio(e, "recordatorio", await a(2, "11:30"));
    // La agenda se equivocó y alguien lo deshace: lo último que se les dijo fue otra hora, aunque la buena ya la dijera antes un cambio o el primer recordatorio.
    await corregir(e, await a(2, "19:00"));
    check(await pasada(await a(2, "11:40")) === 1 && son(await quienes(e, "recordatorio"), VA, AUTORA, VIEJO) && igual((await dice(e, "recordatorio"))[0], await a(2, "19:00")), "si vuelve a la hora que dijo el cambio, se les dice otra vez",
      await quienes(e, "recordatorio"));
    await salio(e, "recordatorio", await a(2, "11:40"));
    await corregir(e, await a(2, "20:00"));
    check(await pasada(await a(2, "11:45")) === 1 && son(await quienes(e, "recordatorio"), VA, AUTORA, VIEJO) && igual((await dice(e, "recordatorio"))[0], await a(2, "20:00")), "y si vuelve a la del primer recordatorio, también: nadie se queda con la equivocada",
      await quienes(e, "recordatorio"));
    await salio(e, "recordatorio", await a(2, "11:45"));
    await query("update public.eventos set lugar_id=$2 where id=$1", [e, foro]);
    check(await pasada(await a(2, "11:50")) === 1 && (await entregas(e, "recordatorio")).length === 0, "y ya con la buena, corregir el lugar no lo repite", await entregas(e, "recordatorio"));
    // Se mueve a otro día: ese día sí.
    await mover(e, await a(4, "19:00"), await a(2, "12:00"));
    await pasada(await a(2, "12:05"));
    check(await pasada(await a(4, "08:59")) === 0 && await pasada(await a(4, "09:00")) === 1 && son(await quienes(e, "recordatorio"), VA, AUTORA, TARDE, VIEJO), "si se mueve a otro día, ese día sale el suyo", await quienes(e, "recordatorio"));
    await apartar();
  }
  {
    // Lo mueve una persona a mañana temprano: el cambio y, a las 7 pm, el recordatorio de la víspera, como el de cualquier evento.
    const e = await evento("Se mueve a mañana", await a(2, "20:00"), antes, foro);
    await voy(VA, e);
    await pasada(await a(2, "09:00")); await salio(e, "recordatorio", await a(2, "09:00"));
    await mover(e, await a(3, "10:00"), await a(2, "14:00"));
    check(await pasada(await a(2, "14:05")) === 0 && son(await quienes(e, "cambio"), VA), "de hoy a las 8 pm a mañana a las 10 am: sale el cambio", await quienes(e, "cambio"));
    await salio(e, "cambio", await a(2, "14:05"));
    check(await pasada(await a(2, "18:59")) === 0 && await pasada(await a(2, "19:00")) === 1 && son(await quienes(e, "recordatorio"), VA), "y a las 7 pm el recordatorio de la víspera, aunque hoy ya le salió otro", await quienes(e, "recordatorio"));
    await apartar();
  }
  {
    // El de la víspera ya salió y una agenda corrige la hora de noche: espera a las 9 y dice la nueva.
    const e = await evento("Corregido de noche", await a(3, "10:00"), antes, foro);
    await voy(VA, e);
    await pasada(await a(2, "19:00")); await salio(e, "recordatorio", await a(2, "19:00"));
    await corregir(e, await a(3, "10:30"));
    check(await pasada(await a(2, "22:05")) === 1 && igual((await entregas(e, "recordatorio"))[0]?.disponible, await a(3, "09:00")), "corregido a las 10 pm, espera a las 9", await entregas(e, "recordatorio"));
    check(await tomar(await a(2, "22:05")) === null && await tomar(await a(3, "08:59")) === null, "de noche tampoco sale el corregido");
    const c = await tomar(await a(3, "09:00")), dado = c && await autorizar(c);
    check(dado?.tipo === "recordatorio" && igual(dado.evento.inicio, await a(3, "10:30")), "y a las 9 dice la hora nueva", dado);
    if (c) await terminar(c);
    await apartar();
  }
  {
    // Un cambio de anoche y el recordatorio salieron a las 9 con la misma hora: corregir después el lugar no repite nada, salga cual salga al último.
    const e = await evento("Cambio de anoche", await a(3, "20:00"), antes, foro);
    await voy(VA, e);
    await mover(e, await a(3, "19:00"), await a(2, "22:00"));
    check(await pasada(await a(2, "22:05")) === 0 && await pasada(await a(3, "09:00")) === 1 && son(await quienes(e, "recordatorio"), VA), "un cambio de anoche no quita el recordatorio de hoy", await quienes(e, "recordatorio"));
    await salio(e, "recordatorio", await a(3, "09:00")); await salio(e, "cambio", await a(3, "09:01"));
    await query("update public.eventos set lugar_id=$2 where id=$1", [e, await lugar("Foro corregido")]);
    check(await pasada(await a(3, "09:30")) === 1 && (await entregas(e, "recordatorio")).length === 0, "el cambio de anoche y el recordatorio dijeron lo mismo: corregir el lugar no lo repite", await entregas(e, "recordatorio"));
    await apartar();
  }
  {
    // Una agenda corrige la hora y una persona cambia el lugar: ese aviso trae la hora, pero no dice que cambió. El recordatorio lo dice.
    const e = await evento("Cambian lugar y hora", await a(3, "20:00"), antes, foro);
    await voy(VA, e);
    await pasada(await a(3, "09:00")); await salio(e, "recordatorio", await a(3, "09:00"));
    await mover(e, await a(3, "19:00"), await a(3, "11:00"), "donde");
    check(await pasada(await a(3, "11:05")) === 1 && son(await quienes(e, "recordatorio"), VA) && son(await quienes(e, "cambio"), VA), "un aviso de que cambió el lugar no quita el recordatorio con la hora corregida", await quienes(e, "recordatorio"));
    await apartar();
  }
  {
    // Una persona lo mueve y lo oculta antes de que salga el cambio: no se lo dijo a nadie. Cuando vuelve a verse, el recordatorio dice la hora nueva.
    const e = await evento("Se mueve y se oculta", await a(3, "20:00"), antes, foro);
    await voy(VA, e);
    await pasada(await a(3, "09:00")); await salio(e, "recordatorio", await a(3, "09:00"));
    await mover(e, await a(3, "19:00"), await a(3, "10:00"));
    await query("update public.eventos set visible=false where id=$1", [e]);
    check(await pasada(await a(3, "10:05")) === 0 && (await entregas(e, "cambio")).length === 0, "oculto, ni cambio ni recordatorio");
    await query("update public.eventos set visible=true where id=$1", [e]);
    check(await pasada(await a(3, "11:00")) === 1 && son(await quienes(e, "recordatorio"), VA) && igual((await dice(e, "recordatorio"))[0], await a(3, "19:00")), "un cambio que no llegó a salir no cuenta como dicho", await quienes(e, "recordatorio"));
    await apartar();
  }
  {
    const temprano = await evento("Taller a las 10:59", await a(3, "10:59"), antes, foro), once = await evento("Taller a las 11", await a(3, "11:00"), antes, foro);
    for (const e of [temprano, once]) await voy(VA, e);
    await pasada(await a(2, "18:59"));
    check((await entregas(temprano, "recordatorio")).length === 0, "la víspera a las 6:59 pm todavía no");
    await pasada(await a(2, "19:00"));
    check((await entregas(temprano, "recordatorio")).length === 1 && (await entregas(once, "recordatorio")).length === 0, "10:59: la víspera a las 7 pm; 11:00: todavía no");
    await pasada(await a(3, "09:00"));
    check((await entregas(once, "recordatorio")).length === 1 && (await entregas(temprano, "recordatorio")).length === 1, "11:00: ese día a las 9 am");
    await apartar();
    // La tarea se atrasó: sale en cuanto puede, sin entrar en el silencio y antes de que empiece.
    const diez = await evento("A las diez", await a(4, "10:00"), antes, foro), ocho = await evento("A las ocho", await a(4, "08:00"), antes, foro), noche = await evento("De noche", await a(3, "20:00"), antes, foro);
    for (const e of [diez, ocho, noche]) await voy(VA, e);
    await pasada(await a(3, "14:00"));
    check(igual((await entregas(noche, "recordatorio"))[0].disponible, await a(3, "14:00")), "si la tarea se atrasó, sale en cuanto puede");
    await salieron((await entregas(noche, "recordatorio"))[0].job_id, await a(3, "14:00"));
    await pasada(await a(3, "21:10"));
    check(igual((await entregas(diez, "recordatorio"))[0].disponible, await a(4, "09:00")), "el de la víspera que se atrasó hasta el silencio espera a las 9");
    check(await tomar(await a(3, "21:15")) === null && await tomar(await a(4, "08:59")) === null, "de noche no sale ninguno");
    const c = await tomar(await a(4, "09:00")), dado = await autorizar(c);
    check(dado?.evento.titulo === "A las diez", "a las 9 sale el que empieza a las 10; el que empezó a las 8 ya no", dado);
    await terminar(c);
    check(await tomar(await a(4, "09:01")) === null, "y nada más");
    await apartar();
    // En su zona: las 9 de Cancún son las 8 del centro.
    const playa = await evento("Son en la playa", await a(4, "20:00", CANCUN), antes, await lugar("Foro Cancún", { ciudad: LEJOS, zona: CANCUN }));
    await voy(VA, playa);
    check(await pasada(await a(4, "07:59")) === 0 && await pasada(await a(4, "08:00")) === 1 && igual((await entregas(playa, "recordatorio"))[0].disponible, await a(4, "09:00", CANCUN)), "un evento en Cancún se recuerda a las 9 de Cancún");
    await apartar();
  }

  // ---------- 4. El cambio: de día, al momento; de noche, a las 9 ----------
  const datosDe = async (e) => (await query(`select titulo,inicio,fin,lugar_id,sitio_texto,sitio_lat,sitio_lng,sitio_reservado,sitio_revelar_desde,ciudad,zona,descripcion,imagen,precio,enlace,actualizado_en::text as rev
    from public.eventos where id=$1`, [e])).rows[0];
  // Guardado de verdad (la app, con su sesión) y puesto a la hora del reloj fijo.
  const guardar = async (e, campos, quien, cuando) => {
    const { rev, ...datos } = await datosDe(e);
    await as("authenticated", quien, () => query("select public.guardar_evento_con_avisos($1,$2::jsonb,null,'[]'::jsonb,$3,$4)", [e, JSON.stringify({ ...datos, ...campos }), rev, randomUUID()]));
    await query(`update public.avisos_jobs j set creado_en=$2,vence=least($2::timestamptz+interval '23 hours',e.inicio) from public.eventos e
      where e.id=j.evento_id and j.evento_id=$1 and j.tipo='cambio' and j.estado='pendiente' and not j.expandido`, [e, cuando]);
    await expandir(cuando);
  };
  const conPlan = async (titulo, inicio) => { const e = await evento(titulo, inicio, antes, foro); for (const p of [VA, AUTORA]) await voy(p, e); return e; };
  const sale = async (e) => (await entregas(e, "cambio")).map((d) => d.disponible);
  {
    const e = await conPlan("Cambia de noche", await a(3, "20:00"));
    await guardar(e, { inicio: await a(3, "21:00") }, ADMIN, await a(1, "23:00"));
    const nueve = await a(2, "09:00");
    check(son(await quienes(e, "cambio"), VA, AUTORA) && (await sale(e)).every((x) => igual(x, nueve)), "un cambio de las 11 pm espera a las 9 am; lo hizo otra persona, así que también a quien publicó", await entregas(e, "cambio"));
    await expandir(await a(2, "00:30"));
    check(await tomar(await a(1, "23:05")) === null && await tomar(await a(2, "08:59")) === null, "no sale antes");
    const c = await tomar(await a(2, "09:00"));
    check(c !== null && igual((await autorizar(c)).evento.inicio, await a(3, "21:00")), "y no murió a la medianoche: a las 9 sale", c);
    await terminar(c); await apartar();
    await guardar(e, { inicio: await a(3, "20:30") }, AUTORA, await a(2, "14:00"));
    check(son(await quienes(e, "cambio"), VA) && igual((await sale(e))[0], await a(2, "14:00")), "de día sale al momento, y no a quien hizo el cambio", await entregas(e, "cambio"));
    await apartar();
  }
  {
    // No puede esperar: empieza (o empezaba) antes de las 9.
    const madruga = await conPlan("Empieza temprano", await a(2, "12:00")), alas9 = await conPlan("Empieza a las nueve", await a(2, "12:00")), esta = await conPlan("Era esta noche", await a(1, "23:45")), tarde = await conPlan("Empieza a las diez", await a(2, "10:30"));
    await guardar(madruga, { inicio: await a(2, "08:30") }, AUTORA, await a(1, "23:00"));
    await guardar(alas9, { inicio: await a(2, "09:00") }, AUTORA, await a(1, "23:00"));
    await guardar(esta, { inicio: await a(4, "22:00") }, AUTORA, await a(1, "23:00"));
    await guardar(tarde, { inicio: await a(2, "10:00") }, AUTORA, await a(1, "23:00"));
    for (const [e, que] of [[madruga, "el que empieza a las 8:30"], [alas9, "el que empieza a las 9 en punto"], [esta, "el que era esta noche y se movió al viernes"]])
      check(igual((await sale(e))[0], await a(1, "23:00")), `${que} sale al momento, aunque sea de noche`, await sale(e));
    check(igual((await sale(tarde))[0], await a(2, "09:00")), "el que empieza a las 10 espera a las 9");
    const tomadas = [];
    for (let c; (c = await tomar(await a(1, "23:01"))); ) { tomadas.push((await autorizar(c))?.evento.titulo); await terminar(c); }
    check(son(tomadas, "Empieza temprano", "Empieza a las nueve", "Era esta noche"), "y a las 11:01 pm salen esos tres y ninguno más", tomadas);
    await apartar();
  }
  {
    // Dos cambios en la misma noche: sale uno, con los dos.
    const e = await conPlan("Cambia dos veces", await a(3, "20:00"));
    await guardar(e, { inicio: await a(3, "19:00") }, AUTORA, await a(1, "22:00"));
    await guardar(e, { lugar_id: await lugar("Tercer foro") }, AUTORA, await a(1, "22:30"));
    const d = await entregas(e, "cambio");
    check(d.length === 1 && d[0].cuando && d[0].donde && igual(d[0].disponible, await a(2, "09:00")), "dos cambios de la misma noche salen en uno que dice los dos", d);
    // Una corrección interna, sin sesión: el cambio que esperaba no se pierde y dice lo de ese momento.
    await query("update public.eventos set inicio=$2 where id=$1", [e, await a(3, "19:30")]);
    await query("update public.eventos set titulo='Cambia dos veces, corregido' where id=$1", [e]);
    const c = await tomar(await a(2, "09:00")), dado = await autorizar(c);
    check(dado?.evento.titulo === "Cambia dos veces, corregido" && igual(dado.evento.inicio, await a(3, "19:30")) && dado.cambio === "ambos", "una corrección mientras espera no lo calla: sale con lo de ahora", dado);
    // Lo corrigen otra vez con el texto ya escrito: vuelve a la fila y se escribe de nuevo.
    await preparar(c, "texto viejo");
    await query("update public.eventos set titulo='Tercer nombre' where id=$1", [e]);
    check(await autorizar(c) === null, "con el texto ya escrito, no sale el viejo");
    const otra = await tomar(await a(2, "09:01")), nueva = await autorizar(otra);
    check(otra?.id === c.id && nueva?.cuerpo === null && nueva.evento.titulo === "Tercer nombre", "se escribe otra vez con el nombre nuevo", nueva);
    await terminar(otra); await apartar();
  }
  {
    // A dos personas: a una le falló el envío y espera su reintento con el texto ya escrito; se corrige el evento y la otra sale antes.
    const e = await conPlan("Nombre viejo", await a(3, "20:00"));
    await guardar(e, { inicio: await a(3, "19:00") }, ADMIN, await a(2, "14:00"));
    const primera = await tomar(await a(2, "14:00"));
    await autorizar(primera); await preparar(primera, "Nombre viejo · jue 7 pm"); await terminar(primera, "reintentar");
    await query("update public.avisos_entregas set primer_intento=$2,disponible=$3 where id=$1", [primera.id, await a(2, "14:00"), await a(2, "14:05")]);
    await query("update public.eventos set titulo='Nombre bueno' where id=$1", [e]);
    const segunda = await tomar(await a(2, "14:01"));
    check(segunda && segunda.id !== primera.id && (await autorizar(segunda))?.evento.titulo === "Nombre bueno", "la segunda sale con el nombre bueno", segunda);
    await terminar(segunda);
    const reintento = await tomar(await a(2, "14:05")), dado = await autorizar(reintento);
    check(reintento?.id === primera.id && dado?.cuerpo === null && dado.evento.titulo === "Nombre bueno", "y el reintento de la primera también: no sale el texto de antes", dado);
    await terminar(reintento); await apartar();
  }
  {
    // Un reintento que cae en el silencio.
    const e = await conPlan("Reintento", await a(3, "20:00"));
    await guardar(e, { inicio: await a(3, "19:00") }, AUTORA, await a(2, "20:58"));
    const c = await tomar(await a(2, "20:58"));
    await autorizar(c); await preparar(c, "mañana a las 7 pm");
    await query("update public.avisos_entregas set primer_intento=$2 where id=$1", [c.id, await a(2, "20:58")]);
    await terminar(c, "reintentar");
    await query("update public.avisos_entregas set disponible=$2 where id=$1", [c.id, await a(2, "20:59")]);
    const mismo = await tomar(await a(2, "20:59"));
    check(mismo?.id === c.id && (await autorizar(mismo)).cuerpo === null, "un reintento de día sale, y escribe su texto de nuevo");
    await terminar(mismo, "reintentar");
    await query("update public.avisos_entregas set disponible=$2 where id=$1", [c.id, await a(2, "21:10")]);
    check(await tomar(await a(2, "21:10")) === null && await tomar(await a(3, "08:59")) === null, "un reintento de las 9:10 pm no sale de noche");
    const manana = await tomar(await a(3, "09:00"));
    check(manana?.id === c.id && (await autorizar(manana)).cuerpo === null, "sale a las 9, y su «mañana» se escribe de nuevo", manana);
    await terminar(manana); await apartar();
  }

  // ---------- 5. Lo nuevo de lo que sigues ----------
  const SIGUE = await persona("sigue", { app: true });
  {
    // Una agenda de 40 eventos, cargada el fin de semana y firmada por la administración. AUTORA publica además uno suyo, y ADMIN otro.
    const teatro = await lugar("Teatro a su hora");
    for (const p of [SIGUE, ADMIN, AUTORA]) await seguir(p, { l: teatro });
    for (let i = 0; i < 40; i++) await evento(`Agenda ${String(i + 1).padStart(2, "0")}`, await a(1 + i, "20:00"), await a(-2, "11:00"), teatro, { por: ADMIN, origen: "agenda-prueba" });
    await evento("Lo publica Autora", await a(0, "21:00"), await a(-1, "11:00"), teatro);
    await evento("Lo publica Admin", await a(0, "22:00"), await a(-1, "12:00"), teatro, { por: ADMIN });
    await crear(await a(-2, "11:05")); await crear(await a(-1, "20:00")); await crear(await a(0, "08:59"));
    check((await resumenes(SIGUE)).length === 0, "ni el sábado, ni el domingo, ni el lunes a las 8:59");
    // Dos servidores a la vez, y luego otra vez: uno por persona.
    const nueve = await a(0, "09:00");
    await Promise.all([1, 2, 3].map(() => connection((c) => c.query("select public.avisos_resumen_crear(null,$1)", [nueve]))));
    await crear(nueve); await crear(await a(0, "09:05"));
    const suyo = await resumenes(SIGUE);
    check(suyo.length === 1 && suyo[0].titulos.length === 42, "el lunes a las 9:00, 40 eventos de una agenda y otros dos son UN aviso, aunque lo creen tres servidores a la vez", suyo.map((j) => j.titulos.length));
    check(suyo[0]?.titulos[0] === "Lo publica Autora" && suyo[0].contenido.primero.evento.titulo === "Lo publica Autora" && suyo[0].contenido.primero.motivo === "lugar:Teatro a su hora", "el primero es el que empieza antes, con su razón", suyo[0]?.contenido.primero);
    check(suyo[0].destinos.length === 1 && suyo[0].destinos[0].startsWith("apns:"), "con la app, solo a la app", suyo[0].destinos);
    check(igual(suyo[0].vence, await a(0, "21:00")), "vive hasta las 9 pm de ese día");
    const deAdmin = (await resumenes(ADMIN))[0], deAutora = (await resumenes(AUTORA))[0];
    check(deAdmin?.titulos.length === 41 && !deAdmin.titulos.includes("Lo publica Admin"), "lo cargado sí le llega a la cuenta que lo firma; lo que publicó ella, no", deAdmin?.titulos.length);
    check(deAutora?.titulos.length === 41 && !deAutora.titulos.includes("Lo publica Autora") && deAutora.destinos[0].startsWith("https://"), "lo mismo a quien publica por su cuenta; sin la app, a su navegador", deAutora?.titulos.length);
    for (const p of [SIGUE, ADMIN, AUTORA]) await salieron((await resumenes(p))[0].id, nueve);
    check(await recibe(SIGUE, await a(1, "09:00")) === null, "al día siguiente no se repite, aunque no haya abierto Novedades");
    const arriba = (await enNovedades(SIGUE, null, nueve)).filter((r) => r.nueva).map((r) => r.t);
    check(arriba.join() === suyo[0].titulos.join(), "lo que el aviso cuenta es lo que Novedades enseña arriba, en el mismo orden", arriba);
  }
  {
    // Qué es nuevo para alguien.
    const casa = await lugar("Casa a su hora"), oculto = await lugar("Lugar oculto", { visible: false }), privado = await lugar("Lugar privado", { privado: true }), cantante = await artista("Cantante a su hora"), callado = await artista("Artista oculto", false);
    const p = await persona("nuevo"), BLOQUEADA = await persona("bloqueada"), dia = await a(-1, "12:00"), cuando = (i) => a(5 + i, "20:00");
    for (const l of [casa, oculto, privado]) await seguir(p, { l });
    for (const ar of [cantante, callado]) await seguir(p, { ar });
    await query("insert into public.bloqueos(quien,bloqueado) values($1,$2)", [p, BLOQUEADA]);
    await query("update public.perfiles set novedades_vistas_en=$2 where id=$1", [p, await a(-2, "12:00")]);
    await evento("Ya lo vio", await cuando(0), await a(-2, "11:00"), casa);
    await evento("De alguien bloqueado", await cuando(0), dia, casa, { por: BLOQUEADA });
    await evento("Oculto", await cuando(0), dia, casa, { visible: false });
    await evento("En lugar oculto", await cuando(0), dia, oculto);
    await evento("En lugar privado", await cuando(0), dia, privado);
    await evento("Del artista en lugar oculto", await cuando(0), dia, oculto, { artistas: [cantante] });
    await evento("Ya terminó", await a(-1, "13:00"), dia, casa);
    await evento("De hace veinte días", await cuando(0), await a(-20, "12:00"), foro, { artistas: [cantante] });
    await evento("Empezó a las ocho", await a(0, "08:00"), dia, casa);
    await evento("De artista oculto", await cuando(0), dia, foro, { artistas: [callado] });
    await query("update public.eventos set cancelado=true where id=$1", [await evento("Cancelado", await cuando(0), dia, casa)]);
    for (const [estado, tabla] of [["voy", "asistencias"], ["me_interesa", "asistencias"], ["fui", "respuestas_evento"], ["no_me_interesa", "respuestas_evento"]])
      await query(`insert into public.${tabla}(usuario_id,evento_id,${tabla === "asistencias" ? "estado" : "respuesta"}) values($1,$2,$3)`, [p, await evento(`Contestó ${estado}`, await cuando(0), dia, casa), estado]);
    await evento("Exposición abierta", await a(-1, "10:00"), dia, casa, { fin: await a(20, "18:00"), clase: "exposicion" });
    await evento("Del lugar", await cuando(2), dia, casa);
    await evento("Del artista en su lugar", await cuando(1), dia, casa, { artistas: [cantante] });
    await evento("Del artista en otro sitio", await cuando(3), dia, foro, { artistas: [cantante] });
    const RECIEN = await persona("recien");
    await seguir(RECIEN, { l: casa }, await a(-1, "15:00"));
    const alSeguir = await evento("Después de seguirlo", await cuando(4), await a(-1, "16:00"), casa);
    await crear(await a(0, "09:00"));
    const suyo = (await resumenes(p))[0];
    check(lista(suyo?.titulos) === "Del artista en su lugar | Del lugar | Del artista en otro sitio | Después de seguirlo | Exposición abierta",
      "fuera lo visto, contestado, de alguien bloqueado, oculto, cancelado, terminado o de un sitio que no se ve; en orden, y lo ya abierto al final", suyo?.titulos);
    const enPantalla = (await enNovedades(p, await a(-2, "12:00"), await a(0, "09:00")));
    check(lista(enPantalla.filter((r) => r.nueva).map((r) => r.t)) === "Del artista en su lugar | Del lugar | Del artista en otro sitio | Después de seguirlo | Exposición abierta | Empezó a las ocho",
      "Novedades enseña esos mismos arriba y, además, el que ya empezó: ese no se avisa", enPantalla);
    check(son(enPantalla.filter((r) => !r.nueva).map((r) => r.t), "Ya lo vio", "Contestó voy", "Contestó me_interesa", "Contestó fui", "Contestó no_me_interesa"), "lo visto y lo contestado siguen en Novedades, sin marca; nada de hace más de 14 días ni terminado", enPantalla);
    check(suyo?.contenido.primero.motivo === "artista:Cantante a su hora", "la razón del artista va antes que la del lugar");
    check(lista((await resumenes(RECIEN))[0]?.titulos) === "Después de seguirlo", "lo de antes de seguirlo no es nuevo", (await resumenes(RECIEN))[0]?.titulos);
    // Con uno solo, el aviso caduca cuando empieza si es antes de las 9 pm.
    const hoy = await lugar("Hoy mismo"), q = await persona("uno");
    await seguir(q, { l: hoy });
    await evento("Uno solo", await a(0, "18:00"), dia, hoy);
    await crear(await a(0, "09:00"));
    const solo = (await resumenes(q))[0];
    check(solo?.titulos.length === 1 && igual(solo.vence, await a(0, "18:00")), "uno solo caduca cuando empieza", solo);
    // En la sesión de cada quien, solo lo suyo.
    const ajeno = (await enNovedades(RECIEN, null, await a(0, "09:00"), p)).filter((r) => r.nueva).map((r) => r.t);
    check(ajeno.join() === "Después de seguirlo", "pedir lo de otra persona devuelve lo propio", ajeno);
    await as("anon", null, () => expectError(() => query("select * from public.lo_nuevo_de($1,null)", [p]), "42501", "sin sesión no se puede preguntar"));
    // Justo antes de mandar se comprueba otra vez.
    const aMano = async (job) => { const c = { id: await uno("select id as r from public.avisos_entregas where job_id=$1", [job]), token: randomUUID() };
      await query("update public.avisos_entregas set token=$2,lease_hasta=clock_timestamp()+interval '90 seconds',estado='tomada' where id=$1", [c.id, c.token]); return c; };
    const c = await aMano(suyo.id), dado = await autorizar(c);
    check(dado?.tipo === "resumen" && dado.resumen.eventos.length === 5 && dado.evento === null && dado.finde === null && dado.suscripcion.endpoint.endsWith(p), "autorizar da lo que cuenta y su aparato", dado);
    check(await preparar(c, "{}") === "{}", "y se puede preparar");
    await query("update public.avisos_entregas set primer_intento=null,cuerpo=null where id=$1", [c.id]);
    await query("update public.eventos set visible=false where id=$1", [alSeguir]);
    check(await autorizar(c) === null && (await resumenes(p)).length === 0, "si algo dejó de valer, no sale");
    await crear(await a(0, "09:05"));
    const rehecho = (await resumenes(p))[0];
    check(rehecho?.titulos.length === 4, "y se rehace sin eso", rehecho?.titulos);
    await query("update public.eventos set inicio=inicio+interval '1 hour' where titulo='Del lugar'");
    check(await autorizar(await aMano(rehecho.id)) === null, "si cambió la fecha de uno, tampoco sale");
    await crear(await a(0, "09:10"));
    const tercero = (await resumenes(p))[0];
    await poner(p, { sigo: false });
    check(await autorizar(await aMano(tercero.id)) === null, "ni con «Lo que sigo» apagada entre crear y mandar");
    await crear(await a(0, "09:15"));
    check((await resumenes(p))[0]?.id === tercero.id, "y con la palanca apagada no se crea otro");
    await poner(p, {});
    await query("update public.perfiles set novedades_vistas_en=$2 where id=$1", [p, await a(0, "09:16")]);
    check(await recibe(p, await a(0, "09:20")) === null, "si ya abrió Novedades, no hay nada que decirle");
  }

  // ---------- 6. De viernes a lunes, el jueves de «Tu fin de semana» y las zonas ----------
  const conLugar = async (nombre, opciones = {}, lugarDe = {}) => { const l = await lugar(`Lugar de ${nombre}`, lugarDe), p = await persona(nombre, opciones); await seguir(p, { l }); return { l, p }; };
  {
    const { l, p } = await conLugar("viernes");
    await evento("Del jueves tarde", await a(8, "19:00"), await a(-4, "18:00"), l);
    await evento("Del viernes", await a(8, "20:00"), await a(-3, "09:30"), l);
    for (const [d, h] of [[-3, "09:00"], [-3, "09:35"], [-3, "18:00"], [-2, "09:00"], [-1, "09:00"], [0, "08:55"]]) check(await recibe(p, await a(d, h)) === null, `de viernes a domingo no hay resumen (día ${d}, ${h})`);
    check(lista(await recibe(p, await a(0, "09:00"))) === "Del jueves tarde | Del viernes", "sale el lunes a las 9");
    await evento("Del lunes tarde", await a(8, "21:00"), await a(0, "10:00"), l);
    check(await recibe(p, await a(0, "12:00")) === null && lista(await recibe(p, await a(1, "09:00"))) === "Del lunes tarde", "lo que llega después pasa al siguiente");
  }
  {
    const { l, p: con } = await conLugar("con", { finde: true }), sin = await persona("sin", { finde: false });
    await seguir(sin, { l });
    await evento("Del miércoles temprano", await a(9, "20:00"), await a(1, "10:00"), l);
    check(lista(await recibe(con, await a(2, "09:00"))) === "Del miércoles temprano", "el miércoles, los dos");
    await salieron((await resumenes(sin))[0].id, await a(2, "09:00"));
    await evento("Del miércoles tarde", await a(9, "21:00"), await a(2, "10:00"), l);
    await evento("Hoy jueves", await a(3, "21:30"), await a(3, "08:00"), l);
    check(await recibe(con, await a(3, "09:00")) === null && await recibe(con, await a(3, "15:00")) === null, "el jueves, con «Mi fin de semana» encendida, ni resumen ni última hora");
    check(lista((await resumenes(sin)).at(-1).titulos) === "Hoy jueves | Del miércoles tarde", "apagada, su resumen el jueves a las 9", (await resumenes(sin)).at(-1).titulos);
    const alas7 = async (cuando) => (await query("select usuario_id from public.avisos_finde_personas($1)", [cuando])).rows.map((r) => r.usuario_id);
    check((await alas7(await a(3, "19:00"))).includes(con), "y a las 7 pm su lugar es de «Tu fin de semana»");
    // La enciende después de que su resumen del jueves salió: ya tuvo el suyo de hoy.
    await salieron((await resumenes(sin)).at(-1).id, await a(3, "09:00"));
    await poner(sin, { finde: true });
    check(!(await alas7(await a(3, "19:00"))).includes(sin), "quien la enciende ese jueves después de su resumen no recibe dos");
    check(lista(await recibe(con, await a(7, "09:00"))) === "Del miércoles tarde", "lo demás espera al lunes");
  }
  {
    const { l, p: con } = await conLugar("con2", { finde: true }), sin = await persona("sin2");
    await seguir(sin, { l });
    await evento("Jueves a las nueve y media", await a(3, "09:30"), await a(2, "10:00"), l);
    check(lista(await recibe(con, await a(2, "10:05"))) === "Jueves a las nueve y media" && (await resumenes(sin)).length === 0, "si el jueves está reservado, su miércoles es la última oportunidad; a los demás les toca el jueves a las 9");
    const { l: otro, p: viernes } = await conLugar("viernes2");
    await evento("Viernes a las nueve y media", await a(4, "09:30"), await a(3, "10:00"), otro);
    check(lista(await recibe(viernes, await a(3, "10:05"))) === "Viernes a las nueve y media", "y como el viernes no hay resumen, lo del viernes temprano sale el jueves");
  }
  {
    const { l, p } = await conLugar("lejos", { ciudad: LEJOS }, { ciudad: LEJOS, zona: CANCUN });
    await evento("En Cancún", await a(8, "20:00"), await a(-1, "12:00"), l);
    check(await recibe(p, await a(0, "07:59")) === null && lista(await recibe(p, await a(0, "08:00"))) === "En Cancún", "a las 9 de su ciudad: en Cancún, las 8 del centro");
  }

  // ---------- 7. Última hora ----------
  {
    const { l, p } = await conLugar("hora");
    const usado = await persona("usado"), noche = await persona("noche"), conFinde = await persona("confinde", { finde: true });
    for (const x of [usado, noche, conFinde]) await seguir(x, { l });
    await evento("Esta noche", await a(4, "20:00"), await a(4, "14:00"), l);
    const previo = await evento("Previo", await a(12, "20:00"), await a(4, "07:00"), foro);
    await query(`insert into public.avisos_jobs(usuario_id,clave,tipo,revision,vence,estado,expandido,contenido,contenido_en)
      values($1,'resumen:previo','resumen',now(),$2,'activo',true,jsonb_build_object('eventos',jsonb_build_array(jsonb_build_object('id',$3::uuid)),'primero',null),$4)`, [usado, await a(4, "21:00"), previo, await a(4, "10:00")]);
    await query("insert into public.avisos_entregas(job_id,usuario_id,canal,endpoint) select id,usuario_id,'push','https://fcm.googleapis.com/fcm/send/previo' from public.avisos_jobs where clave='resumen:previo'");
    await crear(await a(4, "14:05"));
    check((await resumenes(usado)).length === 1, "con el lugar del día ya usado (aunque todavía esté por salir), no sale");
    const suyo = (await resumenes(p))[0];
    check(lista(suyo?.titulos) === "Esta noche" && igual(suyo.vence, await a(4, "20:00")), "de día, lo que empieza en menos de 24 horas sale solo y caduca al empezar", suyo);
    check((await resumenes(conFinde)).length === 1, "también a quien tiene «Mi fin de semana», si no es jueves");
    for (const x of [p, noche, conFinde]) await salieron((await resumenes(x))[0].id, await a(4, "14:05"));
    // De noche: espera a las 9 si le da tiempo; si empieza antes, queda en Novedades.
    await evento("Mañana a las ocho", await a(5, "08:00"), await a(4, "22:00"), l);
    await evento("Mañana al mediodía", await a(5, "12:00"), await a(4, "22:10"), l);
    for (const [d, h] of [[4, "22:15"], [5, "08:59"]]) { await crear(await a(d, h)); check((await resumenes(noche)).length === 1, `no sale a las ${h}`); }
    check(lista(await recibe(noche, await a(5, "09:00"))) === "Mañana al mediodía", "a las 9 sale el del mediodía; el de las 8 ya no se manda");
    const { l: deFin, p: domingo } = await conLugar("domingo");
    await evento("Domingo en la noche", await a(6, "20:00"), await a(4, "10:00"), deFin);
    check(await recibe(domingo, await a(4, "10:05")) === null && await recibe(domingo, await a(5, "19:59")) === null && lista(await recibe(domingo, await a(5, "20:05"))) === "Domingo en la noche", "publicado el viernes para el domingo: sale el sábado, cuando faltan menos de 24 horas");
    // Entre semana: espera al resumen si lo alcanza.
    await evento("Martes a las ocho", await a(8, "08:00"), await a(7, "10:00"), l);
    await evento("Martes a las nueve y media", await a(8, "09:30"), await a(7, "10:00"), l);
    check(lista(await recibe(p, await a(7, "10:05"))) === "Martes a las ocho", "el que no alcanza el resumen del martes sale el lunes");
    check(lista(await recibe(p, await a(8, "09:00"))) === "Martes a las nueve y media", "el que lo alcanza, espera y va ahí");
  }

  // ---------- 8. Los topes ----------
  {
    const { l, p } = await conLugar("topes");
    const cabe = (dia, hora) => a(dia, hora).then((x) => uno("select public.avisos_cabe($1,$2,$3) as r", [p, CENTRO, x]));
    const deTopes = (await query("select * from public.avisos_topes()")).rows[0];
    check(deTopes.al_dia === 1 && deTopes.a_la_semana === 5, "uno al día y cinco a la semana, en un solo sitio", deTopes);
    // De martes a jueves, uno cada mañana; el viernes y el sábado, uno de última hora.
    for (const d of [1, 2, 3]) {
      await evento(`Día ${d}`, await a(20 + d, "20:00"), await a(d - 1, "18:00"), l);
      check(lista(await recibe(p, await a(d, "09:00"))) === `Día ${d}`, `el día ${d} le toca uno`);
      check(!(await cabe(d, "20:00")) && await cabe(d + 1, "09:00"), "ese día ya no cabe otro; al siguiente, sí");
    }
    await evento("Viernes", await a(4, "20:00"), await a(4, "10:00"), l);
    check(lista(await recibe(p, await a(4, "10:05"))) === "Viernes", "el cuarto cabe");
    await evento("Sábado", await a(5, "20:00"), await a(5, "10:00"), l);
    check(lista(await recibe(p, await a(5, "10:05"))) === "Sábado", "el quinto cabe");
    await evento("Este domingo", await a(6, "20:00"), await a(6, "10:00"), l);
    check(await recibe(p, await a(6, "10:05")) === null && !(await cabe(6, "10:05")), "el sexto de la semana, no");
    check(await cabe(7, "09:00"), "el lunes empieza otra semana, aunque los cinco sean de los últimos siete días");
    await evento("Domingo", await a(13, "20:00"), await a(13, "10:00"), l);
    check(lista(await recibe(p, await a(13, "10:05"))) === "Domingo" && !(await cabe(13, "20:00")) && await cabe(14, "09:00"), "el domingo cierra la suya: ese día, uno");
    // Lo de tus planes no cuenta, y uno que no llegó a salir tampoco.
    const libre = await persona("libre"), e = await evento("Con recordatorio", await a(1, "20:00"), antes, foro);
    await voy(libre, e); await pasada(await a(1, "09:00"));
    await salieron((await entregas(e, "recordatorio"))[0].job_id, await a(1, "09:00"));
    await seguir(libre, { l });
    check(lista(await recibe(libre, await a(1, "09:00"))) === "Día 1", "el recordatorio de ese día no le quita su lugar");
    await query("update public.avisos_entregas set estado='fallida' where usuario_id=$1 and job_id=$2", [libre, (await resumenes(libre))[0].id]);
    check(await uno("select public.avisos_cabe($1,$2,$3) as r", [libre, CENTRO, await a(1, "09:30")]), "uno que falló no cuenta");
    check(await recibe(libre, await a(1, "09:30")) === null, "pero lo mismo no se vuelve a intentar ese día");
    check(lista(await recibe(libre, await a(2, "09:00"))) === "Día 1 | Día 2", "al siguiente, sí");
  }

  // ---------- 9. Nada dos veces, venga por donde venga ----------
  {
    const { l, p } = await conLugar("dosveces");
    const viejo = await evento("Avisado a la manera vieja", await a(9, "20:00"), await a(-2, "10:00"), l), finde = await evento("Avisado en Tu fin de semana", await a(9, "21:00"), await a(-2, "10:00"), l);
    await evento("Sin avisar", await a(9, "22:00"), await a(-2, "10:00"), l);
    const jobViejo = await uno("insert into public.avisos_jobs(evento_id,clave,tipo,revision,vence,estado,expandido,contenido_en) values($1,'tx:vieja','nuevo_evento',now(),$2,'caducado',true,$3) returning id as r", [viejo, await a(-2, "23:59"), await a(-2, "10:01")]);
    const jobFinde = await uno(`insert into public.avisos_jobs(usuario_id,semana,clave,tipo,revision,vence,estado,expandido,contenido,contenido_en)
      values($1,$2::date-10,'finde:vieja','fin_de_semana',now(),$3,'caducado',true,jsonb_build_object('planes',jsonb_build_array(jsonb_build_object('evento_id',$4::uuid))),$5) returning id as r`, [p, lunes, await a(-11, "21:00"), finde, await a(-11, "19:00")]);
    for (const j of [jobViejo, jobFinde]) { await query("insert into public.avisos_entregas(job_id,usuario_id,canal,endpoint) values($1,$2,'push','https://fcm.googleapis.com/fcm/send/dos')", [j, p]); await salieron(j, await a(-2, "10:01")); }
    check(lista(await recibe(p, await a(0, "09:00"))) === "Sin avisar", "ni lo que ya le llegó a la manera vieja ni lo de «Tu fin de semana»");
  }

  // ---------- 10. La primera vez, con los dos valores ----------
  {
    const { l, p } = await conLugar("primera");
    await evento("De hace diez días", await a(9, "20:00"), await a(-10, "10:00"), l);
    await evento("De ayer", await a(9, "21:00"), await a(-1, "18:00"), l);
    const desde = (cuando) => query("update public.avisos_config set resumen_desde=$1", [cuando]);
    const guardado = await uno("select resumen_desde::text as r from public.avisos_config");
    await desde(null); await crear(await a(0, "09:00"));
    check((await resumenes(p)).length === 0, "sin fecha de arranque no se crea ninguno");
    await desde(await a(-1, "12:00")); await crear(await a(0, "09:00"));
    check((await resumenes(p)).length === 1 && lista((await resumenes(p))[0].titulos) === "De ayer", "desde el arranque: solo lo creado después");
    await query("delete from public.avisos_jobs where usuario_id=$1", [p]);
    await query("update public.avisos_config set resumen_desde=resumen_desde-interval '14 days'"); await crear(await a(0, "09:00")); await crear(await a(0, "09:05"));
    check((await resumenes(p)).length === 1 && lista((await resumenes(p))[0].titulos) === "De hace diez días | De ayer", "14 días atrás: también uno solo, con todo");
    await desde(guardado);
  }

  // ---------- 11. Un festival cuenta como uno ----------
  {
    const plaza = await lugar("Plaza del festival"), sede = await lugar("Otra sede"), grupo = await artista("Grupo del festival");
    const [dePlaza, deSede, deGrupo] = [await persona("deplaza"), await persona("desede"), await persona("degrupo")];
    await seguir(dePlaza, { l: plaza }); await seguir(deSede, { l: sede }); await seguir(deGrupo, { ar: grupo });
    const creado = await a(-1, "10:00");
    const marco = await evento("Festival de prueba", await a(8, "10:00"), creado, plaza, { clase: "festival", fin: await a(12, "22:00") });
    const acto = (t, dia, l, extra = {}) => a(dia, "20:00").then((x) => evento(t, x, extra.creado ?? creado, l, { padre: marco, ...extra }));
    await acto("Acto en la plaza", 8, plaza); await acto("Acto en la sede", 9, sede); await acto("Acto del grupo", 10, sede, { artistas: [grupo] });
    await crear(await a(0, "09:00"));
    for (const [p, motivo, quien] of [[dePlaza, "lugar:Plaza del festival", "su lugar"], [deSede, "lugar:Otra sede", "otra sede"], [deGrupo, "artista:Grupo del festival", "alguien del cartel"]]) {
      const suyo = (await resumenes(p))[0];
      check(lista(suyo?.titulos) === "Festival de prueba" && suyo.contenido.primero.motivo === motivo, `quien sigue ${quien} recibe el festival, no sus actos`, suyo?.contenido.primero);
      await salieron(suyo.id, await a(0, "09:00"));
    }
    // Ya lo vio y le añaden un acto: el acto va solo.
    await query("update public.perfiles set novedades_vistas_en=$2 where id=$1", [deSede, await a(0, "10:00")]);
    await acto("Acto añadido", 11, sede, { creado: await a(0, "12:00") });
    check(lista(await recibe(deSede, await a(1, "09:00"))) === "Acto añadido", "un acto nuevo de un festival ya visto va solo");
    const suya = await enNovedades(deSede, await a(0, "10:00"), await a(1, "09:00"));
    check(JSON.stringify(suya) === JSON.stringify([{ t: "Festival de prueba", nueva: false }, { t: "Acto añadido", nueva: true }]), "en Novedades: el festival una vez y el acto nuevo aparte", suya);
    check(await recibe(dePlaza, await a(1, "09:00")) === null, "a quien ya se le avisó del festival, sus actos no le llegan aparte");
    // Contestar el festival contesta sus actos; si se oculta, los actos van por su cuenta.
    await query("insert into public.asistencias(usuario_id,evento_id,estado) values($1,$2,'me_interesa')", [deGrupo, marco]);
    check((await query("select 1 from public.lo_nuevo_de($1,null,$2) where nueva", [deGrupo, await a(1, "09:00")])).rowCount === 0, "quien contestó el festival no tiene nada nuevo de él");
    await query("update public.eventos set visible=false where id=$1", [marco]);
    const sueltos = (await query("select evento->>'titulo' as t from public.lo_nuevo_de($1,null,$2) where nueva order by orden", [deSede, await a(1, "09:00")])).rows.map((r) => r.t);
    check(sueltos.join() === "Acto en la sede,Acto del grupo,Acto añadido", "sin su festival a la vista, los actos van por su cuenta", sueltos);
  }

  // ---------- 12. Aparatos, privacidad y medida ----------
  {
    const { l, p } = await conLugar("muerta", { app: true });
    const nada = await persona("nada", { app: true, web: false }), apagada = await persona("apagada");
    for (const x of [nada, apagada]) await seguir(x, { l });
    await query("update public.perfiles set avisos_push=false where id=$1", [apagada]);
    await query("update public.dispositivos_apns set muerta_en=now() where usuario_id=any($1::uuid[])", [[p, nada]]);
    await evento("Con la app muerta", await a(9, "20:00"), await a(-1, "10:00"), l);
    await crear(await a(0, "09:00"));
    check((await resumenes(p))[0]?.destinos.join().startsWith("https://"), "con la app muerta, al navegador", await resumenes(p));
    check((await resumenes(nada)).length === 0 && (await resumenes(apagada)).length === 0, "sin ningún aparato vivo, o con los avisos apagados, no se crea");
    // Un resumen de un solo evento se cuenta como el aviso de ese evento, igual que dice su dirección.
    const medido = (job) => uno("select public.avisos_tipo_medido(j) as r from public.avisos_jobs j where id=$1", [job]);
    check(await medido((await resumenes(p))[0].id) === "nuevo" && await medido((await resumenes(SIGUE))[0].id) === "resumen", "uno solo se cuenta como «nuevo»; varios, como «resumen»");
    const panel = (await as("authenticated", ADMIN, () => query("select public.panel_avisos() as r"))).rows[0].r;
    check(typeof panel.tipos.resumen?.mandados === "number", "el panel trae el tipo nuevo", panel.tipos);
    await servicio("select public.avisos_contar_abierto('resumen')");
    check(await uno("select coalesce(sum(n),0)::int as r from public.avisos_abiertos where tipo='resumen'") === 1, "sus abiertos se cuentan con su tipo");
    // A los 30 días se borra lo que dice qué se le avisó de lo que sigue, también lo de antes (un aviso por evento). Lo de sus planes no lo toca.
    const deAntes = await evento("De hace un mes", await a(9, "20:00"), await a(-1, "10:00"), l);
    await query(`insert into public.avisos_jobs(evento_id,clave,tipo,revision,vence,estado,expandido,creado_en)
      select $1,'hace-31-'||t,t,now(),now(),'caducado',true,clock_timestamp()-interval '31 days' from unnest(array['nuevo_evento','cambio']) t`, [deAntes]);
    await query(`insert into public.avisos_enviados(usuario_id,evento_id,tipo,enviado_en)
      values($1,$2,'nuevo_evento',clock_timestamp()-interval '31 days'),($1,$2,'recordatorio',clock_timestamp()-interval '29 days')`, [p, deAntes]);
    const guardarHace = (dias) => query(`insert into public.avisos_jobs(usuario_id,clave,tipo,revision,vence,estado,expandido,contenido,creado_en)
      values($1,$2,'resumen',now(),now(),'caducado',true,'{"eventos":[]}',clock_timestamp()-make_interval(days=>$3::int))`, [p, `resumen:hace-${dias}`, dias]);
    await guardarHace(31); await guardarHace(29);
    await servicio("select public.avisos_finde_limpiar()");
    const quedan = (await query("select clave from public.avisos_jobs where usuario_id=$1 and clave like 'resumen:hace-%'", [p])).rows.map((r) => r.clave);
    check(quedan.join() === "resumen:hace-29", "a los 30 días se borran", quedan);
    const delEvento = (await query("select tipo from public.avisos_jobs where evento_id=$1", [deAntes])).rows.map((r) => r.tipo);
    check(delEvento.join() === "cambio", "y los de «evento nuevo» de antes, con ellos", delEvento);
    const registro = (await query("select tipo from public.avisos_enviados where evento_id=$1", [deAntes])).rows.map((r) => r.tipo);
    check(registro.join() === "recordatorio", "y el registro de antes de la cola, con el mismo plazo", registro);
  }
  await expectError(() => query("insert into public.avisos_jobs(usuario_id,clave,tipo,revision,vence) values(null,'x','resumen',now(),now())"), "23514", "un resumen exige su persona");
  await query("insert into public.avisos_jobs(usuario_id,clave,tipo,revision,vence) values($1,'resumen:doble','resumen',now(),now())", [SIGUE]);
  await expectError(() => query("insert into public.avisos_jobs(usuario_id,clave,tipo,revision,vence) values($1,'resumen:doble','resumen',now(),now())", [SIGUE]), "23505", "la base no deja dos del mismo día");
  const firmas = ["avisos_hora_permitida(text,timestamptz)", "avisos_hora_recordatorio(timestamptz,text)", "asistencias_voy_en()", "avisos_salio(public.avisos_entregas)", "avisos_va(public.avisos_entregas,public.avisos_jobs,timestamptz)",
    "avisos_salida(public.avisos_jobs,timestamptz)", "avisos_topes()", "avisos_cabe(uuid,text,timestamptz)", "avisos_a_sus_aparatos(uuid,uuid,timestamptz)", "avisos_siguiente_resumen(text,boolean,timestamptz)",
    "avisos_resumen_personas(timestamptz)", "avisos_resumen_contenido(uuid,timestamptz,text,boolean,timestamptz)", "avisos_resumen_crear(uuid,timestamptz)", "avisos_resumen_vigente(uuid,jsonb)", "avisos_recordatorios_en(timestamptz)",
    "avisos_expandir_en(timestamptz)", "avisos_tomar_en(timestamptz)", "avisos_tipo_medido(public.avisos_jobs)"];
  const abiertas = (await query("select f,r from unnest($1::text[]) f,unnest(array['anon','authenticated']) r where has_function_privilege(r,'public.'||f,'execute')", [firmas])).rows;
  check(abiertas.length === 0, "ninguna de la cola se puede llamar desde la app", abiertas);
  const delServidor = (await query("select f from unnest($1::text[]) f where has_function_privilege('service_role','public.'||f,'execute')", [firmas])).rows.map((r) => r.f);
  check(delServidor.join() === "avisos_hora_recordatorio(timestamptz,text),avisos_resumen_crear(uuid,timestamptz)", "el servidor solo llama a la que crea y a la hora del recordatorio (la prueba)", delServidor);

  // Lo de esta semana futura se quita: los demás bancos usan el reloj de verdad.
  await query("delete from public.avisos_jobs where usuario_id in (select id from public.perfiles where nombre like 'Hora %') or evento_id in (select id from public.eventos where ciudad=any($1::text[]))", [[CIUDAD, LEJOS]]);
  await query("delete from public.eventos where ciudad=any($1::text[])", [[CIUDAD, LEJOS]]);
  await query("update public.perfiles set avisos_push=false where nombre like 'Hora %'");
  await query("delete from public.avisos_abiertos where tipo='resumen'");
  await query("update public.avisos_config set capturar=false,entregar=false,corte=null,recordatorios_desde=null");
  console.log("Avisos a su hora (OL-549): silencio de 9 pm a 9 am en cada zona, recordatorio a las 9 o la víspera a las 7, un resumen por persona de lunes a jueves, última hora, topes y nada dos veces");
}
