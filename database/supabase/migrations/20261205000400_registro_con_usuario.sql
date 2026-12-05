-- =====================================================================
-- Registro con NOMBRE DE USUARIO y contraseña (sin correo real).
-- El frontend crea la cuenta de Supabase Auth con un correo interno
-- "<usuario>@jugadores.penalty-arena-coral.vercel.app" (nunca recibe correos)
-- y envía el nombre de usuario en los metadatos. Este trigger lo guarda en el perfil.
-- El nombre de usuario queda fijo: es la llave para iniciar sesión.
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := new.raw_user_meta_data ->> 'username';
begin
  if wanted is null or wanted !~ '^[a-zA-Z0-9_]{3,16}$' then
    raise exception 'usuario_invalido' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.profiles p where p.username = wanted::extensions.citext) then
    raise exception 'usuario_en_uso' using errcode = 'P0001';
  end if;
  insert into public.profiles (id, username) values (new.id, wanted);
  insert into public.player_statistics (user_id) values (new.id);
  return new;
end;
$$;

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
  -- El nombre de usuario no se puede cambiar una vez elegido (es el dato de inicio de sesión).
  if old.username is not null and new.username is distinct from old.username then
    raise exception 'El nombre de usuario no se puede cambiar' using errcode = 'P0001';
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.profiles_before_update() from public, anon, authenticated;
