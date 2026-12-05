import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Cliente de Supabase.
 * La URL y la clave PUBLICABLE son públicas por diseño: la seguridad la dan las políticas RLS
 * y los permisos por columna de la base de datos. Nunca se usa aquí la clave secreta (service_role).
 */
const DEFAULT_URL = 'https://gimcyfxkicujqxwvbdlm.supabase.co';
const DEFAULT_KEY = 'sb_publishable_OJiopWv-vT0DccCEuVlYnw_AP0elQ5r';

export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || DEFAULT_URL;
export const SUPABASE_PUBLISHABLE_KEY: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || DEFAULT_KEY;

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    });
  }
  return client;
}

/** Traduce los errores más comunes de Supabase Auth al español. */
export function authErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Tenés que confirmar tu correo antes de entrar. Revisá tu bandeja de entrada.';
  if (m.includes('user already registered')) return 'Ya existe una cuenta con ese correo. Probá iniciar sesión.';
  if (m.includes('password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('unable to validate email') || m.includes('invalid email')) return 'El correo no es válido.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Esperá unos minutos y probá de nuevo.';
  if (m.includes('provider is not enabled') || m.includes('unsupported provider'))
    return 'El inicio de sesión con Google todavía no está activado.';
  if (m.includes('duplicate key') && m.includes('username')) return 'Ese nombre de usuario ya está en uso.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'No hay conexión con el servidor. Revisá tu internet.';
  return 'Ocurrió un error. Probá de nuevo.';
}
