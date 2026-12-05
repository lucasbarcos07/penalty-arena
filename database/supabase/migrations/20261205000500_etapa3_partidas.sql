-- =====================================================================
-- PENALTY ARENA · Etapa 3 · Partidas online, eventos y estadísticas
-- Solo el servidor de partidas (clave secreta / service_role) puede registrar.
-- =====================================================================

create table public.matches (
  id            uuid primary key,
  mode          text not null default 'online' check (mode in ('online')),
  status        text not null check (status in ('finished', 'abandoned')),
  end_reason    text not null check (end_reason in ('normal', 'abandono', 'desconexion')),
  player1_id    uuid not null references public.profiles(id) on delete cascade,
  player2_id    uuid not null references public.profiles(id) on delete cascade,
  player1_club  text references public.clubs(id),
  player2_club  text references public.clubs(id),
  score1        smallint not null check (score1 >= 0),
  score2        smallint not null check (score2 >= 0),
  winner_id     uuid references public.profiles(id) on delete set null,
  kicks_count   smallint not null check (kicks_count >= 0),
  started_at    timestamptz not null,
  ended_at      timestamptz not null,
  created_at    timestamptz not null default now(),
  check (player1_id <> player2_id),
  check (ended_at >= started_at),
  check (winner_id is null or winner_id in (player1_id, player2_id))
);
create index matches_player1 on public.matches (player1_id, ended_at desc);
create index matches_player2 on public.matches (player2_id, ended_at desc);
create index matches_ended on public.matches (ended_at desc);

create table public.match_events (
  id           bigint generated always as identity primary key,
  match_id     uuid not null references public.matches(id) on delete cascade,
  kick_index   smallint not null check (kick_index >= 0),
  shooter_id   uuid not null references public.profiles(id) on delete cascade,
  keeper_id    uuid not null references public.profiles(id) on delete cascade,
  shot         jsonb,
  keeper       jsonb not null,
  seed         bigint not null,
  outcome      text not null check (outcome in ('goal', 'save', 'miss', 'post')),
  sudden_death boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (match_id, kick_index)
);

alter table public.matches enable row level security;
alter table public.match_events enable row level security;
create policy "historial público de partidas" on public.matches for select to anon, authenticated using (true);
create policy "eventos públicos de partidas" on public.match_events for select to anon, authenticated using (true);
revoke insert, update, delete on public.matches, public.match_events from anon, authenticated;

-- ------------------------------------------------- registro atómico (servidor)
-- Inserta la partida y sus penales y actualiza estadísticas en UNA transacción.
-- Idempotente por match_id: si ya existe, no vuelve a sumar.
-- Experiencia: victoria 30, derrota 10, +2 por gol, +3 por atajada.
-- Nivel = 1 + experiencia / 100.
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
  w smallint := (payload ->> 'winner')::smallint;
  winner uuid := case when (payload ->> 'winner') is null then null when w = 0 then p1 else p2 end;
  reason text := payload ->> 'end_reason';
  k jsonb;
  g1 int := 0; g2 int := 0; s1 int := 0; s2 int := 0; sh1 int := 0; sh2 int := 0;
  xp1 int; xp2 int;
  shooter smallint;
begin
  if exists (select 1 from public.matches where id = m_id) then
    return jsonb_build_object('xp1', 0, 'xp2', 0, 'duplicate', true);
  end if;

  insert into public.matches (id, status, end_reason, player1_id, player2_id, player1_club, player2_club,
                              score1, score2, winner_id, kicks_count, started_at, ended_at)
  values (m_id,
          case when reason = 'normal' then 'finished' else 'abandoned' end,
          reason, p1, p2, payload ->> 'player1_club', payload ->> 'player2_club',
          (payload ->> 'score1')::smallint, (payload ->> 'score2')::smallint, winner,
          jsonb_array_length(payload -> 'kicks'),
          (payload ->> 'started_at')::timestamptz, (payload ->> 'ended_at')::timestamptz);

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
    updated_at = now()
  where user_id = p1;

  update public.player_statistics set
    matches_played = matches_played + 1,
    wins = wins + coalesce(winner = p2, false)::int,
    losses = losses + coalesce(winner <> p2, false)::int,
    goals = goals + g2, shots = shots + sh2, saves = saves + s2, shots_faced = shots_faced + sh1,
    experience = experience + xp2,
    level = 1 + (experience + xp2) / 100,
    updated_at = now()
  where user_id = p2;

  return jsonb_build_object('xp1', xp1, 'xp2', xp2, 'duplicate', false);
end;
$$;

revoke execute on function public.record_online_match(jsonb) from public, anon, authenticated;
grant execute on function public.record_online_match(jsonb) to service_role;
