-- verify.sql — Prueba de las migraciones. Todo se revierte con ROLLBACK.
-- 1) Reemplaza <TU_USER_UUID> por el id de tu usuario (Authentication → Users).
-- 2) Ejecuta TODO el bloque en el SQL Editor. Si termina con "OK: ..." está bien.

begin;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '9e64569e-b697-4d5e-833f-e2c00da1b725', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

do $$
declare
  v_game uuid;
  v_run1 uuid;
  v_run2 uuid;
  v_score numeric;
  v_ok boolean;
begin
  insert into games (title, source) values ('Juego de prueba', 'manual') returning id into v_game;

  -- Partida 1 terminada: 0.5*9.0 + 0.35*8.5 + 0.15*10.0 = 8.975 → 8.98
  insert into playthroughs (game_id, status, started_at, ended_at,
                            score_story, score_gameplay, score_graphics, review)
  values (v_game, 'finished', '2026-01-01', '2026-01-10', 9.0, 8.5, 10.0, 'Muy bueno')
  returning id, final_score into v_run1, v_score;
  if v_score <> 8.98 then raise exception 'final_score esperado 8.98, fue %', v_score; end if;

  -- Rejugada: run_number se asigna solo (2)
  insert into playthroughs (game_id, status, started_at)
  values (v_game, 'playing', '2026-02-01') returning id into v_run2;
  if (select run_number from playthroughs where id = v_run2) <> 2 then
    raise exception 'run_number esperado 2';
  end if;

  -- Debe fallar: segunda partida activa del mismo juego
  begin
    insert into playthroughs (game_id, status, started_at) values (v_game, 'playing', '2026-02-02');
    raise exception 'FALLO: permitió 2 partidas activas';
  exception when unique_violation then null; end;

  -- Debe fallar: nota fuera de rango
  begin
    update playthroughs set status = 'finished', ended_at = '2026-02-05',
           score_story = 0, score_gameplay = 5, score_graphics = 5 where id = v_run2;
    raise exception 'FALLO: permitió nota 0';
  exception when check_violation then null; end;

  -- Debe fallar: terminada sin fecha de término
  begin
    update playthroughs set status = 'finished' where id = v_run2;
    raise exception 'FALLO: permitió finished sin ended_at';
  exception when check_violation then null; end;

  -- Abandonar la Partida 2: aparece en v_abandoned como replay; v_finished_games intacta
  update playthroughs set status = 'abandoned', ended_at = '2026-02-05' where id = v_run2;
  select is_replay into v_ok from v_abandoned where playthrough_id = v_run2;
  if v_ok is distinct from true then raise exception 'v_abandoned: is_replay esperado true'; end if;
  if (select last_score from v_finished_games where game_id = v_game) <> 8.98 then
    raise exception 'v_finished_games: puntuación incorrecta';
  end if;
  if (select times_finished from v_finished_games where game_id = v_game) <> 1 then
    raise exception 'v_finished_games: times_finished esperado 1';
  end if;

  -- Terminada sin reseña → aparece en Por reseñar
  insert into playthroughs (game_id, status, started_at, ended_at)
  values (v_game, 'finished', '2026-03-01', '2026-03-02');
  if (select count(*) from v_pending_reviews where game_id = v_game) <> 1 then
    raise exception 'v_pending_reviews: esperaba 1 fila';
  end if;

  raise notice 'OK: constraints, run_number, final_score y vistas funcionan';
end $$;

-- Volver a jugar (0005): retomar, deshacer y pausa
do $$
declare
  v_game uuid;
  v_run uuid;
  v_row record;
begin
  insert into games (title, source) values ('Juego retomado', 'manual') returning id into v_game;
  insert into playthroughs (game_id, status, started_at, ended_at, abandon_note)
  values (v_game, 'abandoned', '2026-02-01', '2026-02-20', 'Sin tiempo') returning id into v_run;

  select abandon_note, paused_days, is_replay into v_row from v_abandoned where playthrough_id = v_run;
  if v_row.paused_days <> 0 or v_row.abandon_note <> 'Sin tiempo' or v_row.is_replay then
    raise exception 'v_abandoned: fila inesperada %', v_row;
  end if;

  -- Debe fallar: una partida en curso no conserva el motivo
  begin
    update playthroughs set status = 'playing', ended_at = null where id = v_run;
    raise exception 'FALLO: permitió motivo en una partida en curso';
  exception when check_violation then null; end;

  -- Retomar conserva el inicio y guarda la pausa
  update playthroughs set status = 'playing', ended_at = null, abandon_note = null, paused_days = 306 where id = v_run;
  select started_at, paused_days into v_row from v_playing where playthrough_id = v_run;
  if v_row.started_at <> date '2026-02-01' or v_row.paused_days <> 306 then
    raise exception 'v_playing: fila inesperada %', v_row;
  end if;

  -- Debe fallar: pausa negativa
  begin
    update playthroughs set paused_days = -1 where id = v_run;
    raise exception 'FALLO: permitió una pausa negativa';
  exception when check_violation then null; end;

  -- Terminarla y dejarla sin reseña: la pausa llega a Por reseñar
  update playthroughs set status = 'finished', ended_at = '2026-12-30' where id = v_run;
  if (select paused_days from v_pending_reviews where playthrough_id = v_run) <> 306 then
    raise exception 'v_pending_reviews: falta paused_days';
  end if;

  -- Deshacer: la partida abandonada vuelve tal como estaba
  update playthroughs set status = 'abandoned', ended_at = '2026-02-20', abandon_note = 'Sin tiempo', paused_days = 0 where id = v_run;
  if (select count(*) from v_abandoned where playthrough_id = v_run and abandon_note = 'Sin tiempo' and paused_days = 0) <> 1 then
    raise exception 'v_abandoned: deshacer no la dejó como estaba';
  end if;

  raise notice 'OK: retomar, deshacer y pausa funcionan';
end $$;

-- RLS: anon no debe ver nada
reset role;
set local role anon;
do $$
begin
  perform 1 from public.games limit 1;
  raise exception 'FALLO: anon pudo consultar games';
exception when insufficient_privilege then
  raise notice 'OK: anon bloqueado';
end $$;

do $$
begin
  perform 1 from public.v_abandoned limit 1;
  raise exception 'FALLO: anon pudo consultar v_abandoned';
exception when insufficient_privilege then
  raise notice 'OK: anon tampoco ve las vistas';
end $$;

-- Si llegaste aquí sin error, todas las pruebas pasaron
select 'TODAS LAS PRUEBAS PASARON' as resultado;

rollback;
