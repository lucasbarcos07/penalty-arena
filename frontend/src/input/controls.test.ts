import { describe, expect, it } from 'vitest';
import { AIM_U_LIMIT, aimToGoalPoint } from '@pa/game-engine';
import {
  goalPointToKeeperDir,
  goalPointToShooterAim,
  keyToDirection,
  moveAimWithKeys,
  POWER_FILL_SECONDS,
  powerFromHold,
  stepCurve,
} from './controls';

describe('controles', () => {
  it('la mira del pateador es la inversa exacta de aimToGoalPoint', () => {
    const p = aimToGoalPoint(0.4, 0.7);
    const a = goalPointToShooterAim(p.x, p.y);
    expect(a.u).toBeCloseTo(0.4, 6);
    expect(a.v).toBeCloseTo(0.7, 6);
  });

  it('la mira se limita al rango permitido', () => {
    expect(goalPointToShooterAim(50, -3)).toEqual({ u: AIM_U_LIMIT, v: 0 });
    expect(goalPointToKeeperDir(-50, 99)).toEqual({ u: -1, v: 1 });
  });

  it('la potencia crece con el tiempo presionado y se satura en 1', () => {
    expect(powerFromHold(0)).toBe(0);
    expect(powerFromHold(POWER_FILL_SECONDS / 2)).toBeCloseTo(0.5);
    expect(powerFromHold(10)).toBe(1);
  });

  it('el efecto avanza en pasos y no supera ±1', () => {
    expect(stepCurve(0, 1)).toBe(0.25);
    expect(stepCurve(1, 1)).toBe(1);
    expect(stepCurve(-0.75, -1)).toBe(-1);
  });

  it('flechas y WASD mueven la mira', () => {
    expect(keyToDirection('ArrowLeft')).toBe('left');
    expect(keyToDirection('KeyW')).toBe('up');
    expect(keyToDirection('KeyZ')).toBeNull();
    const a = moveAimWithKeys({ u: 0, v: 0.5 }, { left: false, right: true, up: true, down: false }, 0.5, { u: 1.35, vMax: 1.35 });
    expect(a.u).toBeGreaterThan(0);
    expect(a.v).toBeGreaterThan(0.5);
  });
});
