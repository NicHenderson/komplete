-- 0005: retomar una partida abandonada sin contar como jugados los días de pausa.
-- Ejecutar una vez en el SQL Editor, después de 0001–0004. Se puede repetir sin daño.

begin;

-- Días que la partida estuvo abandonada antes de retomarse, sumados si pasó varias veces.
-- Días jugados = (ended_at u hoy) − started_at + 1 − paused_days, nunca menos de 1.
alter table public.playthroughs
  add column if not exists paused_days integer not null default 0
    check (paused_days >= 0);

-- Una vista fija sus columnas al crearse: `select *` no recoge las nuevas hasta rehacerla.
-- `create or replace` solo deja agregarlas al final, y conserva los permisos de 0003.

create or replace view public.v_playthrough_details
with (security_invoker = on) as
select
  pt.id            as playthrough_id,
  pt.user_id,
  pt.game_id,
  pt.run_number,
  pt.status,
  pt.started_at,
  pt.ended_at,
  pt.abandon_note,
  pt.score_story,
  pt.score_gameplay,
  pt.score_graphics,
  pt.final_score,
  pt.review,
  pt.created_at,
  g.title,
  g.cover_url,
  g.release_year,
  g.genres,
  g.platforms,
  g.igdb_id,
  g.source,
  pt.paused_days,
  -- La ficha muestra estudio y duración desde que se abre, sin esperar otra consulta
  g.developers,
  g.time_to_beat_seconds
from public.playthroughs pt
join public.games g on g.id = pt.game_id;

create or replace view public.v_backlog
with (security_invoker = on) as
select * from public.v_playthrough_details
where status = 'want_to_play';

create or replace view public.v_playing
with (security_invoker = on) as
select * from public.v_playthrough_details
where status = 'playing';

-- Aquí is_replay ya era la última columna: hay que nombrarlas para que la nueva quede detrás
create or replace view public.v_abandoned
with (security_invoker = on) as
select
  d.playthrough_id,
  d.user_id,
  d.game_id,
  d.run_number,
  d.status,
  d.started_at,
  d.ended_at,
  d.abandon_note,
  d.score_story,
  d.score_gameplay,
  d.score_graphics,
  d.final_score,
  d.review,
  d.created_at,
  d.title,
  d.cover_url,
  d.release_year,
  d.genres,
  d.platforms,
  d.igdb_id,
  d.source,
  (d.run_number >= 2) as is_replay,
  d.paused_days,
  d.developers,
  d.time_to_beat_seconds
from public.v_playthrough_details d
where d.status = 'abandoned';

create or replace view public.v_pending_reviews
with (security_invoker = on) as
select d.*
from public.v_playthrough_details d
where d.status = 'finished'
  and (d.final_score is null or d.review is null or btrim(d.review) = '');

-- v_finished_games no cambia: Terminados no muestra días jugados.
-- La RLS de playthroughs y sus permisos ya cubren la columna nueva.

commit;

-- La API relee las columnas sin esperar
notify pgrst, 'reload schema';
