import { ONLINE_DEFAULTS } from '@pa/shared';

export interface ServerConfig {
  port: number;
  corsOrigins: string[];
  supabaseUrl: string;
  supabasePublishableKey: string;
  /** Clave secreta de Supabase (service_role / sb_secret_…). SOLO en el servidor. */
  supabaseSecretKey: string | null;
  queueTimeoutMs: number;
  aimTimeoutMs: number;
  reconnectGraceMs: number;
  runupLeadMs: number;
  diveNetworkAllowanceMs: number;
  resultHoldMs: number;
  /** Permitir jugar online sin cuenta (las partidas con invitados no suman). */
  allowGuests: boolean;
  /** Máximo de conexiones de invitado por dirección IP. */
  maxGuestsPerIp: number;
}

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: num(env.PORT, 8080),
    corsOrigins: (env.CORS_ORIGINS ?? 'https://penalty-arena-coral.vercel.app,http://localhost:5173,http://localhost:4173')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    supabaseUrl: env.SUPABASE_URL ?? 'https://gimcyfxkicujqxwvbdlm.supabase.co',
    supabasePublishableKey: env.SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_OJiopWv-vT0DccCEuVlYnw_AP0elQ5r',
    supabaseSecretKey: env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY ?? null,
    queueTimeoutMs: num(env.QUEUE_TIMEOUT_SECONDS, ONLINE_DEFAULTS.queueTimeoutSeconds) * 1000,
    aimTimeoutMs: num(env.AIM_TIMEOUT_SECONDS, ONLINE_DEFAULTS.aimTimeoutSeconds) * 1000,
    reconnectGraceMs: num(env.RECONNECT_GRACE_SECONDS, ONLINE_DEFAULTS.reconnectGraceSeconds) * 1000,
    runupLeadMs: ONLINE_DEFAULTS.runupLeadMs,
    diveNetworkAllowanceMs: ONLINE_DEFAULTS.diveNetworkAllowanceMs,
    resultHoldMs: ONLINE_DEFAULTS.resultHoldMs,
    allowGuests: env.ALLOW_GUESTS !== 'false',
    maxGuestsPerIp: num(env.MAX_GUESTS_PER_IP, 4),
  };
}
