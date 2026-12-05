# Tareas de administración

Hasta que exista el panel de administración (Etapa 9), estas tareas se hacen desde el **SQL Editor** de Supabase (proyecto `penalty-arena`).

## Reiniciar la contraseña de un jugador
Reemplazá `usuario` (en minúsculas) y `NuevaClave123`:

```sql
update auth.users
set encrypted_password = extensions.crypt('NuevaClave123', extensions.gen_salt('bf')),
    updated_at = now()
where email = 'usuario@jugadores.penalty-arena-coral.vercel.app';
```

Después pasale la contraseña nueva al jugador y pedile que la cambie desde **PERFIL → CAMBIAR CONTRASEÑA**.

## Borrar una cuenta
```sql
delete from auth.users where email = 'usuario@jugadores.penalty-arena-coral.vercel.app';
```
Borra también su perfil y estadísticas (en cascada).

## Corregir colores de un club
```sql
update public.club_kits set primary_color = '#XXXXXX', secondary_color = '#XXXXXX'
where club_id = 'id-del-club' and kind = 'home';
update public.clubs set colors_need_review = false where id = 'id-del-club';
```
