-- 0002_views.sql — Vistas por pantalla (respetan RLS: security_invoker = on)

-- Base: partida + datos del juego
create view public.v_playthrough_details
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
  g.source
from public.playthroughs pt
join public.games g on g.id = pt.game_id;

-- Vista 1: Quiero jugar
create view public.v_backlog
with (security_invoker = on) as
select * from public.v_playthrough_details
where status = 'want_to_play';

-- Vista 2: Jugando
create view public.v_playing
with (security_invoker = on) as
select * from public.v_playthrough_details
where status = 'playing';

-- Vista 3: Terminados — 1 fila por juego.
-- La puntuación es la de la última partida terminada (MAX ended_at; desempate por run_number).
create view public.v_finished_games
with (security_invoker = on) as
select distinct on (d.game_id)
  d.game_id,
  d.user_id,
  d.playthrough_id as last_playthrough_id,
  d.run_number     as last_run_number,
  d.started_at     as last_started_at,
  d.ended_at       as last_ended_at,
  d.final_score    as last_score,
  d.review         as last_review,
  d.title,
  d.cover_url,
  d.release_year,
  d.genres,
  d.platforms,
  count(*) over (partition by d.game_id)::int as times_finished
from public.v_playthrough_details d
where d.status = 'finished'
order by d.game_id, d.ended_at desc, d.run_number desc;

-- Vista 4: Abandonados — badge «Partida N» cuando is_replay
create view public.v_abandoned
with (security_invoker = on) as
select d.*, (d.run_number >= 2) as is_replay
from public.v_playthrough_details d
where d.status = 'abandoned';

-- Vista 5: Por reseñar — terminadas sin calificación o sin reseña
create view public.v_pending_reviews
with (security_invoker = on) as
select d.*
from public.v_playthrough_details d
where d.status = 'finished'
  and (d.final_score is null or d.review is null or btrim(d.review) = '');
