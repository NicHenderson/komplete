-- 0004: datos extra de IGDB para el modal del juego (descripción, desarrolladores, tráiler y duración).
-- Se guardan en games, igual que la portada: las vistas leen solo la base propia.
-- Ejecutar una vez en el SQL Editor, después de 0001–0003.

alter table public.games
  add column summary              text,
  add column developers           text[] not null default '{}',
  -- ID de YouTube (IGDB lo entrega así); la app arma el enlace https://www.youtube.com/watch?v=…
  add column trailer_youtube_id   text
    check (trailer_youtube_id ~ '^[A-Za-z0-9_-]{6,32}$'),
  -- Duración de la historia principal según IGDB («normally»), en segundos
  add column time_to_beat_seconds integer
    check (time_to_beat_seconds > 0),
  -- Cuándo se pidieron estos datos a IGDB. NULL = nunca: el modal los pide una sola vez.
  add column details_fetched_at   timestamptz;

-- Los permisos (grant) y la RLS de games ya cubren las columnas nuevas.
