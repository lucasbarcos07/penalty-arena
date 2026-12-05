import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { sanitizeGear, sanitizeLook, type PlayerGear, type PlayerLook } from '@pa/shared';
import { authErrorMessage, supabase } from '../lib/supabase';

export interface Profile {
  id: string;
  username: string | null;
  avatar_id: string;
  favorite_club_id: string | null;
  preferred_kit: 'home' | 'away';
  skin_tone: string;
  hair_style: string;
  hair_color: string;
  shirt_name: string | null;
  equipped_kit: string | null;
  equipped_boots: string | null;
  equipped_celebration: string | null;
  equipped_ball: string | null;
}

/** Artículos de la tienda equipados en el perfil. */
export function profileGear(p: Profile | null): PlayerGear | null {
  if (!p) return null;
  return sanitizeGear({ kit: p.equipped_kit, boots: p.equipped_boots, celebration: p.equipped_celebration, ball: p.equipped_ball });
}

export type EquipSlot = 'kit' | 'boots' | 'celebration' | 'ball';

/** Apariencia del personaje guardada en el perfil. */
export function profileLook(p: Profile | null): PlayerLook | null {
  if (!p) return null;
  return sanitizeLook({ skin: p.skin_tone, hairStyle: p.hair_style, hairColor: p.hair_color, shirtName: p.shirt_name });
}

export interface PlayerStats {
  level: number;
  experience: number;
  matches_played: number;
  wins: number;
  losses: number;
  goals: number;
  shots: number;
  saves: number;
  shots_faced: number;
  ranking_points: number;
  ranked_matches: number;
  coins: number;
  season_titles: number;
}

export interface GuestPrefs {
  clubId: string | null;
  preferredKit: 'home' | 'away';
}

const GUEST_KEY = 'pa.guest';

function loadGuest(): GuestPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_KEY) ?? 'null') as GuestPrefs | null;
    if (v && (v.preferredKit === 'home' || v.preferredKit === 'away')) return v;
  } catch {
    /* sin almacenamiento */
  }
  return { clubId: null, preferredKit: 'home' };
}

function saveGuest(g: GuestPrefs) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(g));
  } catch {
    /* sin almacenamiento */
  }
}

export type Result = { ok: true; info?: string } | { ok: false; error: string };

interface SessionState {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  stats: PlayerStats | null;
  guest: GuestPrefs;

  init: () => Promise<void>;
  refresh: () => Promise<void>;
  signIn: (username: string, password: string) => Promise<Result>;
  signUp: (username: string, password: string) => Promise<Result>;
  updatePassword: (password: string) => Promise<Result>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<Profile, 'username' | 'avatar_id' | 'favorite_club_id' | 'preferred_kit' | 'skin_tone' | 'hair_style' | 'hair_color' | 'shirt_name' | 'equipped_kit' | 'equipped_boots' | 'equipped_celebration' | 'equipped_ball'>>) => Promise<Result>;
  usernameAvailable: (name: string) => Promise<boolean>;
  /** Artículos comprados (identificadores de la tienda). */
  inventory: string[];
  /** Monedas recibidas hoy por entrar (para mostrar el aviso), o null. */
  dailyBonus: number | null;
  dismissDailyBonus: () => void;
  buyItem: (id: string) => Promise<Result>;
  equip: (slot: EquipSlot, id: string | null) => Promise<Result>;
  setGuest: (patch: Partial<GuestPrefs>) => void;
}

/**
 * Las cuentas se crean con nombre de usuario y contraseña (sin correo).
 * Supabase Auth necesita un correo: usamos uno interno derivado del usuario,
 * en un dominio propio del juego que nunca recibe mensajes.
 */
export const INTERNAL_EMAIL_DOMAIN = 'jugadores.penalty-arena-coral.vercel.app';
export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${INTERNAL_EMAIL_DOMAIN}`;
}

export const USERNAME_RE = /^[a-zA-Z0-9_]{3,16}$/;

let initialized = false;
const dailyChecked = new Set<string>();
const PROFILE_COLS = 'id,username,avatar_id,favorite_club_id,preferred_kit,skin_tone,hair_style,hair_color,shirt_name,equipped_kit,equipped_boots,equipped_celebration,equipped_ball';

export const useSession = create<SessionState>()((set, get) => ({
  ready: false,
  session: null,
  profile: null,
  stats: null,
  guest: loadGuest(),
  inventory: [],
  dailyBonus: null,
  dismissDailyBonus: () => set({ dailyBonus: null }),

  init: async () => {
    if (initialized) return;
    initialized = true;
    const sb = supabase();
    sb.auth.onAuthStateChange((event, session) => {
      set({ session });
      if (session) void get().refresh();
      else set({ profile: null, stats: null, inventory: [], dailyBonus: null });
    });
    try {
      const { data } = await sb.auth.getSession();
      set({ session: data.session });
      if (data.session) await get().refresh();
    } finally {
      set({ ready: true });
    }
  },

  refresh: async () => {
    const uid = get().session?.user.id;
    if (!uid) return;
    const sb = supabase();
    const [p, st, inv] = await Promise.all([
      sb.from('profiles').select(PROFILE_COLS).eq('id', uid).maybeSingle(),
      sb.from('inventory').select('item_id').eq('user_id', uid),
      sb
        .from('player_statistics')
        .select('level,experience,matches_played,wins,losses,goals,shots,saves,shots_faced,ranking_points,ranked_matches,coins,season_titles')
        .eq('user_id', uid)
        .maybeSingle(),
    ]);
    const profile = (p.data as Profile | null) ?? null;
    set({
      profile,
      stats: (st.data as PlayerStats | null) ?? null,
      inventory: ((inv.data as { item_id: string }[] | null) ?? []).map((r) => r.item_id),
    });
    // Premio por entrar cada día (lo decide la base de datos; una vez por día).
    if (profile?.username && !dailyChecked.has(uid)) {
      dailyChecked.add(uid);
      const { data } = await sb.rpc('claim_daily_bonus');
      const r = data as { granted?: boolean; amount?: number; coins?: number } | null;
      if (r?.granted) {
        const stats = get().stats;
        set({ dailyBonus: r.amount ?? 20, stats: stats ? { ...stats, coins: r.coins ?? stats.coins } : stats });
      }
    }
    // Si el invitado ya había elegido club y la cuenta no tiene, se lo pasamos.
    const g = get().guest;
    if (profile && !profile.favorite_club_id && g.clubId) {
      await get().updateProfile({ favorite_club_id: g.clubId, preferred_kit: g.preferredKit });
    }
  },

  signIn: async (username, password) => {
    const name = username.trim();
    if (!USERNAME_RE.test(name)) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
    const { error } = await supabase().auth.signInWithPassword({ email: usernameToEmail(name), password });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes('invalid login credentials')) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
      return { ok: false, error: authErrorMessage(error) };
    }
    return { ok: true };
  },

  signUp: async (username, password) => {
    const name = username.trim();
    if (!USERNAME_RE.test(name)) {
      return { ok: false, error: 'El usuario debe tener entre 3 y 16 caracteres: letras, números o guion bajo.' };
    }
    if (password.length < 6) return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
    if (!(await get().usernameAvailable(name))) return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };
    const { data, error } = await supabase().auth.signUp({
      email: usernameToEmail(name),
      password,
      options: { data: { username: name } },
    });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes('already registered') || m.includes('database error')) {
        return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };
      }
      return { ok: false, error: authErrorMessage(error) };
    }
    if (!data.session) return { ok: false, error: 'No se pudo iniciar la sesión. Probá entrar con tu usuario y contraseña.' };
    return { ok: true };
  },

  updatePassword: async (password) => {
    if (password.length < 6) return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
    const { error } = await supabase().auth.updateUser({ password });
    if (error) return { ok: false, error: authErrorMessage(error) };
    return { ok: true, info: 'Contraseña actualizada.' };
  },

  signOut: async () => {
    await supabase().auth.signOut();
    set({ session: null, profile: null, stats: null });
  },

  updateProfile: async (patch) => {
    const uid = get().session?.user.id;
    if (!uid) return { ok: false, error: 'Tenés que iniciar sesión.' };
    if (patch.username !== undefined && patch.username !== null && !USERNAME_RE.test(patch.username)) {
      return { ok: false, error: 'El usuario debe tener entre 3 y 16 caracteres: letras, números o guion bajo.' };
    }
    const { data, error } = await supabase()
      .from('profiles')
      .update(patch)
      .eq('id', uid)
      .select(PROFILE_COLS)
      .single();
    if (error) {
      if (error.code === '23505') return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };
      if (error.message.includes('no_comprado')) return { ok: false, error: 'Primero tenés que comprarlo en la tienda.' };
      return { ok: false, error: authErrorMessage(error) };
    }
    set({ profile: data as Profile });
    return { ok: true };
  },

  buyItem: async (id) => {
    if (!get().session) return { ok: false, error: 'Tenés que iniciar sesión.' };
    const { data, error } = await supabase().rpc('buy_item', { p_item: id });
    if (error) {
      const m = error.message;
      if (m.includes('monedas_insuficientes')) return { ok: false, error: 'No te alcanzan las monedas.' };
      if (m.includes('ya_comprado')) return { ok: false, error: 'Ya lo tenés.' };
      if (m.includes('articulo_invalido')) return { ok: false, error: 'Ese artículo ya no está a la venta.' };
      return { ok: false, error: authErrorMessage(error) };
    }
    const r = data as { coins: number; item: string };
    const stats = get().stats;
    set({ inventory: [...get().inventory, r.item], stats: stats ? { ...stats, coins: r.coins } : stats });
    return { ok: true };
  },

  equip: async (slot, id) => {
    const col = `equipped_${slot}` as const;
    const r = await get().updateProfile({ [col]: id } as Partial<Profile>);
    return r;
  },

  usernameAvailable: async (name) => {
    if (!USERNAME_RE.test(name)) return false;
    const { data, error } = await supabase().rpc('username_available', { candidate: name });
    if (error) return false;
    // El propio nombre actual cuenta como disponible.
    if (!data && get().profile?.username?.toLowerCase() === name.toLowerCase()) return true;
    return data === true;
  },

  setGuest: (patch) => {
    const guest = { ...get().guest, ...patch };
    saveGuest(guest);
    set({ guest });
  },
}));

/** Club y camiseta elegidos: los del perfil si hay sesión; si no, los del invitado. */
export function myClubChoice(s: Pick<SessionState, 'profile' | 'guest'>): { clubId: string | null; kit: 'home' | 'away' } {
  if (s.profile) return { clubId: s.profile.favorite_club_id ?? s.guest.clubId, kit: s.profile.preferred_kit };
  return { clubId: s.guest.clubId, kit: s.guest.preferredKit };
}
