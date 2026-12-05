import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KICK_TIME } from '@pa/game-engine';
import { live } from '../game/live';
import { useGame } from '../game/store';
import { _resetSoundDirector, soundTick } from './director';
import { engine } from './sound';

const calls: string[] = [];

beforeEach(() => {
  calls.length = 0;
  _resetSoundDirector();
  for (const m of ['whistle', 'step', 'kick', 'net', 'post', 'glove', 'roar', 'groan', 'setMood'] as const) {
    vi.spyOn(engine, m).mockImplementation(((...a: unknown[]) => {
      if (m !== 'setMood') calls.push(m === 'whistle' ? `whistle:${String(a[0])}` : m);
    }) as never);
  }
});

function playKick() {
  const s = useGame.getState();
  s.startMatch({ mode: 'bot', names: ['Ana', 'Bot'], clubIds: ['penarol', 'nacional'], firstShooter: 0, botAdaptive: false, botLevel: 'principiante' });
  soundTick(useGame.getState());
  useGame.getState().lockShot({ aimU: 0.9, aimV: 0.8, power: 0.5, curve: 0 });
  const end = live.result!.decidedAt + 0.2;
  for (let t = live.t; t <= end; t += 1 / 60) {
    live.t = t;
    soundTick(useGame.getState());
  }
}

describe('sonido del penal', () => {
  it('silbato, pasos, remate y reacción de la tribuna en orden', () => {
    playKick();
    expect(calls[0]).toBe('whistle:short');
    expect(calls.filter((c) => c === 'step').length).toBeGreaterThan(2);
    const kick = calls.indexOf('kick');
    expect(kick).toBeGreaterThan(0);
    expect(calls.filter((c) => c === 'kick')).toHaveLength(1);
    const reaction = calls.findIndex((c) => c === 'roar' || c === 'groan');
    expect(reaction).toBeGreaterThan(kick);
    expect(calls.filter((c) => c === 'roar' || c === 'groan')).toHaveLength(1);
    const outcome = live.result!.outcome;
    expect(calls).toContain(outcome === 'goal' ? 'roar' : 'groan');
    if (outcome === 'goal') expect(calls).toContain('net');
    expect(KICK_TIME).toBeGreaterThan(0);
  });

  it('fuera del partido no suena nada del penal', () => {
    useGame.getState().goToMenu();
    soundTick(useGame.getState());
    expect(calls).toEqual([]);
  });
});
