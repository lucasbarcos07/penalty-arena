-- =====================================================================
-- PENALTY ARENA · Etapa 2 · Clubes, divisiones, camisetas, perfiles
-- =====================================================================
-- Principios:
--  * Clubes, divisiones y camisetas: lectura pública, escritura solo desde
--    administración/servidor (service_role). Configurables por temporada.
--  * Perfiles: cada usuario solo puede modificar columnas "cosméticas" de su
--    propio perfil (usuario, avatar, club, camiseta preferida).
--  * Estadísticas, puntos y monedas: NUNCA editables por el usuario.
-- =====================================================================

create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------- divisiones
create table public.divisions (
  id          text primary key check (id ~ '^[a-z0-9-]+$'),
  name        text not null,
  sort_order  smallint not null,
  club_count  smallint not null check (club_count > 0),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- clubes
create table public.clubs (
  id                 text primary key check (id ~ '^[a-z0-9-]+$'),
  name               text not null unique,
  short_name         text not null,
  code               text not null unique check (code ~ '^[A-Z]{3}$'),
  -- Escudo: null = se genera un escudo original con los colores del club.
  crest_url          text,
  crest_is_official  boolean not null default false,
  colors_need_review boolean not null default false,
  active             boolean not null default true,
  created_at         timestamptz not null default now(),
  check (crest_is_official = false or crest_url is not null)
);

-- ---------------------------------------------------------------- camisetas
create table public.club_kits (
  id         uuid primary key default gen_random_uuid(),
  club_id    text not null references public.clubs(id) on delete cascade,
  kind       text not null check (kind in ('home', 'away')),
  pattern    text not null check (pattern in ('solid', 'stripes', 'hoops', 'sash', 'halves')),
  primary_color   text not null check (primary_color   ~ '^#[0-9a-fA-F]{6}$'),
  secondary_color text not null check (secondary_color ~ '^#[0-9a-fA-F]{6}$'),
  accent_color    text not null check (accent_color    ~ '^#[0-9a-fA-F]{6}$'),
  shorts_color    text not null check (shorts_color    ~ '^#[0-9a-fA-F]{6}$'),
  socks_color     text not null check (socks_color     ~ '^#[0-9a-fA-F]{6}$'),
  is_official boolean not null default false,
  created_at timestamptz not null default now(),
  unique (club_id, kind)
);

-- ------------------------------------------------- pertenencia a división
-- Historial: una fila por período. La vigente tiene valid_to = null.
create table public.division_memberships (
  id          bigint generated always as identity primary key,
  club_id     text not null references public.clubs(id) on delete cascade,
  division_id text not null references public.divisions(id),
  serie       text check (serie in ('A', 'B')),
  valid_from  timestamptz not null default now(),
  valid_to    timestamptz,
  reason      text not null default 'inicial' check (reason in ('inicial', 'ascenso', 'descenso', 'administracion')),
  check (valid_to is null or valid_to > valid_from)
);
create unique index division_memberships_one_current
  on public.division_memberships (club_id) where valid_to is null;
create index division_memberships_division_current
  on public.division_memberships (division_id) where valid_to is null;

-- ---------------------------------------------------------------- perfiles
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  username          extensions.citext unique check (username ~ '^[a-zA-Z0-9_]{3,16}$'),
  avatar_id         text not null default 'a01' check (avatar_id ~ '^a[0-9]{2}$'),
  favorite_club_id  text references public.clubs(id),
  preferred_kit     text not null default 'home' check (preferred_kit in ('home', 'away')),
  favorite_club_changed_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index profiles_favorite_club on public.profiles (favorite_club_id);

-- ------------------------------------------------- estadísticas (solo lectura)
create table public.player_statistics (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  level          integer not null default 1 check (level >= 1),
  experience     integer not null default 0 check (experience >= 0),
  matches_played integer not null default 0 check (matches_played >= 0),
  wins           integer not null default 0 check (wins >= 0),
  losses         integer not null default 0 check (losses >= 0),
  goals          integer not null default 0 check (goals >= 0),
  shots          integer not null default 0 check (shots >= 0),
  saves          integer not null default 0 check (saves >= 0),
  shots_faced    integer not null default 0 check (shots_faced >= 0),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------- triggers
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.player_statistics (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.profiles_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.favorite_club_id is distinct from old.favorite_club_id then
    new.favorite_club_changed_at := now();
  end if;
  -- Columnas protegidas: nunca cambian por un UPDATE del usuario.
  new.id := old.id;
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger profiles_set_updated
  before update on public.profiles
  for each row execute function public.profiles_before_update();

-- ---------------------------------------------------------------- RLS
alter table public.divisions            enable row level security;
alter table public.clubs                enable row level security;
alter table public.club_kits            enable row level security;
alter table public.division_memberships enable row level security;
alter table public.profiles             enable row level security;
alter table public.player_statistics    enable row level security;

create policy "lectura pública de divisiones" on public.divisions for select to anon, authenticated using (true);
create policy "lectura pública de clubes" on public.clubs for select to anon, authenticated using (active);
create policy "lectura pública de camisetas" on public.club_kits for select to anon, authenticated using (true);
create policy "lectura pública de divisiones de clubes" on public.division_memberships for select to anon, authenticated using (true);
create policy "perfiles públicos" on public.profiles for select to anon, authenticated using (true);
create policy "cada uno edita su perfil" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "estadísticas públicas" on public.player_statistics for select to anon, authenticated using (true);

-- Permisos por columna: el usuario solo puede tocar estas columnas.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (username, avatar_id, favorite_club_id, preferred_kit) on public.profiles to authenticated;
revoke insert, update, delete on public.player_statistics from anon, authenticated;
revoke insert, update, delete on public.clubs, public.club_kits, public.divisions, public.division_memberships from anon, authenticated;

-- ------------------------------------------------- vista de clubes actual
create view public.clubs_current
with (security_invoker = true)
as
select c.id, c.name, c.short_name, c.code, c.crest_url, c.crest_is_official, c.colors_need_review,
       m.division_id, m.serie
from public.clubs c
join public.division_memberships m on m.club_id = c.id and m.valid_to is null
where c.active;

grant select on public.clubs_current to anon, authenticated;

-- ------------------------------------------------- disponibilidad de usuario
create or replace function public.username_available(candidate text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select candidate ~ '^[a-zA-Z0-9_]{3,16}$'
     and not exists (select 1 from public.profiles p where p.username = candidate::extensions.citext);
$$;
grant execute on function public.username_available(text) to anon, authenticated;
