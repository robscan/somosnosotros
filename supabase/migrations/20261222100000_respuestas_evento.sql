-- somosnosotros · OL-543 · migración 20261222100000 · «Ya fui» y «No me interesa»: lo que cada persona contesta a un evento (bitácora 578)
-- El founder, el 2026-12-07, sobre Inicio: «las galerías activas que me podrían interesar siempre aparecen ahí, aunque no tenga interés o aunque ya
-- las haya visitado. No puedo declarar que ya las visité o quitarlas de ahí. […] Me parece que nada cambia.» Firmó el prototipo «Inicio que
-- responde» («Sí, lo firmo», bitácora 554): «···» en lo que dura, con «Ya fui» y «No me interesa»; antes, el 2026-10-12, «Ya fui» en la ficha de
-- una exposición (Y1, bitácora 408). El 2026-12-22: «retoma el pedido de hacer que el usuario diga "Ya fui" a una exposición o taller».
--
-- LO QUE CREA (nada se reemplaza, ninguna fila cambia, nada se borra):
--   · La tabla `respuestas_evento`: una respuesta por persona y evento, `fui` o `no_me_interesa`, con su fecha.
--   · Sus reglas por fila: cada quien lee, pone, cambia y borra SOLO lo suyo. Nadie más la lee: ni sin sesión, ni otra cuenta, ni la
--     administración desde la app (a diferencia de `asistencias`, que es pública: «Quién va»). Lo que alguien quitó de su Inicio no se enseña.
--   · Se borra con la cuenta (`on delete cascade` desde `perfiles`, como `asistencias`) y con el evento.
-- POR QUÉ TABLA PROPIA y no otro valor en `asistencias.estado`: varias consultas cuentan las filas de `asistencias` como «van» o «interesan»
-- (`van_por_evento`, los paneles, el perfil, los avisos del día del evento) y su lectura es pública; una respuesta nueva ahí cambiaría esas cuentas
-- y se vería desde fuera.
-- NO CAMBIA: `asistencias` (sigue con `voy` y `me_interesa`), ninguna función, ningún cron. Sin `update` de datos.
-- CUÁNDO APLICARLA: antes de publicar el código (solo añade). Si el código llega primero, Inicio y la ficha funcionan igual y sin cuenta todo se
-- guarda en el teléfono; con cuenta, «Ya fui» diría «No se pudo guardar» hasta aplicarla.
-- Se puede aplicar dos veces (`if not exists`, `drop policy if exists`).
begin;

create table if not exists public.respuestas_evento (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  evento_id uuid not null references public.eventos (id) on delete cascade,
  respuesta text not null check (respuesta in ('fui', 'no_me_interesa')),
  creado_en timestamptz not null default now(),
  primary key (usuario_id, evento_id)
);
comment on table public.respuestas_evento is
  'OL-543: lo que una persona contesta a un evento para que salga de su Inicio: «Ya fui» o «No me interesa». Privada: cada quien solo lo suyo.';

alter table public.respuestas_evento enable row level security;

-- Solo con sesión y solo lo propio. Sin regla para `anon`: sin sesión no se lee ni se escribe nada (sin cuenta, la respuesta vive en el teléfono).
revoke all on table public.respuestas_evento from anon;
grant select, insert, update, delete on table public.respuestas_evento to authenticated;

drop policy if exists "respuestas_evento: leo las mías" on public.respuestas_evento;
create policy "respuestas_evento: leo las mías" on public.respuestas_evento for select to authenticated
  using (usuario_id = (select auth.uid()));
drop policy if exists "respuestas_evento: pongo las mías" on public.respuestas_evento;
create policy "respuestas_evento: pongo las mías" on public.respuestas_evento for insert to authenticated
  with check (usuario_id = (select auth.uid()));
drop policy if exists "respuestas_evento: cambio las mías" on public.respuestas_evento;
create policy "respuestas_evento: cambio las mías" on public.respuestas_evento for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
drop policy if exists "respuestas_evento: borro las mías" on public.respuestas_evento;
create policy "respuestas_evento: borro las mías" on public.respuestas_evento for delete to authenticated
  using (usuario_id = (select auth.uid()));

commit;
