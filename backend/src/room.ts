import { randomUUID, randomInt } from 'node:crypto';
import {
  applyKick,
  createMatch,
  currentKeeper,
  currentShooter,
  deriveSeed,
  InvalidInputError,
  isSuddenDeath,
  KEEPER_ONLINE_LATEST_DIVE,
  KICK_TIME,
  sanitizeKeeper,
  sanitizeShot,
  score,
  simulatePenalty,
  type MatchState,
} from '@pa/game-engine';
import type {
  DiveDecision,
  EndReason,
  MatchSnapshot,
  OnlinePhase,
  ServerToClient,
  ShotDecision,
} from '@pa/shared';
import type { ServerConfig } from './config';
import type { KickLog, MatchRecord, MatchRepository, PlayerProfile } from './repo';

type Slot = 0 | 1;
const other = (s: Slot): Slot => (s === 0 ? 1 : 0);

/** Lo mínimo que la sala necesita para hablar con un jugador. */
export interface Channel {
  emit<E extends keyof ServerToClient>(event: E, ...args: Parameters<ServerToClient[E]>): void;
}

interface PlayerSlot {
  profile: PlayerProfile;
  channel: Channel | null;
  graceTimer: NodeJS.Timeout | null;
  disconnectedAt: number | null;
}

const NO_DIVE: DiveDecision = { diveTime: null, dirU: 0, dirV: 0 };

/**
 * Sala de una partida online. El servidor es la AUTORIDAD:
 * - guarda el tiro sin revelarlo hasta que el arquero decide (o vence su plazo),
 * - simula con la misma física determinista que el cliente,
 * - controla turnos, plazos, desconexiones, reconexión y abandono.
 */
export class Room {
  readonly id = randomUUID();
  private readonly players: [PlayerSlot, PlayerSlot];
  private match: MatchState = createMatch({ firstShooter: randomInt(2) as Slot });
  private readonly baseSeed = randomInt(2 ** 31);
  private kickIndex = 0;
  private phase: OnlinePhase = 'aiming';
  private pausedPhase: OnlinePhase | null = null;
  private shot: ShotDecision | null = null;
  private dive: DiveDecision | null = null;
  private runupStartAt = 0;
  private deadlineAt: number | null = null;
  private timer: NodeJS.Timeout | null = null;
  private readonly kicks: KickLog[] = [];
  private readonly startedAt = new Date();
  private ended = false;
  /** Suma a la tabla general solo si los dos jugadores tienen cuenta. */
  readonly ranked: boolean;

  constructor(
    p0: PlayerProfile,
    p1: PlayerProfile,
    private readonly cfg: ServerConfig,
    private readonly repo: MatchRepository,
    private readonly onEnded: (room: Room) => void,
    private readonly log: (msg: string, extra?: object) => void = () => {},
  ) {
    this.players = [
      { profile: p0, channel: null, graceTimer: null, disconnectedAt: null },
      { profile: p1, channel: null, graceTimer: null, disconnectedAt: null },
    ];
    this.ranked = !p0.guest && !p1.guest;
  }

  slotOf(userId: string): Slot | null {
    if (this.players[0].profile.userId === userId) return 0;
    if (this.players[1].profile.userId === userId) return 1;
    return null;
  }

  get isEnded() {
    return this.ended;
  }

  userIds(): [string, string] {
    return [this.players[0].profile.userId, this.players[1].profile.userId];
  }

  start(c0: Channel, c1: Channel) {
    this.players[0].channel = c0;
    this.players[1].channel = c1;
    this.beginAiming();
  }

  // ------------------------------------------------------------------ snapshots
  snapshotFor(slot: Slot): MatchSnapshot {
    const [g0, g1] = score(this.match);
    return {
      matchId: this.id,
      you: slot,
      players: [this.playerInfo(0), this.playerInfo(1)],
      kicks: this.match.kicks.map((k) => ({ shooter: k.shooter, outcome: k.outcome, suddenDeath: k.suddenDeath })),
      kickIndex: this.kickIndex,
      phase: this.phase,
      shooter: currentShooter(this.match),
      keeper: currentKeeper(this.match),
      score: [g0, g1],
      deadlineMs: this.deadlineAt === null ? null : Math.max(0, this.deadlineAt - Date.now()),
      suddenDeath: isSuddenDeath(this.match),
      ranked: this.ranked,
    };
  }

  private playerInfo(s: Slot) {
    const p = this.players[s];
    return {
      userId: p.profile.userId,
      username: p.profile.username ?? 'Jugador',
      avatarId: p.profile.avatarId,
      clubId: p.profile.clubId,
      kit: p.profile.kit,
      connected: p.channel !== null,
      guest: p.profile.guest,
      look: p.profile.look,
      titles: p.profile.titles,
      gear: p.profile.gear,
    };
  }

  private broadcastState() {
    for (const s of [0, 1] as const) this.players[s].channel?.emit('match:state', this.snapshotFor(s));
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(ms: number, fn: () => void) {
    this.clearTimer();
    this.timer = setTimeout(fn, Math.max(0, ms));
  }

  // ------------------------------------------------------------------ fases
  private beginAiming() {
    if (this.ended) return;
    this.phase = 'aiming';
    this.shot = null;
    this.dive = null;
    this.deadlineAt = Date.now() + this.cfg.aimTimeoutMs;
    this.schedule(this.cfg.aimTimeoutMs, () => this.onAimTimeout());
    this.broadcastState();
  }

  private beginRunup() {
    this.phase = 'runup';
    this.dive = null;
    this.runupStartAt = Date.now() + this.cfg.runupLeadMs;
    const diveDeadline = this.runupStartAt + KEEPER_ONLINE_LATEST_DIVE * 1000 + this.cfg.diveNetworkAllowanceMs;
    this.deadlineAt = diveDeadline;
    this.schedule(diveDeadline - Date.now(), () => this.resolve());
    for (const s of [0, 1] as const) {
      this.players[s].channel?.emit('match:runup', {
        matchId: this.id,
        kickIndex: this.kickIndex,
        startsInMs: this.cfg.runupLeadMs,
        latestDive: KEEPER_ONLINE_LATEST_DIVE,
      });
    }
    this.broadcastState();
  }

  private onAimTimeout() {
    if (this.phase !== 'aiming' || this.ended) return;
    // No pateó a tiempo: se cuenta como penal errado.
    this.recordKick(null, NO_DIVE, 0, 'miss', 'timeout');
    this.schedule(2000, () => this.next());
  }

  private resolve() {
    if (this.phase !== 'runup' || !this.shot || this.ended) return;
    const keeper = this.dive ?? NO_DIVE;
    const seed = deriveSeed(this.baseSeed, this.kickIndex);
    const result = simulatePenalty(this.shot, keeper, seed);
    this.recordKick(this.shot, keeper, seed, result.outcome, 'normal');
    // Siguiente penal: tiempo de la animación (remate + vuelo + festejo) visto por los clientes.
    this.schedule(this.runupStartAt + KICK_TIME * 1000 + this.cfg.resultHoldMs - Date.now(), () => this.next());
  }

  private recordKick(shot: ShotDecision | null, keeper: DiveDecision, seed: number, outcome: KickLog['outcome'], reason: 'normal' | 'timeout') {
    const shooter = currentShooter(this.match);
    const suddenDeath = isSuddenDeath(this.match);
    this.match = applyKick(this.match, outcome);
    this.kicks.push({ kickIndex: this.kickIndex, shooter, shot, keeper, seed, outcome, suddenDeath });
    this.phase = 'result';
    this.deadlineAt = null;
    const [g0, g1] = score(this.match);
    for (const s of [0, 1] as const) {
      this.players[s].channel?.emit('match:resolved', {
        matchId: this.id,
        kickIndex: this.kickIndex,
        shot,
        keeper,
        seed,
        outcome,
        reason,
        score: [g0, g1],
      });
    }
  }

  private next() {
    if (this.ended) return;
    if (this.match.finished) {
      void this.finish(this.match.winner, 'normal');
      return;
    }
    this.kickIndex += 1;
    this.beginAiming();
  }

  // ------------------------------------------------------------------ acciones
  onShot(slot: Slot, raw: unknown): string | null {
    if (this.ended || this.phase !== 'aiming') return 'No es momento de patear';
    if (currentShooter(this.match) !== slot) return 'No te toca patear';
    try {
      this.shot = sanitizeShot(raw);
    } catch (e) {
      return e instanceof InvalidInputError ? 'Tiro inválido' : 'Error';
    }
    this.beginRunup();
    return null;
  }

  onDive(slot: Slot, raw: unknown): string | null {
    if (this.ended || this.phase !== 'runup') return 'No es momento de atajar';
    if (currentKeeper(this.match) !== slot) return 'No te toca atajar';
    if (this.dive) return 'Ya te tiraste';
    let d: DiveDecision;
    try {
      d = sanitizeKeeper(raw, KEEPER_ONLINE_LATEST_DIVE);
    } catch {
      return 'Estirada inválida';
    }
    // Llegó demasiado tarde (más allá del margen de red): no cuenta.
    const deadline = this.runupStartAt + KEEPER_ONLINE_LATEST_DIVE * 1000 + this.cfg.diveNetworkAllowanceMs;
    if (Date.now() > deadline) return 'Tarde';
    this.dive = d;
    this.resolve();
    return null;
  }

  onLeave(slot: Slot) {
    if (this.ended) return;
    void this.finish(other(slot), 'abandono');
  }

  // ------------------------------------------------------------------ conexión
  detach(slot: Slot) {
    if (this.ended) return;
    const p = this.players[slot];
    p.channel = null;
    p.disconnectedAt = Date.now();
    this.log('jugador desconectado', { room: this.id, slot });
    if (this.phase !== 'paused') {
      this.pausedPhase = this.phase;
      this.phase = 'paused';
      this.clearTimer();
      this.deadlineAt = null;
    }
    const opp = this.players[other(slot)];
    opp.channel?.emit('match:opponent', { connected: false, graceSeconds: Math.round(this.cfg.reconnectGraceMs / 1000) });
    p.graceTimer = setTimeout(() => {
      // Si los dos se fueron, partida anulada; si no, gana el que quedó.
      const bothGone = this.players[0].channel === null && this.players[1].channel === null;
      void this.finish(bothGone ? null : other(slot), 'desconexion');
    }, this.cfg.reconnectGraceMs);
    this.broadcastState();
  }

  attach(slot: Slot, channel: Channel) {
    if (this.ended) return;
    const p = this.players[slot];
    p.channel = channel;
    if (p.graceTimer) clearTimeout(p.graceTimer);
    p.graceTimer = null;
    p.disconnectedAt = null;
    this.players[other(slot)].channel?.emit('match:opponent', { connected: true, graceSeconds: 0 });
    channel.emit('match:state', this.snapshotFor(slot));
    if (this.phase === 'paused' && this.players[0].channel && this.players[1].channel) this.resume();
  }

  private resume() {
    const was = this.pausedPhase;
    this.pausedPhase = null;
    if (was === 'runup' && this.shot) {
      // Se repite la carrera con el mismo tiro (el arquero vuelve a decidir).
      this.beginRunup();
    } else if (was === 'result') {
      this.phase = 'result';
      this.schedule(1000, () => this.next());
      this.broadcastState();
    } else {
      this.beginAiming();
    }
  }

  // ------------------------------------------------------------------ final
  private async finish(winner: Slot | null, reason: EndReason) {
    if (this.ended) return;
    this.ended = true;
    this.clearTimer();
    for (const p of this.players) if (p.graceTimer) clearTimeout(p.graceTimer);
    this.phase = 'ended';
    const [g0, g1] = score(this.match);
    const record: MatchRecord = {
      matchId: this.id,
      players: [this.players[0].profile, this.players[1].profile],
      kicks: this.kicks,
      score: [g0, g1],
      winner,
      reason,
      startedAt: this.startedAt,
      endedAt: new Date(),
    };
    let xp: [number, number] = [0, 0];
    let points: [number, number] | null = null;
    let coins: [number, number] | null = null;
    let saved = false;
    // Solo se registran partidas entre usuarios registrados con al menos un penal pateado.
    if (this.ranked && this.kicks.length > 0) {
      try {
        const r = await this.repo.saveMatch(record);
        xp = r.xp;
        points = r.points;
        coins = r.coins;
        saved = true;
      } catch (e) {
        this.log('error al guardar partida', { room: this.id, error: String(e) });
      }
    }
    for (const s of [0, 1] as const) {
      this.players[s].channel?.emit('match:ended', { matchId: this.id, winner, reason, score: [g0, g1], xp, saved, points, coins });
    }
    this.onEnded(this);
  }
}
