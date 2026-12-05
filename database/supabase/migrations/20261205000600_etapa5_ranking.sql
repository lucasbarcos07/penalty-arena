-- =====================================================================
-- PENALTY ARENA · Etapa 5 · Tabla general, ranking de clubes e hinchadas
--
-- * Puntos de ranking (sistema Elo): todos arrancan con 1000. Ganarle a
--   alguien con más puntos da más; perder con alguien con menos quita más.
-- * Solo cuentan partidas online entre dos usuarios registrados. Las
--   partidas con invitados no se registran (el servidor no las envía).
-- * Antiabuso: entre la misma pareja, solo las primeras 3 partidas de cada
--   24 horas suman puntos de ranking y de hinchada (la experiencia sí suma).
-- * Puntos de hinchada: cada partida con puntos le da al club del ganador 3
--   y al club del perdedor 1 (participar también ayuda a la hinchada).
-- * Todo se calcula en el servidor (función solo para service_role).
-- =====================================================================

alter table public.player_statistics
  add column ranking_points integer not null default 1000 check (ranking_points >= 0),
  add column ranked_matches integer not null default 0 check (ranked_matches >= 0),
  add column ranked_wins    integer not null default 0 check (ranked_wins >= 0),
  add column ranked_losses  integer not null default 0 check (ranked_losses >= 0),
  add column last_ranked_at timestamptz;

create index player_statistics_ranking on public.player_statistics (ranking_points desc) where ranked_matches > 0;

-- Las partidas anteriores a esta etapa quedan como "sin puntos".
alter table public.matches
  add column ranked boolean not null default false,
  add column points1 smallint,
  add column points2 smallint;
create index matches_pair_ranked on public.matches (least(player1_id, player2_id), greatest(player1_id, player2_id), ended_at desc) where ranked;

create table public.club_statistics (
  club_id     text primary key references public.clubs(id) on delete cascade,
  points      integer not null default 0 check (points >= 0),
  matches     integer not null default 0 check (matches >= 0),
  wins        integer not null default 0 check (wins >= 0),
  goals       integer not null default 0 check (goals >= 0),
  updated_at  timestamptz not null default now()
);
insert into public.club_statistics (club_id) select id from public.clubs on conflict do nothing;

alter table public.club_statistics enable row level security;
create policy "estadísticas públicas de clubes" on public.club_statistics for select to anon, authenticated using (true);
revoke insert, update, delete on public.club_statistics from anon, authenticated;

-- Clubes nuevos reciben su fila de estadísticas.
create or replace function public.club_statistics_for_new_club()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.club_statistics (club_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke execute on function public.club_statistics_for_new_club() from public, anon, authenticated;
create trigger club_statistics_for_new_club after insert on public.clubs
  for each row execute function public.club_statistics_for_new_club();

-- ------------------------------------------------- tablas públicas (vistas)
create view public.ranking_players
with (security_invoker = true)
as
select rank() over (order by s.ranking_points desc, s.ranked_wins desc, s.last_ranked_at asc) as position,
       p.id as user_id, p.username::text as username, p.avatar_id, p.favorite_club_id,
       s.ranking_points, s.ranked_matches, s.ranked_wins, s.ranked_losses, s.level
from public.player_statistics s
join public.profiles p on p.id = s.user_id
where s.ranked_matches > 0 and p.username is not null;

create view public.ranking_clubs
with (security_invoker = true)
as
select rank() over (order by cs.points desc, cs.wins desc, coalesce(h.fans, 0) desc) as position,
       c.id as club_id, c.name, c.short_name, c.code, cc.division_id, cc.serie,
       cs.points, cs.matches, cs.wins, cs.goals, coalesce(h.fans, 0)::integer as fans
from public.clubs c
join public.clubs_current cc on cc.id = c.id
join public.club_statistics cs on cs.club_id = c.id
left join (
  select favorite_club_id, count(*) as fans from public.profiles
  where favorite_club_id is not null and username is not null
  group by favorite_club_id
) h on h.favorite_club_id = c.id
where c.active;

grant select on public.ranking_players, public.ranking_clubs to anon, authenticated;

-- ------------------------------------------------- registro atómico (servidor)
-- Reemplaza la versión de la Etapa 3: además de partida, penales y
-- experiencia, calcula puntos de ranking y de hinchada.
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
begin
  if exists (select 1 from public.matches where id = m_id) then
    return jsonb_build_object('xp1', 0, 'xp2', 0, 'points1', 0, 'points2', 0, 'ranked', false, 'duplicate', true);
  end if;

  -- Antiabuso: máximo 3 partidas con puntos por pareja cada 24 horas.
  select count(*) into pair_count from public.matches m
  where m.ranked
    and least(m.player1_id, m.player2_id) = least(p1, p2)
    and greatest(m.player1_id, m.player2_id) = greatest(p1, p2)
    and m.ended_at > ended - interval '24 hours';
  is_ranked := pair_count < 3;

  -- Bloquea las dos filas en orden fijo para evitar bloqueos cruzados.
  perform 1 from public.player_statistics where user_id in (p1, p2) order by user_id for update;
  select ranking_points into r1 from public.player_statistics where user_id = p1;
  select ranking_points into r2 from public.player_statistics where user_id = p2;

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
                              ranked, points1, points2)
  values (m_id,
          case when reason = 'normal' then 'finished' else 'abandoned' end,
          reason, p1, p2, c1, c2,
          (payload ->> 'score1')::smallint, (payload ->> 'score2')::smallint, winner,
          jsonb_array_length(payload -> 'kicks'),
          (payload ->> 'started_at')::timestamptz, ended,
          is_ranked, case when is_ranked then d1 end, case when is_ranked then d2 end);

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
    ranking_points = ranking_points + d1,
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
    ranking_points = ranking_points + d2,
    ranked_matches = ranked_matches + is_ranked::int,
    ranked_wins = ranked_wins + (is_ranked and coalesce(winner = p2, false))::int,
    ranked_losses = ranked_losses + (is_ranked and coalesce(winner <> p2, false))::int,
    last_ranked_at = case when is_ranked then ended else last_ranked_at end,
    updated_at = now()
  where user_id = p2;

  -- Puntos de hinchada: ganador 3, perdedor 1 (empate técnico: 1 y 1).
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

  return jsonb_build_object('xp1', xp1, 'xp2', xp2, 'points1', d1, 'points2', d2, 'ranked', is_ranked, 'duplicate', false);
end;
$$;

revoke execute on function public.record_online_match(jsonb) from public, anon, authenticated;
grant execute on function public.record_online_match(jsonb) to service_role;
