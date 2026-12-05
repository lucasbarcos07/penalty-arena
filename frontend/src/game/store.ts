import {
  adaptSkillAfterKick,
  adaptSkillAfterMatch,
  applyKick,
  basicKeeperDecision,
  BOT_LEVEL_SKILL,
  botKeeperDecision,
  botShotDecision,
  createMatch,
  currentShooter,
  deriveSeed,
  KEEPER_LATEST_DIVE,
  recordPlayerKeeping,
  recordPlayerShot,
  simulatePenalty,
  type BotLevel,
  type MatchState,
  type PlayerIndex,
  type ShotInput,
  type ShotOutcome,
} from '@pa/game-engine';
import { getClub, resolveKits, type Club, type KitDesign } from '@pa/shared';
import { create } from 'zustand';
import { loadBotProfile, saveBotProfile, type BotProfile } from '../bot/botProfile';
import { useClubs } from '../clubs/clubsStore';
import { loadQuality, saveQuality, type QualityLevel } from '../quality/quality';
import { drillInfo, drillSetup, judgeDrill, type DrillType, type DrillVerdict } from './drills';
import { PRACTICE_OPPONENT_KIT, pickKeeperKit } from './kitUtils';
import { live, resetLiveForKick } from './live';

export type Screen = 'menu' | 'setup' | 'match' | 'clubs' | 'auth' | 'profile' | 'training';
export type Mode = 'local' | 'practice' | 'bot';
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
  successes: number;
  points: number;
}

export interface StartOptions {
  mode: Mode;
  names: [string, string];
  clubIds: [string, string | null];
  firstShooter: PlayerIndex | 'sorteo';
  /** Camiseta preferida del jugador 1 (titular/alternativa). */
  preferredKit?: 'home' | 'away';
  drill?: DrillType;
  botLevel?: BotLevel;
  /** Usar la habilidad adaptativa guardada en lugar del nivel elegido. */
  botAdaptive?: boolean;
  userId?: string | null;
}

export const PRE_RUN_LOCAL = -0.9;
export const PRE_RUN_PRACTICE = -0.4;
export const RESULT_BANNER_DELAY = 0.15;
export const NEXT_KICK_DELAY = 2.6;

const emptyPractice = (): PracticeStats => ({ kicks: 0, goals: 0, saved: 0, missed: 0, successes: 0, points: 0 });

interface GameState {
  screen: Screen;
  setupMode: Mode;
  quality: QualityLevel;
  settingsOpen: boolean;
  /** Pantalla a la que vuelve la selección de club. */
  clubsReturn: Screen;

  mode: Mode;
  drill: DrillType;
  sides: [Side, Side];
  match: MatchState;
  practice: PracticeStats;
  baseSeed: number;
  kickIndex: number;
  phase: Phase;
  curve: number;
  lastOutcome: ShotOutcome | null;
  lastVerdict: DrillVerdict | null;
  visitorUsesAway: boolean;
  /** Bot: perfil aprendido, habilidad actual y si es adaptativo. */
  bot: (BotProfile & { adaptive: boolean; userId: string | null }) | null;
  seriesDone: boolean;

  goTo: (screen: Screen) => void;
  goToMenu: () => void;
  openSetup: (mode: Mode) => void;
  openClubs: (returnTo?: Screen) => void;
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
const findClub = (id: string): Club => useClubs.getState().byId(id) ?? getClub(id);

function emptySide(name: string): Side {
  return { name, club: null, kit: DEFAULT_KIT, keeperKit: pickKeeperKit([DEFAULT_KIT]) };
}

let lastStart: StartOptions | null = null;

/** ¿Quién patea ahora? En práctica, el jugador; en "atajadas", el bot. */
export function shooterIndex(s: Pick<GameState, 'mode' | 'match' | 'drill'>): PlayerIndex {
  if (s.mode === 'practice') return s.drill === 'saves' ? 1 : 0;
  return currentShooter(s.match);
}

/** ¿El pateador actual es un bot? */
export function botShoots(s: Pick<GameState, 'mode' | 'match' | 'drill'>): boolean {
  if (s.mode === 'bot') return currentShooter(s.match) === 1;
  return s.mode === 'practice' && s.drill === 'saves';
}

/** ¿El arquero actual lo controla una persona en vivo? */
export function humanKeeps(s: Pick<GameState, 'mode' | 'match' | 'drill'>): boolean {
  return s.mode === 'local' || botShoots(s);
}

export const useGame = create<GameState>()((set, get) => ({
  screen: 'menu',
  setupMode: 'local',
  quality: loadQuality(),
  settingsOpen: false,
  clubsReturn: 'menu',

  mode: 'local',
  drill: 'free',
  sides: [emptySide('Jugador 1'), emptySide('Jugador 2')],
  match: createMatch(),
  practice: emptyPractice(),
  baseSeed: 0,
  kickIndex: 0,
  phase: 'intro',
  curve: 0,
  lastOutcome: null,
  lastVerdict: null,
  visitorUsesAway: false,
  bot: null,
  seriesDone: false,

  goTo: (screen) => set({ screen }),
  goToMenu: () => {
    resetLiveForKick();
    set({ screen: 'menu', phase: 'intro', lastOutcome: null, lastVerdict: null });
  },
  openSetup: (mode) => set({ screen: mode === 'practice' ? 'training' : 'setup', setupMode: mode }),
  openClubs: (returnTo = 'menu') => set({ screen: 'clubs', clubsReturn: returnTo }),
  setQuality: (q) => {
    saveQuality(q);
    set({ quality: q });
  },
  setSettingsOpen: (open) => set({ settingsOpen: open }),

  startMatch: (opts) => {
    lastStart = opts;
    const club0 = findClub(opts.clubIds[0]);
    const kit0 = opts.preferredKit === 'away' ? club0.away : club0.home;
    let sides: [Side, Side];
    let visitorUsesAway = false;
    let bot: GameState['bot'] = null;
    const drill = opts.mode === 'practice' ? (opts.drill ?? 'free') : 'free';

    if (opts.mode === 'local' || opts.mode === 'bot') {
      const club1 = findClub(opts.clubIds[1] ?? opts.clubIds[0]);
      const local = { ...club0, home: kit0 };
      const kits = resolveKits(local, club1);
      visitorUsesAway = kits.visitorUsesAway;
      const keeperKit = pickKeeperKit([kits.local, kits.visitor]);
      sides = [
        { name: opts.names[0], club: club0, kit: kits.local, keeperKit },
        { name: opts.names[1], club: club1, kit: kits.visitor, keeperKit },
      ];
    } else {
      const opponentKit = drill === 'saves' ? PRACTICE_OPPONENT_KIT : PRACTICE_OPPONENT_KIT;
      sides = [
        { name: opts.names[0], club: club0, kit: kit0, keeperKit: pickKeeperKit([kit0, opponentKit]) },
        {
          name: drill === 'saves' ? 'Bot pateador' : 'Arquero básico',
          club: null,
          kit: opponentKit,
          keeperKit: pickKeeperKit([kit0]),
        },
      ];
    }

    if (opts.mode === 'bot' || (opts.mode === 'practice' && drill === 'saves')) {
      const profile = loadBotProfile(opts.userId ?? null);
      const adaptive = opts.mode === 'bot' && opts.botAdaptive !== false;
      const skill = adaptive ? profile.skill : BOT_LEVEL_SKILL[opts.botLevel ?? 'intermedio'];
      bot = { ...profile, skill, adaptive, userId: opts.userId ?? null };
    }

    const baseSeed = randomSeed();
    const firstShooter: PlayerIndex =
      opts.firstShooter === 'sorteo' ? ((baseSeed & 1) as PlayerIndex) : opts.firstShooter;
    resetLiveForKick();
    const match = createMatch({ firstShooter: opts.mode === 'practice' ? 0 : firstShooter });
    const firstIsBot = opts.mode === 'bot' && currentShooter(match) === 1;
    set({
      screen: 'match',
      mode: opts.mode,
      drill,
      sides,
      visitorUsesAway,
      bot,
      match,
      practice: emptyPractice(),
      baseSeed,
      kickIndex: 0,
      curve: 0,
      lastOutcome: null,
      lastVerdict: null,
      seriesDone: false,
      phase: opts.mode === 'local' || firstIsBot || (opts.mode === 'practice' && drill === 'saves') ? 'intro' : 'aim',
    });
    prepareKick();
  },

  confirmIntro: () => {
    const s = get();
    if (s.phase !== 'intro') return;
    if (botShoots(s)) {
      // El bot ya decidió con lo aprendido hasta acá (no conoce lo que va a hacer el jugador).
      const seed = deriveSeed(s.baseSeed, s.kickIndex);
      live.shot = botShotDecision(s.bot!.model, s.bot!.skill, deriveSeed(seed, 11));
      set({ phase: 'handoff' });
      get().beginLive();
      return;
    }
    set({ phase: 'aim' });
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
    live.emptyGoal = s.mode === 'practice' && (s.drill === 'aim' || s.drill === 'power' || s.drill === 'curve');
    if (humanKeeps(s)) {
      live.keeper = { diveTime: null, dirU: 0, dirV: 0 };
    } else if (s.mode === 'bot') {
      live.keeper = botKeeperDecision(s.bot!.model, s.bot!.skill, deriveSeed(live.seed, 7));
    } else {
      live.keeper = basicKeeperDecision(deriveSeed(live.seed, 7));
    }
    live.result = simulatePenalty(live.shot, live.emptyGoal ? null : live.keeper, live.seed);
    live.t = humanKeeps(s) ? PRE_RUN_LOCAL : PRE_RUN_PRACTICE;
    live.running = true;
    set({ phase: 'live' });
  },

  keeperDive: () => {
    const s = get();
    if (!humanKeeps(s) || s.phase !== 'live' || !live.shot || !live.result) return;
    if (live.keeper.diveTime !== null) return;
    if (live.t > KEEPER_LATEST_DIVE || live.t > live.result.decidedAt) return;
    live.keeper = { diveTime: Math.max(0, live.t), dirU: live.keeperDir.u, dirV: live.keeperDir.v };
    // Recalcular es seguro: hasta `diveTime` el arquero estaba quieto en ambos casos.
    live.result = simulatePenalty(live.shot, live.keeper, live.seed);
  },

  showResult: () => {
    const s = get();
    if (s.phase !== 'live' || !live.result || !live.shot) return;
    if (live.result.outcome === 'goal') live.lastGoalAt = performance.now();
    const verdict =
      s.mode === 'practice'
        ? judgeDrill(s.drill, live.shot, live.result, { target: live.target, powerBand: live.powerBand })
        : null;
    set({ phase: 'result', lastOutcome: live.result.outcome, lastVerdict: verdict });
  },

  finishKick: () => {
    const s = get();
    if (s.phase !== 'result' || !live.result || !live.shot) return;
    const outcome = live.result.outcome;
    const shot = live.shot;
    const keeper = live.keeper;
    const kickIndex = s.kickIndex + 1;

    // El bot aprende SOLO después de que el penal terminó.
    let bot = s.bot;
    if (bot) {
      const userShot = !botShoots(s);
      const model = userShot ? recordPlayerShot(bot.model, shot, outcome) : recordPlayerKeeping(bot.model, keeper, outcome);
      const userOk = userShot ? outcome === 'goal' : outcome !== 'goal';
      const skill = bot.adaptive ? adaptSkillAfterKick(bot.skill, userOk) : bot.skill;
      bot = { ...bot, model, skill };
    }

    resetLiveForKick();

    if (s.mode === 'practice') {
      const v = s.lastVerdict;
      const p = { ...s.practice, kicks: s.practice.kicks + 1 };
      if (outcome === 'goal') p.goals++;
      else if (outcome === 'save') p.saved++;
      else p.missed++;
      if (v?.success) p.successes++;
      p.points += v?.points ?? 0;
      if (bot) persistBot(bot, false);
      const info = drillInfo(s.drill);
      const done = info.series > 0 && p.kicks >= info.series;
      set({
        practice: p,
        kickIndex,
        bot,
        phase: done ? 'finished' : s.drill === 'saves' ? 'intro' : 'aim',
        lastOutcome: null,
        lastVerdict: null,
        seriesDone: done,
      });
      if (!done) prepareKick();
      return;
    }

    const match = applyKick(s.match, outcome);
    if (bot && match.finished) {
      const won = match.winner === 0;
      bot = {
        ...bot,
        skill: bot.adaptive ? adaptSkillAfterMatch(bot.skill, won) : bot.skill,
        matches: bot.matches + 1,
        wins: bot.wins + (won ? 1 : 0),
      };
    }
    if (bot) persistBot(bot, match.finished);
    let phase: Phase = match.finished ? 'finished' : 'intro';
    if (!match.finished && s.mode === 'bot' && currentShooter(match) === 0) phase = 'aim';
    set({ match, kickIndex, bot, phase, lastOutcome: null, lastVerdict: null });
  },

  rematch: () => {
    if (lastStart) get().startMatch(lastStart);
  },
}));

/** Guarda lo aprendido. La habilidad solo se guarda en partidas adaptativas. */
function persistBot(bot: NonNullable<GameState['bot']>, _matchEnded: boolean) {
  const stored = loadBotProfile(bot.userId);
  saveBotProfile(bot.userId, {
    model: bot.model,
    skill: bot.adaptive ? bot.skill : stored.skill,
    matches: bot.matches,
    wins: bot.wins,
  });
}

/** Prepara objetivo/banda del entrenamiento para el próximo penal. */
function prepareKick() {
  const s = useGame.getState();
  if (s.mode !== 'practice') return;
  const setup = drillSetup(s.drill, deriveSeed(s.baseSeed, s.kickIndex + 1000));
  live.target = setup.target;
  live.powerBand = setup.powerBand;
}
