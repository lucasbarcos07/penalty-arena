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
  KICK_TIME,
  recordPlayerKeeping,
  recordPlayerShot,
  simulatePenalty,
  type BotLevel,
  type MatchState,
  type PlayerIndex,
  type ShotInput,
  type ShotOutcome,
} from '@pa/game-engine';
import {
  DEFAULT_GEAR,
  sanitizeGear,
  shopItemOfKind,
  type PlayerGear,
  lookFromSeed,
  sanitizeLook,
  type PlayerLook,
  getClub,
  resolveKits,
  type Club,
  type DiveDecision,
  type EndedEvent,
  type KitDesign,
  type MatchSnapshot,
  type ResolvedEvent,
  type RunupEvent,
  type ShotDecision,
} from '@pa/shared';
import { create } from 'zustand';
import { loadBotProfile, saveBotProfile, type BotProfile } from '../bot/botProfile';
import { useClubs } from '../clubs/clubsStore';
import { loadQuality, saveQuality, type QualityLevel } from '../quality/quality';
import { drillInfo, drillSetup, judgeDrill, type DrillType, type DrillVerdict } from './drills';
import { PRACTICE_OPPONENT_KIT, pickKeeperKit } from './kitUtils';
import { live, resetLiveForKick } from './live';

export type Screen = 'menu' | 'setup' | 'match' | 'clubs' | 'auth' | 'profile' | 'training' | 'online' | 'ranking' | 'character' | 'shop';
export type RankingTab = 'players' | 'clubs' | 'champions';
export type Mode = 'local' | 'practice' | 'bot' | 'online';
export type Phase = 'intro' | 'aim' | 'wait' | 'handoff' | 'live' | 'result' | 'finished';

export interface Side {
  name: string;
  club: Club | null;
  kit: KitDesign;
  keeperKit: KitDesign;
  /** Apariencia del jugador (piel, pelo). */
  look: PlayerLook;
  /** Nombre en la espalda de la camiseta. */
  shirtName: string;
  /** Temporadas ganadas (estrellas sobre el escudo). */
  titles: number;
  /** Artículos de la tienda que lleva puestos. */
  gear: PlayerGear;
}

/** Camiseta especial de la tienda, si el jugador tiene una equipada. */
function specialKit(gear: PlayerGear | null | undefined): KitDesign | null {
  return shopItemOfKind(gear?.kit, 'kit')?.design ?? null;
}

/** Nombre para la camiseta: el elegido por el jugador o, si no, su nombre (máx. 12 letras). */
export function shirtNameFor(look: PlayerLook, name: string): string {
  return (look.shirtName ?? name).trim().slice(0, 12);
}

function withLook(name: string, look: PlayerLook | null | undefined, seed: string, titles = 0, gear: PlayerGear | null = null) {
  const l = look ? sanitizeLook(look) : lookFromSeed(seed);
  return { look: l, shirtName: shirtNameFor(l, name), titles: Math.max(0, Math.floor(titles)), gear: sanitizeGear(gear ?? DEFAULT_GEAR) };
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
  /** Apariencia de cada jugador (null: se genera una a partir del nombre). */
  looks?: [PlayerLook | null, PlayerLook | null];
  /** Temporadas ganadas por cada jugador. */
  titles?: [number, number];
  /** Artículos de la tienda de cada jugador. */
  gear?: [PlayerGear | null, PlayerGear | null];
}

export const PRE_RUN_LOCAL = -0.9;
export const PRE_RUN_PRACTICE = -0.4;
export const RESULT_BANNER_DELAY = 0.15;
export const NEXT_KICK_DELAY = 2.6;
/** El arquero controlado por una persona se tira solo, justo en el remate. */
export const AUTO_DIVE_TIME = KICK_TIME - 0.05;

const emptyPractice = (): PracticeStats => ({ kicks: 0, goals: 0, saved: 0, missed: 0, successes: 0, points: 0 });

export interface GameState {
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
  /** Estado de la partida online (null fuera de online). */
  online: OnlineMatchInfo | null;

  goTo: (screen: Screen) => void;
  goToMenu: () => void;
  openSetup: (mode: Mode) => void;
  openClubs: (returnTo?: Screen) => void;
  rankingTab: RankingTab;
  openRanking: (tab: RankingTab) => void;
  characterReturn: Screen;
  openCharacter: (returnTo?: Screen) => void;
  setQuality: (q: QualityLevel) => void;
  setSettingsOpen: (open: boolean) => void;

  startMatch: (opts: StartOptions) => void;
  confirmIntro: () => void;
  setCurve: (c: number) => void;
  lockShot: (shot: ShotInput) => void;
  beginLive: () => void;
  /** Elige hacia dónde se va a tirar el arquero (se puede cambiar hasta el remate). */
  keeperChoose: () => void;
  /** Ejecuta la estirada en el remate (la llama el director de la partida). */
  executeKeeperDive: () => void;
  showResult: () => void;
  finishKick: () => void;
  rematch: () => void;

  applyOnlineSnapshot: (snap: MatchSnapshot) => void;
  onlineRunup: (e: RunupEvent) => void;
  onlineResolved: (e: ResolvedEvent) => void;
  onlineEnded: (e: EndedEvent) => void;
  setOpponentConnected: (connected: boolean, graceSeconds: number) => void;
}

export interface OnlineMatchInfo {
  matchId: string;
  you: PlayerIndex;
  kickIndex: number;
  serverPhase: MatchSnapshot['phase'];
  /** performance.now() en el que vence la decisión actual. */
  deadlineAt: number | null;
  latestDive: number;
  /** Tiro propio enviado (para animar mientras llega la resolución). */
  myShot: ShotDecision | null;
  opponentAway: { since: number; graceSeconds: number } | null;
  ended: EndedEvent | null;
  timeoutKick: boolean;
  /** Resultado del penal en curso, que se suma al marcador al mostrarse. */
  pendingOutcome: ShotOutcome | null;
  /** La partida suma a la tabla general (los dos con cuenta). */
  ranked: boolean;
}

/** Envío de decisiones al servidor (lo registra el cliente online para evitar dependencias circulares). */
export const onlineSender: { shot: (d: ShotDecision) => void; dive: (d: DiveDecision) => void; leave: () => void } = {
  shot: () => {},
  dive: () => {},
  leave: () => {},
};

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
  return { name, club: null, kit: DEFAULT_KIT, keeperKit: pickKeeperKit([DEFAULT_KIT]), ...withLook(name, null, name) };
}

let lastStart: StartOptions | null = null;

/** ¿Quién patea ahora? En práctica, el jugador; en "atajadas", el bot. */
export function shooterIndex(s: Pick<GameState, 'mode' | 'match' | 'drill'>): PlayerIndex {
  if (s.mode === 'practice') return s.drill === 'saves' ? 1 : 0;
  return currentShooter(s.match);
}

/** ¿El pateador actual es un bot? */
export function botShoots(s: Pick<GameState, 'mode' | 'match' | 'drill'>): boolean {
  if (s.mode === 'online') return false;
  if (s.mode === 'bot') return currentShooter(s.match) === 1;
  return s.mode === 'practice' && s.drill === 'saves';
}

/** ¿El arquero actual lo controla una persona en vivo? */
export function humanKeeps(s: Pick<GameState, 'mode' | 'match' | 'drill'> & { online?: OnlineMatchInfo | null }): boolean {
  if (s.mode === 'online') return !!s.online && currentShooter(s.match) !== s.online.you;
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
  online: null,

  goTo: (screen) => set({ screen }),
  goToMenu: () => {
    resetLiveForKick();
    set({ screen: 'menu', phase: 'intro', lastOutcome: null, lastVerdict: null, online: null });
  },
  openSetup: (mode) => set({ screen: mode === 'practice' ? 'training' : 'setup', setupMode: mode }),
  openClubs: (returnTo = 'menu') => set({ screen: 'clubs', clubsReturn: returnTo }),
  rankingTab: 'players',
  characterReturn: 'menu',
  openCharacter: (returnTo = 'menu') => set({ screen: 'character', characterReturn: returnTo }),
  openRanking: (tab) => set({ screen: 'ranking', rankingTab: tab }),
  setQuality: (q) => {
    saveQuality(q);
    set({ quality: q });
  },
  setSettingsOpen: (open) => set({ settingsOpen: open }),

  startMatch: (opts) => {
    lastStart = opts;
    const club0 = findClub(opts.clubIds[0]);
    const kit0 = specialKit(opts.gear?.[0]) ?? (opts.preferredKit === 'away' ? club0.away : club0.home);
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
        { name: opts.names[0], club: club0, kit: kits.local, keeperKit, ...withLook(opts.names[0], opts.looks?.[0], `p0-${opts.names[0]}`, opts.titles?.[0], opts.gear?.[0]) },
        {
          name: opts.names[1],
          club: club1,
          kit: kits.visitor,
          keeperKit,
          ...withLook(opts.names[1], opts.looks?.[1], `p1-${opts.names[1]}-${club1.id}`, opts.titles?.[1], opts.gear?.[1]),
          ...(opts.mode === 'bot' ? { shirtName: 'BOT' } : {}),
        },
      ];
    } else {
      const opponentKit = drill === 'saves' ? PRACTICE_OPPONENT_KIT : PRACTICE_OPPONENT_KIT;
      sides = [
        { name: opts.names[0], club: club0, kit: kit0, keeperKit: pickKeeperKit([kit0, opponentKit]), ...withLook(opts.names[0], opts.looks?.[0], `p0-${opts.names[0]}`, opts.titles?.[0], opts.gear?.[0]) },
        {
          name: drill === 'saves' ? 'Bot pateador' : 'Arquero básico',
          club: null,
          kit: opponentKit,
          keeperKit: pickKeeperKit([kit0]),
          ...withLook('', null, 'entrenador'),
          shirtName: '',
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
    if (s.mode === 'online') {
      onlineSender.shot(shot);
      set({ phase: 'wait', online: s.online ? { ...s.online, myShot: shot } : null });
      return;
    }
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

  keeperChoose: () => {
    const s = get();
    if (!humanKeeps(s) || s.phase !== 'live' || live.keeper.diveTime !== null) return;
    // Se puede elegir (y cambiar) la dirección hasta el remate.
    if (live.t >= AUTO_DIVE_TIME) return;
    live.keeperChoice = { u: live.keeperDir.u, v: live.keeperDir.v };
  },

  executeKeeperDive: () => {
    const s = get();
    if (!humanKeeps(s) || s.phase !== 'live' || !live.keeperChoice || live.keeper.diveTime !== null) return;
    const d = { diveTime: AUTO_DIVE_TIME, dirU: live.keeperChoice.u, dirV: live.keeperChoice.v };
    if (s.mode === 'online') {
      if (!s.online) return;
      live.keeper = d;
      onlineSender.dive(d);
      return;
    }
    if (!live.shot || !live.result) return;
    live.keeper = d;
    // Recalcular es seguro: hasta `diveTime` el arquero estaba quieto en ambos casos.
    live.result = simulatePenalty(live.shot, live.keeper, live.seed);
  },

  showResult: () => {
    const s = get();
    if (s.phase !== 'live' || !live.result || !live.shot) return;
    if (s.mode === 'online' && s.online?.pendingOutcome) {
      // El marcador se actualiza recién cuando se ve el resultado.
      set({ match: applyKick(s.match, s.online.pendingOutcome), online: { ...s.online, pendingOutcome: null } });
    }
    if (live.result.outcome === 'goal') live.lastGoalAt = performance.now();
    const verdict =
      s.mode === 'practice'
        ? judgeDrill(s.drill, live.shot, live.result, { target: live.target, powerBand: live.powerBand })
        : null;
    set({ phase: 'result', lastOutcome: live.result.outcome, lastVerdict: verdict });
  },

  finishKick: () => {
    const s = get();
    // En online el siguiente penal lo decide el servidor.
    if (s.mode === 'online') return;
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

  applyOnlineSnapshot: (snap) => {
    const s = get();
    const firstShooter = (snap.kicks[0]?.shooter ?? snap.shooter) as PlayerIndex;
    let match = createMatch({ firstShooter });
    for (const k of snap.kicks) match = applyKick(match, k.outcome);
    const isNewMatch = s.online?.matchId !== snap.matchId;
    let sides = s.sides;
    if (isNewMatch) {
      const c0 = findClub(snap.players[0].clubId ?? 'penarol');
      const c1 = findClub(snap.players[1].clubId ?? 'nacional');
      const k0 = specialKit(snap.players[0].gear) ?? c0[snap.players[0].kit];
      const k1 = specialKit(snap.players[1].gear) ?? c1[snap.players[1].kit];
      const kits = resolveKits({ ...c0, home: k0 }, { ...c1, home: k1, away: k1 === c1.home ? c1.away : c1.home });
      const keeperKit = pickKeeperKit([kits.local, kits.visitor]);
      sides = [
        { name: snap.players[0].username, club: c0, kit: kits.local, keeperKit, ...withLook(snap.players[0].username, snap.players[0].look, snap.players[0].userId, snap.players[0].titles, snap.players[0].gear) },
        { name: snap.players[1].username, club: c1, kit: kits.visitor, keeperKit, ...withLook(snap.players[1].username, snap.players[1].look, snap.players[1].userId, snap.players[1].titles, snap.players[1].gear) },
      ];
    }
    const prev = s.online;
    const newKick = isNewMatch || !prev || prev.kickIndex !== snap.kickIndex;
    const online: OnlineMatchInfo = {
      matchId: snap.matchId,
      you: snap.you,
      kickIndex: snap.kickIndex,
      serverPhase: snap.phase,
      deadlineAt: snap.deadlineMs === null ? null : performance.now() + snap.deadlineMs,
      latestDive: prev?.latestDive ?? 1.08,
      myShot: newKick ? null : (prev?.myShot ?? null),
      opponentAway: isNewMatch ? null : (prev?.opponentAway ?? null),
      ended: null,
      timeoutKick: newKick ? false : (prev?.timeoutKick ?? false),
      pendingOutcome: newKick ? null : (prev?.pendingOutcome ?? null),
      ranked: snap.ranked,
    };
    let phase = s.phase;
    if (snap.phase === 'aiming' && (newKick || s.mode !== 'online' || (s.phase !== 'aim' && s.phase !== 'wait'))) {
      resetLiveForKick();
      phase = snap.shooter === snap.you ? 'aim' : 'wait';
    } else if (isNewMatch) {
      phase = 'wait';
    }
    set({
      screen: 'match',
      mode: 'online',
      drill: 'free',
      bot: null,
      match,
      sides,
      online,
      phase,
      ...(isNewMatch ? { kickIndex: 0, curve: 0, lastOutcome: null, lastVerdict: null } : {}),
    });
  },

  onlineRunup: (e) => {
    const s = get();
    if (!s.online || e.matchId !== s.online.matchId) return;
    live.running = true;
    live.t = -e.startsInMs / 1000;
    live.result = null;
    live.emptyGoal = false;
    live.keeper = { diveTime: null, dirU: 0, dirV: 0 };
    live.shot = s.online.myShot;
    set({ phase: 'live', online: { ...s.online, latestDive: e.latestDive, deadlineAt: null } });
  },

  onlineResolved: (e) => {
    const s = get();
    if (!s.online || e.matchId !== s.online.matchId) return;
    const behind = s.match.kicks.length === e.kickIndex && !s.match.finished;
    if (!e.shot) {
      resetLiveForKick();
      set({
        phase: 'result',
        lastOutcome: 'miss',
        lastVerdict: null,
        match: behind ? applyKick(s.match, 'miss') : s.match,
        online: { ...s.online, timeoutKick: true, deadlineAt: null, pendingOutcome: null },
      });
      return;
    }
    if (behind) set({ online: { ...s.online, pendingOutcome: e.outcome } });
    live.shot = e.shot;
    live.keeper = e.keeper;
    live.seed = e.seed;
    live.result = simulatePenalty(e.shot, e.keeper, e.seed);
    if (live.result.outcome !== e.outcome) console.warn('Resultado distinto al del servidor', live.result.outcome, e.outcome);
    if (!live.running) {
      live.running = true;
      live.t = live.result.decidedAt;
      set({ phase: 'live' });
    }
  },

  onlineEnded: (e) => {
    const s = get();
    if (!s.online || e.matchId !== s.online.matchId) return;
    live.running = false;
    const match = s.online.pendingOutcome && !s.match.finished ? applyKick(s.match, s.online.pendingOutcome) : s.match;
    set({ phase: 'finished', match, online: { ...s.online, ended: e, opponentAway: null, deadlineAt: null, pendingOutcome: null } });
  },

  setOpponentConnected: (connected, graceSeconds) => {
    const s = get();
    if (!s.online) return;
    set({ online: { ...s.online, opponentAway: connected ? null : { since: performance.now(), graceSeconds } } });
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
