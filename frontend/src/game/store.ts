import {
  applyKick,
  basicKeeperDecision,
  createMatch,
  currentShooter,
  deriveSeed,
  KEEPER_LATEST_DIVE,
  simulatePenalty,
  type MatchState,
  type PlayerIndex,
  type ShotInput,
  type ShotOutcome,
} from '@pa/game-engine';
import { getClub, resolveKits, type Club, type KitDesign } from '@pa/shared';
import { create } from 'zustand';
import { loadQuality, saveQuality, type QualityLevel } from '../quality/quality';
import { PRACTICE_OPPONENT_KIT, pickKeeperKit } from './kitUtils';
import { live, resetLiveForKick } from './live';

export type Screen = 'menu' | 'setup' | 'match';
export type Mode = 'local' | 'practice';
export type Phase = 'intro' | 'aim' | 'handoff' | 'live' | 'result' | 'finished';

export interface Side {
  name: string;
  club: Club | null;
  kit: KitDesign;
  keeperKit: KitDesign;
}

export interface PracticeStats {
  kicks: number;
  goals: number;
  saved: number;
  missed: number;
}

export interface StartOptions {
  mode: Mode;
  names: [string, string];
  clubIds: [string, string | null];
  firstShooter: PlayerIndex | 'sorteo';
}

/** Cuenta previa antes de que empiece la carrera (s). */
export const PRE_RUN_LOCAL = -0.9;
export const PRE_RUN_PRACTICE = -0.4;
/** Tiempo tras decidirse el resultado hasta mostrar el cartel, y hasta pasar al siguiente penal. */
export const RESULT_BANNER_DELAY = 0.15;
export const NEXT_KICK_DELAY = 2.6;

interface GameState {
  screen: Screen;
  setupMode: Mode;
  quality: QualityLevel;
  settingsOpen: boolean;

  mode: Mode;
  sides: [Side, Side];
  match: MatchState;
  practice: PracticeStats;
  baseSeed: number;
  kickIndex: number;
  phase: Phase;
  curve: number;
  lastOutcome: ShotOutcome | null;
  visitorUsesAway: boolean;

  goToMenu: () => void;
  openSetup: (mode: Mode) => void;
  setQuality: (q: QualityLevel) => void;
  setSettingsOpen: (open: boolean) => void;

  startMatch: (opts: StartOptions) => void;
  confirmIntro: () => void;
  setCurve: (c: number) => void;
  lockShot: (shot: ShotInput) => void;
  beginLive: () => void;
  keeperDive: () => void;
  showResult: () => void;
  finishKick: () => void;
  rematch: () => void;
}

function randomSeed(): number {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0]!;
  } catch {
    return Math.floor(Math.random() * 2 ** 32);
  }
}

const DEFAULT_KIT: KitDesign = getClub('penarol').home;

function emptySide(name: string): Side {
  return { name, club: null, kit: DEFAULT_KIT, keeperKit: pickKeeperKit([DEFAULT_KIT]) };
}

let lastStart: StartOptions | null = null;

export const useGame = create<GameState>()((set, get) => ({
  screen: 'menu',
  setupMode: 'local',
  quality: loadQuality(),
  settingsOpen: false,

  mode: 'local',
  sides: [emptySide('Jugador 1'), emptySide('Jugador 2')],
  match: createMatch(),
  practice: { kicks: 0, goals: 0, saved: 0, missed: 0 },
  baseSeed: 0,
  kickIndex: 0,
  phase: 'intro',
  curve: 0,
  lastOutcome: null,
  visitorUsesAway: false,

  goToMenu: () => {
    resetLiveForKick();
    set({ screen: 'menu', phase: 'intro', lastOutcome: null });
  },
  openSetup: (mode) => set({ screen: 'setup', setupMode: mode }),
  setQuality: (q) => {
    saveQuality(q);
    set({ quality: q });
  },
  setSettingsOpen: (open) => set({ settingsOpen: open }),

  startMatch: (opts) => {
    lastStart = opts;
    const club0 = getClub(opts.clubIds[0]);
    let sides: [Side, Side];
    let visitorUsesAway = false;
    if (opts.mode === 'local') {
      const club1 = getClub(opts.clubIds[1] ?? opts.clubIds[0]);
      const kits = resolveKits(club0, club1);
      visitorUsesAway = kits.visitorUsesAway;
      const keeperKit = pickKeeperKit([kits.local, kits.visitor]);
      sides = [
        { name: opts.names[0], club: club0, kit: kits.local, keeperKit },
        { name: opts.names[1], club: club1, kit: kits.visitor, keeperKit },
      ];
    } else {
      sides = [
        { name: opts.names[0], club: club0, kit: club0.home, keeperKit: pickKeeperKit([club0.home]) },
        { name: 'Arquero básico', club: null, kit: PRACTICE_OPPONENT_KIT, keeperKit: pickKeeperKit([club0.home]) },
      ];
    }
    const baseSeed = randomSeed();
    const firstShooter: PlayerIndex =
      opts.firstShooter === 'sorteo' ? ((baseSeed & 1) as PlayerIndex) : opts.firstShooter;
    resetLiveForKick();
    set({
      screen: 'match',
      mode: opts.mode,
      sides,
      visitorUsesAway,
      match: createMatch({ firstShooter: opts.mode === 'practice' ? 0 : firstShooter }),
      practice: { kicks: 0, goals: 0, saved: 0, missed: 0 },
      baseSeed,
      kickIndex: 0,
      curve: 0,
      lastOutcome: null,
      phase: opts.mode === 'local' ? 'intro' : 'aim',
    });
  },

  confirmIntro: () => {
    if (get().phase === 'intro') set({ phase: 'aim' });
  },

  setCurve: (c) => set({ curve: Math.max(-1, Math.min(1, c)) }),

  lockShot: (shot) => {
    const s = get();
    if (s.phase !== 'aim') return;
    live.shot = shot;
    live.charging = false;
    if (s.mode === 'local') set({ phase: 'handoff' });
    else get().beginLive();
  },

  beginLive: () => {
    const s = get();
    if (!live.shot || (s.phase !== 'handoff' && s.phase !== 'aim')) return;
    live.seed = deriveSeed(s.baseSeed, s.kickIndex);
    live.keeper =
      s.mode === 'practice'
        ? basicKeeperDecision(deriveSeed(live.seed, 7))
        : { diveTime: null, dirU: 0, dirV: 0 };
    live.result = simulatePenalty(live.shot, live.keeper, live.seed);
    live.t = s.mode === 'local' ? PRE_RUN_LOCAL : PRE_RUN_PRACTICE;
    live.running = true;
    set({ phase: 'live' });
  },

  keeperDive: () => {
    const s = get();
    if (s.mode !== 'local' || s.phase !== 'live' || !live.shot || !live.result) return;
    if (live.keeper.diveTime !== null) return;
    if (live.t > KEEPER_LATEST_DIVE || live.t > live.result.decidedAt) return;
    live.keeper = { diveTime: Math.max(0, live.t), dirU: live.keeperDir.u, dirV: live.keeperDir.v };
    // Recalcular es seguro: hasta `diveTime` el arquero estaba quieto en ambos casos,
    // así que la trayectoria ya mostrada es idéntica.
    live.result = simulatePenalty(live.shot, live.keeper, live.seed);
  },

  showResult: () => {
    if (get().phase !== 'live' || !live.result) return;
    if (live.result.outcome === 'goal') live.lastGoalAt = performance.now();
    set({ phase: 'result', lastOutcome: live.result.outcome });
  },

  finishKick: () => {
    const s = get();
    if (s.phase !== 'result' || !live.result) return;
    const outcome = live.result.outcome;
    const kickIndex = s.kickIndex + 1;
    resetLiveForKick();
    if (s.mode === 'practice') {
      const p = { ...s.practice, kicks: s.practice.kicks + 1 };
      if (outcome === 'goal') p.goals++;
      else if (outcome === 'save') p.saved++;
      else p.missed++;
      set({ practice: p, kickIndex, phase: 'aim', lastOutcome: null });
      return;
    }
    const match = applyKick(s.match, outcome);
    set({ match, kickIndex, phase: match.finished ? 'finished' : 'intro', lastOutcome: null });
  },

  rematch: () => {
    if (lastStart) get().startMatch(lastStart);
  },
}));

export function shooterIndex(s: Pick<GameState, 'mode' | 'match'>): PlayerIndex {
  return s.mode === 'practice' ? 0 : currentShooter(s.match);
}
