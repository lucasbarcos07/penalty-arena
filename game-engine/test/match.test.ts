import { describe, expect, it } from 'vitest';
import {
  applyKick,
  createMatch,
  currentShooter,
  isSuddenDeath,
  playerStats,
  score,
  type MatchState,
  type ShotOutcome,
} from '../src';

const play = (m: MatchState, outcomes: ShotOutcome[]) => outcomes.reduce(applyKick, m);

describe('reglas de la serie de penales', () => {
  it('alterna pateadores empezando por el configurado', () => {
    let m = createMatch({ firstShooter: 1 });
    expect(currentShooter(m)).toBe(1);
    m = applyKick(m, 'goal');
    expect(currentShooter(m)).toBe(0);
  });

  it('cuenta goles, fallos y atajadas', () => {
    const m = play(createMatch({ earlyFinish: false }), ['goal', 'save', 'miss', 'goal', 'post', 'save']);
    expect(score(m)).toEqual([1, 1]);
    const p0 = playerStats(m, 0);
    const p1 = playerStats(m, 1);
    expect(p0).toMatchObject({ kicks: 3, goals: 1, misses: 2, savedAgainst: 0, saves: 2 });
    expect(p1).toMatchObject({ kicks: 3, goals: 1, savedAgainst: 2, saves: 0 });
  });

  it('gana quien convierte más tras 5 penales cada uno', () => {
    const m = play(createMatch({ earlyFinish: false }), [
      'goal', 'goal', 'goal', 'goal', 'goal', 'goal', 'goal', 'goal', 'goal', 'miss',
    ]);
    expect(m.finished).toBe(true);
    expect(m.winner).toBe(0);
  });

  it('termina antes si el resultado ya es irreversible (earlyFinish)', () => {
    // P0 convierte 3, P1 falla 3 → 3-0 con 2 penales restantes para cada uno.
    const m = play(createMatch(), ['goal', 'miss', 'goal', 'miss', 'goal', 'miss']);
    expect(m.finished).toBe(true);
    expect(m.winner).toBe(0);
    expect(m.kicks).toHaveLength(6);
  });

  it('sin earlyFinish se patean los 10', () => {
    const m = play(createMatch({ earlyFinish: false }), ['goal', 'miss', 'goal', 'miss', 'goal', 'miss']);
    expect(m.finished).toBe(false);
  });

  it('empate tras 5 ⇒ muerte súbita, se decide al completar una ronda', () => {
    let m = play(createMatch(), Array<ShotOutcome>(10).fill('goal'));
    expect(m.finished).toBe(false);
    expect(isSuddenDeath(m)).toBe(true);
    m = applyKick(m, 'goal'); // P0 convierte en muerte súbita
    expect(m.finished).toBe(false); // P1 todavía puede empatar
    m = applyKick(m, 'save');
    expect(m.finished).toBe(true);
    expect(m.winner).toBe(0);
    expect(m.kicks.at(-1)!.suddenDeath).toBe(true);
  });

  it('muerte súbita continúa mientras ambos conviertan o ambos fallen', () => {
    let m = play(createMatch(), Array<ShotOutcome>(10).fill('miss'));
    m = play(m, ['goal', 'goal', 'miss', 'miss']);
    expect(m.finished).toBe(false);
    m = play(m, ['miss', 'goal']);
    expect(m.finished).toBe(true);
    expect(m.winner).toBe(1);
  });

  it('no permite patear después del final', () => {
    const m = play(createMatch(), ['goal', 'miss', 'goal', 'miss', 'goal', 'miss']);
    expect(() => applyKick(m, 'goal')).toThrow();
  });
});
