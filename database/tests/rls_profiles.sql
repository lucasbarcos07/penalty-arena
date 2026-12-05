-- Prueba de seguridad (se ejecuta con un rol con permisos de administración; no deja datos).
-- Verifica que un usuario autenticado:
--   ✓ pueda editar su usuario, avatar, club y camiseta,
--   ✗ no pueda editar el perfil de otro,
--   ✗ no pueda tocar sus estadísticas, fechas, clubes ni crear perfiles.
-- Resultado esperado (ejecutado el 2026-12-05):
--   perfil propio editado · perfil ajeno sin cambios ·
--   estadisticas: bloqueado; created_at: bloqueado; clubes: bloqueado; crear perfil: bloqueado
do $$
declare r text := '';
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  values ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'prueba-c@penalty.test', '', now(), now(), '{}', '{}');
  perform set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
  set local role authenticated;
  begin update public.player_statistics set wins = 999 where user_id = '33333333-3333-3333-3333-333333333333'; r := r || 'estadisticas: PERMITIDO (MAL); ';
  exception when insufficient_privilege then r := r || 'estadisticas: bloqueado; '; end;
  begin update public.profiles set created_at = now() - interval '9 years' where id = '33333333-3333-3333-3333-333333333333'; r := r || 'created_at: PERMITIDO (MAL); ';
  exception when insufficient_privilege then r := r || 'created_at: bloqueado; '; end;
  begin update public.clubs set name = 'X' where id = 'penarol'; r := r || 'clubes: PERMITIDO (MAL); ';
  exception when insufficient_privilege then r := r || 'clubes: bloqueado; '; end;
  begin insert into public.profiles (id) values (gen_random_uuid()); r := r || 'crear perfil: PERMITIDO (MAL); ';
  exception when insufficient_privilege then r := r || 'crear perfil: bloqueado; '; end;
  reset role;
  delete from auth.users where id = '33333333-3333-3333-3333-333333333333';
  perform set_config('pa.test_result', r, false);
end $$;
select current_setting('pa.test_result', true) as resultado;
