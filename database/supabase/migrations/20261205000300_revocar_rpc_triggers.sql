-- Las funciones de trigger no deben poder llamarse por la API REST.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.profiles_before_update() from public, anon, authenticated;
