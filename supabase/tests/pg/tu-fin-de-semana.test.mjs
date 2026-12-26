// OL-547 (bitácora 581): «Tu fin de semana», los jueves a las 7 pm (migración 20261225180000_tu_fin_de_semana.sql).
// Las palancas y la ciudad son privadas y nacen con lo de `avisos_omision()`; la cola las respeta al crear y al mandar; el aviso de la semana es uno
// por persona, a la hora de la zona de su ciudad (de 7 a 9 pm), solo a la app si la tiene, también para quien publica; los tres planes se guardan y
// solo los lee su dueña; el panel cuenta sin decir quién. La elección de los planes es de la app (`src/lib/finDeSemana.test.ts`).
// No usa `avisos_tomar` (sus cuatro slots son de toda la suite): toma a mano sus entregas. La hora entra como parámetro: el próximo jueves.
import { randomUUID } from "node:crypto";

const KEY = Buffer.concat([Buffer.from([4]), Buffer.alloc(64)]).toString("base64url");
const AUTH = Buffer.alloc(16).toString("base64url");
const INSERT_WEB = "insert into public.suscripciones_push(endpoint,usuario_id,p256dh,auth) values($1,auth.uid(),$2,$3)";

export async function run({ as, check, connection, expectError, query }) {
  const AUTORA = randomUUID(), APP = randomUUID(), WEB = randomUUID(), CALLADA = randomUUID(), LEJOS = randomUUID(), ADMIN = randomUUID(), SIN = randomUUID();
  await query("insert into public.admin_correos values('finde-admin@local.test')");
  for (const [id, n] of [[AUTORA, "autora"], [APP, "app"], [WEB, "web"], [CALLADA, "callada"], [LEJOS, "lejos"], [ADMIN, "admin"], [SIN, "sin"]])
    await query("insert into auth.users(id,email) values ($1,$2)", [id, `finde-${n}@local.test`]);
  await query("update public.avisos_config set capturar=true, corte=clock_timestamp(), entregar=true, recordatorios_desde=clock_timestamp()");
  const servicio = (sql, args) => as("service_role", null, () => query(sql, args));
  const uno = async (sql, args) => (await query(sql, args)).rows[0].r;
  const CIUDAD = "Prueba finde", CANCUN = "Cancún finde";

  const conAvisos = [AUTORA, APP, WEB, CALLADA, LEJOS, ADMIN];
  for (const p of conAvisos) {
    await query("update public.perfiles set avisos_push=true where id=$1", [p]);
    await as("authenticated", p, () => query(INSERT_WEB, [`https://fcm.googleapis.com/fcm/send/finde-${p}`, KEY, AUTH]));
  }
  await query("insert into public.dispositivos_apns(token,entorno,usuario_id) values($1,'produccion',$2)", ["f".repeat(63) + "1", APP]);

  // ---------- las palancas: privadas y con su valor por omisión ----------
  const mios = async (p) => (await as("authenticated", p, () => query("select public.mis_avisos() as r"))).rows[0].r;
  const poner = (p, campos) => as("authenticated", p, () => query(
    `insert into public.avisos_preferencias(usuario_id,mis_planes,lo_que_sigo,mi_fin_de_semana,ciudad) values(auth.uid(),$1,$2,$3,$4)
     on conflict(usuario_id) do update set mis_planes=excluded.mis_planes,lo_que_sigo=excluded.lo_que_sigo,mi_fin_de_semana=excluded.mi_fin_de_semana,ciudad=excluded.ciudad`,
    [campos.mis_planes ?? null, campos.lo_que_sigo ?? null, campos.mi_fin_de_semana ?? null, campos.ciudad ?? null]));
  const omision = await mios(APP);
  check(omision.mis_planes === true && omision.lo_que_sigo === true && omision.mi_fin_de_semana === false && omision.ciudad === null,
    "sin haber elegido: Mis planes y Lo que sigo encendidas, Mi fin de semana apagada", omision);
  for (const p of [APP, WEB, AUTORA]) await poner(p, { mi_fin_de_semana: true, ciudad: CIUDAD });
  await poner(LEJOS, { mi_fin_de_semana: true, ciudad: CANCUN });
  check((await mios(WEB)).mi_fin_de_semana === true && (await mios(WEB)).ciudad === CIUDAD, "lo elegido se guarda");
  check((await as("authenticated", APP, () => query("select usuario_id from public.avisos_preferencias"))).rows.every((r) => r.usuario_id === APP), "cada quien lee solo lo suyo");
  check((await as("authenticated", ADMIN, () => query("select 1 from public.avisos_preferencias"))).rows.length === 0, "tampoco la administración lee lo de otra persona");
  check((await as("authenticated", APP, () => query("update public.avisos_preferencias set mis_planes=false where usuario_id=$1 returning 1", [WEB]))).rows.length === 0, "nadie cambia lo de otra persona");
  await as("authenticated", APP, () => expectError(() => query("insert into public.avisos_preferencias(usuario_id) values($1)", [SIN]), "42501", "nadie pone lo de otra persona"));
  await as("anon", null, () => expectError(() => query("select 1 from public.avisos_preferencias"), "42501", "sin sesión no se leen"));
  await as("anon", null, () => expectError(() => query("select public.mis_avisos()"), "42501", "ni por la función"));

  // ---------- los eventos de la ciudad ----------
  const lugar = async (ciudad, zona, nombre) => (await as("authenticated", AUTORA, () => query(
    `insert into public.lugares(nombre,tipo,lat,lng,direccion,ciudad,zona,creado_por) values($1,'foro',22.15,-100.98,'Calle 1',$2,$3,auth.uid()) returning id`, [nombre, ciudad, zona]))).rows[0].id;
  const foro = await lugar(CIUDAD, "America/Mexico_City", "Foro finde");
  await lugar(CANCUN, "America/Cancun", "Foro lejos");
  // El próximo jueves (nunca hoy) a las 7:30 pm del centro de México, y su viernes.
  const { ahora, viernes } = (await query(`select ((d + time '19:30') at time zone 'America/Mexico_City') as ahora, (d + 1)::text as viernes
    from (select current_date + ((3 - extract(isodow from current_date)::int + 7) % 7) + 1 as d) x`)).rows[0];
  const otraHora = async (hhmm, zona = "America/Mexico_City") => (await query("select (($1::date - 1 + $2::time) at time zone $3) as r", [viernes, hhmm, zona])).rows[0].r;
  const evento = async (titulo, dias, extra = {}) => (await as("authenticated", AUTORA, () => query(
    `insert into public.eventos(titulo,inicio,zona,ciudad,lugar_id,creado_por) values($1, (($2::date + $3::int + time '20:00') at time zone 'America/Mexico_City'), 'America/Mexico_City', $4, $5, auth.uid())
     returning id, titulo, inicio`, [titulo, viernes, dias, extra.ciudad ?? CIUDAD, extra.ciudad ? null : foro]).catch((e) => { throw e; }))).rows[0];
  const planes = [];
  for (const [t, d] of [["Plan uno", 0], ["Plan dos", 1], ["Plan tres", 2]]) planes.push(await evento(t, d));
  const contestado = await evento("Ya contestado", 1), quitado = await evento("Quitado", 1);
  await query("insert into public.asistencias(usuario_id,evento_id,estado) values($1,$2,'me_interesa')", [WEB, contestado.id]);
  await query("insert into public.respuestas_evento(usuario_id,evento_id,respuesta) values($1,$2,'no_me_interesa')", [WEB, quitado.id]);
  await query("insert into public.seguimientos(usuario_id,lugar_id) values($1,$2)", [WEB, foro]);
  const contenido = (lista = planes) => ({ ciudad: "prueba-finde", planes: lista.map((e) => ({ evento_id: e.id, titulo: e.titulo, inicio: e.inicio, dia: viernes, prefijo: "Vie", motivo: null, razon: "destacado" })) });

  // ---------- a quién le toca: la ventana, la zona, la palanca ----------
  const pendientes = async (cuando) => (await servicio("select public.avisos_finde_pendientes(null,$1) as r", [cuando])).rows[0].r;
  const quienes = async (cuando) => (await pendientes(cuando)).map((x) => x.usuario_id).filter((x) => conAvisos.includes(x) || x === SIN);
  const van = await quienes(ahora);
  // A LEJOS también: en Cancún son las 8:30, dentro de su ventana.
  check(van.length === 4 && [APP, WEB, AUTORA, LEJOS].every((x) => van.includes(x)), "a las 7:30 pm del jueves: quien la encendió, también quien publica; nadie más", van);
  check(!van.includes(CALLADA) && !van.includes(ADMIN), "«Mi fin de semana» nace apagada: sin encenderla no le toca a nadie");
  check((await quienes(await otraHora("18:59"))).every((x) => x === LEJOS), "a las 6:59 pm todavía no");
  check((await quienes(await otraHora("20:59"))).includes(WEB) && !(await quienes(await otraHora("21:00"))).includes(WEB), "hasta las 9 pm; a las 9 en punto ya no");
  check((await quienes(new Date(new Date(ahora).getTime() + 86400000))).length === 0 && (await quienes(new Date(new Date(ahora).getTime() - 86400000))).length === 0, "ni miércoles ni viernes");
  // Cancún va una hora adelante del centro: a sus 7:30 pm en el centro son las 6:30, y a las 7:30 del centro allá son las 8:30.
  const enCancun = await otraHora("19:30", "America/Cancun");
  check((await quienes(enCancun)).join() === LEJOS, "a las 7:30 pm de Cancún solo le toca a quien eligió Cancún", await quienes(enCancun));
  check(!(await quienes(await otraHora("20:30"))).includes(LEJOS), "a las 8:30 del centro, en Cancún ya son las 9:30: ya no");
  const deWeb = (await pendientes(ahora)).find((x) => x.usuario_id === WEB);
  check(deWeb.semana === viernes && deWeb.zona === "America/Mexico_City" && deWeb.motivos[planes[0].id] === "lugar", "con su viernes, su zona y lo que sigue", deWeb);
  check(deWeb.fuera.includes(contestado.id) && deWeb.fuera.includes(quitado.id) && !deWeb.fuera.includes(planes[0].id), "y lo que ya contestó, para dejarlo fuera", deWeb.fuera);

  // ---------- crear: uno por persona y semana ----------
  const crear = async (lista, cuando = ahora) => (await servicio("select public.avisos_finde_crear($1::jsonb,$2) as r", [JSON.stringify(lista), cuando])).rows[0].r;
  const pedido = (p, c = contenido()) => ({ usuario_id: p, semana: viernes, ciudad: CIUDAD, contenido: c });
  check(await crear([pedido(WEB, contenido(planes.slice(0, 2)))]) === 0, "con dos planes no se crea nada");
  check(await crear([pedido(WEB, contenido([planes[0], planes[0], planes[1]]))]) === 0, "ni con uno repetido");
  check(await crear([pedido(WEB)], await otraHora("21:30")) === 0, "ni fuera de su hora, aunque se lo pidan");
  check(await crear([pedido(CALLADA)]) === 0, "ni a quien la tiene apagada, aunque se lo pidan");
  check(await crear([pedido(WEB), pedido(APP), pedido(AUTORA)]) === 3, "uno para cada quien");
  check(await crear([pedido(WEB), pedido(APP), pedido(AUTORA)]) === 0, "la segunda vez no crea nada");
  check(!(await quienes(ahora)).some((x) => [APP, WEB, AUTORA].includes(x)), "y ya no les toca");
  await expectError(() => query(`insert into public.avisos_jobs(usuario_id,semana,clave,tipo,revision,vence) values($1,$2,'x','fin_de_semana',now(),now())`, [WEB, viernes]), "23505", "la base no deja dos por persona y semana");
  await expectError(() => query(`insert into public.avisos_jobs(clave,tipo,revision,vence) values('x','cambio',now(),now())`), "23514", "un aviso de evento sigue exigiendo su evento");
  // Dos pasadas a la vez con la misma persona: una sola.
  await query("delete from public.avisos_jobs where usuario_id=$1", [WEB]);
  const lote = JSON.stringify([pedido(WEB)]);
  const dos = await Promise.all([1, 2].map(() => connection((c) => c.query("select public.avisos_finde_crear($1::jsonb,$2) as r", [lote, ahora]).then((r) => r.rows[0].r))));
  check(dos[0] + dos[1] === 1, "dos pasadas a la vez crean uno solo", dos);

  // ---------- a qué aparatos ----------
  const entregas = async (p) => (await query(`select e.id, e.endpoint, e.canal, j.id as job, j.vence from public.avisos_entregas e join public.avisos_jobs j on j.id=e.job_id
    where j.tipo='fin_de_semana' and j.usuario_id=$1 and j.estado='activo'`, [p])).rows;
  const deApp = await entregas(APP), deLaWeb = await entregas(WEB);
  check(deApp.length === 1 && deApp[0].endpoint.startsWith("apns:"), "con la app viva, solo a la app", deApp);
  check(deLaWeb.length === 1 && deLaWeb[0].endpoint.startsWith("https://"), "sin la app, al navegador", deLaWeb);
  check(new Date(deLaWeb[0].vence).getTime() === new Date(await otraHora("21:00")).getTime(), "caduca a las 9 pm");

  // ---------- los tres planes se guardan y son de su dueña ----------
  const guardados = async (p) => (await as("authenticated", p, () => query("select usuario_id, semana::text, ciudad, planes from public.avisos_fin_de_semana"))).rows;
  const suyos = await guardados(WEB);
  check(suyos.length === 1 && suyos[0].usuario_id === WEB && suyos[0].semana === viernes && suyos[0].planes.map((x) => x.evento_id).join() === planes.map((x) => x.id).join(), "los mismos tres, en su orden", suyos);
  check((await guardados(CALLADA)).length === 0 && (await guardados(ADMIN)).length === 0, "nadie más los lee, tampoco la administración");
  await as("authenticated", WEB, () => expectError(() => query("delete from public.avisos_fin_de_semana"), "42501", "la persona no los escribe ni los borra"));
  await as("anon", null, () => expectError(() => query("select 1 from public.avisos_fin_de_semana"), "42501", "sin sesión no se leen"));

  // ---------- mandar: se vuelve a comprobar ----------
  const tomarPropia = async (id) => {
    const token = randomUUID();
    await query("update public.avisos_entregas set token=$2,lease_hasta=clock_timestamp()+interval '90 seconds',estado='tomada' where id=$1", [id, token]);
    return [id, token];
  };
  const autorizar = async (t) => (await servicio("select public.avisos_autorizar($1,$2) as r", t)).rows[0].r;
  const toma = await tomarPropia(deLaWeb[0].id);
  const aut = await autorizar(toma);
  check(aut?.tipo === "fin_de_semana" && aut.finde.planes.length === 3 && aut.evento === null && aut.suscripcion.endpoint.endsWith(WEB), "autorizar da los tres planes y su aparato", aut);
  check((await servicio("select public.avisos_preparar($1,$2,'{}') as r", toma)).rows[0].r === "{}", "y se puede preparar");
  // La apaga entre crear y mandar.
  const deAutora = await entregas(AUTORA);
  await poner(AUTORA, { mi_fin_de_semana: false, ciudad: CIUDAD });
  check(await autorizar(await tomarPropia(deAutora[0].id)) === null, "si la apaga antes de que salga, no sale");
  await poner(AUTORA, { mi_fin_de_semana: true, ciudad: CIUDAD });
  // Un plan se cancela antes de que salga nada: el trabajo queda obsoleto y le vuelve a tocar, con otros tres.
  await query("update public.eventos set cancelado=true where id=$1", [planes[2].id]).catch(() => query("update public.eventos set visible=false where id=$1", [planes[2].id]));
  check(await autorizar(await tomarPropia(deApp[0].id)) === null, "con un plan que ya no vale, no sale");
  check((await quienes(ahora)).includes(APP), "y vuelve a tocarle esa misma semana");
  check(await crear([pedido(APP)]) === 0, "no con los mismos tres");
  check(await crear([pedido(APP, contenido([planes[0], planes[1], contestado]))]) === 1 && (await guardados(APP))[0].planes[2].evento_id === contestado.id, "sí con otros, que sustituyen a los guardados");

  // ---------- lo que ya te llegó no vuelve; la semana que se calcula no cuenta ----------
  const fueraDe = async (p, semana) => (await servicio("select public.avisos_finde_persona($1,$2,$3::date) as r", [p, CIUDAD, semana])).rows[0].r.fuera;
  const siguiente = (await query("select ($1::date + 7)::text as r", [viernes])).rows[0].r;
  const otroJueves = new Date(new Date(ahora).getTime() + 7 * 86400000);
  const enviados = [planes[0].id, planes[1].id, contestado.id];
  check(!(await fueraDe(APP, viernes)).some((x) => enviados.includes(x)), "la misma semana puede rehacerse con los mismos", await fueraDe(APP, viernes));
  const deApp2 = (await pendientes(otroJueves)).find((x) => x.usuario_id === APP);
  check(deApp2?.semana === siguiente && enviados.every((x) => deApp2.fuera.includes(x)), "el segundo jueves no repite lo del primero", deApp2);
  check(!deApp2.fuera.includes(quitado.id), "y lo que no le llegó sigue libre", deApp2.fuera);
  check(!(await fueraDe(LEJOS, siguiente)).some((x) => enviados.includes(x)), "lo que le llegó a otra persona no cuenta");
  // La prueba del martes guarda los planes de esa semana: no se los quita al aviso del jueves.
  await query("insert into public.avisos_fin_de_semana(usuario_id,semana,ciudad,planes) values($1,$2,$3,$4)", [CALLADA, viernes, CIUDAD, JSON.stringify(contenido().planes)]);
  check((await fueraDe(CALLADA, viernes)).length === 0 && (await fueraDe(CALLADA, siguiente)).includes(planes[0].id), "una prueba no le quita planes al aviso de su misma semana; a la siguiente, sí cuenta");

  // ---------- a los 30 días se borran, sin que haya a quién avisar ----------
  await query("delete from public.avisos_fin_de_semana where usuario_id=$1", [CALLADA]);
  const guardarHace = async (dias, semanas) => {
    await query(`insert into public.avisos_fin_de_semana(usuario_id,semana,ciudad,planes,creado_en) values($1,$2::date-7*$3::int,$4,$5,clock_timestamp()-make_interval(days=>$6::int))`,
      [CALLADA, viernes, semanas, CIUDAD, JSON.stringify(contenido().planes), dias]);
    await query(`insert into public.avisos_jobs(usuario_id,semana,clave,tipo,revision,vence,estado,expandido,creado_en)
      values($1,$2::date-7*$3::int,$4,'fin_de_semana',now(),now(),'obsoleto',true,clock_timestamp()-make_interval(days=>$5::int))`, [CALLADA, viernes, semanas, `finde-vieja-${dias}`, dias]);
  };
  await guardarHace(31, 5);
  await guardarHace(29, 4);
  const deCallada = async () => (await query(`select (select count(*) from public.avisos_fin_de_semana where usuario_id=$1)::int as planes,
    (select count(*) from public.avisos_jobs where usuario_id=$1 and tipo='fin_de_semana')::int as jobs`, [CALLADA])).rows[0];
  const antesDeApp = (await guardados(APP)).length;
  check(await crear([]) === 0 && (await deCallada()).planes === 2, "crear avisos ya no borra nada");
  check((await servicio("select public.avisos_finde_limpiar() as r")).rows[0].r === 2, "los planes y el trabajo de hace 31 días desaparecen sin nadie a quien avisar");
  const quedan = await deCallada();
  check(quedan.planes === 1 && quedan.jobs === 1 && (await guardados(APP)).length === antesDeApp, "los de hace 29 días y los de ahora se quedan", quedan);
  check((await servicio("select public.avisos_finde_limpiar() as r")).rows[0].r === 0, "la segunda vez no hay nada que borrar");

  // ---------- «Mis planes» y «Lo que sigo» en la cola de siempre ----------
  // Publica LEJOS: AUTORA ya pasó el tope de eventos con aviso por día con los de arriba.
  const publicar = async (titulo) => {
    const id = randomUUID();
    await as("authenticated", LEJOS, () => query("select public.guardar_evento_con_avisos(null,$1::jsonb,null,'[]'::jsonb,null,$2)", [JSON.stringify({
      titulo, inicio: new Date(Date.now() + 20 * 3600000).toISOString(), fin: null, lugar_id: foro, sitio_texto: null, sitio_lat: null, sitio_lng: null, sitio_reservado: false,
      sitio_revelar_desde: null, ciudad: CIUDAD, zona: "America/Mexico_City", descripcion: null, imagen: null, precio: null, enlace: null }), id]));
    return id;
  };
  const expandir = async () => { for (let n = 0; n < 100; n++) if (!(await servicio("select public.avisos_expandir() as r")).rows[0].r) break; };
  const deTipo = async (e, tipo) => (await query(`select e.id, e.usuario_id from public.avisos_entregas e join public.avisos_jobs j on j.id=e.job_id where j.evento_id=$1 and j.tipo=$2`, [e, tipo])).rows;
  await query("insert into public.seguimientos(usuario_id,lugar_id) values($1,$2)", [CALLADA, foro]);
  await poner(CALLADA, { lo_que_sigo: false, mis_planes: false });
  const nuevo = await publicar("Nuevo finde");
  await expandir();
  const nuevos = await deTipo(nuevo, "nuevo_evento");
  check(nuevos.length === 1 && nuevos[0].usuario_id === WEB, "«Lo que sigo» apagada calla el evento nuevo; encendida (por omisión), llega", nuevos);
  await poner(WEB, { mi_fin_de_semana: true, ciudad: CIUDAD, lo_que_sigo: false });
  check(await autorizar(await tomarPropia(nuevos[0].id)) === null, "apagarla antes de que salga también lo calla");
  for (const p of [WEB, CALLADA]) await query("insert into public.asistencias(usuario_id,evento_id,estado) values($1,$2,'voy')", [p, nuevo]);
  await servicio("select public.avisos_recordatorios()");
  await expandir();
  const recordados = await deTipo(nuevo, "recordatorio");
  check(recordados.length === 1 && recordados[0].usuario_id === WEB, "«Mis planes» apagada calla el recordatorio; encendida, llega", recordados);
  const rev = (await query("select actualizado_en::text as r from public.eventos where id=$1", [nuevo])).rows[0].r;
  await as("authenticated", LEJOS, () => query("select public.guardar_evento_con_avisos($1,$2::jsonb,null,'[]'::jsonb,$3,$4)", [nuevo, JSON.stringify({
    titulo: "Nuevo finde", inicio: new Date(Date.now() + 22 * 3600000).toISOString(), fin: null, lugar_id: foro, sitio_texto: null, sitio_lat: null, sitio_lng: null, sitio_reservado: false,
    sitio_revelar_desde: null, ciudad: CIUDAD, zona: "America/Mexico_City", descripcion: null, imagen: null, precio: null, enlace: null }), rev, randomUUID()]));
  await expandir();
  const cambios = await deTipo(nuevo, "cambio");
  check(cambios.length === 1 && cambios[0].usuario_id === WEB, "y calla el cambio de fecha", cambios);
  check((await query("select count(*)::int as n from public.novedades where usuario_id=$1 and evento_id=$2 and tipo='cambio'", [CALLADA, nuevo])).rows[0].n === 1, "pero el cambio queda en sus Novedades");

  // ---------- la medida ----------
  const panel = (await as("authenticated", ADMIN, () => query("select public.panel_avisos() as r"))).rows[0].r;
  check(panel.tipos.fin_de_semana && typeof panel.palancas.cuentas === "number", "el panel trae el tipo y las palancas", panel);
  await poner(ADMIN, { mis_planes: false });
  check(JSON.stringify((await as("authenticated", ADMIN, () => query("select public.panel_avisos() as r"))).rows[0].r.palancas) === JSON.stringify(panel.palancas), "la administración no se cuenta");
  await poner(LEJOS, { mi_fin_de_semana: false, mis_planes: false, ciudad: CANCUN });
  const despues = (await as("authenticated", ADMIN, () => query("select public.panel_avisos() as r"))).rows[0].r.palancas;
  check(despues.mis_planes === panel.palancas.mis_planes + 1 && despues.mi_fin_de_semana === panel.palancas.mi_fin_de_semana + 1 && despues.cuentas === panel.palancas.cuentas, "apagar una palanca suma uno, sin decir quién", { panel: panel.palancas, despues });
  await servicio("select public.avisos_contar_abierto('fin_de_semana')");
  check((await query("select coalesce(sum(n),0)::int as r from public.avisos_abiertos where tipo='fin_de_semana'")).rows[0].r === 1, "sus abiertos se cuentan con su tipo");

  // ---------- permisos ----------
  const privadas = ["avisos_quiere(uuid,text)", "avisos_zona_ciudad(text)", "avisos_finde_momento(text,timestamptz)", "avisos_finde_personas(timestamptz)", "avisos_finde_persona(uuid,text,date)",
    "avisos_finde_pendientes(uuid,timestamptz)", "avisos_finde_vigente(jsonb)", "avisos_finde_crear(jsonb,timestamptz)", "avisos_finde_limpiar()", "avisos_finde_autorizar(public.avisos_entregas,public.avisos_jobs,public.perfiles)",
    "avisos_expandir()", "avisos_autorizar(uuid,uuid)", "avisos_preparar(uuid,uuid,text)", "avisos_contar_abierto(text)"];
  const abiertas = (await query(`select f, r from unnest($1::text[]) f, unnest(array['anon','authenticated']) r where has_function_privilege(r, 'public.'||f, 'execute')`, [privadas])).rows;
  check(abiertas.length === 0, "ninguna función de la cola se puede llamar desde la app", abiertas);
  const sinFijar = (await query(`select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
    and (proname like 'avisos_finde%' or proname in ('avisos_quiere','avisos_zona_ciudad','avisos_omision','mis_avisos')) and not coalesce(p.proconfig,'{}') @> array['search_path=""']`)).rows;
  check(sinFijar.length === 0, "todas con search_path fijo", sinFijar);
  check(await uno("select bool_and(relrowsecurity) as r from pg_class where oid in ('public.avisos_preferencias'::regclass,'public.avisos_fin_de_semana'::regclass)"), "las dos tablas con RLS");

  // ---------- se va con la cuenta ----------
  await query("delete from auth.users where id=$1", [WEB]).catch(() => {});
  await query("delete from public.perfiles where id=$1", [WEB]);
  check(await uno(`select ((select count(*) from public.avisos_preferencias where usuario_id=$1) + (select count(*) from public.avisos_fin_de_semana where usuario_id=$1)
    + (select count(*) from public.avisos_jobs where usuario_id=$1))::int as r`, [WEB]) === 0, "al borrar la cuenta se van sus palancas, su ciudad, sus planes y sus avisos");

  console.log("Tu fin de semana (OL-547): palancas privadas con su omisión, uno por persona y semana, de 7 a 9 pm en la zona de su ciudad, planes guardados y conteo sin nadie");
}
