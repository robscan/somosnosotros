-- somosnosotros · OL-547 · migración 20261225180000 · «Tu fin de semana», los jueves a las 7 pm (bitácora 581)
-- El founder, el 2026-12-24: «Sigo sin recibir notificaciones en los días que te había solicitado […] Me gusta como si me da sugerencias oportunas y
-- pareciera que se construyen a mi medida.» Firmó «A tu medida: bienvenida y avisos» el 2026-12-25 («Firmo», bitácora 579); esta es su primera pieza.
--
-- SOLO AÑADE (nada se quita ni se renombra; ninguna fila cambia):
--   1. `avisos_preferencias`: qué avisos quiere cada quien («Mis planes», «Lo que sigo», «Mi fin de semana») y de qué ciudad. Nulo es «no ha elegido» y
--      vale lo de por omisión, que vive en UNA sola función: `avisos_omision()`. Privada: cada quien lee y escribe solo lo suyo.
--   2. `avisos_fin_de_semana`: los tres planes de cada aviso, para que quien lo toque el sábado vea los mismos. Privada: cada quien lee solo los
--      suyos y solo el servidor los escribe. Es también la memoria de «lo que ya te llegó no vuelve». Se borran a los 30 días, haya o no avisos nuevos
--      (`avisos_finde_limpiar`, una vez al día desde `/api/purgar-sitios-privados`).
--   3. `avisos_jobs` admite el tipo `fin_de_semana`, de una persona y una semana en vez de un evento: `evento_id` pasa a poder ir vacío SOLO en ese
--      tipo (lo exige un `check`), y hay `usuario_id` y `semana`. Un índice único deja uno por persona y semana.
--   4. Funciones nuevas de la semana (`avisos_finde_*`), solo para el servidor. La elección de los planes es de la app (`src/lib/finDeSemana.ts`).
--   5. `avisos_expandir`, `avisos_autorizar`, `avisos_preparar`, `avisos_contar_abierto` y `panel_avisos`, copiadas de su última versión con lo de
--      arriba: mismas firmas, mismos permisos.
-- CUÁNDO APLICARLA: antes de publicar el código. El código viejo no crea ni ve trabajos de este tipo y sigue igual.
begin;

-- ---------- 1. Lo que cada quien quiere recibir ----------
-- Los valores por omisión, en un solo sitio. Para abrir «Mi fin de semana» a todas las cuentas con avisos encendidos que no la hayan tocado, basta
-- una migración que cambie aquí el tercer valor a true. La ciudad es la de quien no ha elegido ninguna (la inicial de la app).
create function public.avisos_omision()
returns table (mis_planes boolean, lo_que_sigo boolean, mi_fin_de_semana boolean, ciudad text)
language sql immutable set search_path = '' as $$ select true, true, false, 'San Luis Potosí'::text $$;
comment on function public.avisos_omision() is
  'OL-547: los valores por omisión de avisos_preferencias, en un solo sitio: Mis planes y Lo que sigo encendidas; Mi fin de semana apagada.';
revoke all on function public.avisos_omision() from public, anon;
grant execute on function public.avisos_omision() to authenticated, service_role;

create table public.avisos_preferencias (
  usuario_id uuid primary key references public.perfiles (id) on delete cascade,
  mis_planes boolean,
  lo_que_sigo boolean,
  mi_fin_de_semana boolean,
  ciudad text check (ciudad is null or char_length(ciudad) between 1 and 80),
  actualizado_en timestamptz not null default now()
);
comment on table public.avisos_preferencias is
  'OL-547: qué avisos al teléfono quiere cada quien y de qué ciudad. Nulo: no ha elegido (avisos_omision). Privada: cada quien solo lo suyo.';
alter table public.avisos_preferencias enable row level security;
revoke all on table public.avisos_preferencias from public, anon, authenticated;
grant select, insert, update on table public.avisos_preferencias to authenticated;
grant all on table public.avisos_preferencias to service_role;
create policy "avisos_preferencias: leo las mías" on public.avisos_preferencias for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy "avisos_preferencias: pongo las mías" on public.avisos_preferencias for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "avisos_preferencias: cambio las mías" on public.avisos_preferencias for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- Lo que Ajustes enseña: lo elegido o lo de por omisión. Con los permisos de quien llama (la regla por fila manda). `ciudad`, solo la elegida.
create function public.mis_avisos() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('mis_planes', coalesce(q.mis_planes, o.mis_planes), 'lo_que_sigo', coalesce(q.lo_que_sigo, o.lo_que_sigo),
    'mi_fin_de_semana', coalesce(q.mi_fin_de_semana, o.mi_fin_de_semana), 'ciudad', q.ciudad)
  from public.avisos_omision() o left join public.avisos_preferencias q on q.usuario_id = (select auth.uid())
$$;
revoke all on function public.mis_avisos() from public, anon;
grant execute on function public.mis_avisos() to authenticated;

-- ¿Quiere esta persona este tipo de aviso? La cola lo pregunta al crear cada entrega y otra vez justo antes de mandarla.
create function public.avisos_quiere(p_usuario uuid, p_tipo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_tipo in ('recordatorio', 'cambio') then coalesce(q.mis_planes, o.mis_planes)
    when p_tipo = 'nuevo_evento' then coalesce(q.lo_que_sigo, o.lo_que_sigo)
    when p_tipo = 'fin_de_semana' then coalesce(q.mi_fin_de_semana, o.mi_fin_de_semana)
    else true end
  from public.avisos_omision() o left join public.avisos_preferencias q on q.usuario_id = p_usuario
$$;

-- ---------- 2. Los tres planes de cada aviso ----------
create table public.avisos_fin_de_semana (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  semana date not null check (extract(isodow from semana) = 5),
  ciudad text not null,
  planes jsonb not null check (jsonb_typeof(planes) = 'array' and jsonb_array_length(planes) = 3),
  creado_en timestamptz not null default now(),
  primary key (usuario_id, semana)
);
comment on table public.avisos_fin_de_semana is
  'OL-547: los tres planes del aviso «Tu fin de semana» de cada persona; semana es su viernes. Privada: cada quien lee solo los suyos; la escribe el servidor.';
alter table public.avisos_fin_de_semana enable row level security;
revoke all on table public.avisos_fin_de_semana from public, anon, authenticated;
grant select on table public.avisos_fin_de_semana to authenticated;
grant all on table public.avisos_fin_de_semana to service_role;
create policy "avisos_fin_de_semana: leo los míos" on public.avisos_fin_de_semana for select to authenticated
  using (usuario_id = (select auth.uid()));

-- ---------- 3. La cola admite un trabajo de una persona y su semana ----------
alter table public.avisos_jobs add column usuario_id uuid references public.perfiles (id) on delete cascade;
alter table public.avisos_jobs add column semana date;
alter table public.avisos_jobs alter column evento_id drop not null;
alter table public.avisos_jobs drop constraint avisos_jobs_tipo_check;
alter table public.avisos_jobs add constraint avisos_jobs_tipo_check check (tipo in ('nuevo_evento','cambio','recordatorio','fin_de_semana'));
alter table public.avisos_jobs add constraint avisos_jobs_de_que check (case when tipo='fin_de_semana'
  then evento_id is null and usuario_id is not null and semana is not null
  else evento_id is not null and usuario_id is null and semana is null end);
-- Uno por persona y semana. Uno obsoleto (un plan dejó de valer antes de salir) deja crear otro.
create unique index avisos_jobs_finde on public.avisos_jobs (usuario_id, semana) where tipo='fin_de_semana' and estado<>'obsoleto';

-- ---------- 4. La semana ----------
-- La zona de una ciudad: la que más se repite entre sus lugares y eventos vigentes, como en la app (`cargarCiudades`).
create function public.avisos_zona_ciudad(p_ciudad text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select z.zona from (
      select l.zona from public.lugares l where l.ciudad = p_ciudad and l.visible and not l.privado
      union all
      select e.zona from public.eventos e where e.ciudad = p_ciudad and e.visible and e.termina >= now()
    ) z group by z.zona order by count(*) desc, z.zona limit 1), 'America/Mexico_City')
$$;

-- ¿Es jueves entre las 7 y las 9 pm en esa zona? El viernes que sigue y hasta cuándo vale el aviso (las 9 pm). Fuera de la ventana, ninguna fila.
create function public.avisos_finde_momento(p_zona text, p_ahora timestamptz) returns table (semana date, vence timestamptz)
language sql stable set search_path = '' as $$
  select l.t::date + 1, (l.t::date + time '21:00') at time zone p_zona
  from (select p_ahora at time zone p_zona as t) l
  where extract(isodow from l.t) = 4 and l.t::time >= time '19:00' and l.t::time < time '21:00'
$$;

-- A quién le toca ahora mismo y todavía no lo tiene: avisos encendidos, la palanca encendida y un aparato vivo. También a quien publica.
create function public.avisos_finde_personas(p_ahora timestamptz)
returns table (usuario_id uuid, ciudad text, zona text, semana date, vence timestamptz)
language sql stable security definer set search_path = '' as $$
  with quieren as materialized (
    select p.id, coalesce(q.ciudad, o.ciudad) as ciudad
    from public.perfiles p cross join public.avisos_omision() o left join public.avisos_preferencias q on q.usuario_id = p.id
    -- Un jueves de 7 a 9 pm, en cualquier zona, cae en jueves o viernes de UTC: los demás días esto termina aquí.
    where extract(isodow from p_ahora at time zone 'UTC') in (4, 5)
      and p.avisos_push and coalesce(q.mi_fin_de_semana, o.mi_fin_de_semana)
      and exists (select 1 from public.avisos_config where id and entregar)
      and (exists (select 1 from public.dispositivos_apns a where a.usuario_id = p.id and a.muerta_en is null)
        or exists (select 1 from public.suscripciones_push s where s.usuario_id = p.id and s.muerta_en is null))
  ), ciudades as materialized (
    select c.ciudad, z.zona, m.semana, m.vence
    from (select distinct ciudad from quieren) c
    cross join lateral (select public.avisos_zona_ciudad(c.ciudad) as zona) z
    cross join lateral public.avisos_finde_momento(z.zona, p_ahora) m
  )
  select q.id, c.ciudad, c.zona, c.semana, c.vence from quieren q join ciudades c on c.ciudad = q.ciudad
  where not exists (select 1 from public.avisos_jobs j
    where j.tipo = 'fin_de_semana' and j.usuario_id = q.id and j.semana = c.semana and j.estado <> 'obsoleto')
$$;

-- Lo que hace falta saber de una persona para elegirle planes en una ciudad: qué eventos por venir son de lo que sigue (`artista:<nombre>`, el
-- primero del cartel, antes que `lugar`) y cuáles nunca entran: lo que ya contestó, lo de quien bloqueó y lo que ya le llegó en el aviso de una semana
-- anterior a `p_semana` (lo que siga guardado: el plazo lo pone `avisos_finde_limpiar`). La semana que se calcula no cuenta: así la prueba del martes
-- no le quita planes al aviso del jueves, y un aviso obsoleto puede rehacer su misma semana.
create function public.avisos_finde_persona(p_usuario uuid, p_ciudad text, p_semana date) returns jsonb
language sql stable security definer set search_path = '' as $$
  with vigentes as (
    select e.id, e.lugar_id, e.creado_por from public.eventos e where e.visible and e.ciudad = p_ciudad and e.termina >= now()
  ), enviados as materialized (
    select x->>'evento_id' as id from public.avisos_fin_de_semana f cross join lateral jsonb_array_elements(f.planes) x
    where f.usuario_id = p_usuario and f.semana < p_semana
  )
  select jsonb_build_object(
    'motivos', coalesce((select jsonb_object_agg(m.id, m.motivo) from (
      select v.id, coalesce(
        (select 'artista:' || left(ar.nombre, 190) from public.eventos_artistas a
          join public.artistas ar on ar.id = a.artista_id and ar.visible
          join public.seguimientos s on s.artista_id = a.artista_id and s.usuario_id = p_usuario
          where a.evento_id = v.id order by a.orden, ar.nombre limit 1),
        (select 'lugar' from public.seguimientos s where s.usuario_id = p_usuario and s.lugar_id = v.lugar_id limit 1)) as motivo
      from vigentes v) m where m.motivo is not null), '{}'::jsonb),
    'fuera', coalesce((select jsonb_agg(v.id) from vigentes v where
      exists (select 1 from public.asistencias a where a.usuario_id = p_usuario and a.evento_id = v.id)
      or exists (select 1 from public.respuestas_evento r where r.usuario_id = p_usuario and r.evento_id = v.id)
      or exists (select 1 from public.bloqueos b where b.quien = p_usuario and b.bloqueado = v.creado_por)
      or v.id::text in (select n.id from enviados n)), '[]'::jsonb))
$$;

-- Hasta 100 personas a las que les toca, en orden, después de `p_despues`: el servidor les elige los planes y llama a `avisos_finde_crear`.
create function public.avisos_finde_pendientes(p_despues uuid default null, p_ahora timestamptz default clock_timestamp()) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('usuario_id', x.usuario_id, 'ciudad', x.ciudad, 'zona', x.zona, 'semana', x.semana)
    || public.avisos_finde_persona(x.usuario_id, x.ciudad, x.semana) order by x.usuario_id), '[]'::jsonb)
  from (select * from public.avisos_finde_personas(p_ahora) f where p_despues is null or f.usuario_id > p_despues order by f.usuario_id limit 100) x
$$;

-- ¿Siguen valiendo los tres planes? Tres eventos distintos, públicos (visibles, sin cancelar, con su lugar visible y no privado), que no han
-- terminado y con el mismo título y la misma fecha que dice el aviso.
create function public.avisos_finde_vigente(p_contenido jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_array_length(p_contenido->'planes') = 3 and 3 = (
    select count(distinct e.id) from jsonb_array_elements(p_contenido->'planes') x
    join public.eventos e on e.id = (x->>'evento_id')::uuid and e.titulo = x->>'titulo' and e.inicio = (x->>'inicio')::timestamptz
    left join public.lugares l on l.id = e.lugar_id
    where e.visible and not e.cancelado and e.termina > clock_timestamp() and (l.id is null or (l.visible and not l.privado))), false)
$$;

-- Crea los avisos de un lote: `[{usuario_id, semana, ciudad, contenido: {ciudad: <slug>, planes: [tres]}}]`. Vuelve a comprobar a quién le toca (la
-- hora, la palanca, el aparato, que no lo tenga) y que los planes valgan; lo que no, se salta. Llamarla dos veces crea uno solo. Una entrega por
-- aparato vivo: si la persona tiene la app, solo a la app (la web suele ser el mismo teléfono); si no, a sus navegadores.
create function public.avisos_finde_crear(p_avisos jsonb, p_ahora timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path = '' as $$
declare a record; v_job uuid; n integer := 0;
begin
  for a in
    select f.usuario_id, f.ciudad, f.semana, f.vence, x.contenido
    from jsonb_to_recordset(p_avisos) as x(usuario_id uuid, semana date, ciudad text, contenido jsonb)
    join public.avisos_finde_personas(p_ahora) f on f.usuario_id = x.usuario_id and f.semana = x.semana and f.ciudad = x.ciudad
    order by f.usuario_id
  loop
    if not public.avisos_finde_vigente(a.contenido) then continue; end if;
    v_job := null;
    insert into public.avisos_jobs (usuario_id, semana, clave, tipo, revision, vence, estado, expandido, contenido, contenido_en)
      values (a.usuario_id, a.semana, 'finde:' || a.semana || ':' || gen_random_uuid(), 'fin_de_semana', clock_timestamp(), a.vence, 'activo', true,
        a.contenido, clock_timestamp())
      on conflict (usuario_id, semana) where tipo='fin_de_semana' and estado<>'obsoleto' do nothing
      returning id into v_job;
    if v_job is null then continue; end if;
    insert into public.avisos_entregas (job_id, usuario_id, canal, endpoint)
      select v_job, a.usuario_id, 'push', 'apns:' || d.token from public.dispositivos_apns d where d.usuario_id = a.usuario_id and d.muerta_en is null;
    if not found then
      insert into public.avisos_entregas (job_id, usuario_id, canal, endpoint)
        select v_job, a.usuario_id, 'push', s.endpoint from public.suscripciones_push s where s.usuario_id = a.usuario_id and s.muerta_en is null;
    end if;
    insert into public.avisos_fin_de_semana (usuario_id, semana, ciudad, planes) values (a.usuario_id, a.semana, a.ciudad, a.contenido->'planes')
      on conflict (usuario_id, semana) do update set ciudad = excluded.ciudad, planes = excluded.planes, creado_en = now();
    n := n + 1;
  end loop;
  return n;
end $$;

-- Borra los planes y los trabajos de estos avisos con más de 30 días y dice cuántas filas quitó. La llama una vez al día el servidor
-- (`/api/purgar-sitios-privados`), haya o no a quién avisar. ESTE ES EL ÚNICO SITIO DEL PLAZO: mientras un plan sigue guardado, no se repite.
create function public.avisos_finde_limpiar() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_antes timestamptz := clock_timestamp() - interval '30 days'; v_planes integer; v_jobs integer;
begin
  delete from public.avisos_fin_de_semana where creado_en < v_antes;
  get diagnostics v_planes = row_count;
  delete from public.avisos_jobs where tipo = 'fin_de_semana' and creado_en < v_antes;
  get diagnostics v_jobs = row_count;
  return v_planes + v_jobs;
end $$;

-- La parte de `avisos_autorizar` para este tipo (la llama solo ella, con la entrega ya tomada y bloqueada). Si un plan dejó de valer y a la persona
-- no le ha salido nada, el trabajo queda obsoleto: la siguiente pasada le elige otros tres si todavía es hora.
create function public.avisos_finde_autorizar(d public.avisos_entregas, j public.avisos_jobs, p public.perfiles) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare sub jsonb; v_codigo text; v_vigente boolean := public.avisos_finde_vigente(j.contenido);
begin
  if d.endpoint like 'apns:%' then
    select jsonb_build_object('apns', jsonb_build_object('token', a.token, 'entorno', a.entorno)) into sub
      from public.dispositivos_apns a where a.usuario_id = d.usuario_id and 'apns:' || a.token = d.endpoint and a.muerta_en is null;
  else
    select jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth)) into sub
      from public.suscripciones_push s where s.usuario_id = d.usuario_id and s.endpoint = d.endpoint and s.muerta_en is null;
  end if;
  v_codigo := case when j.estado <> 'activo' or j.vence <= clock_timestamp() or not v_vigente or not p.avisos_push
      or not public.avisos_quiere(d.usuario_id, j.tipo) then 'ya_no_aplica'
    when sub is null then 'sin_endpoint' end;
  if v_codigo is not null then
    update public.avisos_entregas set estado = 'descartada', codigo = v_codigo, terminado_en = clock_timestamp() where id = d.id;
    update public.avisos_slots set token = null, vence = '-infinity' where token = d.token;
    if not v_vigente and not exists (select 1 from public.avisos_entregas e where e.job_id = j.id and e.primer_intento is not null) then
      update public.avisos_jobs set estado = 'obsoleto' where id = j.id and estado = 'activo';
    end if;
    return null;
  end if;
  return jsonb_build_object('id', d.id, 'job_id', j.id, 'usuario_id', d.usuario_id, 'canal', d.canal, 'cuerpo', d.cuerpo, 'evento', null,
    'tipo', j.tipo, 'cambio', null, 'creado_en', j.contenido_en, 'vence', j.vence, 'suscripcion', sub, 'finde', j.contenido);
end $$;

-- ---------- 5. Las de siempre, con lo nuevo ----------
create or replace function public.avisos_expandir() returns boolean
language plpgsql security definer set search_path='' as $$
declare j public.avisos_jobs; ids uuid[]; u uuid; p public.perfiles; snap jsonb; entregable boolean; v_motivo text;
begin
  update public.avisos_jobs set estado='caducado' where vence<=clock_timestamp() and estado in ('pendiente','activo');
  select * into j from public.avisos_jobs where not expandido and (estado in ('pendiente','activo') or tipo='cambio')
    order by creado_en,id for update skip locked limit 1;
  if not found then return false; end if;
  snap := public.avisos_evento_publico(j.evento_id);
  entregable := snap is not null and j.estado in ('pendiente','activo') and j.vence>clock_timestamp();
  if snap is null and j.estado in ('pendiente','activo') then
    update public.avisos_jobs set estado='obsoleto' where id=j.id;
  end if;
  if not entregable and j.tipo<>'cambio' then
    update public.avisos_jobs set expandido=true where id=j.id; return true;
  end if;
  if entregable and j.contenido is null then
    -- Una fecha relativa no debe sobrevivir a medianoche en la zona del evento.
    update public.avisos_jobs set contenido=snap,contenido_en=clock_timestamp(),estado='activo',vence=least(vence,
      (date_trunc('day',clock_timestamp() at time zone (snap->>'zona'))+interval '1 day') at time zone (snap->>'zona'))
      where id=j.id returning * into j;
  end if;
  select array_agg(id order by id) into ids from (
    select d as id from public.avisos_destinatarios(j.id) d
      where j.cursor_usuario is null or d>j.cursor_usuario order by d limit 100
  ) x;
  if ids is null then update public.avisos_jobs set expandido=true where id=j.id; return true; end if;
  foreach u in array ids loop
    select * into p from public.perfiles where id=u;
    if j.tipo='cambio' then
      insert into public.novedades(usuario_id,evento_id,tipo,detalle,aviso_job_id)
        values(u,j.evento_id,'cambio',case when j.cuando and j.donde then 'ambos' when j.cuando then 'cuando' else 'donde' end,j.id)
        on conflict(usuario_id,aviso_job_id) do nothing;
    end if;
    if not entregable then continue; end if;
    -- Registros previos a esta migracion: no repetir recordatorios ya entregados.
    if j.tipo='recordatorio' and exists(select 1 from public.avisos_enviados a
      where a.usuario_id=u and a.evento_id=j.evento_id and a.tipo='recordatorio') then continue; end if;
    -- OL-480: por qué le llega. Un artista del cartel que sigue (el primero del cartel) va antes que el lugar.
    v_motivo := null;
    if j.tipo='nuevo_evento' then
      select 'artista:'||left(ar.nombre,190) into v_motivo
        from public.eventos_artistas a
        join public.artistas ar on ar.id=a.artista_id and ar.visible
        join public.seguimientos s on s.artista_id=a.artista_id and s.usuario_id=u
        where a.evento_id=j.evento_id order by a.orden, ar.nombre limit 1;
      v_motivo := coalesce(v_motivo,'lugar');
    end if;
    -- OL-480: ya no se crean entregas por correo, de ningún tipo; `avisos_correo` es del boletín. El cambio ya quedó en Novedades (arriba),
    -- tenga o no teléfono dado de alta la persona.
    -- OL-547: y solo si no apagó esa palanca en Ajustes («Mis planes», «Lo que sigo»). El cambio ya quedó en Novedades (arriba).
    if p.avisos_push and public.avisos_quiere(u,j.tipo) then
      insert into public.avisos_entregas(job_id,usuario_id,canal,endpoint,motivo)
        select j.id,u,'push',destino.endpoint,v_motivo from (
          -- OL-476: solo las direcciones vivas.
          select s.endpoint from public.suscripciones_push s where s.usuario_id=u and s.muerta_en is null
          union all
          select 'apns:'||a.token from public.dispositivos_apns a where a.usuario_id=u and a.muerta_en is null
        ) destino
          where not (j.tipo in ('recordatorio','nuevo_evento') and exists (
            select 1 from public.avisos_entregas anterior join public.avisos_jobs origen on origen.id=anterior.job_id
            where origen.evento_id=j.evento_id and origen.tipo=j.tipo
              and (j.tipo='nuevo_evento' or origen.recordatorio_inicio=j.recordatorio_inicio)
              and origen.id<>j.id and anterior.usuario_id=u and anterior.canal='push' and anterior.endpoint=destino.endpoint
              and (anterior.primer_intento is not null or anterior.estado='enviada'))) on conflict do nothing;
    end if;
  end loop;
  update public.avisos_jobs set cursor_usuario=ids[array_length(ids,1)],expandido=array_length(ids,1)<100 where id=j.id;
  return true;
end $$;

create or replace function public.avisos_autorizar(p_id uuid,p_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d public.avisos_entregas; j public.avisos_jobs; p public.perfiles; sub jsonb; snap jsonb; muerta boolean := false;
  v_descripcion text; v_direccion text;
begin
  if not exists(select 1 from public.avisos_config where id and entregar) then return null; end if;
  select * into d from public.avisos_entregas where id=p_id and token=p_token
    and estado='tomada' and lease_hasta>clock_timestamp()+interval '15 seconds' for update;
  if not found then return null; end if;
  select * into j from public.avisos_jobs where id=d.job_id;
  select * into p from public.perfiles where id=d.usuario_id;
  -- OL-547: «Tu fin de semana» no es de un evento: es de una persona y sus tres planes. Sin exigencias de `avisos_destinatarios` (ya es suyo).
  if j.tipo='fin_de_semana' then return public.avisos_finde_autorizar(d,j,p); end if;
  snap := public.avisos_evento_publico(j.evento_id);
  if j.estado not in ('pendiente','activo') or j.vence<=clock_timestamp() or snap is null
    or snap is distinct from j.contenido
    or not exists(select 1 from public.avisos_destinatarios(j.id) u where u=d.usuario_id)
    or (d.canal='correo' and not p.avisos_correo) or (d.canal='push' and not (p.avisos_push and public.avisos_quiere(d.usuario_id,j.tipo)))
    or d.primer_intento<clock_timestamp()-interval '23 hours' then
    update public.avisos_entregas set estado='descartada',codigo='ya_no_aplica',terminado_en=clock_timestamp() where id=d.id;
    update public.avisos_slots set token=null,vence='-infinity' where token=p_token;
    return null;
  end if;
  -- OL-480: por correo no sale ningún aviso de la cola, tampoco uno que quedó pendiente de antes.
  if d.canal='correo' then
    update public.avisos_entregas set estado='descartada',codigo='correo_pausado',terminado_en=clock_timestamp() where id=d.id;
    update public.avisos_slots set token=null,vence='-infinity' where token=p_token;
    return null;
  end if;
  if d.canal='push' and d.endpoint like 'apns:%' then
    select jsonb_build_object('apns',jsonb_build_object('token',a.token,'entorno',a.entorno)), a.muerta_en is not null into sub, muerta
      from public.dispositivos_apns a where a.usuario_id=d.usuario_id and 'apns:'||a.token=d.endpoint;
  elsif d.canal='push' then
    select jsonb_build_object('endpoint',s.endpoint,'keys',jsonb_build_object('p256dh',s.p256dh,'auth',s.auth)), s.muerta_en is not null into sub, muerta
      from public.suscripciones_push s where s.usuario_id=d.usuario_id and s.endpoint=d.endpoint;
  end if;
  if d.canal='push' and (sub is null or coalesce(muerta,false)) then
    update public.avisos_entregas set estado='descartada',codigo=case when sub is null then 'sin_endpoint' else 'direccion_muerta' end,
      terminado_en=clock_timestamp() where id=d.id;
    update public.avisos_slots set token=null,vence='-infinity' where token=p_token;
    return null;
  end if;
  -- OL-480: lo público que el cuerpo del aviso usa además de la foto del evento. `snap` no es nulo: el evento es visible y su lugar, si
  -- tiene, visible y no privado.
  select left(e.descripcion,300), case when e.sitio_reservado then null else left(l.direccion,200) end into v_descripcion, v_direccion
    from public.eventos e left join public.lugares l on l.id=e.lugar_id where e.id=j.evento_id;
  return jsonb_build_object('id',d.id,'job_id',j.id,'usuario_id',d.usuario_id,'canal',d.canal,
    'cuerpo',d.cuerpo,'evento',j.contenido,'tipo',j.tipo,'cambio',case when j.cuando and j.donde then 'ambos' when j.cuando then 'cuando' else 'donde' end,
    'creado_en',j.contenido_en,'vence',j.vence,'suscripcion',sub,
    'motivo',d.motivo,'descripcion',v_descripcion,'direccion',v_direccion);
end $$;

create or replace function public.avisos_preparar(p_id uuid,p_token uuid,p_cuerpo text) returns text
language plpgsql security definer set search_path='' as $$
declare b text; j public.avisos_jobs;
begin
  if p_cuerpo is null or octet_length(p_cuerpo)>65536 then raise exception 'cuerpo invalido'; end if;
  select jobs.* into j from public.avisos_jobs jobs
    join public.avisos_entregas d on d.job_id=jobs.id where d.id=p_id
    for share of jobs;
  if not found or j.estado not in ('pendiente','activo') or j.vence<=clock_timestamp()
    or (case when j.tipo='fin_de_semana' then not public.avisos_finde_vigente(j.contenido)
      else public.avisos_evento_publico(j.evento_id) is distinct from j.contenido end) then return null; end if;
  update public.avisos_entregas set cuerpo=coalesce(cuerpo,p_cuerpo),primer_intento=coalesce(primer_intento,clock_timestamp())
    where id=p_id and token=p_token and estado='tomada' and lease_hasta>clock_timestamp()+interval '15 seconds'
    returning cuerpo into b;
  return b;
end $$;

create or replace function public.avisos_contar_abierto(p_tipo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_mandados integer;
begin
  if p_tipo is null or p_tipo not in ('nuevo', 'cambio', 'recordatorio', 'cancelado', 'fin_de_semana') then return; end if;
  if not public.contador_tomar('aviso_abierto', p_tipo, 30) then
    select count(*)::int into v_mandados
    from public.avisos_entregas e join public.avisos_jobs j on j.id = e.job_id
    where e.canal = 'push' and e.estado = 'enviada' and e.terminado_en >= now() - interval '2 days'
      and (case j.tipo when 'nuevo_evento' then 'nuevo' else j.tipo end) = p_tipo
      and public.rol_en(e.usuario_id, e.terminado_en) <> 'admin';
    if not public.contador_tomar('aviso_abierto', p_tipo, v_mandados) then return; end if;
  end if;
  insert into public.avisos_abiertos(dia, tipo, n)
    values ((clock_timestamp() at time zone 'America/Mexico_City')::date, p_tipo, 1)
    on conflict (dia, tipo) do update set n = public.avisos_abiertos.n + 1;
end $$;

create or replace function public.panel_avisos() returns json
language plpgsql stable security definer set search_path = '' as $$
declare hoy date := (clock_timestamp() at time zone 'America/Mexico_City')::date;
begin
  if auth.uid() is null or not public.es_admin() then
    raise exception 'solo la administración' using errcode = '42501';
  end if;
  return (
    with
    tipos(tipo) as (values ('nuevo'), ('cambio'), ('recordatorio'), ('cancelado'), ('fin_de_semana')),
    -- Cada aviso que llegó a un teléfono o a un navegador (una persona con app y web cuenta dos), sin la administración de entonces.
    salieron as (
      select case j.tipo when 'nuevo_evento' then 'nuevo' else j.tipo end as tipo, e.terminado_en
      from public.avisos_entregas e join public.avisos_jobs j on j.id = e.job_id
      where e.canal = 'push' and e.estado = 'enviada' and e.terminado_en >= clock_timestamp() - interval '14 days'
        and public.rol_en(e.usuario_id, e.terminado_en) <> 'admin'
    ),
    abiertos as (select a.tipo, a.dia, a.n from public.avisos_abiertos a where a.dia > hoy - 14),
    por_tipo as (
      select t.tipo,
        (select count(*) from salieron s where s.tipo = t.tipo and s.terminado_en >= clock_timestamp() - interval '7 days') as mandados,
        (select coalesce(sum(a.n), 0) from abiertos a where a.tipo = t.tipo and a.dia > hoy - 7) as abiertos
      from tipos t
    ),
    -- OL-547: lo que quiere cada cuenta con avisos encendidos (lo elegido o, sin elegir, lo de por omisión), sin la administración.
    quieren as (
      select coalesce(q.mis_planes, o.mis_planes) as mis_planes, coalesce(q.lo_que_sigo, o.lo_que_sigo) as lo_que_sigo,
        coalesce(q.mi_fin_de_semana, o.mi_fin_de_semana) as mi_fin_de_semana
      from public.perfiles p cross join public.avisos_omision() o left join public.avisos_preferencias q on q.usuario_id = p.id
      where p.avisos_push and p.rol <> 'admin'
    )
    select json_build_object(
      'mandados', (select count(*) from salieron where terminado_en >= clock_timestamp() - interval '7 days'),
      'mandados_antes', (select count(*) from salieron where terminado_en < clock_timestamp() - interval '7 days'),
      'abiertos', (select coalesce(sum(n), 0) from abiertos where dia > hoy - 7),
      'abiertos_antes', (select coalesce(sum(n), 0) from abiertos where dia <= hoy - 7),
      'tipos', (select json_object_agg(tipo, json_build_object('mandados', mandados, 'abiertos', abiertos)) from por_tipo),
      -- Solo conteos: cuántas cuentas y cuántas tienen apagada cada palanca. Nunca quién.
      'palancas', (select json_build_object('cuentas', count(*), 'mis_planes', count(*) filter (where not mis_planes),
        'lo_que_sigo', count(*) filter (where not lo_que_sigo), 'mi_fin_de_semana', count(*) filter (where not mi_fin_de_semana)) from quieren)
    )
  );
end $$;

-- ---------- permisos ----------
-- Lo nuevo de la cola, solo para el servidor; lo de siempre, como estaba.
revoke all on function public.avisos_quiere(uuid, text), public.avisos_zona_ciudad(text), public.avisos_finde_momento(text, timestamptz),
  public.avisos_finde_personas(timestamptz), public.avisos_finde_persona(uuid, text, date), public.avisos_finde_pendientes(uuid, timestamptz),
  public.avisos_finde_vigente(jsonb), public.avisos_finde_crear(jsonb, timestamptz), public.avisos_finde_limpiar(),
  public.avisos_finde_autorizar(public.avisos_entregas, public.avisos_jobs, public.perfiles),
  public.avisos_expandir(), public.avisos_autorizar(uuid, uuid), public.avisos_preparar(uuid, uuid, text), public.avisos_contar_abierto(text)
from public, anon, authenticated, service_role;
grant execute on function public.avisos_zona_ciudad(text), public.avisos_finde_persona(uuid, text, date), public.avisos_finde_pendientes(uuid, timestamptz),
  public.avisos_finde_crear(jsonb, timestamptz), public.avisos_finde_limpiar(), public.avisos_expandir(), public.avisos_autorizar(uuid, uuid),
  public.avisos_preparar(uuid, uuid, text), public.avisos_contar_abierto(text) to service_role;
revoke all on function public.panel_avisos() from public, anon;
grant execute on function public.panel_avisos() to authenticated;

commit;
