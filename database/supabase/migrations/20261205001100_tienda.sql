-- =====================================================================
-- PENALTY ARENA · Etapa 8 · Monedas, tienda e inventario
--
-- * Todo lo de la tienda es cosmético. Precios y artículos: tabla shop_items
--   (mismos identificadores que shared/src/shop.ts).
-- * Monedas: por partida online con puntos 10 si gana y 4 si pierde, con tope
--   de 100 por día (hora de Uruguay); 20 por entrar cada día; premios de
--   temporada (2.º a 5.º). Cada movimiento queda en coin_transactions.
-- * Comprar (buy_item) y cobrar el premio diario (claim_daily_bonus) son
--   funciones de la base de datos: verifican saldo y propiedad en una sola
--   transacción. Nadie puede darse monedas ni artículos desde el navegador.
-- * Equipar: columnas equipped_* del perfil; un disparador verifica que el
--   artículo sea propio (igual para peinados y colores pagos).
-- =====================================================================

create table public.shop_items (
  id          text primary key check (id ~ '^[a-z0-9-]+$'),
  kind        text not null check (kind in ('kit', 'boots', 'hair_style', 'hair_color', 'celebration', 'ball')),
  name        text not null,
  price       integer not null check (price > 0),
  look_value  text,
  sort_order  integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  check ((kind in ('hair_style', 'hair_color')) = (look_value is not null))
);

insert into public.shop_items (id, kind, name, price, look_value, sort_order) values
  ('kit-dorada', 'kit', 'Edición Dorada', 800, null, 1),
  ('kit-noche', 'kit', 'Noche Celeste', 600, null, 2),
  ('kit-fuego', 'kit', 'Fuego', 500, null, 3),
  ('kit-selva', 'kit', 'Selva', 500, null, 4),
  ('kit-retro', 'kit', 'Retro 1930', 450, null, 5),
  ('kit-mitad', 'kit', 'Mitad y Mitad', 450, null, 6),
  ('boots-oro', 'boots', 'Botines de oro', 300, null, 7),
  ('boots-neon', 'boots', 'Neón', 200, null, 8),
  ('boots-blancos', 'boots', 'Blancos clásicos', 150, null, 9),
  ('boots-celestes', 'boots', 'Celestes', 150, null, 10),
  ('boots-rosa', 'boots', 'Rosa', 150, null, 11),
  ('hair-afro', 'hair_style', 'Afro', 200, 'afro', 12),
  ('hair-trenzas', 'hair_style', 'Trenzas', 200, 'trenzas', 13),
  ('hair-dorado', 'hair_color', 'Teñido dorado', 120, 'dorado', 14),
  ('hair-rosa', 'hair_color', 'Teñido rosa', 120, 'rosa', 15),
  ('hair-verde', 'hair_color', 'Teñido verde', 120, 'verde', 16),
  ('cel-avion', 'celebration', 'El avioncito', 300, null, 17),
  ('cel-rodillas', 'celebration', 'De rodillas', 300, null, 18),
  ('cel-saludo', 'celebration', 'El saludo', 250, null, 19),
  ('cel-baile', 'celebration', 'El bailecito', 350, null, 20),
  ('ball-dorada', 'ball', 'Pelota dorada', 250, null, 21),
  ('ball-nocturna', 'ball', 'Nocturna', 200, null, 22),
  ('ball-retro', 'ball', 'Retro de cuero', 200, null, 23),
  ('ball-celeste', 'ball', 'Celeste', 150, null, 24);

create table public.inventory (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  item_id     text not null references public.shop_items(id),
  price_paid  integer not null check (price_paid >= 0),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table public.coin_transactions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  amount      integer not null check (amount <> 0),
  reason      text not null check (reason in ('partida', 'diario', 'temporada', 'compra')),
  ref         text,
  created_at  timestamptz not null default now()
);
create index coin_transactions_user on public.coin_transactions (user_id, created_at desc);
create unique index coin_transactions_daily on public.coin_transactions (user_id, ref) where reason = 'diario';

alter table public.shop_items enable row level security;
alter table public.inventory enable row level security;
alter table public.coin_transactions enable row level security;
create policy "tienda pública" on public.shop_items for select to anon, authenticated using (active);
create policy "inventarios públicos" on public.inventory for select to anon, authenticated using (true);
create policy "cada uno ve sus movimientos" on public.coin_transactions for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.shop_items, public.inventory, public.coin_transactions from anon, authenticated;

-- ------------------------------------------------- perfil: lo equipado y peinados pagos
alter table public.profiles drop constraint profiles_hair_style_check;
alter table public.profiles add constraint profiles_hair_style_check
  check (hair_style in ('corto', 'rapado', 'rulos', 'largo', 'cresta', 'rodete', 'pelado', 'afro', 'trenzas'));
alter table public.profiles drop constraint profiles_hair_color_check;
alter table public.profiles add constraint profiles_hair_color_check
  check (hair_color in ('negro', 'castano', 'claro', 'rubio', 'colorado', 'canoso', 'platinado', 'celeste', 'dorado', 'rosa', 'verde'));

alter table public.profiles
  add column equipped_kit         text references public.shop_items(id),
  add column equipped_boots       text references public.shop_items(id),
  add column equipped_celebration text references public.shop_items(id),
  add column equipped_ball        text references public.shop_items(id);

grant update (equipped_kit, equipped_boots, equipped_celebration, equipped_ball) on public.profiles to authenticated;

create or replace function public.profiles_check_owned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  item text;
  col text;
  want text;
begin
  -- Peinado y color pagos: hay que tenerlos.
  if new.hair_style is distinct from old.hair_style then
    select id into item from public.shop_items where kind = 'hair_style' and look_value = new.hair_style;
    if item is not null and not exists (select 1 from public.inventory where user_id = new.id and item_id = item) then
      raise exception 'no_comprado' using errcode = 'P0001', detail = item;
    end if;
  end if;
  if new.hair_color is distinct from old.hair_color then
    select id into item from public.shop_items where kind = 'hair_color' and look_value = new.hair_color;
    if item is not null and not exists (select 1 from public.inventory where user_id = new.id and item_id = item) then
      raise exception 'no_comprado' using errcode = 'P0001', detail = item;
    end if;
  end if;
  -- Artículos equipados: propios y del tipo correcto.
  foreach col in array array['kit', 'boots', 'celebration', 'ball'] loop
    want := case col when 'kit' then new.equipped_kit when 'boots' then new.equipped_boots
                     when 'celebration' then new.equipped_celebration else new.equipped_ball end;
    if want is not null then
      if not exists (select 1 from public.shop_items where id = want and kind = col) then
        raise exception 'articulo_invalido' using errcode = 'P0001', detail = want;
      end if;
      if not exists (select 1 from public.inventory where user_id = new.id and item_id = want) then
        raise exception 'no_comprado' using errcode = 'P0001', detail = want;
      end if;
    end if;
  end loop;
  return new;
end;
$$;
revoke execute on function public.profiles_check_owned() from public, anon, authenticated;
create trigger profiles_check_owned before update on public.profiles
  for each row execute function public.profiles_check_owned();

-- ------------------------------------------------- comprar
create or replace function public.buy_item(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  it record;
  balance integer;
begin
  if uid is null then raise exception 'no_autenticado' using errcode = 'P0001'; end if;
  select id, price into it from public.shop_items where id = p_item and active;
  if it.id is null then raise exception 'articulo_invalido' using errcode = 'P0001'; end if;
  if exists (select 1 from public.inventory where user_id = uid and item_id = it.id) then
    raise exception 'ya_comprado' using errcode = 'P0001';
  end if;
  select coins into balance from public.player_statistics where user_id = uid for update;
  if balance is null or balance < it.price then
    raise exception 'monedas_insuficientes' using errcode = 'P0001';
  end if;
  update public.player_statistics set coins = coins - it.price, updated_at = now() where user_id = uid;
  insert into public.inventory (user_id, item_id, price_paid) values (uid, it.id, it.price);
  insert into public.coin_transactions (user_id, amount, reason, ref) values (uid, -it.price, 'compra', it.id);
  return jsonb_build_object('coins', balance - it.price, 'item', it.id);
end;
$$;

-- ------------------------------------------------- premio por entrar cada día
create or replace function public.claim_daily_bonus()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today text := ((now() at time zone 'America/Montevideo')::date)::text;
  balance integer;
begin
  if uid is null then raise exception 'no_autenticado' using errcode = 'P0001'; end if;
  insert into public.coin_transactions (user_id, amount, reason, ref) values (uid, 20, 'diario', today)
  on conflict (user_id, ref) where reason = 'diario' do nothing;
  if not found then
    select coins into balance from public.player_statistics where user_id = uid;
    return jsonb_build_object('granted', false, 'coins', coalesce(balance, 0));
  end if;
  update public.player_statistics set coins = coins + 20, updated_at = now() where user_id = uid
  returning coins into balance;
  return jsonb_build_object('granted', true, 'amount', 20, 'coins', balance);
end;
$$;

revoke execute on function public.buy_item(text) from public, anon;
grant execute on function public.buy_item(text) to authenticated;
revoke execute on function public.claim_daily_bonus() from public, anon;
grant execute on function public.claim_daily_bonus() to authenticated;

-- ------------------------------------------------- premios de temporada en el registro de movimientos
create or replace function public.close_season(s_id integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  prize integer;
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
    prize := case r.pos when 2 then 300 when 3 then 200 when 4 then 150 when 5 then 100 else 0 end;
    insert into public.season_awards (season_id, user_id, position, kind, coins, points)
    values (s_id, r.user_id, r.pos, case when r.pos = 1 then 'campeon' else 'monedas' end, prize, r.points);
    update public.player_statistics set
      season_titles = season_titles + (r.pos = 1)::int,
      coins = coins + prize,
      updated_at = now()
    where user_id = r.user_id;
    if prize > 0 then
      insert into public.coin_transactions (user_id, amount, reason, ref) values (r.user_id, prize, 'temporada', s_id::text);
    end if;
  end loop;
end;
$$;
revoke execute on function public.close_season(integer) from public, anon, authenticated;
