-- somosnosotros · OL-524 · migración 20261207100000 · «Publicar en Instagram» desde la pantalla «Tu año» de un lugar (bitácora 558)
-- Founder (2026-12-07): «me gustaría que me pusieras la opción de publicar directamente, así como lo puedo hacer desde cualquier evento, también
-- publicar directamente desde la ficha de tu año, desde ahí publicar la imagen en redes sociales con las mismas características del publicador
-- normal, que es decir, la puedo publicar como publicación y como historia en las redes sociales de Somos Nosotros».
--
-- Es la misma cola y el mismo trabajador de «Publicar en Instagram» de la ficha (OL-515): lo único nuevo es que el trabajo dice qué pieza de la
-- ficha sale (`pedido.pieza = 'tu-anio'`: la felicitación con las cifras de su año, en vez de su tarjeta).
--
-- SE APLICA ANTES DE DESPLEGAR EL CÓDIGO (solo añade; el código de hoy no lee ni escribe `pieza` y sigue igual con ella o sin ella).
--
-- LO QUE AÑADE (idempotente):
--   · `instagram_publicaciones.pieza` (texto, null en todo lo de antes): qué pieza de la ficha salió. Hoy solo `'tu-anio'`, y solo en un lugar.
--     Hace falta para dos cosas: que la felicitación no cuente como «ya salió» de su tarjeta (ni le quite su turno de «Lugar de la semana»), y
--     que «Tu año» sepa si este año ya se publicó.
--   · `redes_encolar_tu_anio(tipo, ficha, pedido, repetir)`: como `redes_encolar_ficha` (solo la administración; la ficha existe, se ve y no está
--     «fuera de Instagram»; candado por ficha; `{ "duplicado" }` si ya va una publicación de esa ficha en camino), con lo suyo: hoy solo un lugar,
--     que tenga al menos un evento ya pasado este año (en su zona), y `{ "repetido": <cuándo> }` si su «Tu año» de este año ya salió y no se pidió
--     repetir. El pedido queda limpio: `tipo`, `pieza`, `facebook`, `texto` y `quitadas`. Una función aparte (y no un parámetro más de
--     `redes_encolar_ficha`) para que, si esta migración no está, la app diga «no se pudo guardar» en vez de publicar la tarjeta por error.
--
-- LO QUE SE REEMPLAZA (misma firma; `create or replace` conserva sus permisos; ninguna fila cambia, nada se borra): solo se añade
-- `and ip.pieza is null` donde se pregunta cuándo salió la ficha:
--   · `redes_encolar_ficha` (de 20261112100000): su «ya salió en Instagram» ya no cuenta la felicitación de «Tu año».
--   · `instagram_candidatos` (de 20261029320000): la última vez de una ficha (con la que se la deja fuera seis meses y se ordena) tampoco.
-- No se tocan: `instagram_falta_material` (un lugar nunca entra ahí desde OL-505) ni `instagram_resultado` (las visitas de un día de la semana
-- se cuentan desde su primera publicación de esos días: si la felicitación saliera hasta dos días antes, contaría desde ella; por confirmar si
-- importa cuando la campaña se programe).
begin;

-- ---------- 1. Qué pieza de la ficha salió ----------
alter table public.instagram_publicaciones add column if not exists pieza text;
alter table public.instagram_publicaciones drop constraint if exists instagram_publicaciones_pieza;
alter table public.instagram_publicaciones
  add constraint instagram_publicaciones_pieza check (pieza is null or (pieza = 'tu-anio' and lugar_id is not null));
comment on column public.instagram_publicaciones.pieza is 'OL-524: qué pieza de la ficha salió; null, su tarjeta o el evento (todo lo de antes); tu-anio, la felicitación de «Tu año» de un lugar.';

-- ---------- 2. Guardar en la cola la felicitación de «Tu año» ----------
create or replace function public.redes_encolar_tu_anio(p_tipo text, p_ficha uuid, p_pedido jsonb, p_repetir boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ok boolean;
  v_zona text;
  v_trabajo uuid;
  v_salio timestamptz;
  v_texto text;
  v_quitadas jsonb;
  v_pedido jsonb;
  v_id uuid;
begin
  if not public.es_admin() then
    raise exception 'Solo la administración publica en redes.' using errcode = '42501';
  end if;
  -- Hoy, solo un lugar (el «Tu año» de un artista dice otras cosas y todavía no tiene su felicitación).
  if p_tipo is distinct from 'lugar' or p_ficha is null or (p_pedido is not null and jsonb_typeof(p_pedido) <> 'object') then
    raise exception 'Pedido inválido.' using errcode = '22023';
  end if;
  if p_pedido ? 'casilla' or p_pedido ? 'eventos' then
    raise exception 'Pedido inválido: una publicación desde «Tu año» no es de un día de la semana.' using errcode = '22023';
  end if;

  select l.visible and not l.privado, l.zona into v_ok, v_zona from public.lugares l where l.id = p_ficha;
  if v_ok is null then
    raise exception 'No existe esa ficha.' using errcode = '23503';
  end if;
  if not v_ok then
    raise exception 'Esa ficha está oculta: no se publica.' using errcode = '22023';
  end if;
  if exists (select 1 from public.instagram_fuera f where f.lugar_id = p_ficha) then
    raise exception 'Esa ficha está fuera de Instagram.' using errcode = '22023';
  end if;
  -- Lo mismo que decide si la ficha enseña «Tu año»: algo ya pasado este año, visible, sin borrador y que no se canceló.
  if not exists (
    select 1 from public.eventos e
    where e.lugar_id = p_ficha and e.visible and not e.borrador and not e.cancelado and e.termina < now()
      and e.inicio >= (date_trunc('year', now() at time zone v_zona) at time zone v_zona)
  ) then
    raise exception 'Esa ficha no tiene eventos pasados este año: no hay «Tu año» que publicar.' using errcode = '22023';
  end if;

  -- El mismo candado que `redes_encolar_ficha`: la tarjeta y la felicitación de una ficha se ponen en la misma fila.
  perform pg_advisory_xact_lock(hashtextextended('redes_encolar_ficha:' || p_ficha::text, 515));

  -- Ya va algo de esta ficha en camino: en cola sin esperar a un día por venir de la semana, o publicándose.
  select t.id into v_trabajo from public.redes_trabajos t
  where t.lugar_id = p_ficha
    and (t.estado = 'publicando' or (t.estado = 'en_cola' and (t.pedido ->> 'casilla' is null or t.siguiente_en <= now() + interval '1 minute')))
  order by t.creado_en desc
  limit 1;
  if v_trabajo is not null then
    return jsonb_build_object('duplicado', v_trabajo);
  end if;

  -- Su «Tu año» de este año ya salió (la publicación o su historia).
  if not coalesce(p_repetir, false) then
    select max(ip.creado_en) into v_salio from public.instagram_publicaciones ip
    where ip.estado = 'publicada' and ip.pieza = 'tu-anio' and ip.lugar_id = p_ficha
      and ip.creado_en >= (date_trunc('year', now() at time zone v_zona) at time zone v_zona);
    if v_salio is not null then
      return jsonb_build_object('repetido', v_salio);
    end if;
  end if;

  -- El pedido limpio: solo lo que decide la hoja.
  v_texto := case when jsonb_typeof(p_pedido -> 'texto') = 'string' then nullif(left(btrim(p_pedido ->> 'texto'), 5000), '') end;
  select coalesce(jsonb_agg(q.v), '[]'::jsonb) into v_quitadas
  from (
    select x.v from jsonb_array_elements(case when jsonb_typeof(p_pedido -> 'quitadas') = 'array' then p_pedido -> 'quitadas' else '[]'::jsonb end) with ordinality as x(v, n)
    where jsonb_typeof(x.v) = 'string' order by x.n limit 60
  ) q;
  v_pedido := jsonb_build_object(
    'tipo', 'lugar',
    'pieza', 'tu-anio',
    'facebook', case when jsonb_typeof(p_pedido -> 'facebook') = 'boolean' then (p_pedido -> 'facebook')::boolean else true end,
    'texto', v_texto,
    'quitadas', v_quitadas
  );

  insert into public.redes_trabajos (lugar_id, red, formato, pedido) values (p_ficha, 'instagram', '4x5', v_pedido) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;
revoke all on function public.redes_encolar_tu_anio(text, uuid, jsonb, boolean) from public, anon;
grant execute on function public.redes_encolar_tu_anio(text, uuid, jsonb, boolean) to authenticated, service_role;
comment on function public.redes_encolar_tu_anio(text, uuid, jsonb, boolean) is 'OL-524: «Publicar en Instagram» desde «Tu año» de un lugar (la felicitación con las cifras de su año). Solo administración; sin duplicados (candado por ficha) y sin repetir el «Tu año» de este año salvo p_repetir.';

-- ---------- 3. «Publicar en Instagram» de la ficha: la felicitación no es su tarjeta ----------
create or replace function public.redes_encolar_ficha(p_tipo text, p_ficha uuid, p_pedido jsonb, p_repetir boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ok boolean;
  v_trabajo uuid;
  v_salio timestamptz;
  v_texto text;
  v_quitadas jsonb;
  v_pedido jsonb;
  v_id uuid;
begin
  if not public.es_admin() then
    raise exception 'Solo la administración publica en redes.' using errcode = '42501';
  end if;
  if p_tipo is null or p_tipo not in ('artista', 'lugar') or p_ficha is null or (p_pedido is not null and jsonb_typeof(p_pedido) <> 'object') then
    raise exception 'Pedido inválido.' using errcode = '22023';
  end if;
  if p_pedido ? 'casilla' or p_pedido ? 'eventos' then
    raise exception 'Pedido inválido: una publicación desde la ficha no es de un día de la semana.' using errcode = '22023';
  end if;

  -- La ficha: que exista, que se vea y que tenga lo que la tarjeta necesita.
  if p_tipo = 'artista' then
    select a.visible into v_ok from public.artistas a where a.id = p_ficha;
  else
    select l.visible and not l.privado into v_ok from public.lugares l where l.id = p_ficha;
  end if;
  if v_ok is null then
    raise exception 'No existe esa ficha.' using errcode = '23503';
  end if;
  if not v_ok then
    raise exception 'Esa ficha está oculta: no se publica.' using errcode = '22023';
  end if;
  if exists (select 1 from public.instagram_fuera f where (p_tipo = 'artista' and f.artista_id = p_ficha) or (p_tipo = 'lugar' and f.lugar_id = p_ficha)) then
    raise exception 'Esa ficha está fuera de Instagram.' using errcode = '22023';
  end if;
  if p_tipo = 'artista' and not exists (select 1 from public.artistas a where a.id = p_ficha and public.instagram_material_propio(a.foto)) then
    raise exception 'A esa ficha le falta material: su foto.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('redes_encolar_ficha:' || p_ficha::text, 515));

  -- Ya va en camino: en cola sin esperar a un día por venir de la semana, o publicándose.
  select t.id into v_trabajo from public.redes_trabajos t
  where ((p_tipo = 'artista' and t.artista_id = p_ficha) or (p_tipo = 'lugar' and t.lugar_id = p_ficha))
    and (t.estado = 'publicando' or (t.estado = 'en_cola' and (t.pedido ->> 'casilla' is null or t.siguiente_en <= now() + interval '1 minute')))
  order by t.creado_en desc
  limit 1;
  if v_trabajo is not null then
    return jsonb_build_object('duplicado', v_trabajo);
  end if;

  if not coalesce(p_repetir, false) then
    -- OL-524: la felicitación de «Tu año» (`pieza`) es otra pieza: que haya salido no es que haya salido su tarjeta.
    select max(ip.creado_en) into v_salio from public.instagram_publicaciones ip
    where ip.estado = 'publicada' and ip.pieza is null and ((p_tipo = 'artista' and ip.artista_id = p_ficha) or (p_tipo = 'lugar' and ip.lugar_id = p_ficha));
    if v_salio is not null then
      return jsonb_build_object('repetido', v_salio);
    end if;
  end if;

  -- El pedido limpio: solo lo que decide la hoja.
  v_texto := case when jsonb_typeof(p_pedido -> 'texto') = 'string' then nullif(left(btrim(p_pedido ->> 'texto'), 5000), '') end;
  select coalesce(jsonb_agg(q.v), '[]'::jsonb) into v_quitadas
  from (
    select x.v from jsonb_array_elements(case when jsonb_typeof(p_pedido -> 'quitadas') = 'array' then p_pedido -> 'quitadas' else '[]'::jsonb end) with ordinality as x(v, n)
    where jsonb_typeof(x.v) = 'string' order by x.n limit 60
  ) q;
  v_pedido := jsonb_build_object(
    'tipo', p_tipo,
    'facebook', case when jsonb_typeof(p_pedido -> 'facebook') = 'boolean' then (p_pedido -> 'facebook')::boolean else true end,
    'texto', v_texto,
    'quitadas', v_quitadas
  );

  insert into public.redes_trabajos (artista_id, lugar_id, red, formato, pedido)
  values (case when p_tipo = 'artista' then p_ficha end, case when p_tipo = 'lugar' then p_ficha end, 'instagram', '4x5', v_pedido)
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

-- ---------- 4. Quién puede salir en la semana: la felicitación no gasta su turno ----------
create or replace function public.instagram_candidatos(p_ciudad text, p_tipo text, p_desde date)
returns table (
  id uuid, slug text, nombre text, ciudad text, ciudad_slug text, clase text, detalle text, foto text, portada text, descripcion text, redes jsonb,
  direccion text, proxima_id uuid, proxima_titulo text, proxima_inicio timestamptz, proxima_zona text, proxima_lugar text, proxima_lugar_redes jsonb,
  eventos_semana integer, ultima_vez timestamptz, ocupado_en date
)
language sql stable security definer set search_path = '' as $$
  with fichas as (
    select a.id, a.slug, a.nombre, a.ciudad, a.disciplina as clase, a.detalle, a.foto, a.portada, a.descripcion, a.redes, null::text as direccion
    from public.artistas a
    where p_tipo = 'artista' and a.visible and public.instagram_material_propio(a.foto)
      and char_length(coalesce(a.descripcion, '')) >= 120 and a.redes::text ~* 'instagram\.com/[A-Za-z0-9._]'
      and not exists (select 1 from public.instagram_fuera f where f.artista_id = a.id)
    union all
    select l.id, l.slug, l.nombre, l.ciudad, l.tipo, l.detalle, null::text, l.portada, l.descripcion, l.redes, l.direccion
    from public.lugares l
    where p_tipo = 'lugar' and l.visible and not l.privado and char_length(coalesce(l.descripcion, '')) >= 120
      and not exists (select 1 from public.instagram_fuera f where f.lugar_id = l.id)
  ),
  con as (
    select f.*, public.ciudad_slug(f.ciudad) as ciudad_slug,
      -- OL-524: sin la felicitación de «Tu año» (`pieza`): no es su turno de «Lugar de la semana».
      (select max(ip.creado_en) from public.instagram_publicaciones ip
        where ip.estado = 'publicada' and ip.pieza is null and (ip.artista_id = f.id or ip.lugar_id = f.id)) as ultima_vez,
      (select min(s.fecha) from public.instagram_semana s
        where (s.artista_id = f.id or s.lugar_id = f.id) and s.estado <> 'quitado' and s.dijo_no_en is null and s.fecha >= p_desde - 182) as ocupado_en,
      prox.id as proxima_id, prox.titulo as proxima_titulo, prox.inicio as proxima_inicio, prox.zona as proxima_zona, prox.lugar as proxima_lugar,
      prox.lugar_redes as proxima_lugar_redes,
      (select count(*)::int from public.eventos e
        where p_tipo = 'lugar' and e.lugar_id = f.id and e.visible and not e.borrador and not e.cancelado and not e.retirado_por_admin
          and e.inicio >= (p_desde::timestamp at time zone e.zona) and e.inicio < ((p_desde + 7)::timestamp at time zone e.zona)) as eventos_semana
    from fichas f
    left join lateral (
      select e.id, e.titulo, e.inicio, e.zona, coalesce(l.nombre, e.sitio_texto) as lugar, coalesce(l.redes, '[]'::jsonb) as lugar_redes
      from public.eventos e
      left join public.lugares l on l.id = e.lugar_id
      where e.visible and not e.borrador and not e.cancelado and not e.retirado_por_admin
        and (case when p_tipo = 'artista' then exists (select 1 from public.eventos_artistas ea where ea.evento_id = e.id and ea.artista_id = f.id) else e.lugar_id = f.id end)
        and e.inicio >= (p_desde::timestamp at time zone e.zona) and e.inicio < ((p_desde + 30)::timestamp at time zone e.zona)
      order by e.inicio
      limit 1
    ) prox on true
  )
  select c.id, c.slug, c.nombre, c.ciudad, c.ciudad_slug, c.clase, c.detalle, c.foto, c.portada, c.descripcion, c.redes, c.direccion,
    c.proxima_id, c.proxima_titulo, c.proxima_inicio, c.proxima_zona, c.proxima_lugar, c.proxima_lugar_redes,
    c.eventos_semana, c.ultima_vez, c.ocupado_en
  from con c
  where public.es_admin() and p_tipo in ('artista', 'lugar') and p_desde is not null
    and (c.ultima_vez is null or c.ultima_vez < now() - interval '6 months')
  order by (c.proxima_id is not null) desc, (c.ciudad_slug = p_ciudad) desc, c.ultima_vez nulls first, md5(c.id::text || p_desde::text)
  limit 200;
$$;
comment on function public.instagram_candidatos(text, text, date) is 'OL-479 + OL-488 + OL-505: las fichas que pueden ocupar un día de la semana de Instagram: artistas con foto propia (del Storage de la app), descripción e Instagram; lugares con descripción (sin portada salen con el símbolo SN). Solo administración. OL-524: la felicitación de «Tu año» no cuenta como su última vez.';

commit;
