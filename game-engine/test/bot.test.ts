import { describe, expect, it } from 'vitest';
import {
  adaptSkillAfterKick,
  adaptSkillAfterMatch,
  basicKeeperDecision,
  BOT_LEVEL_SKILL,
  BOT_SKILL_MAX,
  botKeeperDecision,
  botShotDecision,
  createPlayerModel,
  KICK_TIME,
  levelFromSkill,
  recordPlayerKeeping,
  recordPlayerShot,
  shotZone,
  simulatePenalty,
  type PlayerModel,
} from '../src';

function modelShootingAlways(aimU: number, aimV: number, n = 12): PlayerModel {
  let m = createPlayerModel();
  for (let i = 0; i < n; i++) m = recordPlayerShot(m, { aimU, aimV, power: 0.5, curve: 0 }, 'goal');
  return m;
}

describe('bot: reglas básicas', () => {
  it('no recibe la decisión actual del jugador (solo modelo, habilidad y semilla)', () => {
    expect(botKeeperDecision.length).toBe(3);
    expect(botShotDecision.length).toBe(3);
  });

  it('es determinista', () => {
    const m = modelShootingAlways(0.8, 0.2);
    expect(botKeeperDecision(m, 0.7, 5)).toEqual(botKeeperDecision(m, 0.7, 5));
    expect(botShotDecision(m, 0.7, 5)).toEqual(botShotDecision(m, 0.7, 5));
  });

  it('niveles ↔ habilidad', () => {
    expect(levelFromSkill(BOT_LEVEL_SKILL.principiante)).toBe('principiante');
    expect(levelFromSkill(BOT_LEVEL_SKILL.intermedio)).toBe('intermedio');
    expect(levelFromSkill(BOT_LEVEL_SKILL.avanzado)).toBe('avanzado');
    expect(levelFromSkill(BOT_LEVEL_SKILL.experto)).toBe('experto');
  });

  it('el modelo registra zonas, potencia, precisión y resultados recientes', () => {
    let m = createPlayerModel();
    m = recordPlayerShot(m, { aimU: 0.9, aimV: 0.8, power: 0.6, curve: 0 }, 'goal');
    m = recordPlayerShot(m, { aimU: 1.3, aimV: 0.5, power: 0.4, curve: 0 }, 'miss');
    expect(m.shots).toBe(2);
    expect(m.goals).toBe(1);
    expect(m.onTarget).toBe(1);
    expect(m.shotZones[shotZone(0.9, 0.8)]).toBe(1);
    expect(m.recent).toEqual([true, false]);
  });
});

describe('bot arquero: se adapta al jugador', () => {
  const sideRate = (m: PlayerModel, skill: number) => {
    let toPositive = 0;
    const N = 300;
    for (let i = 0; i < N; i++) if (botKeeperDecision(m, skill, i).dirU > 0.3) toPositive++;
    return toPositive / N;
  };

  it('un experto explota la zona favorita del jugador', () => {
    const m = modelShootingAlways(0.85, 0.2);
    expect(sideRate(m, 0.88)).toBeGreaterThan(0.7);
  });

  it('un principiante casi no lo explota', () => {
    const m = modelShootingAlways(0.85, 0.2);
    expect(sideRate(m, 0.15)).toBeLessThan(0.5);
  });

  it('sin historial no puede explotar nada (reparte entre lados)', () => {
    const r = sideRate(createPlayerModel(), 0.88);
    expect(r).toBeGreaterThan(0.25);
    expect(r).toBeLessThan(0.6);
  });

  it('el experto ataja más que el principiante contra un jugador predecible', () => {
    const m = modelShootingAlways(0.75, 0.15);
    const saves = (skill: number) => {
      let s = 0;
      for (let i = 0; i < 200; i++) {
        const r = simulatePenalty({ aimU: 0.75, aimV: 0.15, power: 0.5, curve: 0 }, botKeeperDecision(m, skill, i), i);
        if (r.outcome === 'save') s++;
      }
      return s;
    };
    expect(saves(0.88)).toBeGreaterThan(saves(0.15) + 20);
  });

  it('nunca es imposible: contra tiros variados al ángulo, el experto recibe goles', () => {
    let goals = 0;
    const N = 200;
    let m = createPlayerModel();
    for (let i = 0; i < N; i++) {
      const u = i % 2 ? 0.9 : -0.9;
      const shot = { aimU: u, aimV: 0.85, power: 0.55, curve: 0 };
      const r = simulatePenalty(shot, botKeeperDecision(m, BOT_SKILL_MAX, i), i);
      if (r.outcome === 'goal') goals++;
      m = recordPlayerShot(m, shot, r.outcome);
    }
    expect(goals / N).toBeGreaterThan(0.4);
  });
});

describe('bot pateador', () => {
  const goalRate = (skill: number) => {
    let g = 0;
    const N = 300;
    for (let i = 0; i < N; i++) {
      const r = simulatePenalty(botShotDecision(createPlayerModel(), skill, i), basicKeeperDecision(i * 7 + 1), i);
      if (r.outcome === 'goal') g++;
    }
    return g / N;
  };

  it('el experto convierte más que el principiante', () => {
    expect(goalRate(0.88)).toBeGreaterThan(goalRate(0.15) + 0.1);
  });

  it('evita el lado al que el jugador siempre se tira', () => {
    let m = createPlayerModel();
    for (let i = 0; i < 10; i++) m = recordPlayerKeeping(m, { diveTime: KICK_TIME, dirU: 0.9, dirV: 0.3 }, 'save');
    let toNegative = 0;
    let toFavored = 0;
    for (let i = 0; i < 300; i++) {
      const u = botShotDecision(m, 0.88, i).aimU;
      if (u < -0.3) toNegative++;
      if (u > 0.3) toFavored++;
    }
    expect(toFavored / 300).toBeLessThan(0.15);
    expect(toNegative / 300).toBeGreaterThan(0.45);
  });
});

describe('adaptación progresiva', () => {
  it('sube si el jugador gana y baja si pierde, dentro de los límites', () => {
    expect(adaptSkillAfterMatch(0.5, true)).toBeGreaterThan(0.5);
    expect(adaptSkillAfterMatch(0.5, false)).toBeLessThan(0.5);
    expect(adaptSkillAfterKick(0.5, true)).toBeGreaterThan(0.5);
    let s = 0.5;
    for (let i = 0; i < 100; i++) s = adaptSkillAfterMatch(s, true);
    expect(s).toBe(BOT_SKILL_MAX);
    for (let i = 0; i < 100; i++) s = adaptSkillAfterMatch(s, false);
    expect(s).toBeGreaterThan(0);
  });
});
