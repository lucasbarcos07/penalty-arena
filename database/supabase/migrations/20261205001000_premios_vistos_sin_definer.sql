-- Marcar premios como vistos sin función SECURITY DEFINER: permiso por columna
-- (solo "seen") y política para que cada uno actualice únicamente sus filas.
create policy "cada uno marca sus premios como vistos" on public.season_awards for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant update (seen) on public.season_awards to authenticated;

create or replace function public.mark_awards_seen()
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.season_awards set seen = true where user_id = (select auth.uid()) and not seen;
$$;
revoke execute on function public.mark_awards_seen() from public, anon;
grant execute on function public.mark_awards_seen() to authenticated;
