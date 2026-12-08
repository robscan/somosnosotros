-- somosnosotros · OL-527 · migración 20261208100000 · programar la campaña «Tu año» de diciembre (tramo 2 de OL-524, bitácora 561)
-- Founder (2026-12-07): «vamos a agendar que durante diciembre se vayan publicando todos los años de los lugares que tengan de 3 o más eventos
-- […] Se van a publicar como publicaciones dentro del feed y además como historias». Firmó («firmo», 2026-12-07) la recomendación de la bitácora
-- 558: solo San Luis Potosí, «3 o más» eventos pasados de 2026 y dos lugares por día a las 12:00 pm y a las 4:00 pm del 11 al 31 de diciembre.
--
-- No hay publicador nuevo: cada lugar de la campaña es un trabajo de la cola de redes (OL-465) con la pieza de OL-524 (`pedido.pieza = 'tu-anio'`)
-- y su hora en `siguiente_en`: el latido (`redes-latido`, cada minuto) no lo toma antes. Al tomarlo, el trabajador vuelve a comprobar que el
-- lugar sigue entrando (src/lib/redes/trabajar.ts) y deja la fila de la campaña publicada o «no salió» con su motivo.
--
-- SE APLICA ANTES DE DESPLEGAR EL CÓDIGO. Solo añade; las dos funciones que se vuelven a crear conservan su firma y sus permisos.
--
-- LO QUE AÑADE (idempotente):
--   · `instagram_campana`: un lugar de una campaña (`campana`, p. ej. `tu-anio-2026`), su ciudad y su mínimo de eventos, cuándo sale
--     (`programado_para`), cómo va (programado, quitado, publicado, fallido con su `motivo`) y su trabajo en la cola. Un lugar una sola vez por
--     campaña; dos lugares de la misma campaña nunca a la misma hora. Solo la administración la lee; se escribe por sus funciones.
--   · `instagram_campana_programar(campana, ciudad, minimo, filas)`: siembra el calendario (solo la llave de servicio: el guion
--     `scripts/redes/campana-tu-anio.mjs`, con el «sí» del founder). Todo o nada; nada en el pasado; un lugar que ya está en la campaña no se toca.
--   · `instagram_campana_quitar(id)` y `instagram_campana_mover(id, cuando)`: «Quitar» y «Mover» de Administración › Instagram. Solo la
--     administración; lo que ya salió o se está publicando no se toca.
--   · `instagram_campana_encolar(id)` e `instagram_campana_cerrada(id)`: internas.
--
-- LO QUE SE REEMPLAZA (misma firma; ninguna fila cambia): `redes_encolar_ficha` y `redes_encolar_tu_anio` (de 20261207100000). «Ya va en camino»
-- era «en cola sin día de la semana (`pedido.casilla`), o con su hora ya llegada»: un trabajo de la campaña programado para dentro de semanas
-- habría bloqueado «Publicar ahora» de ese lugar. Ahora lo programado para más tarde por la semana (`casilla`) o por la campaña (`campana`)
-- no está en camino. La misma regla en src/app/admin/instagram/semana.ts (`enInstagramDeFicha`).
begin;

-- ---------- 1. La campaña ----------
create table if not exists public.instagram_campana (
  id uuid primary key default gen_random_uuid(),
  campana text not null check (campana ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(campana) <= 60),
  -- La ciudad de la campaña (su slug) y el mínimo de eventos pasados del año: el trabajador los vuelve a comprobar al publicar.
  ciudad text not null check (ciudad ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(ciudad) <= 80),
  minimo smallint not null default 3 check (minimo between 1 and 1000),
  lugar_id uuid not null references public.lugares (id) on delete cascade,
  programado_para timestamptz not null,
  estado text not null default 'programado' check (estado in ('programado', 'quitado', 'publicado', 'fallido')),
  -- Por qué no salió, en una frase llana («Tiene 2 eventos este año y la campaña pide 3 o más. No se publicó.»).
  motivo text check (char_length(motivo) <= 300),
  trabajo_id uuid references public.redes_trabajos (id) on delete set null,
  actualizado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint instagram_campana_un_lugar unique (campana, lugar_id)
);
create unique index if not exists instagram_campana_una_hora_idx on public.instagram_campana (campana, programado_para) where estado <> 'quitado';
create index if not exists instagram_campana_lugar_idx on public.instagram_campana (lugar_id);
create index if not exists instagram_campana_cuando_idx on public.instagram_campana (programado_para);
create index if not exists instagram_campana_trabajo_idx on public.instagram_campana (trabajo_id) where trabajo_id is not null;
comment on table public.instagram_campana is 'OL-527: los lugares de una campaña de Instagram con fecha (la de «Tu año» de diciembre): cuándo sale cada uno, cómo va y su trabajo en la cola de redes. Solo administración; se escribe por sus funciones.';

alter table public.instagram_campana enable row level security;
revoke all on public.instagram_campana from public, anon, authenticated;
grant select on public.instagram_campana to authenticated;
grant all on public.instagram_campana to service_role;
drop policy if exists "instagram_campana: la administración lee" on public.instagram_campana;
create policy "instagram_campana: la administración lee" on public.instagram_campana for select to authenticated
  using (public.es_admin());

-- ---------- 2. Ponerla en la cola ----------
-- El trabajo de un lugar de la campaña, a su hora: la felicitación de «Tu año» (`pieza`), con su historia y Facebook, y la fila de la campaña
-- (`campana`) para cerrarla al terminar. El que estaba esperando se cambia (nunca dos); uno que ya salió o se está publicando no se toca. A
-- nombre de quien la toca o, desde el guion (llave de servicio), de la cuenta que conectó Instagram: a ella le llega el aviso.
create or replace function public.instagram_campana_encolar(p_id uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.instagram_campana;
  v_trabajo uuid;
  v_pedido jsonb;
begin
  select * into c from public.instagram_campana x where x.id = p_id for update;
  if not found then
    return null;
  end if;
  v_pedido := jsonb_build_object('tipo', 'lugar', 'pieza', 'tu-anio', 'campana', c.id, 'facebook', true, 'texto', null, 'quitadas', '[]'::jsonb);
  select t.id into v_trabajo from public.redes_trabajos t where t.id = c.trabajo_id and t.estado = 'en_cola' for update;
  if v_trabajo is not null then
    update public.redes_trabajos t
    set lugar_id = c.lugar_id, evento_id = null, artista_id = null, formato = '4x5', pedido = v_pedido, siguiente_en = c.programado_para, actualizado_en = now()
    where t.id = v_trabajo;
  else
    insert into public.redes_trabajos (lugar_id, red, formato, pedido, siguiente_en, pedido_por)
    values (c.lugar_id, 'instagram', '4x5', v_pedido, c.programado_para, coalesce(auth.uid(), public.instagram_semana_quien_arma()))
    returning id into v_trabajo;
  end if;
  update public.instagram_campana x
  set trabajo_id = v_trabajo, estado = 'programado', motivo = null, actualizado_en = now(), actualizado_por = coalesce(auth.uid(), x.actualizado_por)
  where x.id = c.id;
  return v_trabajo;
end $$;
revoke all on function public.instagram_campana_encolar(uuid) from public, anon, authenticated;
grant execute on function public.instagram_campana_encolar(uuid) to service_role;

-- ¿Ya salió o se está publicando? (entonces no se quita ni se mueve).
create or replace function public.instagram_campana_cerrada(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.instagram_campana x join public.redes_trabajos t on t.id = x.trabajo_id
    where x.id = p_id and t.estado in ('publicando', 'publicado')
  ) or exists (select 1 from public.instagram_campana x where x.id = p_id and x.estado = 'publicado');
$$;
revoke all on function public.instagram_campana_cerrada(uuid) from public, anon, authenticated;
grant execute on function public.instagram_campana_cerrada(uuid) to service_role;

-- ---------- 3. Sembrar el calendario (el guion, con la llave de servicio) ----------
-- `p_filas`: [{ lugar_id, programado_para }]. Todo o nada: una fila inválida, un lugar que no existe, una hora que ya pasó o que ya tiene otro
-- lugar de la campaña (23505) y no se guarda ninguna. Un lugar que ya está en la campaña se salta (se puede volver a correr). Devuelve
-- { programados: [ids], ya_estaban: [lugares] }.
create or replace function public.instagram_campana_programar(p_campana text, p_ciudad text, p_minimo integer, p_filas jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_fila jsonb;
  v_lugar uuid;
  v_cuando timestamptz;
  v_id uuid;
  v_hechos jsonb := '[]'::jsonb;
  v_ya jsonb := '[]'::jsonb;
begin
  if p_campana is null or p_campana !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or p_ciudad is null or p_ciudad !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or p_minimo is null or p_minimo < 1 or p_minimo > 1000
     or p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) > 200 then
    raise exception 'Campaña inválida.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('instagram_campana:' || p_campana, 527));
  for v_fila in select * from jsonb_array_elements(p_filas) loop
    if jsonb_typeof(v_fila) <> 'object' or coalesce(v_fila ->> 'lugar_id', '') !~ '^[0-9a-fA-F-]{36}$' or coalesce(v_fila ->> 'programado_para', '') = '' then
      raise exception 'Fila inválida.' using errcode = '22023';
    end if;
    v_lugar := (v_fila ->> 'lugar_id')::uuid;
    v_cuando := (v_fila ->> 'programado_para')::timestamptz;
    if not exists (select 1 from public.lugares l where l.id = v_lugar) then
      raise exception 'No existe ese lugar.' using errcode = '23503';
    end if;
    if v_cuando <= now() then
      raise exception 'No se programa nada en el pasado.' using errcode = '22023';
    end if;
    if exists (select 1 from public.instagram_campana x where x.campana = p_campana and x.lugar_id = v_lugar) then
      v_ya := v_ya || to_jsonb(v_lugar::text);
      continue;
    end if;
    insert into public.instagram_campana (campana, ciudad, minimo, lugar_id, programado_para, actualizado_por)
    values (p_campana, p_ciudad, p_minimo, v_lugar, v_cuando, auth.uid())
    returning id into v_id;
    perform public.instagram_campana_encolar(v_id);
    v_hechos := v_hechos || to_jsonb(v_id::text);
  end loop;
  return jsonb_build_object('programados', v_hechos, 'ya_estaban', v_ya);
end $$;
revoke all on function public.instagram_campana_programar(text, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.instagram_campana_programar(text, text, integer, jsonb) to service_role;
comment on function public.instagram_campana_programar(text, text, integer, jsonb) is 'OL-527: siembra una campaña de Instagram con fecha (lugar y hora) y pone cada lugar en la cola a su hora. Solo service_role (el guion scripts/redes/campana-tu-anio.mjs).';

-- ---------- 4. «Quitar» y «Mover» ----------
create or replace function public.instagram_campana_quitar(p_id uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.instagram_campana;
begin
  if not public.es_admin() then
    raise exception 'Solo la administración cambia la campaña de Instagram.' using errcode = '42501';
  end if;
  select * into c from public.instagram_campana x where x.id = p_id for update;
  if not found then
    raise exception 'No existe en la campaña.' using errcode = '23503';
  end if;
  if c.estado = 'quitado' then
    return false;
  end if;
  if public.instagram_campana_cerrada(p_id) then
    raise exception 'Ya salió en Instagram.' using errcode = '55000';
  end if;
  delete from public.redes_trabajos t where t.id = c.trabajo_id and t.estado = 'en_cola';
  update public.instagram_campana x set estado = 'quitado', trabajo_id = null, actualizado_por = auth.uid(), actualizado_en = now() where x.id = c.id;
  return true;
end $$;
revoke all on function public.instagram_campana_quitar(uuid) from public, anon;
grant execute on function public.instagram_campana_quitar(uuid) to authenticated, service_role;

-- Otro día u otra hora (libre: ningún otro lugar de la campaña a esa hora). Vuelve a la cola a la nueva hora; uno quitado o que no salió vuelve
-- a programarse. Devuelve su trabajo.
create or replace function public.instagram_campana_mover(p_id uuid, p_cuando timestamptz) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_campana text;
  c public.instagram_campana;
begin
  if not public.es_admin() then
    raise exception 'Solo la administración cambia la campaña de Instagram.' using errcode = '42501';
  end if;
  if p_cuando is null or p_cuando <= now() + interval '1 minute' then
    raise exception 'Esa hora ya pasó.' using errcode = '22023';
  end if;
  select x.campana into v_campana from public.instagram_campana x where x.id = p_id;
  if v_campana is null then
    raise exception 'No existe en la campaña.' using errcode = '23503';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('instagram_campana:' || v_campana, 527));
  select * into c from public.instagram_campana x where x.id = p_id for update;
  if public.instagram_campana_cerrada(p_id) then
    raise exception 'Ya salió en Instagram.' using errcode = '55000';
  end if;
  if exists (select 1 from public.instagram_campana x where x.campana = c.campana and x.id <> c.id and x.estado <> 'quitado' and x.programado_para = p_cuando) then
    raise exception 'Esa hora ya la tiene otro lugar de la campaña.' using errcode = '23505';
  end if;
  update public.instagram_campana x set programado_para = p_cuando, actualizado_por = auth.uid(), actualizado_en = now() where x.id = c.id;
  return public.instagram_campana_encolar(c.id);
end $$;
revoke all on function public.instagram_campana_mover(uuid, timestamptz) from public, anon;
grant execute on function public.instagram_campana_mover(uuid, timestamptz) to authenticated, service_role;

-- ---------- 5. «Ya va en camino»: lo programado para más tarde (semana o campaña) no ----------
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
  if p_pedido ? 'casilla' or p_pedido ? 'eventos' or p_pedido ? 'campana' then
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

  -- Ya va algo de esta ficha en camino: publicándose, o en cola sin hora por venir (OL-527: ni de la semana ni de la campaña) o con su hora ya llegada.
  select t.id into v_trabajo from public.redes_trabajos t
  where t.lugar_id = p_ficha
    and (t.estado = 'publicando' or (t.estado = 'en_cola' and ((t.pedido ->> 'casilla' is null and t.pedido ->> 'campana' is null) or t.siguiente_en <= now() + interval '1 minute')))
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
  if p_pedido ? 'casilla' or p_pedido ? 'eventos' or p_pedido ? 'campana' then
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

  -- Ya va en camino: publicándose, o en cola sin hora por venir (OL-527: ni de la semana ni de la campaña) o con su hora ya llegada.
  select t.id into v_trabajo from public.redes_trabajos t
  where ((p_tipo = 'artista' and t.artista_id = p_ficha) or (p_tipo = 'lugar' and t.lugar_id = p_ficha))
    and (t.estado = 'publicando' or (t.estado = 'en_cola' and ((t.pedido ->> 'casilla' is null and t.pedido ->> 'campana' is null) or t.siguiente_en <= now() + interval '1 minute')))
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

commit;
