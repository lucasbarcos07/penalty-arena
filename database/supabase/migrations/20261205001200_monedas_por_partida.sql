-- =====================================================================
-- PENALTY ARENA · Monedas por partida online con puntos
-- 10 si gana, 4 si pierde; tope de 100 por día (hora de Uruguay).
-- =====================================================================

create or replace function public.record_online_match(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m_id uuid := (payload ->> 'match_id')::uuid;
  p1 uuid := (payload ->> 'player1_id')::uuid;
  p2 uuid := (payload ->> 'player2_id')::uuid;
  c1 text := payload ->> 'player1_club';
  c2 text := payload ->> 'player2_club';
  w smallint := (payload ->> 'winner')::smallint;
  winner uuid := case when (payload ->> 'winner') is null then null when w = 0 then p1 else p2 end;
  reason text := payload ->> 'end_reason';
  ended timestamptz := (payload ->> 'ended_at')::timestamptz;
  k jsonb;
  g1 int := 0; g2 int := 0; s1 int := 0; s2 int := 0; sh1 int := 0; sh2 int := 0;
  xp1 int; xp2 int;
  shooter smallint;
  is_ranked boolean;
  r1 int; r2 int;
  expected1 numeric; result1 numeric;
  d1 int := 0; d2 int := 0;
  pair_count int;
  s_id integer;
  today_start timestamptz := date_trunc('day', now() at time zone 'America/Montevideo') at time zone 'America/Montevideo';
  earned1 int := 0; earned2 int := 0;
begin
  if exists (select 1 from public.matches where id = m_id) then
    return jsonb_build_object('xp1', 0, 'xp2', 0, 'points1', 0, 'points2', 0, 'coins1', 0, 'coins2', 0, 'ranked', false, 'duplicate', true);
  end if;

  -- Temporada en curso (cierra la anterior si venció).
  s_id := public.ensure_current_season();

  -- Antiabuso: máximo 3 partidas con puntos por pareja cada 24 horas.
  select count(*) into pair_count from public.matches m
  where m.ranked
    and least(m.player1_id, m.player2_id) = least(p1, p2)
    and greatest(m.player1_id, m.player2_id) = greatest(p1, p2)
    and m.ended_at > ended - interval '24 hours';
  is_ranked := pair_count < 3;

  -- Puntos de la temporada (todos arrancan con 1000). Bloqueo en orden fijo.
  insert into public.season_stats (season_id, user_id) values (s_id, p1), (s_id, p2) on conflict do nothing;
  perform 1 from public.season_stats where season_id = s_id and user_id in (p1, p2) order by user_id for update;
  perform 1 from public.player_statistics where user_id in (p1, p2) order by user_id for update;
  select points into r1 from public.season_stats where season_id = s_id and user_id = p1;
  select points into r2 from public.season_stats where season_id = s_id and user_id = p2;

  if is_ranked then
    expected1 := 1 / (1 + power(10::numeric, (r2 - r1) / 400.0));
    result1 := case when winner = p1 then 1 when winner = p2 then 0 else 0.5 end;
    d1 := round(32 * (result1 - expected1));
    -- Nadie baja de 0 puntos.
    d1 := greatest(d1, -r1);
    d2 := greatest(-d1, -r2);
  end if;

  insert into public.matches (id, status, end_reason, player1_id, player2_id, player1_club, player2_club,
                              score1, score2, winner_id, kicks_count, started_at, ended_at,
                              ranked, points1, points2, season_id)
  values (m_id,
          case when reason = 'normal' then 'finished' else 'abandoned' end,
          reason, p1, p2, c1, c2,
          (payload ->> 'score1')::smallint, (payload ->> 'score2')::smallint, winner,
          jsonb_array_length(payload -> 'kicks'),
          (payload ->> 'started_at')::timestamptz, ended,
          is_ranked, case when is_ranked then d1 end, case when is_ranked then d2 end, s_id);

  for k in select * from jsonb_array_elements(payload -> 'kicks') loop
    shooter := (k ->> 'shooter')::smallint;
    insert into public.match_events (match_id, kick_index, shooter_id, keeper_id, shot, keeper, seed, outcome, sudden_death)
    values (m_id, (k ->> 'kick_index')::smallint,
            case when shooter = 0 then p1 else p2 end,
            case when shooter = 0 then p2 else p1 end,
            case when k -> 'shot' = 'null'::jsonb then null else k -> 'shot' end,
            k -> 'keeper', (k ->> 'seed')::bigint, k ->> 'outcome', coalesce((k ->> 'sudden_death')::boolean, false));
    if shooter = 0 then
      sh1 := sh1 + 1;
      if k ->> 'outcome' = 'goal' then g1 := g1 + 1; elsif k ->> 'outcome' = 'save' then s2 := s2 + 1; end if;
    else
      sh2 := sh2 + 1;
      if k ->> 'outcome' = 'goal' then g2 := g2 + 1; elsif k ->> 'outcome' = 'save' then s1 := s1 + 1; end if;
    end if;
  end loop;

  xp1 := (case when winner = p1 then 30 else 10 end) + g1 * 2 + s1 * 3;
  xp2 := (case when winner = p2 then 30 else 10 end) + g2 * 2 + s2 * 3;

  update public.player_statistics set
    matches_played = matches_played + 1,
    wins = wins + coalesce(winner = p1, false)::int,
    losses = losses + coalesce(winner <> p1, false)::int,
    goals = goals + g1, shots = shots + sh1, saves = saves + s1, shots_faced = shots_faced + sh2,
    experience = experience + xp1,
    level = 1 + (experience + xp1) / 100,
    ranking_points = greatest(0, ranking_points + d1),
    ranked_matches = ranked_matches + is_ranked::int,
    ranked_wins = ranked_wins + (is_ranked and coalesce(winner = p1, false))::int,
    ranked_losses = ranked_losses + (is_ranked and coalesce(winner <> p1, false))::int,
    last_ranked_at = case when is_ranked then ended else last_ranked_at end,
    updated_at = now()
  where user_id = p1;

  update public.player_statistics set
    matches_played = matches_played + 1,
    wins = wins + coalesce(winner = p2, false)::int,
    losses = losses + coalesce(winner <> p2, false)::int,
    goals = goals + g2, shots = shots + sh2, saves = saves + s2, shots_faced = shots_faced + sh1,
    experience = experience + xp2,
    level = 1 + (experience + xp2) / 100,
    ranking_points = greatest(0, ranking_points + d2),
    ranked_matches = ranked_matches + is_ranked::int,
    ranked_wins = ranked_wins + (is_ranked and coalesce(winner = p2, false))::int,
    ranked_losses = ranked_losses + (is_ranked and coalesce(winner <> p2, false))::int,
    last_ranked_at = case when is_ranked then ended else last_ranked_at end,
    updated_at = now()
  where user_id = p2;

  if is_ranked then
    update public.season_stats set
      points = points + d1, matches = matches + 1,
      wins = wins + coalesce(winner = p1, false)::int,
      losses = losses + coalesce(winner <> p1, false)::int,
      last_at = ended
    where season_id = s_id and user_id = p1;
    update public.season_stats set
      points = points + d2, matches = matches + 1,
      wins = wins + coalesce(winner = p2, false)::int,
      losses = losses + coalesce(winner <> p2, false)::int,
      last_at = ended
    where season_id = s_id and user_id = p2;
  end if;

  -- Puntos de hinchada: ganador 3, perdedor 1 (empate técnico: 1 y 1).
  -- Monedas por jugar (solo partidas con puntos), con tope diario de 100.
  if is_ranked then
    earned1 := least(case when winner = p1 then 10 else 4 end,
                     greatest(0, 100 - coalesce((select sum(amount) from public.coin_transactions ct
                       where ct.user_id = p1 and ct.reason = 'partida' and ct.created_at >= today_start), 0)))::int;
    earned2 := least(case when winner = p2 then 10 else 4 end,
                     greatest(0, 100 - coalesce((select sum(amount) from public.coin_transactions ct
                       where ct.user_id = p2 and ct.reason = 'partida' and ct.created_at >= today_start), 0)))::int;
    if earned1 > 0 then
      update public.player_statistics set coins = coins + earned1 where user_id = p1;
      insert into public.coin_transactions (user_id, amount, reason, ref) values (p1, earned1, 'partida', m_id::text);
    end if;
    if earned2 > 0 then
      update public.player_statistics set coins = coins + earned2 where user_id = p2;
      insert into public.coin_transactions (user_id, amount, reason, ref) values (p2, earned2, 'partida', m_id::text);
    end if;
  end if;

  if is_ranked then
    if c1 is not null then
      update public.club_statistics set
        points = points + case when winner = p1 then 3 else 1 end,
        matches = matches + 1,
        wins = wins + coalesce(winner = p1, false)::int,
        goals = goals + g1,
        updated_at = now()
      where club_id = c1;
    end if;
    if c2 is not null then
      update public.club_statistics set
        points = points + case when winner = p2 then 3 else 1 end,
        matches = matches + 1,
        wins = wins + coalesce(winner = p2, false)::int,
        goals = goals + g2,
        updated_at = now()
      where club_id = c2;
    end if;
  end if;

  return jsonb_build_object('xp1', xp1, 'xp2', xp2, 'points1', d1, 'points2', d2, 'coins1', earned1, 'coins2', earned2, 'ranked', is_ranked, 'season', s_id, 'duplicate', false);
end;
$$;

revoke execute on function public.record_online_match(jsonb) from public, anon, authenticated;
grant execute on function public.record_online_match(jsonb) to service_role;

