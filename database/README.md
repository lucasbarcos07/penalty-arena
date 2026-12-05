# database

Supabase (PostgreSQL). Proyecto: `penalty-arena` (`gimcyfxkicujqxwvbdlm`, región sa-east-1).

- `supabase/migrations/`: migraciones versionadas (aplicadas en orden).
- `seed/generate-seed.ts`: genera la carga inicial de clubes desde `shared/src/clubs.ts`.
- `tests/rls_profiles.sql`: prueba de seguridad de RLS y permisos por columna.

Reglas: lectura pública de clubes, camisetas y divisiones; los usuarios solo editan columnas cosméticas de su propio perfil; estadísticas, puntos y monedas solo los escribe el servidor (service_role, Etapa 3+).
