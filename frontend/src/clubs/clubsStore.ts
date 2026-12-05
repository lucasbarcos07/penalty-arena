import { create } from 'zustand';
import { CLUBS, type Club, type KitDesign, type KitPattern } from '@pa/shared';
import { supabase } from '../lib/supabase';

export interface ClubInfo extends Club {
  crestUrl: string | null;
}

interface ClubRow {
  id: string;
  name: string;
  short_name: string;
  code: string;
  crest_url: string | null;
  colors_need_review: boolean;
  division_id: 'primera' | 'segunda';
  serie: 'A' | 'B' | null;
}
interface KitRow {
  club_id: string;
  kind: 'home' | 'away';
  pattern: KitPattern;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  shorts_color: string;
  socks_color: string;
}

const toKit = (k: KitRow): KitDesign => ({
  pattern: k.pattern,
  primary: k.primary_color,
  secondary: k.secondary_color,
  accent: k.accent_color,
  shorts: k.shorts_color,
  socks: k.socks_color,
});

const STATIC: ClubInfo[] = CLUBS.map((c) => ({ ...c, crestUrl: null }));

interface ClubsState {
  clubs: ClubInfo[];
  source: 'local' | 'servidor';
  loaded: boolean;
  load: () => Promise<void>;
  byId: (id: string | null | undefined) => ClubInfo | null;
}

/**
 * Clubes: se cargan de la base de datos (configurables por temporada).
 * Mientras tanto, o si no hay conexión, se usan los datos iniciales incluidos en el juego.
 */
export const useClubs = create<ClubsState>()((set, get) => ({
  clubs: STATIC,
  source: 'local',
  loaded: false,
  load: async () => {
    try {
      const sb = supabase();
      const [clubsRes, kitsRes] = await Promise.all([
        sb.from('clubs_current').select('id,name,short_name,code,crest_url,colors_need_review,division_id,serie'),
        sb.from('club_kits').select('club_id,kind,pattern,primary_color,secondary_color,accent_color,shorts_color,socks_color'),
      ]);
      if (clubsRes.error || kitsRes.error || !clubsRes.data?.length) throw clubsRes.error ?? kitsRes.error;
      const kits = kitsRes.data as KitRow[];
      const order = new Map(CLUBS.map((c, i) => [c.id, i]));
      const clubs = (clubsRes.data as ClubRow[])
        .map((r): ClubInfo | null => {
          const home = kits.find((k) => k.club_id === r.id && k.kind === 'home');
          const away = kits.find((k) => k.club_id === r.id && k.kind === 'away');
          if (!home || !away) return null;
          return {
            id: r.id,
            name: r.name,
            shortName: r.short_name,
            code: r.code,
            initialDivision: r.division_id,
            ...(r.serie ? { serie: r.serie } : {}),
            home: toKit(home),
            away: toKit(away),
            official: false,
            colorsNeedReview: r.colors_need_review,
            crestUrl: r.crest_url,
          };
        })
        .filter((c): c is ClubInfo => c !== null)
        .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99) || a.name.localeCompare(b.name));
      set({ clubs, source: 'servidor', loaded: true });
    } catch {
      set({ loaded: true });
    }
  },
  byId: (id) => (id ? (get().clubs.find((c) => c.id === id) ?? null) : null),
}));

/** Búsqueda sin tildes ni mayúsculas. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function searchClubs(clubs: ClubInfo[], query: string): ClubInfo[] {
  const q = normalize(query);
  if (!q) return clubs;
  return clubs.filter((c) => normalize(`${c.name} ${c.shortName} ${c.code}`).includes(q));
}
