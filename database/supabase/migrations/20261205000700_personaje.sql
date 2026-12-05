-- =====================================================================
-- PENALTY ARENA · Personaje del jugador: piel, pelo y nombre en la camiseta
-- Cada usuario edita solo lo suyo (permiso por columna + política existente).
-- =====================================================================

alter table public.profiles
  add column skin_tone  text not null default 's3'
    check (skin_tone in ('s1', 's2', 's3', 's4', 's5', 's6')),
  add column hair_style text not null default 'corto'
    check (hair_style in ('corto', 'rapado', 'rulos', 'largo', 'cresta', 'rodete', 'pelado')),
  add column hair_color text not null default 'negro'
    check (hair_color in ('negro', 'castano', 'claro', 'rubio', 'colorado', 'canoso', 'platinado', 'celeste')),
  add column shirt_name text
    check (shirt_name is null or shirt_name ~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ .''-]{0,10}[A-Za-zÁÉÍÓÚÜÑáéíóúüñ.]$');

grant update (skin_tone, hair_style, hair_color, shirt_name) on public.profiles to authenticated;
