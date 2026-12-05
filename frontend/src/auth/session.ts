import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { authErrorMessage, supabase, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../lib/supabase';

export interface Profile {
  id: string;
  username: string | null;
  avatar_id: string;
  favorite_club_id: string | null;
  preferred_kit: 'home' | 'away';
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
  /** El usuario llegó desde el enlace de "recuperar contraseña". */
  recovering: boolean;

  init: () => Promise<void>;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (email: string, password: string) => Promise<Result>;
  signInWithGoogle: () => Promise<Result>;
  sendPasswordReset: (email: string) => Promise<Result>;
  updatePassword: (password: string) => Promise<Result>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<Profile, 'username' | 'avatar_id' | 'favorite_club_id' | 'preferred_kit'>>) => Promise<Result>;
  usernameAvailable: (name: string) => Promise<boolean>;
  setGuest: (patch: Partial<GuestPrefs>) => void;
}

/** Consulta la configuración pública de Supabase Auth para saber si Google está activado. */
export async function googleEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
    if (!res.ok) return false;
    const json = (await res.json()) as { external?: Record<string, boolean> };
    return json.external?.google === true;
  } catch {
    return false;
  }
}

export const USERNAME_RE = /^[a-zA-Z0-9_]{3,16}$/;

let initialized = false;

export const useSession = create<SessionState>()((set, get) => ({
  ready: false,
  session: null,
  profile: null,
  stats: null,
  guest: loadGuest(),
  recovering: false,

  init: async () => {
    if (initialized) return;
    initialized = true;
    const sb = supabase();
    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') set({ recovering: true });
      set({ session });
      if (session) void get().refresh();
      else set({ profile: null, stats: null });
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
    const [p, st] = await Promise.all([
      sb.from('profiles').select('id,username,avatar_id,favorite_club_id,preferred_kit').eq('id', uid).maybeSingle(),
      sb
        .from('player_statistics')
        .select('level,experience,matches_played,wins,losses,goals,shots,saves,shots_faced')
        .eq('user_id', uid)
        .maybeSingle(),
    ]);
    const profile = (p.data as Profile | null) ?? null;
    set({ profile, stats: (st.data as PlayerStats | null) ?? null });
    // Si el invitado ya había elegido club y la cuenta no tiene, se lo pasamos.
    const g = get().guest;
    if (profile && !profile.favorite_club_id && g.clubId) {
      await get().updateProfile({ favorite_club_id: g.clubId, preferred_kit: g.preferredKit });
    }
  },

  signIn: async (email, password) => {
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    return error ? { ok: false, error: authErrorMessage(error) } : { ok: true };
  },

  signUp: async (email, password) => {
    const { data, error } = await supabase().auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) return { ok: false, error: authErrorMessage(error) };
    if (!data.session) {
      return { ok: true, info: 'Te enviamos un correo para confirmar tu cuenta. Abrí el enlace y volvé a iniciar sesión.' };
    }
    return { ok: true };
  },

  signInWithGoogle: async () => {
    // Si el proveedor no está activado, Supabase devuelve una página de error en JSON:
    // lo comprobamos antes de redirigir para mostrar un mensaje claro.
    if (!(await googleEnabled())) {
      return { ok: false, error: 'El inicio de sesión con Google todavía no está activado. Por ahora usá tu correo.' };
    }
    const { error } = await supabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return error ? { ok: false, error: authErrorMessage(error) } : { ok: true };
  },

  sendPasswordReset: async (email) => {
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    return error
      ? { ok: false, error: authErrorMessage(error) }
      : { ok: true, info: 'Si existe una cuenta con ese correo, te llegará un enlace para elegir una contraseña nueva.' };
  },

  updatePassword: async (password) => {
    const { error } = await supabase().auth.updateUser({ password });
    if (error) return { ok: false, error: authErrorMessage(error) };
    set({ recovering: false });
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
      .select('id,username,avatar_id,favorite_club_id,preferred_kit')
      .single();
    if (error) {
      if (error.code === '23505') return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };
      return { ok: false, error: authErrorMessage(error) };
    }
    set({ profile: data as Profile });
    return { ok: true };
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
