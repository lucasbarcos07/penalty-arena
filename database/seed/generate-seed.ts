// Genera la migración de carga inicial de clubes a partir de shared/src/clubs.ts.
// Uso: npx tsx database/seed/generate-seed.ts > database/supabase/migrations/<fecha>_seed_clubes.sql
import { CLUBS } from '../../shared/src/clubs';

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const lines: string[] = [];
lines.push('-- Carga inicial (generada por database/seed/generate-seed.ts). Diseños originales, no oficiales.');
lines.push("insert into public.divisions (id, name, sort_order, club_count) values ('primera', 'Primera División', 1, 16), ('segunda', 'Segunda División', 2, 14);");
lines.push('insert into public.clubs (id, name, short_name, code, colors_need_review) values');
lines.push(CLUBS.map((c) => `  (${q(c.id)}, ${q(c.name)}, ${q(c.shortName)}, ${q(c.code)}, ${c.colorsNeedReview ? 'true' : 'false'})`).join(',\n') + ';');
lines.push('insert into public.club_kits (club_id, kind, pattern, primary_color, secondary_color, accent_color, shorts_color, socks_color) values');
lines.push(
  CLUBS.flatMap((c) =>
    (['home', 'away'] as const).map((kind) => {
      const k = c[kind];
      return `  (${q(c.id)}, '${kind}', '${k.pattern}', '${k.primary}', '${k.secondary}', '${k.accent}', '${k.shorts}', '${k.socks}')`;
    }),
  ).join(',\n') + ';',
);
lines.push('insert into public.division_memberships (club_id, division_id, serie) values');
lines.push(CLUBS.map((c) => `  (${q(c.id)}, '${c.initialDivision}', ${c.serie ? q(c.serie) : 'null'})`).join(',\n') + ';');
console.log(lines.join('\n'));
