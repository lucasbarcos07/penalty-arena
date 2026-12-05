import { describe, expect, it } from 'vitest';
import {
  aimToGoalPoint,
  basicKeeperDecision,
  computeLaunch,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  InvalidInputError,
  KICK_TIME,
  keeperStateAt,
  sanitizeKeeper,
  sanitizeShot,
  simulatePenalty,
  type KeeperInput,
  type ShotInput,
} from '../src';

const NO_KEEPER: KeeperInput = { diveTime: null, dirU: 0, dirV: 0 };
const shot = (aimU: number, aimV: number, power = 0.5, curve = 0): ShotInput => ({ aimU, aimV, power, curve });

describe('determinismo', () => {
  it('mismo input y misma semilla producen exactamente el mismo resultado', () => {
    const s = shot(0.6, 0.7, 0.8, 0.4);
    const k: KeeperInput = { diveTime: KICK_TIME, dirU: 0.7, dirV: 0.8 };
    const a = simulatePenalty(s, k, 12345);
    const b = simulatePenalty(s, k, 12345);
    expect(b).toEqual(a);
  });

  it('distinta semilla cambia el desvío pero no la intención', () => {
    const s = shot(0.5, 0.5, 0.9);
    const a = computeLaunch(s, 1).intendedPoint;
    const b = computeLaunch(s, 2).intendedPoint;
    expect(a).not.toEqual(b);
    expect(Math.abs(a.x - b.x)).toBeLessThan(1.5);
  });
});

describe('trayectoria y puntería', () => {
  it('con potencia baja la pelota llega muy cerca de donde se apuntó', () => {
    const target = aimToGoalPoint(0.5, 0.5);
    const r = simulatePenalty(shot(0.5, 0.5, 0.2), { diveTime: null, dirU: 0, dirV: 0 }, 7);
    // Sin arquero que se tire, el arquero parado en el centro no alcanza x≈1.8 m.
    expect(r.outcome).toBe('goal');
    expect(r.goalPlanePoint).not.toBeNull();
    expect(Math.abs(r.goalPlanePoint!.x - target.x)).toBeLessThan(0.35);
    expect(Math.abs(r.goalPlanePoint!.y - target.y)).toBeLessThan(0.35);
  });

  it('más potencia ⇒ la pelota llega antes', () => {
    const slow = simulatePenalty(shot(0.6, 0.3, 0.1), NO_KEEPER, 3);
    const fast = simulatePenalty(shot(0.6, 0.3, 0.8), NO_KEEPER, 3);
    expect(fast.decidedAt).toBeLessThan(slow.decidedAt);
  });

  it('el efecto curva la pelota hacia el lado indicado (curve > 0 ⇒ derecha del pateador = -x)', () => {
    // Arquero que se tiró muy temprano a la izquierda: ya está en el piso, fuera del camino.
    const gone: KeeperInput = { diveTime: 0, dirU: -1, dirV: 0 };
    const straight = simulatePenalty(shot(0.3, 0.6, 0.4, 0), gone, 11);
    const right = simulatePenalty(shot(0.3, 0.6, 0.4, 1), gone, 11);
    const left = simulatePenalty(shot(0.3, 0.6, 0.4, -1), gone, 11);
    expect(right.goalPlanePoint!.x).toBeLessThan(straight.goalPlanePoint!.x - 0.3);
    expect(left.goalPlanePoint!.x).toBeGreaterThan(straight.goalPlanePoint!.x + 0.3);
  });

  it('apuntar afuera termina en tiro desviado', () => {
    const r = simulatePenalty(shot(1.35, 0.5, 0.3), NO_KEEPER, 5);
    expect(r.outcome).toBe('miss');
    expect(Math.abs(r.goalPlanePoint!.x)).toBeGreaterThan(GOAL_HALF_WIDTH);
  });

  it('exceso de potencia eleva la pelota por encima del travesaño', () => {
    const r = simulatePenalty(shot(0, 0.85, 1), NO_KEEPER, 9);
    expect(r.outcome).toBe('miss');
    expect(r.goalPlanePoint!.y).toBeGreaterThan(GOAL_HEIGHT);
  });

  it('la pelota choca con el palo y queda registrado', () => {
    // Buscamos de forma determinista una semilla que pegue en el palo con este tiro.
    let found = false;
    for (let seed = 0; seed < 50 && !found; seed++) {
      const r = simulatePenalty(shot(1.03, 0.5, 0.3), NO_KEEPER, seed);
      if (r.events.some((e) => e.type === 'post')) {
        found = true;
        expect(['post', 'goal', 'miss']).toContain(r.outcome);
      }
    }
    expect(found).toBe(true);
  });

  it('la pelota dentro del arco queda contenida por la red', () => {
    const r = simulatePenalty(shot(-0.5, 0.4, 0.9), NO_KEEPER, 4);
    expect(r.outcome).toBe('goal');
    const last = r.frames[r.frames.length - 1]!;
    expect(last.z).toBeLessThanOrEqual(11 + 2);
    expect(Math.abs(last.x)).toBeLessThanOrEqual(GOAL_HALF_WIDTH);
  });
});

describe('arquero', () => {
  const lowRight = shot(0.7, 0.15, 0.5);

  it('si adivina el lado y el momento, ataja', () => {
    const r = simulatePenalty(lowRight, { diveTime: KICK_TIME, dirU: 0.75, dirV: 0.1 }, 1);
    expect(r.outcome).toBe('save');
    expect(r.events.some((e) => e.type === 'keeper-touch')).toBe(true);
  });

  it('si se tira al lado contrario, es gol', () => {
    const r = simulatePenalty(lowRight, { diveTime: KICK_TIME, dirU: -0.75, dirV: 0.1 }, 1);
    expect(r.outcome).toBe('goal');
  });

  it('si se tira demasiado temprano ya está cayendo y no llega', () => {
    const r = simulatePenalty(lowRight, { diveTime: KICK_TIME - 0.6, dirU: 0.75, dirV: 0.1 }, 1);
    expect(r.outcome).toBe('goal');
  });

  it('si se tira demasiado tarde no llega', () => {
    const r = simulatePenalty(lowRight, { diveTime: KICK_TIME + 0.5, dirU: 0.75, dirV: 0.1 }, 1);
    expect(r.outcome).toBe('goal');
  });

  it('parado en el centro ataja un tiro al medio', () => {
    const r = simulatePenalty(shot(0, 0.4, 0.4), NO_KEEPER, 2);
    expect(r.outcome).toBe('save');
  });

  it('los ángulos superiores son prácticamente inatajables con potencia controlada', () => {
    let goals = 0;
    for (let seed = 0; seed < 30; seed++) {
      const r = simulatePenalty(shot(0.9, 0.9, 0.55), { diveTime: KICK_TIME, dirU: 1, dirV: 1 }, seed);
      if (r.outcome === 'goal') goals++;
    }
    expect(goals).toBeGreaterThanOrEqual(15);
  });

  it('estado del arquero: listo → estirada → aire → caída → piso', () => {
    const k: KeeperInput = { diveTime: 1, dirU: 1, dirV: 0.2 };
    expect(keeperStateAt(k, 0.5).phase).toBe('ready');
    expect(keeperStateAt(k, 1.2).phase).toBe('diving');
    expect(keeperStateAt(k, 1.55).phase).toBe('air');
    expect(keeperStateAt(k, 1.8).phase).toBe('falling');
    expect(keeperStateAt(k, 3).phase).toBe('ground');
    expect(keeperStateAt(k, 1.55).center.x).toBeGreaterThan(2);
  });

  it('el arquero básico no recibe el tiro y es determinista', () => {
    expect(basicKeeperDecision(42)).toEqual(basicKeeperDecision(42));
    expect(basicKeeperDecision.length).toBe(1);
  });
});

describe('validación de entradas (base para el servidor)', () => {
  it('recorta valores fuera de rango', () => {
    expect(sanitizeShot({ aimU: 9, aimV: -3, power: 4, curve: -7 })).toEqual({
      aimU: 1.35,
      aimV: 0,
      power: 1,
      curve: -1,
    });
    expect(sanitizeKeeper({ diveTime: 99, dirU: 5, dirV: -1 }).dirU).toBe(1);
  });

  it('rechaza NaN, infinitos y tipos incorrectos', () => {
    expect(() => sanitizeShot({ aimU: NaN, aimV: 0, power: 0, curve: 0 })).toThrow(InvalidInputError);
    expect(() => sanitizeShot({ aimU: '1', aimV: 0, power: 0, curve: 0 })).toThrow(InvalidInputError);
    expect(() => sanitizeKeeper({ diveTime: Infinity, dirU: 0, dirV: 0 })).toThrow(InvalidInputError);
    expect(() => sanitizeShot(null)).toThrow(InvalidInputError);
  });
});
