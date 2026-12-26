-- 0003_rls.sql — RLS single-user: cada fila solo es visible para su dueño

alter table public.games        enable row level security;
alter table public.playthroughs enable row level security;

create policy games_owner_all on public.games
  for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy playthroughs_owner_all on public.playthroughs
  for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Sin acceso para anon (sin sesión)
revoke all on public.games                 from anon;
revoke all on public.playthroughs          from anon;
revoke all on public.v_playthrough_details from anon;
revoke all on public.v_backlog             from anon;
revoke all on public.v_playing             from anon;
revoke all on public.v_finished_games      from anon;
revoke all on public.v_abandoned           from anon;
revoke all on public.v_pending_reviews     from anon;

grant select, insert, update, delete on public.games        to authenticated;
grant select, insert, update, delete on public.playthroughs to authenticated;
grant select on public.v_playthrough_details to authenticated;
grant select on public.v_backlog             to authenticated;
grant select on public.v_playing             to authenticated;
grant select on public.v_finished_games      to authenticated;
grant select on public.v_abandoned           to authenticated;
grant select on public.v_pending_reviews     to authenticated;
