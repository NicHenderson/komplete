-- 0001_schema.sql — Tablas, enum, constraints e índices (Game Tracker)
-- Ejecutar en el SQL Editor de Supabase. Orden: 0001 → 0002 → 0003.

create type public.playthrough_status as enum (
  'want_to_play',  -- Quiero jugar
  'playing',       -- Jugando
  'finished',      -- Terminado
  'abandoned'      -- Abandonado
);

-- Funciones auxiliares ------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- games: ficha única del juego ---------------------------------------------

create table public.games (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,
  igdb_id       integer,
  title         text not null check (length(btrim(title)) > 0),
  release_year  smallint check (release_year between 1950 and 2100),
  cover_url     text,
  genres        text[] not null default '{}',
  platforms     text[] not null default '{}',
  source        text not null default 'igdb' check (source in ('igdb', 'manual')),
  created_at    timestamptz not null default now(),
  -- necesario para la FK compuesta desde playthroughs
  constraint games_id_user_uk unique (id, user_id),
  -- 'igdb' exige igdb_id; 'manual' no lo lleva
  constraint games_source_igdb_ck check ((source = 'igdb') = (igdb_id is not null))
);

create unique index games_user_igdb_uk
  on public.games (user_id, igdb_id) where igdb_id is not null;

-- playthroughs: cada partida con su estado, fechas, notas y reseña ---------

create table public.playthroughs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid()
                    references auth.users (id) on delete cascade,
  game_id         uuid not null,
  run_number      smallint not null check (run_number >= 1),
  status          public.playthrough_status not null default 'want_to_play',
  started_at      date,
  ended_at        date,
  abandon_note    text,
  score_story     numeric(3,1) check (score_story    between 0.1 and 10.0),
  score_gameplay  numeric(3,1) check (score_gameplay between 0.1 and 10.0),
  score_graphics  numeric(3,1) check (score_graphics between 0.1 and 10.0),
  -- Historia 50% · Gameplay 35% · Gráficos 15%; numeric es exacto, máx. 2 decimales
  final_score     numeric(4,2) generated always as (
    case
      when score_story is not null
       and score_gameplay is not null
       and score_graphics is not null
      then round(0.50 * score_story + 0.35 * score_gameplay + 0.15 * score_graphics, 2)
    end
  ) stored,
  review          text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- el juego debe pertenecer al mismo usuario
  constraint playthroughs_game_fk
    foreign key (game_id, user_id)
    references public.games (id, user_id) on delete cascade,

  constraint playthroughs_run_uk unique (game_id, run_number),

  constraint playthroughs_dates_ck check (
       (status = 'want_to_play' and started_at is null and ended_at is null)
    or (status = 'playing'      and started_at is not null and ended_at is null)
    or (status in ('finished', 'abandoned')
        and started_at is not null and ended_at is not null
        and ended_at >= started_at)
  ),

  -- las 3 notas van juntas y solo existen en partidas terminadas
  constraint playthroughs_scores_ck check (
       (score_story is null and score_gameplay is null and score_graphics is null)
    or (status = 'finished'
        and score_story is not null
        and score_gameplay is not null
        and score_graphics is not null)
  ),

  constraint playthroughs_review_ck       check (review is null or status = 'finished'),
  constraint playthroughs_abandon_note_ck check (abandon_note is null or status = 'abandoned')
);

-- Una sola partida activa (Quiero jugar / Jugando) por juego
create unique index playthroughs_one_active_uk
  on public.playthroughs (game_id)
  where status in ('want_to_play', 'playing');

create index playthroughs_user_status_ended_idx
  on public.playthroughs (user_id, status, ended_at desc);

create index playthroughs_game_idx
  on public.playthroughs (game_id);

-- run_number automático (MAX + 1) si no se envía --------------------------

create function public.playthroughs_assign_run_number()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.run_number is null then
    select coalesce(max(p.run_number), 0) + 1
      into new.run_number
      from public.playthroughs p
     where p.game_id = new.game_id;
  end if;
  return new;
end;
$$;

-- BEFORE INSERT corre antes de validar NOT NULL, por eso run_number puede omitirse
create trigger playthroughs_assign_run_number
  before insert on public.playthroughs
  for each row execute function public.playthroughs_assign_run_number();

create trigger playthroughs_set_updated_at
  before update on public.playthroughs
  for each row execute function public.set_updated_at();
