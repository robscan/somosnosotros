import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

// OL-543 (bitácora 578): «Ya fui» y «No me interesa». La tabla `respuestas_evento` (migración 20261222100000) guarda una respuesta por persona y
// evento, y es privada: cada quien lee, pone, cambia y borra solo lo suyo; sin sesión, nada; otra cuenta y la administración, tampoco. Se borra
// con la cuenta y con el evento, no toca `asistencias` ni la cuenta de «van», y la migración se puede aplicar dos veces.
const PERSONA = randomUUID();
const OTRA = randomUUID();
const ADMIN = randomUUID();
const PONER = "insert into public.respuestas_evento (usuario_id, evento_id, respuesta) values ($1, $2, $3)";
// Lo que manda la app (`responderEvento`): pone la respuesta o cambia la que había.
const GUARDAR = `${PONER} on conflict (usuario_id, evento_id) do update set respuesta = excluded.respuesta`;

export async function run({ as, check, expectError, query }) {
  // Aplicada por segunda vez antes de probar: no falla ni duplica reglas.
  await query(readFileSync(new URL("../../migrations/20261222100000_respuestas_evento.sql", import.meta.url), "utf8"));
  const reglas = await query("select cmd from pg_policies where schemaname = 'public' and tablename = 'respuestas_evento' order by cmd");
  check(reglas.rows.map((r) => r.cmd).join(",") === "DELETE,INSERT,SELECT,UPDATE", "cuatro reglas, una por operación, también tras aplicar la migración dos veces");

  await query("insert into public.admin_correos (correo) values ('ol543-admin@local.test')");
  await query("insert into auth.users (id, email) values ($1, 'ol543-persona@local.test'), ($2, 'ol543-otra@local.test'), ($3, 'ol543-admin@local.test')", [PERSONA, OTRA, ADMIN]);
  const crear = (titulo) => as("authenticated", OTRA, async () =>
    (await query(
      `insert into public.eventos (titulo, inicio, fin, sitio_texto, sitio_lat, sitio_lng, ciudad, zona, creado_por, clase)
       values ($1, now() - interval '10 days', now() + interval '30 days', 'Sitio público', 22.15, -100.98, 'San Luis Potosí', 'America/Mexico_City', auth.uid(), 'exposicion') returning id`,
      [titulo],
    )).rows[0].id,
  );
  const EXPO = await crear("Exposición OL-543");
  const OTRA_EXPO = await crear("Otra exposición OL-543");
  const mias = (quien, rol = "authenticated") => as(rol, quien, () => query("select evento_id, respuesta from public.respuestas_evento order by creado_en"));

  // ---------- Sin sesión: ni lee ni escribe ----------
  await as("anon", null, () => expectError(() => query(PONER, [PERSONA, EXPO, "fui"]), "42501", "sin sesión no se guarda ninguna respuesta"));
  await as("anon", null, () => expectError(() => query("select 1 from public.respuestas_evento"), "42501", "sin sesión no se lee ninguna respuesta"));

  // ---------- Cada quien lo suyo ----------
  await as("authenticated", OTRA, () => expectError(() => query(PONER, [PERSONA, EXPO, "fui"]), "42501", "una cuenta no contesta a nombre de otra"));
  await as("authenticated", PERSONA, () => query(GUARDAR, [PERSONA, EXPO, "fui"]));
  await as("authenticated", PERSONA, () => query(GUARDAR, [PERSONA, OTRA_EXPO, "no_me_interesa"]));
  const propias = await mias(PERSONA);
  check(propias.rowCount === 2 && propias.rows[0].respuesta === "fui" && propias.rows[1].respuesta === "no_me_interesa", "la persona ve sus dos respuestas");
  check((await mias(OTRA)).rowCount === 0, "otra cuenta no ve lo que alguien contestó");
  check((await mias(ADMIN)).rowCount === 0, "la administración tampoco lo ve desde la app");

  // Cambiar de respuesta es la misma fila: una por persona y evento.
  await as("authenticated", PERSONA, () => query(GUARDAR, [PERSONA, EXPO, "no_me_interesa"]));
  const cambiada = await as("authenticated", PERSONA, () => query("select respuesta from public.respuestas_evento where evento_id = $1", [EXPO]));
  check(cambiada.rowCount === 1 && cambiada.rows[0].respuesta === "no_me_interesa", "contestar otra cosa cambia la respuesta, no suma otra");
  await as("authenticated", PERSONA, () => expectError(() => query(PONER, [PERSONA, EXPO, "fui"]), "23505", "una sola respuesta por persona y evento"));

  // Bajo las reglas por fila, cambiar o borrar lo ajeno no da error: no toca ninguna fila.
  const cambioAjeno = await as("authenticated", OTRA, () => query("update public.respuestas_evento set respuesta = 'fui' where evento_id = $1", [EXPO]));
  check(cambioAjeno.rowCount === 0, "una cuenta no cambia respuestas ajenas");
  const borradoAjeno = await as("authenticated", OTRA, () => query("delete from public.respuestas_evento where evento_id = $1", [EXPO]));
  check(borradoAjeno.rowCount === 0, "una cuenta no borra respuestas ajenas");
  const borradoAdmin = await as("authenticated", ADMIN, () => query("delete from public.respuestas_evento where evento_id = $1", [EXPO]));
  check(borradoAdmin.rowCount === 0, "la administración no borra respuestas ajenas");
  await as("authenticated", PERSONA, () => expectError(() => query("update public.respuestas_evento set usuario_id = $2 where evento_id = $1", [EXPO, OTRA]), "42501", "nadie pasa su respuesta a otra cuenta"));

  // ---------- Solo dos respuestas valen ----------
  await as("authenticated", OTRA, () => expectError(() => query(PONER, [OTRA, EXPO, "voy"]), "23514", "solo valen «fui» y «no_me_interesa»"));
  await as("authenticated", OTRA, () => expectError(() => query(PONER, [OTRA, randomUUID(), "fui"]), "23503", "no se contesta a un evento que no existe"));

  // ---------- No es una asistencia: no cuenta como «va» ni se ve desde fuera ----------
  check((await query("select 1 from public.asistencias where usuario_id = $1", [PERSONA])).rowCount === 0, "contestar no crea ninguna asistencia");
  const van = await as("anon", null, () => query("select * from public.van_por_evento($1::uuid[])", [[EXPO, OTRA_EXPO]]));
  check(van.rows.every((r) => Number(r.n) === 0), "«Ya fui» no cuenta entre quienes van");

  // ---------- Deshacer: borrar lo propio ----------
  const borrada = await as("authenticated", PERSONA, () => query("delete from public.respuestas_evento where usuario_id = $1 and evento_id = $2", [PERSONA, EXPO]));
  check(borrada.rowCount === 1 && (await mias(PERSONA)).rowCount === 1, "la persona quita su respuesta y le queda la otra");

  // ---------- Se va con el evento y con la cuenta ----------
  await as("authenticated", PERSONA, () => query(GUARDAR, [PERSONA, EXPO, "fui"]));
  await query("delete from public.eventos where id = $1", [OTRA_EXPO]);
  check((await query("select 1 from public.respuestas_evento where evento_id = $1", [OTRA_EXPO])).rowCount === 0, "borrar el evento borra lo contestado a él");
  await query("delete from auth.users where id = $1", [PERSONA]);
  check((await query("select 1 from public.respuestas_evento where usuario_id = $1", [PERSONA])).rowCount === 0, "borrar la cuenta borra lo que contestó");
}
