import { beforeEach, describe, expect, it } from 'vitest';
import { KICK_TIME, simulatePenalty } from '@pa/game-engine';
import { DEFAULT_GEAR, DEFAULT_LOOK, type MatchSnapshot } from '@pa/shared';
import { live } from './live';
import { AUTO_DIVE_TIME, humanKeeps, onlineSender, useGame } from './store';

const players: MatchSnapshot['players'] = [
  { userId: 'u1', username: 'Ana', avatarId: 'a01', clubId: 'penarol', kit: 'home', connected: true, guest: false, look: DEFAULT_LOOK, titles: 0, gear: DEFAULT_GEAR },
  { userId: 'u2', username: 'Beto', avatarId: 'a02', clubId: 'nacional', kit: 'home', connected: true, guest: false, look: DEFAULT_LOOK, titles: 0, gear: DEFAULT_GEAR },
];

function snap(over: Partial<MatchSnapshot> = {}): MatchSnapshot {
  return {
    matchId: 'm1', you: 0, players, kicks: [], kickIndex: 0, phase: 'aiming', shooter: 0, keeper: 1,
    score: [0, 0], deadlineMs: 15000, suddenDeath: false, ranked: true, ...over,
  };
}

const sent: { shots: unknown[]; dives: unknown[]; leaves: number } = { shots: [], dives: [], leaves: 0 };

beforeEach(() => {
  useGame.getState().goToMenu();
  sent.shots = []; sent.dives = []; sent.leaves = 0;
  onlineSender.shot = (d) => sent.shots.push(d);
  onlineSender.dive = (d) => sent.dives.push(d);
  onlineSender.leave = () => sent.leaves++;
});

describe('partida online en el cliente', () => {
  it('al recibir el estado inicial abre la partida con los dos jugadores y sus clubes', () => {
    useGame.getState().applyOnlineSnapshot(snap());
    const s = useGame.getState();
    expect(s.screen).toBe('match');
    expect(s.mode).toBe('online');
    expect(s.phase).toBe('aim');
    expect(s.sides[0].name).toBe('Ana');
    expect(s.sides[1].club?.id).toBe('nacional');
  });

  it('el pateador envía el tiro al servidor y espera (no simula localmente)', () => {
    useGame.getState().applyOnlineSnapshot(snap());
    useGame.getState().lockShot({ aimU: 0.5, aimV: 0.5, power: 0.5, curve: 0 });
    expect(sent.shots).toHaveLength(1);
    expect(useGame.getState().phase).toBe('wait');
    expect(live.result).toBeNull();
  });

  it('el arquero ve la carrera sin conocer el tiro y su estirada se envía al servidor', () => {
    useGame.getState().applyOnlineSnapshot(snap({ you: 1 }));
    expect(useGame.getState().phase).toBe('wait');
    useGame.getState().onlineRunup({ matchId: 'm1', kickIndex: 0, startsInMs: 500, latestDive: KICK_TIME + 0.08 });
    expect(useGame.getState().phase).toBe('live');
    expect(humanKeeps(useGame.getState())).toBe(true);
    expect(live.shot).toBeNull();
    live.t = 0.4;
    live.keeperDir = { u: -0.6, v: 0.4 };
    useGame.getState().keeperChoose();
    // Elegir no envía nada: la estirada sale en el remate.
    expect(sent.dives).toHaveLength(0);
    useGame.getState().executeKeeperDive();
    expect(sent.dives).toEqual([{ diveTime: AUTO_DIVE_TIME, dirU: -0.6, dirV: 0.4 }]);
    expect(AUTO_DIVE_TIME).toBeLessThanOrEqual(KICK_TIME + 0.08);
    // No se puede tirar dos veces.
    useGame.getState().executeKeeperDive();
    expect(sent.dives).toHaveLength(1);
  });

  it('después del remate ya no se acepta la estirada', () => {
    useGame.getState().applyOnlineSnapshot(snap({ you: 1 }));
    useGame.getState().onlineRunup({ matchId: 'm1', kickIndex: 0, startsInMs: 500, latestDive: KICK_TIME + 0.08 });
    live.t = KICK_TIME + 0.2;
    useGame.getState().keeperChoose();
    useGame.getState().executeKeeperDive();
    expect(sent.dives).toHaveLength(0);
  });

  it('la resolución del servidor se reproduce con la misma física (mismo resultado)', () => {
    useGame.getState().applyOnlineSnapshot(snap());
    useGame.getState().onlineRunup({ matchId: 'm1', kickIndex: 0, startsInMs: 0, latestDive: 1.08 });
    const shot = { aimU: 0.9, aimV: 0.85, power: 0.5, curve: 0 };
    const keeper = { diveTime: 0.9, dirU: -0.8, dirV: 0.5 };
    const expected = simulatePenalty(shot, keeper, 777).outcome;
    useGame.getState().onlineResolved({ matchId: 'm1', kickIndex: 0, shot, keeper, seed: 777, outcome: expected, reason: 'normal', score: [expected === 'goal' ? 1 : 0, 0] });
    expect(live.result?.outcome).toBe(expected);
  });

  it('el marcador suma el penal al mostrarse el resultado y al terminar la partida', () => {
    useGame.getState().applyOnlineSnapshot(snap());
    useGame.getState().onlineRunup({ matchId: 'm1', kickIndex: 0, startsInMs: 0, latestDive: 1.08 });
    const shot = { aimU: 0.9, aimV: 0.85, power: 0.4, curve: 0 };
    const keeper = { diveTime: null, dirU: 0, dirV: 0 };
    const outcome = simulatePenalty(shot, keeper, 5).outcome;
    useGame.getState().onlineResolved({ matchId: 'm1', kickIndex: 0, shot, keeper, seed: 5, outcome, reason: 'normal', score: [0, 0] });
    expect(useGame.getState().match.kicks).toHaveLength(0);
    live.t = live.result!.decidedAt + 0.5;
    useGame.getState().showResult();
    expect(useGame.getState().match.kicks).toHaveLength(1);
  });

  it('si el pateador no patea a tiempo se muestra como errado', () => {
    useGame.getState().applyOnlineSnapshot(snap());
    useGame.getState().onlineResolved({ matchId: 'm1', kickIndex: 0, shot: null, keeper: { diveTime: null, dirU: 0, dirV: 0 }, seed: 0, outcome: 'miss', reason: 'timeout', score: [0, 0] });
    const s = useGame.getState();
    expect(s.phase).toBe('result');
    expect(s.online?.timeoutKick).toBe(true);
  });

  it('el siguiente penal lo marca el servidor y el marcador se reconstruye', () => {
    useGame.getState().applyOnlineSnapshot(snap());
    useGame.getState().applyOnlineSnapshot(snap({ kickIndex: 1, shooter: 1, keeper: 0, kicks: [{ shooter: 0, outcome: 'goal', suddenDeath: false }], score: [1, 0] }));
    const s = useGame.getState();
    expect(s.phase).toBe('wait');
    expect(s.match.kicks).toHaveLength(1);
    expect(humanKeeps(s)).toBe(true);
  });

  it('desconexión del rival y final de la partida', () => {
    useGame.getState().applyOnlineSnapshot(snap());
    useGame.getState().setOpponentConnected(false, 30);
    expect(useGame.getState().online?.opponentAway?.graceSeconds).toBe(30);
    useGame.getState().onlineEnded({ matchId: 'm1', winner: 0, reason: 'desconexion', score: [0, 0], xp: [30, 10], saved: true, points: [16, -16], coins: [10, 4] });
    const s = useGame.getState();
    expect(s.phase).toBe('finished');
    expect(s.online?.ended?.reason).toBe('desconexion');
    expect(s.online?.opponentAway).toBeNull();
  });
});
