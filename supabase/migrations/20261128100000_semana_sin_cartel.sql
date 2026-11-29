-- somosnosotros · OL-518 · migración 20261128100000 · la semana de Instagram publica los eventos sin cartel con el cartel de la app (bitácora 552)
-- El founder, el 2026-11-28: «Si los eventos no tienen cartel publicamos con el nuestro.» La semana del 30 de noviembre al 5 de diciembre dejó en
-- descanso el martes 1, el jueves 3 y el sábado 5 porque ningún evento tenía cartel (la regla de OL-488: «solo con material»). La app ya los
-- elige (`armarSemana`) y el trabajador ya dibuja su cartel (el diseño 0 de Crear cartel); aquí la base deja de rechazarlos al programar o
-- publicar ahora la sugerencia de un día y al cambiar el evento de un día.
--
-- LO QUE SE REEMPLAZA (misma firma; `create or replace` conserva sus permisos; ninguna fila cambia, nada se borra; de 20261029320000):
--   · `instagram_semana_cambiar`: el evento ya no pide cartel propio. El artista sigue pidiendo su foto propia; el lugar, nada.
--   · `instagram_semana_programar`: el evento del día y los de «Esta semana» ya no piden cartel propio (siguen visibles, publicados, no
--     cancelados ni retirados). El artista sigue pidiendo su foto propia.
-- `instagram_semana_guardar` (lo que arma la semana) nunca miró el material: no cambia. Se puede aplicar antes o después de desplegar el código
-- (solo afloja una comprobación). Sin cron nuevo. Todas con `search_path = ''`.
begin;

create or replace function public.instagram_semana_cambiar(p_casilla uuid, p_tipo text, p_ficha uuid, p_motivo text, p_reemplaza text default null) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.instagram_semana;
  v_zona text;
  v_hora time;
begin
  if not public.es_admin() then
    raise exception 'Solo la administración cambia la semana de Instagram.' using errcode = '42501';
  end if;
  select * into c from public.instagram_semana s where s.id = p_casilla for update;
  if not found then
    raise exception 'No existe ese día.' using errcode = '23503';
  end if;
  if p_tipo not in ('artista', 'lugar', 'evento') or p_ficha is null or (c.tipo <> 'descanso' and c.tipo <> p_tipo) then
    raise exception 'Cambio inválido.' using errcode = '22023';
  end if;
  if public.instagram_semana_cerrada(p_casilla) then
    raise exception 'Ese día ya salió en Instagram.' using errcode = '55000';
  end if;
  if (p_tipo = 'artista' and not exists (select 1 from public.artistas a where a.id = p_ficha))
     or (p_tipo = 'lugar' and not exists (select 1 from public.lugares l where l.id = p_ficha))
     or (p_tipo = 'evento' and not exists (select 1 from public.eventos e where e.id = p_ficha)) then
    raise exception 'No existe esa ficha.' using errcode = '23503';
  end if;
  -- OL-488 y OL-505: sin material (la foto del artista, en el Storage de la app) no se pone. El lugar no necesita: sin portada su tarjeta sale
  -- con el arco y el símbolo SN (L1). OL-518: el evento tampoco: sin cartel sale con el cartel de la app.
  if p_tipo = 'artista' and not exists (select 1 from public.artistas a where a.id = p_ficha and public.instagram_material_propio(a.foto)) then
    raise exception 'A esa ficha le falta material: su foto.' using errcode = '22023';
  end if;
  if (p_tipo = 'artista' and exists (select 1 from public.instagram_fuera f where f.artista_id = p_ficha))
     or (p_tipo = 'lugar' and exists (select 1 from public.instagram_fuera f where f.lugar_id = p_ficha)) then
    raise exception 'Esa ficha está fuera de Instagram.' using errcode = '22023';
  end if;
  v_hora := coalesce(c.hora, '19:00'::time);
  select coalesce((select ci.zona from public.ciudades ci where ci.slug = c.ciudad), 'America/Mexico_City') into v_zona;
  update public.instagram_semana s
  set tipo = p_tipo,
      artista_id = case when p_tipo = 'artista' then p_ficha end,
      lugar_id = case when p_tipo = 'lugar' then p_ficha end,
      evento_id = case when p_tipo = 'evento' then p_ficha end,
      eventos = null,
      hora = v_hora,
      programado_para = (c.fecha + v_hora) at time zone v_zona,
      estado = 'programado',
      elegido_por = 'persona',
      motivo = left(p_motivo, 240),
      reemplaza = left(p_reemplaza, 120),
      aviso_en = null,
      dijo_no_en = null,
      actualizado_por = auth.uid(),
      actualizado_en = now()
  where s.id = c.id;
  if (c.fecha + v_hora) at time zone v_zona > now() then
    -- Lo que llevaba el día anterior (su texto) no vale para otra ficha.
    return public.instagram_semana_encolar(c.id, false, '{}'::jsonb);
  end if;
  return null;
end $$;

create or replace function public.instagram_semana_programar(p_ciudad text, p_casilla jsonb, p_ahora boolean default false) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  c public.instagram_semana;
  v_zona text;
  v_tipo text;
  v_fecha date;
  v_hora time;
  v_cuando timestamptz;
  v_artista uuid;
  v_lugar uuid;
  v_evento uuid;
  v_eventos uuid[];
  v_id uuid;
begin
  if not public.es_admin() then
    raise exception 'Solo la administración programa la semana de Instagram.' using errcode = '42501';
  end if;
  if p_ciudad is null or p_casilla is null or jsonb_typeof(p_casilla) <> 'object' then
    raise exception 'Día inválido.' using errcode = '22023';
  end if;
  v_tipo := p_casilla ->> 'tipo';
  if v_tipo is null or v_tipo not in ('artista', 'lugar', 'evento', 'semana') then
    raise exception 'Ese día no lleva publicación.' using errcode = '22023';
  end if;
  v_fecha := (p_casilla ->> 'fecha')::date;
  v_hora := (p_casilla ->> 'hora')::time;
  select coalesce((select ci.zona from public.ciudades ci where ci.slug = p_ciudad), 'America/Mexico_City') into v_zona;
  if v_fecha is null or v_hora is null then
    raise exception 'Día inválido.' using errcode = '22023';
  end if;
  if extract(isodow from v_fecha) = 7 then
    raise exception 'Los domingos la cuenta descansa.' using errcode = '22023';
  end if;
  if v_fecha < (now() at time zone v_zona)::date then
    raise exception 'Ese día ya pasó.' using errcode = '22023';
  end if;
  v_cuando := (v_fecha + v_hora) at time zone v_zona;
  if coalesce(p_ahora, false) and v_fecha <> (now() at time zone v_zona)::date then
    raise exception 'Solo lo de hoy se publica ahora.' using errcode = '22023';
  end if;
  if not coalesce(p_ahora, false) and v_cuando <= now() then
    raise exception 'Esa hora ya pasó: publícalo ahora.' using errcode = '22023';
  end if;
  v_artista := case when v_tipo = 'artista' then nullif(p_casilla ->> 'artista_id', '')::uuid end;
  v_lugar := case when v_tipo = 'lugar' then nullif(p_casilla ->> 'lugar_id', '')::uuid end;
  v_evento := case when v_tipo = 'evento' then nullif(p_casilla ->> 'evento_id', '')::uuid end;
  v_eventos := case when v_tipo = 'semana' and jsonb_typeof(p_casilla -> 'eventos') = 'array' then array(select jsonb_array_elements_text(p_casilla -> 'eventos')::uuid) end;
  -- El material, comprobado aquí (no solo en la app): la foto del artista (OL-505: ya no su portada). El lugar no necesita material (sin portada
  -- sale L1), pero sigue visible, público y no fuera de Instagram. OL-518: el evento tampoco necesita cartel (sale con el de la app), pero sigue
  -- visible, publicado, no cancelado ni retirado.
  if (v_tipo = 'artista' and not exists (select 1 from public.artistas a where a.id = v_artista and a.visible
        and public.instagram_material_propio(a.foto)
        and not exists (select 1 from public.instagram_fuera f where f.artista_id = a.id)))
     or (v_tipo = 'lugar' and not exists (select 1 from public.lugares l where l.id = v_lugar and l.visible and not l.privado
        and not exists (select 1 from public.instagram_fuera f where f.lugar_id = l.id)))
     or (v_tipo = 'evento' and not exists (select 1 from public.eventos e where e.id = v_evento and e.visible and not e.borrador and not e.cancelado
        and not e.retirado_por_admin))
     or (v_tipo = 'semana' and (coalesce(cardinality(v_eventos), 0) not between 1 and 9 or exists (
        select 1 from unnest(v_eventos) x(id)
        where not exists (select 1 from public.eventos e where e.id = x.id and e.visible and not e.borrador and not e.cancelado
          and not e.retirado_por_admin)))) then
    raise exception 'Le falta material: su foto (o el evento ya no se ve).' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('instagram_semana:' || p_ciudad, 479));
  select * into c from public.instagram_semana s where s.ciudad = p_ciudad and s.fecha = v_fecha for update;
  if found then
    if public.instagram_semana_cerrada(c.id) or not (c.tipo = 'descanso' or (c.estado = 'programado' and c.trabajo_id is null)) then
      raise exception 'Ese día ya tiene su publicación.' using errcode = '23505';
    end if;
    update public.instagram_semana s
    set tipo = v_tipo, artista_id = v_artista, lugar_id = v_lugar, evento_id = v_evento, eventos = v_eventos, hora = v_hora, programado_para = v_cuando,
        estado = 'programado', elegido_por = 'sistema', motivo = left(p_casilla ->> 'motivo', 240), reemplaza = null, aviso_en = null, dijo_no_en = null,
        actualizado_por = auth.uid(), actualizado_en = now()
    where s.id = c.id;
    v_id := c.id;
  else
    insert into public.instagram_semana (ciudad, fecha, tipo, artista_id, lugar_id, evento_id, eventos, hora, programado_para, estado, motivo, actualizado_por)
    values (p_ciudad, v_fecha, v_tipo, v_artista, v_lugar, v_evento, v_eventos, v_hora, v_cuando, 'programado', left(p_casilla ->> 'motivo', 240), auth.uid())
    returning id into v_id;
  end if;
  return public.instagram_semana_encolar(v_id, coalesce(p_ahora, false), null);
end $$;
comment on function public.instagram_semana_programar(text, jsonb, boolean) is 'OL-488 + OL-505 + OL-518: «Programar» (a su hora) o «Publicar ahora» (solo hoy) lo que sugiere la regla para un día sin publicación, de hoy en adelante y no domingo, con su material comprobado (la foto del artista; el evento sin cartel sale con el cartel de la app). Solo administración.';

commit;
