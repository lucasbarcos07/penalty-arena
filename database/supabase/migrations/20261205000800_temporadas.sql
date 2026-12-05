-- =====================================================================
-- PENALTY ARENA · Temporadas de 3 días y recompensas
--
-- * Cada temporada dura 3 días (empiezan a las 00:00 de Uruguay, UTC-3).
--   La temporada 1 arranca el 5/12/2026 00:00 (UYT).
-- * La tabla general es la de la temporada en curso: todos arrancan con
--   1000 puntos (Elo) y se reinicia al empezar la siguiente.
-- * Al cerrar (mínimo 3 partidas con puntos para entrar en premios):
--     1.º  → campeón: una estrella sobre el escudo (se acumulan).
--     2.º  → 300 monedas · 3.º → 200 · 4.º → 150 · 5.º → 100.
--   Las monedas se guardan para canjear en la tienda (más adelante).
-- * El cierre lo hace la base de datos: una tarea programada (pg_cron)
--   cada 5 minutos y, además, cada partida que se registra lo verifica.
-- =====================================================================

create table public.seasons (
  id         integer generated always as identity primary key,
  number     integer not null unique check (number > 0),
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  status     text not null default 'active' check (status in ('active', 'closed')),
  closed_at  timestamptz,
  check (ends_at > starts_at)
);
create unique index seasons_one_active on public.seasons (status) where status = 'active';

create table public.season_stats (
  season_id  integer not null references public.seasons(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  points     integer not null default 1000 check (points >= 0),
  matches    integer not null default 0 check (matches >= 0),
  wins       integer not null default 0 check (wins >= 0),
  losses     integer not null default 0 check (losses >= 0),
  last_at    timestamptz,
  primary key (season_id, user_id)
);
create index season_stats_rank on public.season_stats (season_id, points desc);

create table public.season_awards (
  id         bigint generated always as identity primary key,
  season_id  integer not null references public.seasons(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  position   smallint not null check (position between 1 and 5),
  kind       text not null check (kind in ('campeon', 'monedas')),
  coins      integer not null default 0 check (coins >= 0),
  points     integer not null,
  seen       boolean not null default false,
  created_at timestamptz not null default now(),
  unique (season_id, position),
  unique (season_id, user_id)
);
create index season_awards_user on public.season_awards (user_id, seen);

alter table public.player_statistics
  add column coins integer not null default 0 check (coins >= 0),
  add column season_titles integer not null default 0 check (season_titles >= 0);

alter table public.matches add column season_id integer references public.seasons(id);

alter table public.seasons enable row level security;
alter table public.season_stats enable row level security;
alter table public.season_awards enable row level security;
create policy "temporadas públicas" on public.seasons for select to anon, authenticated using (true);
create policy "tabla de temporada pública" on public.season_stats for select to anon, authenticated using (true);
create policy "premios públicos" on public.season_awards for select to anon, authenticated using (true);
revoke insert, update, delete on public.seasons, public.season_stats, public.season_awards from anon, authenticated;

-- ------------------------------------------------- cierre y apertura
create or replace function public.close_season(s_id integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  update public.seasons set status = 'closed', closed_at = now() where id = s_id and status = 'active';
  if not found then return; end if;
  for r in
    select user_id, points,
           row_number() over (order by points desc, wins desc, last_at asc nulls last) as pos
    from public.season_stats
    where season_id = s_id and matches >= 3
    order by pos
    limit 5
  loop
    insert into public.season_awards (season_id, user_id, position, kind, coins, points)
    values (s_id, r.user_id, r.pos, case when r.pos = 1 then 'campeon' else 'monedas' end,
            case r.pos when 2 then 300 when 3 then 200 when 4 then 150 when 5 then 100 else 0 end, r.points);
    update public.player_statistics set
      season_titles = season_titles + (r.pos = 1)::int,
      coins = coins + case r.pos when 2 then 300 when 3 then 200 when 4 then 150 when 5 then 100 else 0 end,
      updated_at = now()
    where user_id = r.user_id;
  end loop;
end;
$$;

-- Cierra las temporadas vencidas y abre la que corresponde a "ahora".
-- Devuelve el id de la temporada en curso.
create or replace function public.ensure_current_season()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  anchor constant timestamptz := '2026-12-05 03:00:00+00';
  len constant interval := interval '3 days';
  s record;
  cur integer;
  k bigint;
  start_at timestamptz;
  next_number integer;
begin
  -- Evita que dos llamadas simultáneas abran dos temporadas.
  perform pg_advisory_xact_lock(hashtext('pa.temporadas'));
  for s in select id from public.seasons where status = 'active' and ends_at <= now() loop
    perform public.close_season(s.id);
  end loop;
  select id into cur from public.seasons where status = 'active' and starts_at <= now() and ends_at > now();
  if cur is not null then return cur; end if;
  k := floor(extract(epoch from (now() - anchor)) / extract(epoch from len));
  start_at := anchor + len * greatest(k, 0);
  select coalesce(max(number), 0) + 1 into next_number from public.seasons;
  insert into public.seasons (number, starts_at, ends_at) values (next_number, start_at, start_at + len)
  returning id into cur;
  return cur;
end;
$$;

-- El jugador marca como vistos sus premios (para no volver a mostrar el aviso).
create or replace function public.mark_awards_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.season_awards set seen = true where user_id = (select auth.uid()) and not seen;
$$;

revoke execute on function public.close_season(integer) from public, anon, authenticated;
revoke execute on function public.ensure_current_season() from public, anon, authenticated;
grant execute on function public.ensure_current_season() to service_role;
revoke execute on function public.mark_awards_seen() from public, anon;
grant execute on function public.mark_awards_seen() to authenticated;

-- ------------------------------------------------- temporada 1 y datos de hoy
select public.ensure_current_season();

-- Las partidas con puntos jugadas hoy (antes de esta migración) cuentan para la temporada 1.
insert into public.season_stats (season_id, user_id, points, matches, wins, losses, last_at)
select s.id, x.user_id, greatest(0, 1000 + sum(x.delta))::int, count(*)::int,
       sum(x.win)::int, sum(x.loss)::int, max(x.ended_at)
from public.seasons s
join (
  select m.player1_id as user_id, m.points1 as delta, (m.winner_id = m.player1_id)::int as win,
         (m.winner_id is not null and m.winner_id <> m.player1_id)::int as loss, m.ended_at
  from public.matches m where m.ranked
  union all
  select m.player2_id, m.points2, (m.winner_id = m.player2_id)::int,
         (m.winner_id is not null and m.winner_id <> m.player2_id)::int, m.ended_at
  from public.matches m where m.ranked
) x on x.ended_at >= s.starts_at and x.ended_at < s.ends_at
where s.status = 'active'
group by s.id, x.user_id;

update public.matches m set season_id = s.id
from public.seasons s
where m.ended_at >= s.starts_at and m.ended_at < s.ends_at;

-- ------------------------------------------------- vistas públicas
drop view if exists public.ranking_players;
create view public.ranking_players
with (security_invoker = true)
as
select rank() over (order by ss.points desc, ss.wins desc, ss.last_at asc) as position,
       p.id as user_id, p.username::text as username, p.avatar_id, p.favorite_club_id,
       ss.points as ranking_points, ss.matches as ranked_matches, ss.wins as ranked_wins,
       ss.losses as ranked_losses, st.level, st.season_titles as titles
from public.season_stats ss
join public.seasons s on s.id = ss.season_id and s.status = 'active'
join public.profiles p on p.id = ss.user_id
join public.player_statistics st on st.user_id = ss.user_id
where ss.matches > 0 and p.username is not null;

create view public.current_season
with (security_invoker = true)
as
select id, number, starts_at, ends_at from public.seasons where status = 'active';

create view public.season_champions
with (security_invoker = true)
as
select s.number, s.starts_at, s.ends_at, a.user_id, p.username::text as username, p.avatar_id,
       p.favorite_club_id, a.points
from public.season_awards a
join public.seasons s on s.id = a.season_id
join public.profiles p on p.id = a.user_id
where a.position = 1;

grant select on public.ranking_players, public.current_season, public.season_champions to anon, authenticated;
