import type { ShotOutcome } from './types';

export type PlayerIndex = 0 | 1;

export interface MatchConfig {
  /** Penales por jugador en la serie regular. */
  kicksEach: number;
  /** Terminar la serie apenas el resultado es matemáticamente irreversible. */
  earlyFinish: boolean;
  /** Quién patea primero. */
  firstShooter: PlayerIndex;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = { kicksEach: 5, earlyFinish: true, firstShooter: 0 };

export interface KickRecord {
  shooter: PlayerIndex;
  outcome: ShotOutcome;
  suddenDeath: boolean;
}

export interface MatchState {
  config: MatchConfig;
  kicks: KickRecord[];
  finished: boolean;
  winner: PlayerIndex | null;
}

export interface PlayerStats {
  kicks: number;
  goals: number;
  /** Tiros afuera o al palo. */
  misses: number;
  /** Tiros atajados POR el rival. */
  savedAgainst: number;
  /** Atajadas realizadas como arquero. */
  saves: number;
}

export function createMatch(config: Partial<MatchConfig> = {}): MatchState {
  const c = { ...DEFAULT_MATCH_CONFIG, ...config };
  if (!Number.isInteger(c.kicksEach) || c.kicksEach < 1) throw new Error('kicksEach debe ser un entero ≥ 1');
  return { config: c, kicks: [], finished: false, winner: null };
}

export const other = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);

export function currentShooter(m: MatchState): PlayerIndex {
  return m.kicks.length % 2 === 0 ? m.config.firstShooter : other(m.config.firstShooter);
}

export function currentKeeper(m: MatchState): PlayerIndex {
  return other(currentShooter(m));
}

export function score(m: MatchState): [number, number] {
  const s: [number, number] = [0, 0];
  for (const k of m.kicks) if (k.outcome === 'goal') s[k.shooter]++;
  return s;
}

export function kicksTaken(m: MatchState, p: PlayerIndex): number {
  return m.kicks.filter((k) => k.shooter === p).length;
}

export function isSuddenDeath(m: MatchState): boolean {
  const n = m.config.kicksEach;
  return kicksTaken(m, 0) >= n && kicksTaken(m, 1) >= n;
}

export function playerStats(m: MatchState, p: PlayerIndex): PlayerStats {
  const st: PlayerStats = { kicks: 0, goals: 0, misses: 0, savedAgainst: 0, saves: 0 };
  for (const k of m.kicks) {
    if (k.shooter === p) {
      st.kicks++;
      if (k.outcome === 'goal') st.goals++;
      else if (k.outcome === 'save') st.savedAgainst++;
      else st.misses++;
    } else if (k.outcome === 'save') {
      st.saves++;
    }
  }
  return st;
}

function evaluate(m: MatchState): Pick<MatchState, 'finished' | 'winner'> {
  const n = m.config.kicksEach;
  const [g0, g1] = score(m);
  const k0 = kicksTaken(m, 0);
  const k1 = kicksTaken(m, 1);

  if (k0 <= n && k1 <= n && !(k0 === n && k1 === n)) {
    // Serie regular en curso.
    if (m.config.earlyFinish) {
      const r0 = n - k0;
      const r1 = n - k1;
      if (g0 + r0 < g1) return { finished: true, winner: 1 };
      if (g1 + r1 < g0) return { finished: true, winner: 0 };
    }
    return { finished: false, winner: null };
  }

  // Fin de la serie regular o muerte súbita: se decide solo con rondas completas.
  if (k0 === k1) {
    if (g0 > g1) return { finished: true, winner: 0 };
    if (g1 > g0) return { finished: true, winner: 1 };
  }
  return { finished: false, winner: null };
}

/** Registra el resultado del penal actual. Devuelve un estado nuevo (inmutable). */
export function applyKick(m: MatchState, outcome: ShotOutcome): MatchState {
  if (m.finished) throw new Error('La partida ya terminó');
  const shooter = currentShooter(m);
  const suddenDeath = isSuddenDeath(m);
  const next: MatchState = { ...m, kicks: [...m.kicks, { shooter, outcome, suddenDeath }] };
  return { ...next, ...evaluate(next) };
}
