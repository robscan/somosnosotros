-- somosnosotros · OL-549 · migración 20261226180000 · Los avisos de hoy, a su hora (bitácora 582)
-- Segunda pieza de «A tu medida: bienvenida y avisos», que el founder firmó el 2026-12-25 («Firmo», bitácora 579): «Silencio de 9 pm a 9 am, un aviso
-- al día como máximo y el recordatorio el día a las 9 am. No pide datos nuevos ni pantallas. Quien publica vuelve a recibir sus recordatorios.» El 26:
-- «Si encarga», contando también lo que entra con las agendas.
--
-- SOLO AÑADE columnas, un índice y funciones, y reemplaza funciones con su misma firma y sus mismos permisos (nada se quita ni se renombra):
--   1. La hora: `avisos_hora_permitida` (de 9:00 a 20:59 es «ahora»; si no, las 9:00 que siguen) y `avisos_hora_recordatorio` (el día a las 9:00, o la
--      víspera a las 19:00 si empieza antes de las 11:00). Valen al crear la entrega y otra vez al tomarla.
--   2. El recordatorio sale a esa hora y también le llega a quien publicó el evento. `asistencias.voy_en` dice desde cuándo alguien dice «Voy».
--   3. Lo nuevo de lo que sigues: `lo_nuevo_de` es la ÚNICA regla de qué es nuevo para alguien, la misma para el aviso y para Novedades. El aviso es uno por
--      persona y día (`avisos_jobs` admite el tipo `resumen`) y lo crea `avisos_resumen_crear`. Publicar ya no avisa al momento.
--   4. Los topes viven en `avisos_topes`: 1 elegido al día y 5 a la semana. Lo de tus planes no cuenta.
-- Dos cosas cambian de filas, una vez: `avisos_config.resumen_desde` queda en este instante (solo cuenta lo creado después) y los recordatorios a la
-- manera vieja (24 horas antes) que no hayan salido se rehacen a su hora.
-- CUÁNDO APLICARLA: antes de publicar el código. El servidor viejo sigue con estas funciones cada 5 minutos: manda recordatorios y cambios a su hora, no
-- crea ni ve trabajos `resumen` (solo los crea `avisos_resumen_crear`, que no conoce) y lo que se publique mientras tanto sale en el primer resumen.
-- PARA MOVER EL ARRANQUE 14 días atrás: `update public.avisos_config set resumen_desde = resumen_desde - interval '14 days' where id;`
-- PARA APAGAR el resumen sin desplegar nada: `update public.avisos_config set resumen_desde = null where id;`
begin;

-- ---------- 1. La hora ----------
-- Silencio de 9 pm a 9 am en esa zona. ESTE ES EL ÚNICO SITIO DEL HORARIO.
create function public.avisos_hora_permitida(p_zona text, p_ahora timestamptz) returns timestamptz
language sql stable set search_path = '' as $$
  select case when l.t::time >= time '09:00' and l.t::time < time '21:00' then p_ahora
    else (l.t::date + (l.t::time >= time '21:00')::integer + time '09:00') at time zone p_zona end
  from (select p_ahora at time zone p_zona as t) l
$$;
comment on function public.avisos_hora_permitida(text, timestamptz) is
  'OL-549: la siguiente hora en que puede salir un aviso en esa zona. De 9:00 a 20:59, ese mismo instante; si no, las 9:00 que siguen.';

-- El día a las 9:00; la víspera a las 19:00 si empieza antes de las 11:00. (El servidor la llama solo para la prueba de un recordatorio.)
create function public.avisos_hora_recordatorio(p_inicio timestamptz, p_zona text) returns timestamptz
language sql stable set search_path = '' as $$
  select (case when l.t::time < time '11:00' then l.t::date - 1 + time '19:00' else l.t::date + time '09:00' end) at time zone p_zona
  from (select p_inicio at time zone p_zona as t) l
$$;

-- Desde cuándo dice «Voy». `creado_en` no sirve: quien pasa de «Me interesa» a «Voy» conserva el de antes. Sin valor (lo de antes de hoy), `creado_en`.
alter table public.asistencias add column voy_en timestamptz;
comment on column public.asistencias.voy_en is 'OL-549: desde cuándo dice «Voy»; nulo en «Me interesa» y en lo de antes de esta columna (vale creado_en). Lo pone la base.';
create function public.asistencias_voy_en() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado <> 'voy' then new.voy_en := null;
  elsif tg_op = 'INSERT' or old.estado <> 'voy' then new.voy_en := now();
  else new.voy_en := old.voy_en; end if;
  return new;
end $$;
create trigger asistencias_voy_en before insert or update on public.asistencias for each row execute function public.asistencias_voy_en();

-- ---------- 2. La cola: el trabajo de una persona y su día, y lo que hace falta para la hora ----------
alter table public.avisos_config add column resumen_desde timestamptz;
comment on column public.avisos_config.resumen_desde is 'OL-549: solo cuenta como nuevo lo creado después. Nulo: no se crea ningún resumen.';
update public.avisos_config set resumen_desde = clock_timestamp() where id;

-- Cuándo empezaba antes del cambio: si era esta misma noche, el aviso de que ya no es a esa hora no puede esperar a las 9.
alter table public.avisos_jobs add column inicio_antes timestamptz;
alter table public.avisos_jobs drop constraint avisos_jobs_tipo_check;
alter table public.avisos_jobs add constraint avisos_jobs_tipo_check check (tipo in ('nuevo_evento','cambio','recordatorio','fin_de_semana','resumen'));
alter table public.avisos_jobs drop constraint avisos_jobs_de_que;
alter table public.avisos_jobs add constraint avisos_jobs_de_que check (case
  when tipo='fin_de_semana' then evento_id is null and usuario_id is not null and semana is not null
  when tipo='resumen' then evento_id is null and usuario_id is not null and semana is null
  else evento_id is not null and usuario_id is null and semana is null end);
-- Uno por persona y día (`clave` = 'resumen:<día>'), aunque dos servidores lo creen a la vez. Uno obsoleto deja crear otro.
create unique index avisos_jobs_resumen on public.avisos_jobs (usuario_id, clave) where tipo='resumen' and estado<>'obsoleto';

-- Los recordatorios a la manera vieja de lo que aún no empieza se rehacen a su hora (los de ayer ya caducaron a la medianoche y taparían el de hoy). A quien
-- ya le llegó no se le repite: lo recuerda `avisos_entregas`.
update public.avisos_jobs set estado = 'obsoleto' where tipo = 'recordatorio' and recordatorio_inicio > clock_timestamp();

-- ¿Salió? Apple o el navegador lo aceptó, o se intentó y no se supo: ante la duda no se repite. Lo que falló o se descartó no salió.
create function public.avisos_salio(d public.avisos_entregas) returns boolean
language sql immutable set search_path = '' as $$
  select d.estado = 'enviada' or (d.primer_intento is not null and d.estado in ('pendiente', 'tomada', 'caducada'))
$$;

-- ¿Salió o está por salir?
create function public.avisos_va(d public.avisos_entregas, j public.avisos_jobs, p_ahora timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select public.avisos_salio(d) or (d.estado in ('pendiente', 'tomada') and j.estado in ('pendiente', 'activo') and j.vence > p_ahora)
$$;

-- Cuándo puede salir un trabajo si se mira ahora. Lo de un evento, en la zona del evento: a la hora permitida. Un cambio no espera si el evento empieza
-- (o empezaba, antes del cambio) a esa hora o antes. Lo de una persona (el resumen, «Tu fin de semana») nace de día y caduca a las 9 pm: no espera.
create function public.avisos_salida(j public.avisos_jobs, p_ahora timestamptz) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when j.tipo = 'cambio' and (e.inicio <= h.hora or j.inicio_antes between j.creado_en and h.hora) then p_ahora else h.hora end
    from public.eventos e cross join lateral (select public.avisos_hora_permitida(e.zona, p_ahora) as hora) h
    where e.id = j.evento_id), p_ahora)
$$;

-- ---------- 3. Los topes ----------
-- Lo elegido para ti (lo nuevo de lo que sigues y «Tu fin de semana»): cuántos al día y cuántos de lunes a domingo. ESTE ES EL ÚNICO SITIO.
create function public.avisos_topes() returns table (al_dia integer, a_la_semana integer)
language sql immutable set search_path = '' as $$ select 1, 5 $$;
comment on function public.avisos_topes() is 'OL-549: los topes de avisos elegidos por persona, en un solo sitio. Lo de tus planes (recordatorio, cambio) no cuenta.';

-- ¿Cabe otro elegido hoy? El día y la semana son los de la persona. Uno que no llegó a salir no cuenta.
create function public.avisos_cabe(p_usuario uuid, p_zona text, p_ahora timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where s.dia = h.dia) < max(t.al_dia) and count(s.dia) < max(t.a_la_semana)
  from public.avisos_topes() t cross join (select (p_ahora at time zone p_zona)::date as dia) h
  left join (
    select distinct j.id, (j.contenido_en at time zone p_zona)::date as dia
    from public.avisos_entregas d join public.avisos_jobs j on j.id = d.job_id
    where d.usuario_id = p_usuario and j.tipo in ('resumen', 'fin_de_semana', 'nuevo_evento') and public.avisos_va(d, j, p_ahora)
  ) s on s.dia - (h.dia - extract(isodow from h.dia)::integer + 1) between 0 and 6
$$;

-- Una entrega por aparato vivo: si la persona tiene la app, solo a la app (la web suele ser el mismo teléfono); si no, a sus navegadores.
create function public.avisos_a_sus_aparatos(p_job uuid, p_usuario uuid, p_ahora timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.avisos_entregas (job_id, usuario_id, canal, endpoint, disponible)
    select p_job, p_usuario, 'push', 'apns:' || a.token, p_ahora from public.dispositivos_apns a where a.usuario_id = p_usuario and a.muerta_en is null;
  if not found then
    insert into public.avisos_entregas (job_id, usuario_id, canal, endpoint, disponible)
      select p_job, p_usuario, 'push', s.endpoint, p_ahora from public.suscripciones_push s where s.usuario_id = p_usuario and s.muerta_en is null;
  end if;
end $$;

-- ---------- 4. Lo nuevo de lo que sigues ----------
-- Qué es nuevo para alguien: LA regla, la misma para el aviso y para Novedades. Devuelve lo de los últimos 14 días (`DIAS_NOVEDADES` en la app) que es de
-- un lugar o de un artista visible que sigue: eventos visibles, sin terminar, en un lugar público, que no publicó ella y que no son de alguien que bloqueó.
-- Lo cargado por una agenda no es suyo aunque lo firme su cuenta: «propio» es su autoría y `origen` nulo.
--   `nueva`: se creó después de que lo empezó a seguir, no lo ha visto en Novedades (`p_vistas_en`) y no lo ha contestado, ni a él ni a su festival.
--   `motivo`: por qué le toca, `artista:<nombre>` (el primero del cartel) antes que `lugar:<nombre>`.
--   `dura`: dura varios días (una exposición, un festival): se puede ir aunque ya haya empezado.
--   `orden`: el que empieza antes, primero; lo que ya abrió, después.
-- Los actos de un festival cuentan como uno con su festival, con la razón del acto si el festival no es de lo que sigue; un acto nuevo de un festival que
-- ya vio va solo. Con sesión solo dice lo de quien la tiene y lee con sus permisos; el servidor la llama con la persona.
create function public.lo_nuevo_de(p_usuario uuid, p_vistas_en timestamptz, p_ahora timestamptz default now())
returns table (evento_id uuid, orden integer, nueva boolean, motivo text, dura boolean, inicio timestamptz, creado_en timestamptz, evento jsonb)
language sql stable security invoker set search_path = '' as $$
  with yo as (select coalesce((select auth.uid()), p_usuario) as id),
  siguen as (
    select x.evento_id, (array_agg(x.motivo order by x.rango, x.motivo))[1] as motivo, min(x.desde) as desde
    from (
      select a.evento_id, 'artista:' || left(ar.nombre, 190) as motivo, s.creado_en as desde, a.orden::integer as rango
        from yo join public.seguimientos s on s.usuario_id = yo.id
        join public.artistas ar on ar.id = s.artista_id and ar.visible
        join public.eventos_artistas a on a.artista_id = ar.id
      union all
      select e.id, 'lugar:' || l.nombre, s.creado_en, 100000
        from yo join public.seguimientos s on s.usuario_id = yo.id
        join public.lugares l on l.id = s.lugar_id and l.visible and not l.privado
        join public.eventos e on e.lugar_id = l.id and e.visible and e.creado_en >= p_ahora - interval '14 days'
    ) x group by x.evento_id
  ), pares as (
    select s.evento_id, s.motivo, s.desde, null::uuid as por_acto from siguen s
    union all
    select a.evento_padre_id, s.motivo, s.desde, a.id from siguen s join public.eventos a on a.id = s.evento_id where a.evento_padre_id is not null
  ), vigentes as materialized (
    select e.id, e.evento_padre_id as padre, p.por_acto, p.motivo, e.titulo, e.inicio, e.creado_en, coalesce(e.fin > e.inicio + interval '24 hours', false) as dura,
      e.creado_en > p.desde and (p_vistas_en is null or e.creado_en > p_vistas_en)
        and not exists (select 1 from public.asistencias r where r.usuario_id = yo.id and r.evento_id in (e.id, e.evento_padre_id))
        and not exists (select 1 from public.respuestas_evento r where r.usuario_id = yo.id and r.evento_id in (e.id, e.evento_padre_id)) as nueva,
      -- Solo lo público. Las fechas, en UTC y siempre con la misma forma: el aviso las vuelve a comparar antes de salir.
      jsonb_build_object('id', e.id, 'slug', e.slug, 'titulo', e.titulo, 'descripcion', left(e.descripcion, 300), 'zona', e.zona,
        'inicio', to_char(e.inicio at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'fin', to_char(e.fin at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'sitio_texto', e.sitio_texto, 'sitio_reservado', e.sitio_reservado, 'sitio_direccion', case when not e.sitio_reservado then e.sitio_direccion end,
        'lugar', case when l.id is not null then jsonb_build_object('nombre', l.nombre, 'portada', null) end) as evento
    from yo cross join pares p join public.eventos e on e.id = p.evento_id left join public.lugares l on l.id = e.lugar_id
    where e.visible and not e.cancelado and e.termina > p_ahora and e.creado_en >= p_ahora - interval '14 days'
      and (e.lugar_id is null or (l.visible and not l.privado))
      and (e.creado_por is distinct from yo.id or e.origen is not null)
      and not exists (select 1 from public.bloqueos b where b.quien = yo.id and b.bloqueado = e.creado_por)
  ), lista as (
    select distinct on (v.id) v.id, v.padre, v.por_acto, v.motivo, v.titulo, v.inicio, v.creado_en, v.dura, v.evento, bool_or(v.nueva) over (partition by v.id) as nueva
    from vigentes v left join vigentes a on a.id = v.por_acto and a.por_acto is null
    where v.por_acto is null or a.id is not null
    order by v.id, v.por_acto is not null, a.inicio, v.motivo
  )
  select t.id, (row_number() over (order by t.inicio <= p_ahora, t.inicio, t.titulo, t.id))::integer, t.nueva, t.motivo, t.dura, t.inicio, t.creado_en, t.evento
  from lista t
  where not exists (select 1 from lista f where f.id = t.padre and (f.nueva or not t.nueva))
    and (t.por_acto is null or t.nueva or exists (select 1 from lista a where a.padre = t.id and not a.nueva))
  order by 2
$$;
comment on function public.lo_nuevo_de(uuid, timestamptz, timestamptz) is
  'OL-549: lo nuevo de lo que sigue una persona. La única regla: la usan el aviso (avisos_resumen_crear) y Novedades (cargarNovedades).';

-- Las 9:00 del siguiente día de resumen (de lunes a jueves) en esa zona. Quien tiene «Mi fin de semana» guarda el jueves para las 7 pm: su último es el miércoles.
create function public.avisos_siguiente_resumen(p_zona text, p_con_finde boolean, p_ahora timestamptz) returns timestamptz
language sql stable set search_path = '' as $$
  select min((d.dia + time '09:00') at time zone p_zona)
  from (select (p_ahora at time zone p_zona)::date + n as dia from generate_series(0, 7) n) d
  where extract(isodow from d.dia) between 1 and (case when p_con_finde then 3 else 4 end) and (d.dia + time '09:00') at time zone p_zona > p_ahora
$$;

-- A quién se le puede avisar ahora de algo nuevo: avisos encendidos, «Lo que sigo» encendida, un aparato vivo, de día en la zona de su ciudad y con lugar en
-- sus topes. El jueves, nadie que tenga «Mi fin de semana» encendida: su lugar es el de las 7 pm.
create function public.avisos_resumen_personas(p_ahora timestamptz)
returns table (usuario_id uuid, zona text, dia date, con_finde boolean, vistas_en timestamptz)
language sql stable security definer set search_path = '' as $$
  with quieren as materialized (
    select p.id, p.novedades_vistas_en, coalesce(q.ciudad, o.ciudad) as ciudad, coalesce(q.mi_fin_de_semana, o.mi_fin_de_semana) as con_finde
    from public.perfiles p cross join public.avisos_omision() o left join public.avisos_preferencias q on q.usuario_id = p.id
    where p.avisos_push and coalesce(q.lo_que_sigo, o.lo_que_sigo)
      and exists (select 1 from public.avisos_config where id and entregar and resumen_desde is not null)
      and exists (select 1 from public.seguimientos s where s.usuario_id = p.id)
      and (exists (select 1 from public.dispositivos_apns a where a.usuario_id = p.id and a.muerta_en is null)
        or exists (select 1 from public.suscripciones_push s where s.usuario_id = p.id and s.muerta_en is null))
  ), ciudades as materialized (
    select c.ciudad, z.zona, (p_ahora at time zone z.zona)::date as dia
    from (select distinct ciudad from quieren) c cross join lateral (select public.avisos_zona_ciudad(c.ciudad) as zona) z
    where public.avisos_hora_permitida(z.zona, p_ahora) = p_ahora
  )
  select q.id, c.zona, c.dia, q.con_finde, q.novedades_vistas_en from quieren q join ciudades c on c.ciudad = q.ciudad
  where not (q.con_finde and extract(isodow from c.dia) = 4) and public.avisos_cabe(q.id, c.zona, p_ahora)
$$;

-- Lo que diría el aviso de esa persona ahora mismo, o nulo si no hay nada que decirle. Entra lo nuevo que todavía sirve y no le ha llegado en otro aviso:
--   - en un día de resumen, lo creado hasta las 9:00 de hoy (lo que entró de viernes a domingo sale el lunes; lo que no cupo un día pasa al siguiente);
--   - y a cualquier hora del día, lo de última hora: empieza en menos de 24 horas y no alcanza el siguiente resumen.
-- Lo que hoy se intentó y falló no se vuelve a intentar hasta mañana.
create function public.avisos_resumen_contenido(p_usuario uuid, p_vistas_en timestamptz, p_zona text, p_con_finde boolean, p_ahora timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  with hoy as (
    select (l.dia + time '00:00') at time zone p_zona as empieza, (l.dia + time '09:00') at time zone p_zona as nueve,
      extract(isodow from l.dia) between 1 and (case when p_con_finde then 3 else 4 end) as toca,
      public.avisos_siguiente_resumen(p_zona, p_con_finde, p_ahora) as siguiente, c.resumen_desde as desde
    from (select (p_ahora at time zone p_zona)::date as dia) l cross join public.avisos_config c where c.id
  ), entran as (
    select n.* from hoy h cross join lateral public.lo_nuevo_de(p_usuario, p_vistas_en, p_ahora) n
    where n.nueva and n.creado_en > h.desde and (n.inicio > p_ahora or n.dura)
      and ((h.toca and n.creado_en <= h.nueve) or (n.inicio > p_ahora and n.inicio < p_ahora + interval '24 hours' and n.inicio <= h.siguiente))
      and not exists (
        select 1 from public.avisos_entregas d join public.avisos_jobs j on j.id = d.job_id
        where d.usuario_id = p_usuario and (public.avisos_va(d, j, p_ahora) or (d.estado = 'fallida' and j.contenido_en >= h.empieza))
          and case j.tipo when 'resumen' then j.contenido->'eventos' @> jsonb_build_array(jsonb_build_object('id', n.evento_id))
            when 'fin_de_semana' then j.contenido->'planes' @> jsonb_build_array(jsonb_build_object('evento_id', n.evento_id))
            when 'nuevo_evento' then j.evento_id = n.evento_id else false end)
  )
  select case when count(*) > 0 then jsonb_build_object(
    'eventos', jsonb_agg(jsonb_build_object('id', e.evento_id, 'titulo', e.evento->>'titulo', 'inicio', e.evento->>'inicio') order by e.orden),
    'primero', jsonb_agg(jsonb_build_object('evento', e.evento, 'motivo', e.motivo) order by e.orden)->0) end
  from entran e
$$;

-- Crea los avisos que tocan ahora: uno por persona y día, con lo nuevo de lo que sigue. Mira hasta 100 personas por llamada, después de `p_despues`, y dice
-- cuántos creó y por quién seguir (nulo: ya no hay más). Vive hasta las 9 pm de ese día; con un solo evento, también hasta que empiece. Llamarla dos veces,
-- o desde dos servidores a la vez, crea uno solo. La llama solo el servidor que conoce el tipo `resumen`.
create function public.avisos_resumen_crear(p_despues uuid default null, p_ahora timestamptz default clock_timestamp()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a record; v jsonb; v_job uuid; v_clave text; v_empieza timestamptz; v_ultimo uuid; v_mirados integer := 0; n integer := 0;
begin
  for a in select * from public.avisos_resumen_personas(p_ahora) r where p_despues is null or r.usuario_id > p_despues order by r.usuario_id limit 100
  loop
    v_mirados := v_mirados + 1;
    v_ultimo := a.usuario_id;
    v := public.avisos_resumen_contenido(a.usuario_id, a.vistas_en, a.zona, a.con_finde, p_ahora);
    if v is null then continue; end if;
    v_clave := 'resumen:' || a.dia;
    -- El de hoy que no llegó a salir (falló) deja su sitio: los topes ya dijeron que el día está libre.
    update public.avisos_jobs j set estado = 'obsoleto' where j.usuario_id = a.usuario_id and j.tipo = 'resumen' and j.clave = v_clave and j.estado <> 'obsoleto'
      and not exists (select 1 from public.avisos_entregas d where d.job_id = j.id and public.avisos_va(d, j, p_ahora));
    v_empieza := (v->'eventos'->0->>'inicio')::timestamptz;
    v_job := null;
    insert into public.avisos_jobs (usuario_id, clave, tipo, revision, vence, estado, expandido, contenido, contenido_en)
      values (a.usuario_id, v_clave, 'resumen', clock_timestamp(), least((a.dia + time '21:00') at time zone a.zona,
        case when jsonb_array_length(v->'eventos') = 1 and v_empieza > p_ahora then v_empieza end), 'activo', true, v, p_ahora)
      on conflict (usuario_id, clave) where tipo='resumen' and estado<>'obsoleto' do nothing
      returning id into v_job;
    if v_job is null then continue; end if;
    perform public.avisos_a_sus_aparatos(v_job, a.usuario_id, p_ahora);
    n := n + 1;
  end loop;
  return jsonb_build_object('creados', n, 'sigue', case when v_mirados = 100 then v_ultimo end);
end $$;

-- ¿Sigue siendo verdad lo que dice el aviso? Todo lo que cuenta sigue siendo nuevo para esa persona, con el mismo título y la misma fecha, y el que nombra
-- no cambió en nada (el lugar, la hora de cierre).
create function public.avisos_resumen_vigente(p_usuario uuid, p_contenido jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  with ahora as materialized (
    select n.evento_id, n.evento from public.perfiles p cross join lateral public.lo_nuevo_de(p.id, p.novedades_vistas_en, clock_timestamp()) n
    where p.id = p_usuario and n.nueva
  )
  select count(*) > 0 and count(a.evento_id) = count(*)
    and exists (select 1 from ahora p where p.evento = p_contenido->'primero'->'evento')
  from jsonb_array_elements(p_contenido->'eventos') x
  left join ahora a on a.evento_id = (x->>'id')::uuid and a.evento->>'titulo' = x->>'titulo' and a.evento->>'inicio' = x->>'inicio'
$$;

-- ---------- 5. Las de siempre, con lo nuevo ----------
create or replace function public.avisos_quiere(p_usuario uuid, p_tipo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_tipo in ('recordatorio', 'cambio') then coalesce(q.mis_planes, o.mis_planes)
    when p_tipo in ('nuevo_evento', 'resumen') then coalesce(q.lo_que_sigo, o.lo_que_sigo)
    when p_tipo = 'fin_de_semana' then coalesce(q.mi_fin_de_semana, o.mi_fin_de_semana)
    else true end
  from public.avisos_omision() o left join public.avisos_preferencias q on q.usuario_id = p_usuario
$$;

-- Al guardar un evento. OL-549: publicar ya no avisa al momento (lo junta el resumen de cada quien, lo publique una persona o una agenda), así que aquí
-- solo quedan los cambios. Con eso sobran la cuota de tres altas por autor y el rehacer un alta corregida.
create or replace function public.avisos_encolar(p_evento uuid, p_nuevo boolean, p_cuando boolean, p_donde boolean) returns void
language plpgsql security definer set search_path='' as $$
declare
  e public.eventos;
  k text := 'tx:' || txid_current()::text;
  optin boolean := coalesce(current_setting('app.avisos_outbox',true),'')='on';
  con_aviso boolean := optin and auth.uid() is not null;
  cfg public.avisos_config;
  antes record;
begin
  select * into cfg from public.avisos_config where id;
  if optin and (not cfg.capturar or cfg.corte is null or cfg.corte>clock_timestamp()) then
    raise exception 'outbox no habilitado' using errcode='55000';
  end if;
  if p_nuevo then return; end if;
  select * into e from public.eventos where id=p_evento;
  -- Lo que se guarda en la misma transacción del alta (la dirección reservada, las sesiones) es parte del alta, no un cambio.
  if not found or e.creado_en=now() then return; end if;
  -- Un cambio que todavía espera (de noche, a las 9) cuando llega otro: el nuevo dice los dos, o del primero no se enteraría nadie.
  select coalesce(bool_or(j.cuando),false) as cuando,coalesce(bool_or(j.donde),false) as donde,min(j.inicio_antes) as inicio into antes
    from public.avisos_jobs j where j.evento_id=e.id and j.clave<>k and j.tipo='cambio' and j.estado in ('pendiente','activo') and j.vence>clock_timestamp()
      and (not j.expandido or exists(select 1 from public.avisos_entregas d where d.job_id=j.id and d.estado in ('pendiente','tomada') and d.primer_intento is null));
  -- Una corrección interna (sin sesión o sin la marca) también invalida los avisos viejos y nunca crea envíos. OL-549: menos el de un cambio que espera, que
  -- al salir dice lo de ese momento (`avisos_autorizar`).
  update public.avisos_jobs set estado='obsoleto'
    where evento_id=e.id and clave<>k and estado in ('pendiente','activo') and (con_aviso or tipo<>'cambio');
  if not con_aviso then return; end if;
  insert into public.avisos_jobs(evento_id,clave,tipo,actor,cuando,donde,inicio_antes,revision,vence)
    values(e.id,k,'cambio',auth.uid(),p_cuando or antes.cuando,p_donde or antes.donde,antes.inicio,e.actualizado_en,least(clock_timestamp()+interval '23 hours',e.inicio))
    on conflict(evento_id,clave) do update set
      cuando=public.avisos_jobs.cuando or excluded.cuando,
      donde=public.avisos_jobs.donde or excluded.donde,
      revision=excluded.revision;
end $$;

create or replace function public.avisos_evento_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
declare c boolean; d boolean;
begin
  if tg_op='INSERT' then
    -- No crea ningún aviso; solo falla cerrado si la captura está apagada.
    perform public.avisos_encolar(new.id,true,false,false);
    insert into public.avisos_origen(evento_id,autor,nativo) values(new.id,auth.uid(),auth.uid() is not null);
  else
    c := row(old.inicio,old.fin,old.zona) is distinct from row(new.inicio,new.fin,new.zona);
    d := row(old.lugar_id,old.sitio_texto,old.sitio_lat,old.sitio_lng,old.sitio_reservado,to_jsonb(old)->>'sitio_direccion')
      is distinct from row(new.lugar_id,new.sitio_texto,new.sitio_lat,new.sitio_lng,new.sitio_reservado,to_jsonb(new)->>'sitio_direccion');
    if c or d then perform public.avisos_encolar(new.id,false,c,d); end if;
    update public.avisos_jobs set revision=new.actualizado_en,
        inicio_antes=case when old.inicio is distinct from new.inicio then least(inicio_antes,old.inicio) else inicio_antes end
      where evento_id=new.id and clave='tx:'||txid_current()::text;
  end if;
  return null;
end $$;

-- OL-549: a quien publicó el evento le llega lo de sus planes como a cualquiera. El recordatorio, solo a quien ya decía «Voy» a la hora del recordatorio.
create or replace function public.avisos_destinatarios(p_job uuid) returns setof uuid
language sql stable security definer set search_path='' as $$
  select p.id from public.perfiles p
  join public.avisos_jobs j on j.id=p_job join public.eventos e on e.id=j.evento_id
  where p.id is distinct from j.actor
    and case when j.tipo='nuevo_evento' then p.id is distinct from e.creado_por and exists (
      select 1 from public.seguimientos s where s.usuario_id=p.id and
        (s.lugar_id=e.lugar_id or exists (select 1 from public.eventos_artistas a
          join public.artistas ar on ar.id=a.artista_id and ar.visible
          where a.evento_id=e.id and a.artista_id=s.artista_id))
    ) else exists (select 1 from public.asistencias a where a.usuario_id=p.id and a.evento_id=e.id and a.estado='voy'
      and (j.tipo<>'recordatorio' or coalesce(a.voy_en,a.creado_en)<=public.avisos_hora_recordatorio(j.recordatorio_inicio,e.zona))) end;
$$;

-- Los recordatorios que ya tocan: uno por evento y hora de inicio, desde su hora y hasta que empieza. Y si el evento cambia cuando esa hora ya pasó: si lo
-- movió una persona, el aviso de cambio ya dice la nueva y no se crea otro; si lo corrigió una agenda (sin sesión no hay aviso de cambio), nadie la ha dicho
-- y sale en la pasada siguiente. Lo último que se le dijo a quien va tiene que ser verdad.
create function public.avisos_recordatorios_en(p_ahora timestamptz) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
  if not exists(select 1 from public.avisos_config where id and entregar and recordatorios_desde<=p_ahora) then return 0; end if;
  insert into public.avisos_jobs(evento_id,clave,tipo,revision,vence,recordatorio_inicio)
    select e.id,'dia:'||e.inicio::text||':'||e.actualizado_en::text,'recordatorio',e.actualizado_en,e.inicio,e.inicio
    from public.eventos e cross join lateral (select public.avisos_hora_recordatorio(e.inicio,e.zona) as toca) h
    where e.visible and e.inicio>p_ahora and e.inicio<=p_ahora+interval '24 hours' and h.toca<=p_ahora
      -- Voy vigente autoriza recordatorios futuros incluso de eventos previos/importados.
      and exists(select 1 from public.asistencias a where a.evento_id=e.id and a.estado='voy' and coalesce(a.voy_en,a.creado_en)<=h.toca)
      and not exists(select 1 from public.avisos_jobs j where j.evento_id=e.id and j.estado<>'obsoleto'
        and j.tipo='recordatorio' and j.recordatorio_inicio=e.inicio)
      -- Lo último que se dijo de la fecha desde entonces: ¿es un aviso de cambio y dice esta? (Sin contenido, aún no se abre: dirá la de ese momento.)
      and (select j.tipo='cambio' and (j.contenido is null or (j.contenido->>'inicio')::timestamptz=e.inicio) from public.avisos_jobs j
        where j.evento_id=e.id and j.creado_en>h.toca and (j.cuando or j.tipo='recordatorio') and (j.contenido is not null or j.estado='pendiente')
        order by j.creado_en desc limit 1) is not true
      and public.avisos_evento_publico(e.id) is not null
    on conflict(evento_id,clave) do nothing;
  get diagnostics n=row_count;
  return n;
end $$;
create or replace function public.avisos_recordatorios() returns integer
language sql security definer set search_path='' as $$ select public.avisos_recordatorios_en(clock_timestamp()) $$;

create function public.avisos_expandir_en(p_ahora timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
declare j public.avisos_jobs; ids uuid[]; u uuid; p public.perfiles; snap jsonb; entregable boolean; v_motivo text; v_sale timestamptz;
begin
  update public.avisos_jobs set estado='caducado' where vence<=p_ahora and estado in ('pendiente','activo');
  select * into j from public.avisos_jobs where not expandido and (estado in ('pendiente','activo') or tipo='cambio')
    order by creado_en,id for update skip locked limit 1;
  if not found then return false; end if;
  snap := public.avisos_evento_publico(j.evento_id);
  entregable := snap is not null and j.estado in ('pendiente','activo') and j.vence>p_ahora;
  if snap is null and j.estado in ('pendiente','activo') then
    update public.avisos_jobs set estado='obsoleto' where id=j.id;
  end if;
  if not entregable and j.tipo<>'cambio' then
    update public.avisos_jobs set expandido=true where id=j.id; return true;
  end if;
  if entregable and j.contenido is null then
    -- OL-549: ya no caduca a la medianoche (un cambio de las 11 pm moriría antes de las 9): «Hoy» y «Mañana» se escriben al salir, no al crearse.
    update public.avisos_jobs set contenido=snap,contenido_en=p_ahora,estado='activo' where id=j.id returning * into j;
  end if;
  v_sale := public.avisos_salida(j,p_ahora);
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
    -- Uno por persona, evento y hora de inicio, también si le llegó a la manera vieja (24 horas antes). Se repite solo si después se le dijo otra hora:
    -- una agenda la corrigió y luego la devolvió. `avisos_enviados` es lo de antes de la cola.
    if j.tipo='recordatorio' and (exists(select 1 from public.avisos_enviados a
        where a.usuario_id=u and a.evento_id=j.evento_id and a.tipo='recordatorio')
      or (select max(d.primer_intento) filter (where otro.recordatorio_inicio=j.recordatorio_inicio)
          > coalesce(max(d.primer_intento) filter (where (otro.contenido->>'inicio')::timestamptz<>j.recordatorio_inicio),'-infinity')
        from public.avisos_entregas d join public.avisos_jobs otro on otro.id=d.job_id
        where otro.evento_id=j.evento_id and otro.id<>j.id and d.usuario_id=u and public.avisos_salio(d))) then continue; end if;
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
    -- OL-547: y solo si no apagó esa palanca en Ajustes («Mis planes», «Lo que sigo»).
    if p.avisos_push and public.avisos_quiere(u,j.tipo) then
      insert into public.avisos_entregas(job_id,usuario_id,canal,endpoint,motivo,disponible)
        select j.id,u,'push',destino.endpoint,v_motivo,v_sale from (
          -- OL-476: solo las direcciones vivas.
          select s.endpoint from public.suscripciones_push s where s.usuario_id=u and s.muerta_en is null
          union all
          select 'apns:'||a.token from public.dispositivos_apns a where a.usuario_id=u and a.muerta_en is null
        ) destino on conflict do nothing;
    end if;
  end loop;
  update public.avisos_jobs set cursor_usuario=ids[array_length(ids,1)],expandido=array_length(ids,1)<100 where id=j.id;
  return true;
end $$;
create or replace function public.avisos_expandir() returns boolean
language sql security definer set search_path='' as $$ select public.avisos_expandir_en(clock_timestamp()) $$;

-- Cuatro slots globales, no cuatro por instancia de Vercel. No se mantiene una transaccion de base abierta durante HTTP; los tokens cercan las
-- confirmaciones. OL-549: la hora se vuelve a mirar aquí, así que un reintento de las 9:10 pm o una pasada atrasada esperan a las 9. `p_ahora` es el reloj de
-- las horas; los turnos (lease) usan siempre el de verdad.
create function public.avisos_tomar_en(p_ahora timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s smallint; d public.avisos_entregas; t uuid:=gen_random_uuid();
begin
  if not exists(select 1 from public.avisos_config where id and entregar) then return null; end if;
  update public.avisos_entregas pendiente set estado='caducada',codigo='caducidad',terminado_en=clock_timestamp()
    from public.avisos_jobs j where pendiente.job_id=j.id and pendiente.estado in ('pendiente','tomada')
      and (j.vence<=p_ahora or j.estado not in ('pendiente','activo')
        or pendiente.primer_intento<clock_timestamp()-interval '23 hours' or pendiente.intentos>=8)
      and (pendiente.lease_hasta is null or pendiente.lease_hasta<=clock_timestamp());
  select numero into s from public.avisos_slots where vence<=clock_timestamp() order by numero for update skip locked limit 1;
  if not found then return null; end if;
  select d0.* into d from public.avisos_entregas d0 join public.avisos_jobs j on j.id=d0.job_id
    where d0.estado in ('pendiente','tomada') and d0.disponible<=p_ahora
      and (d0.lease_hasta is null or d0.lease_hasta<=clock_timestamp())
      and j.estado in ('pendiente','activo') and j.vence>p_ahora and d0.intentos<8
      and public.avisos_salida(j,p_ahora)<=p_ahora
    order by d0.disponible,d0.id for update of d0 skip locked limit 1;
  if not found then return null; end if;
  update public.avisos_slots set token=t,vence=clock_timestamp()+interval '90 seconds' where numero=s;
  update public.avisos_entregas set token=t,lease_hasta=clock_timestamp()+interval '90 seconds',intentos=intentos+1,estado='tomada',
      -- Cada intento escribe su texto con lo de ese momento: lo que ayer era «mañana» hoy es «hoy», y el nombre o el lugar pudieron corregirse. (Repetir el mismo
      -- solo le hacía falta al correo, que ya no sale.)
      cuerpo=null
    where id=d.id returning * into d;
  return jsonb_build_object('id',d.id,'token',t,'lease_hasta',d.lease_hasta);
end $$;
create or replace function public.avisos_tomar() returns jsonb
language sql security definer set search_path='' as $$ select public.avisos_tomar_en(clock_timestamp()) $$;

create or replace function public.avisos_autorizar(p_id uuid,p_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d public.avisos_entregas; j public.avisos_jobs; p public.perfiles; sub jsonb; snap jsonb; muerta boolean := false;
  v_descripcion text; v_direccion text; v_vence timestamptz;
begin
  if not exists(select 1 from public.avisos_config where id and entregar) then return null; end if;
  select * into d from public.avisos_entregas where id=p_id and token=p_token
    and estado='tomada' and lease_hasta>clock_timestamp()+interval '15 seconds' for update;
  if not found then return null; end if;
  select * into j from public.avisos_jobs where id=d.job_id;
  select * into p from public.perfiles where id=d.usuario_id;
  -- OL-547, OL-549: «Tu fin de semana» y el resumen no son de un evento: son de una persona. Sin `avisos_destinatarios` (ya es suyo).
  if j.usuario_id is not null then return public.avisos_finde_autorizar(d,j,p); end if;
  snap := public.avisos_evento_publico(j.evento_id);
  -- OL-549: lo que espera a las 9 puede cambiar mientras tanto (le corrigen el título). Antes se descartaba, y salía a los cinco minutos: casi nunca pasaba.
  -- Ahora se escribe con lo de este momento; si el texto ya estaba escrito, vuelve a la fila para escribirse otra vez.
  if j.estado='activo' and snap is not null and snap is distinct from j.contenido then
    if d.cuerpo is not null then
      update public.avisos_entregas set estado='pendiente',token=null,lease_hasta=null where id=d.id;
      update public.avisos_slots set token=null,vence='-infinity' where token=p_token;
      return null;
    end if;
    update public.avisos_jobs set contenido=snap where id=j.id returning * into j;
  end if;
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
  -- OL-549: `creado_en` es la hora en que sale, y con ella se escriben «hoy» y «mañana» (lo que empieza en menos de 24 horas). Un aviso con esas palabras no
  -- se le entrega a un teléfono apagado después de la medianoche del evento: ya no serían verdad.
  v_vence := j.vence;
  if (snap->>'inicio')::timestamptz<clock_timestamp()+interval '24 hours' then
    v_vence := least(v_vence,((clock_timestamp() at time zone (snap->>'zona'))::date+1+time '00:00') at time zone (snap->>'zona'));
  end if;
  return jsonb_build_object('id',d.id,'job_id',j.id,'usuario_id',d.usuario_id,'canal',d.canal,
    'cuerpo',d.cuerpo,'evento',j.contenido,'tipo',j.tipo,'cambio',case when j.cuando and j.donde then 'ambos' when j.cuando then 'cuando' else 'donde' end,
    'creado_en',clock_timestamp(),'vence',v_vence,'suscripcion',sub,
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
    or (case j.tipo when 'fin_de_semana' then not public.avisos_finde_vigente(j.contenido)
      when 'resumen' then not public.avisos_resumen_vigente(j.usuario_id,j.contenido)
      else public.avisos_evento_publico(j.evento_id) is distinct from j.contenido end) then return null; end if;
  update public.avisos_entregas set cuerpo=coalesce(cuerpo,p_cuerpo),primer_intento=coalesce(primer_intento,clock_timestamp())
    where id=p_id and token=p_token and estado='tomada' and lease_hasta>clock_timestamp()+interval '15 seconds'
    returning cuerpo into b;
  return b;
end $$;

-- «Tu fin de semana» (OL-547), copiadas de su migración. OL-549: respeta los topes de lo elegido y comparte con el resumen a qué aparatos va, la
-- autorización y la limpieza.
create or replace function public.avisos_finde_personas(p_ahora timestamptz)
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
    and public.avisos_cabe(q.id, c.zona, p_ahora)
$$;

create or replace function public.avisos_finde_crear(p_avisos jsonb, p_ahora timestamptz default clock_timestamp()) returns integer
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
        a.contenido, p_ahora)
      on conflict (usuario_id, semana) where tipo='fin_de_semana' and estado<>'obsoleto' do nothing
      returning id into v_job;
    if v_job is null then continue; end if;
    perform public.avisos_a_sus_aparatos(v_job, a.usuario_id, p_ahora);
    insert into public.avisos_fin_de_semana (usuario_id, semana, ciudad, planes) values (a.usuario_id, a.semana, a.ciudad, a.contenido->'planes')
      on conflict (usuario_id, semana) do update set ciudad = excluded.ciudad, planes = excluded.planes, creado_en = now();
    n := n + 1;
  end loop;
  return n;
end $$;

-- Borra lo que se guarda de los avisos elegidos de una persona (los tres planes y los trabajos que dicen qué se le avisó: «Tu fin de semana», el resumen y los
-- de un evento nuevo de antes de OL-549) con más de 30 días, y el registro de antes de la cola (`avisos_enviados`, septiembre, que ya nadie escribe). Dice
-- cuántas filas quitó. La llama una vez al día el servidor (`/api/purgar-sitios-privados`), haya o no a quién avisar. ESTE ES EL ÚNICO SITIO DEL PLAZO:
-- mientras un plan sigue guardado, no se repite (lo nuevo solo mira 14 días atrás).
create or replace function public.avisos_finde_limpiar() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_antes timestamptz := clock_timestamp() - interval '30 days'; v_planes integer; v_jobs integer; v_registro integer;
begin
  delete from public.avisos_fin_de_semana where creado_en < v_antes;
  get diagnostics v_planes = row_count;
  delete from public.avisos_jobs where tipo in ('fin_de_semana', 'resumen', 'nuevo_evento') and creado_en < v_antes;
  get diagnostics v_jobs = row_count;
  delete from public.avisos_enviados where enviado_en < v_antes;
  get diagnostics v_registro = row_count;
  return v_planes + v_jobs + v_registro;
end $$;

-- La parte de `avisos_autorizar` para los avisos de una persona (la llama solo ella, con la entrega ya tomada y bloqueada). Si lo que dice dejó de valer y a
-- la persona no le ha salido nada, el trabajo queda obsoleto: la siguiente pasada lo rehace si todavía es hora.
create or replace function public.avisos_finde_autorizar(d public.avisos_entregas, j public.avisos_jobs, p public.perfiles) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare sub jsonb; v_codigo text;
  v_vigente boolean := case j.tipo when 'resumen' then public.avisos_resumen_vigente(j.usuario_id, j.contenido) else public.avisos_finde_vigente(j.contenido) end;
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
    'tipo', j.tipo, 'cambio', null, 'creado_en', clock_timestamp(), 'vence', j.vence, 'suscripcion', sub,
    'finde', case when j.tipo = 'fin_de_semana' then j.contenido end, 'resumen', case when j.tipo = 'resumen' then j.contenido end);
end $$;

-- ---------- 6. La medida ----------
-- Con qué nombre se cuenta un trabajo, el mismo que lleva su dirección (`?tipo=`): un resumen de un solo evento es el aviso de ese evento.
create function public.avisos_tipo_medido(j public.avisos_jobs) returns text
language sql immutable set search_path = '' as $$
  select case when j.tipo = 'nuevo_evento' or (j.tipo = 'resumen' and jsonb_array_length(j.contenido->'eventos') = 1) then 'nuevo' else j.tipo end
$$;

create or replace function public.avisos_contar_abierto(p_tipo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_mandados integer;
begin
  if p_tipo is null or p_tipo not in ('nuevo', 'cambio', 'recordatorio', 'cancelado', 'fin_de_semana', 'resumen') then return; end if;
  if not public.contador_tomar('aviso_abierto', p_tipo, 30) then
    select count(*)::int into v_mandados
    from public.avisos_entregas e join public.avisos_jobs j on j.id = e.job_id
    where e.canal = 'push' and e.estado = 'enviada' and e.terminado_en >= now() - interval '2 days'
      and public.avisos_tipo_medido(j) = p_tipo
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
    tipos(tipo) as (values ('nuevo'), ('cambio'), ('recordatorio'), ('cancelado'), ('fin_de_semana'), ('resumen')),
    -- Cada aviso que llegó a un teléfono o a un navegador (una persona con app y web cuenta dos), sin la administración de entonces.
    salieron as (
      select public.avisos_tipo_medido(j) as tipo, e.terminado_en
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
-- Lo nuevo, solo para el servidor; lo de siempre conserva los suyos. `lo_nuevo_de` también la llama Novedades con la sesión de la persona: lee con sus
-- permisos (las reglas por fila mandan) y solo dice lo suyo.
revoke all on function public.avisos_hora_permitida(text, timestamptz), public.avisos_hora_recordatorio(timestamptz, text), public.asistencias_voy_en(),
  public.avisos_salio(public.avisos_entregas), public.avisos_va(public.avisos_entregas, public.avisos_jobs, timestamptz),
  public.avisos_salida(public.avisos_jobs, timestamptz), public.avisos_topes(), public.avisos_cabe(uuid, text, timestamptz),
  public.avisos_a_sus_aparatos(uuid, uuid, timestamptz), public.lo_nuevo_de(uuid, timestamptz, timestamptz),
  public.avisos_siguiente_resumen(text, boolean, timestamptz), public.avisos_resumen_personas(timestamptz),
  public.avisos_resumen_contenido(uuid, timestamptz, text, boolean, timestamptz), public.avisos_resumen_crear(uuid, timestamptz),
  public.avisos_resumen_vigente(uuid, jsonb), public.avisos_recordatorios_en(timestamptz), public.avisos_expandir_en(timestamptz),
  public.avisos_tomar_en(timestamptz), public.avisos_tipo_medido(public.avisos_jobs)
from public, anon, authenticated, service_role;
grant execute on function public.avisos_resumen_crear(uuid, timestamptz), public.avisos_hora_recordatorio(timestamptz, text) to service_role;
grant execute on function public.lo_nuevo_de(uuid, timestamptz, timestamptz) to authenticated, service_role;

commit;
