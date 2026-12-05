import type { PlayerLook } from './look';
import type { PlayerGear } from './shop';
/**
 * Protocolo Socket.IO de PENALTY ARENA (Etapa 3).
 * Tipos compartidos por el servidor (backend/) y el cliente (frontend/).
 * El servidor es la autoridad: el cliente solo envía decisiones (tiro / estirada).
 */

export interface ShotDecision {
  aimU: number;
  aimV: number;
  power: number;
  curve: number;
}

export interface DiveDecision {
  diveTime: number | null;
  dirU: number;
  dirV: number;
}

export type OnlineOutcome = 'goal' | 'save' | 'miss' | 'post';

export interface OnlinePlayer {
  userId: string;
  username: string;
  avatarId: string;
  clubId: string | null;
  kit: 'home' | 'away';
  connected: boolean;
  /** Jugador sin cuenta: no suma puntos. */
  guest: boolean;
  /** Apariencia del personaje. */
  look: PlayerLook;
  /** Temporadas ganadas (estrellas sobre el escudo). */
  titles: number;
  /** Artículos de la tienda que lleva puestos. */
  gear: PlayerGear;
}

export interface OnlineKick {
  shooter: 0 | 1;
  outcome: OnlineOutcome;
  suddenDeath: boolean;
}

export type OnlinePhase = 'aiming' | 'runup' | 'result' | 'paused' | 'ended';

export interface MatchSnapshot {
  matchId: string;
  /** Índice del jugador que recibe este snapshot. */
  you: 0 | 1;
  players: [OnlinePlayer, OnlinePlayer];
  kicks: OnlineKick[];
  kickIndex: number;
  phase: OnlinePhase;
  shooter: 0 | 1;
  keeper: 0 | 1;
  score: [number, number];
  /** Milisegundos que quedan para la decisión actual (null si no corre reloj). */
  deadlineMs: number | null;
  suddenDeath: boolean;
  /** true si la partida suma a la tabla general (los dos jugadores registrados). */
  ranked: boolean;
}

export interface RunupEvent {
  matchId: string;
  kickIndex: number;
  /** En cuántos ms (desde que el servidor envió el mensaje) empieza la carrera (t = 0). */
  startsInMs: number;
  /** Último momento válido para tirarse (segundos de la línea de tiempo). */
  latestDive: number;
}

export interface ResolvedEvent {
  matchId: string;
  kickIndex: number;
  shot: ShotDecision | null;
  keeper: DiveDecision;
  seed: number;
  outcome: OnlineOutcome;
  /** 'timeout' cuando el pateador no pateó a tiempo. */
  reason: 'normal' | 'timeout';
  score: [number, number];
}

export type EndReason = 'normal' | 'abandono' | 'desconexion';

export interface EndedEvent {
  matchId: string;
  winner: 0 | 1 | null;
  reason: EndReason;
  score: [number, number];
  /** Experiencia ganada por cada jugador (si la partida se registró). */
  xp: [number, number];
  saved: boolean;
  /** Puntos de ranking ganados o perdidos por cada jugador (null si no hubo puntos). */
  points: [number, number] | null;
  /** Monedas ganadas por cada jugador (null si la partida no suma). */
  coins: [number, number] | null;
}

export interface QueueStatus {
  waitingSeconds: number;
  timeoutSeconds: number;
  playersOnline: number;
}

export interface OpponentStatus {
  connected: boolean;
  graceSeconds: number;
}

export interface ServerError {
  code: string;
  message: string;
}

export interface ServerToClient {
  session: (s: { userId: string; username: string; guest: boolean }) => void;
  'queue:status': (s: QueueStatus) => void;
  'queue:timeout': () => void;
  'queue:left': () => void;
  'match:state': (s: MatchSnapshot) => void;
  'match:runup': (e: RunupEvent) => void;
  'match:resolved': (e: ResolvedEvent) => void;
  'match:opponent': (e: OpponentStatus) => void;
  'match:ended': (e: EndedEvent) => void;
  'server:error': (e: ServerError) => void;
}

export interface ClientToServer {
  'queue:join': () => void;
  'queue:leave': () => void;
  'match:shot': (d: ShotDecision) => void;
  'match:dive': (d: DiveDecision) => void;
  'match:leave': () => void;
}

/** Datos con los que se conecta un invitado (sin cuenta). */
export interface GuestHandshake {
  /** Identificador aleatorio guardado en el dispositivo (para reconectar). */
  guestId: string;
  clubId?: string | null;
  kit?: 'home' | 'away';
}

export const GUEST_ID_RE = /^[a-zA-Z0-9-]{16,64}$/;

/** Nombre visible de un invitado, derivado de su identificador. */
export function guestName(guestId: string): string {
  const tail = guestId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
  return `Invitado ${tail}`;
}

/** Tiempos por defecto (el servidor puede configurarlos). */
export const ONLINE_DEFAULTS = {
  queueTimeoutSeconds: 45,
  aimTimeoutSeconds: 15,
  reconnectGraceSeconds: 30,
  runupLeadMs: 900,
  /** Margen de red para recibir la estirada después del remate. */
  diveNetworkAllowanceMs: 600,
  /** Pausa después de cada resultado antes del siguiente penal (ms desde el remate). */
  resultHoldMs: 3200,
} as const;
