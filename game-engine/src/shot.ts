import {
  BALL_RADIUS,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_LINE_Z,
  OVERPOWER_LIFT,
  OVERPOWER_THRESHOLD,
  SHOT_MAX_SPEED,
  SHOT_MIN_SPEED,
  SHOT_SPREAD_BASE,
  SHOT_SPREAD_POWER,
  SIM_DT,
} from './constants';
import { stepBall, type BallState } from './physics';
import { createRng, gaussian } from './rng';
import type { ShotInput } from './types';
import { normalize, scale, sub, v3, type Vec3 } from './vec';

export const BALL_SPOT: Vec3 = v3(0, BALL_RADIUS, 0);

/** Convierte el punto de mira normalizado en un punto real sobre el plano del arco. */
export function aimToGoalPoint(aimU: number, aimV: number): Vec3 {
  const x = aimU * (GOAL_HALF_WIDTH - BALL_RADIUS);
  const y = BALL_RADIUS + aimV * (GOAL_HEIGHT - 2 * BALL_RADIUS);
  return v3(x, y, GOAL_LINE_Z);
}

export function powerToSpeed(power: number): number {
  return SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * power;
}

/** Vuelo libre (sin efecto ni colisiones) hasta el plano del arco. */
function flyToGoalPlane(v0: Vec3): Vec3 | null {
  const s: BallState = { p: { ...BALL_SPOT }, v: { ...v0 } };
  for (let i = 0; i < 2000; i++) {
    stepBall(s, 0);
    if (s.p.z >= GOAL_LINE_Z) return { ...s.p };
    if (s.p.y < 0) return { ...s.p };
  }
  return null;
}

export interface Launch {
  velocity: Vec3;
  /** Punto que se intentó alcanzar después de aplicar desvío y elevación por exceso de potencia. */
  intendedPoint: Vec3;
  speed: number;
}

/**
 * Calcula la velocidad inicial de la pelota.
 * 1. Mira → punto en el plano del arco.
 * 2. Exceso de potencia → la pelota se eleva.
 * 3. Desvío aleatorio (determinista por semilla) que crece con la potencia.
 * 4. Se resuelve la dirección iterativamente para compensar gravedad y arrastre.
 *    El efecto (curve) NO se compensa: el jugador debe tenerlo en cuenta.
 */
export function computeLaunch(shot: ShotInput, seed: number): Launch {
  const rng = createRng(seed);
  const speed = powerToSpeed(shot.power);
  const target = aimToGoalPoint(shot.aimU, shot.aimV);

  if (shot.power > OVERPOWER_THRESHOLD) {
    const over = (shot.power - OVERPOWER_THRESHOLD) / (1 - OVERPOWER_THRESHOLD);
    target.y += OVERPOWER_LIFT * over * over + 0.25 * over;
  }
  const spread = SHOT_SPREAD_BASE + SHOT_SPREAD_POWER * shot.power * shot.power;
  target.x += gaussian(rng) * spread;
  target.y = Math.max(BALL_RADIUS, target.y + gaussian(rng) * spread * 0.8);

  let aimPoint = { ...target };
  let velocity = scale(normalize(sub(aimPoint, BALL_SPOT)), speed);
  for (let i = 0; i < 6; i++) {
    const hit = flyToGoalPlane(velocity);
    if (!hit) break;
    aimPoint = v3(aimPoint.x + (target.x - hit.x), aimPoint.y + (target.y - hit.y), GOAL_LINE_Z);
    velocity = scale(normalize(sub(aimPoint, BALL_SPOT)), speed);
  }
  return { velocity, intendedPoint: target, speed };
}

/** Utilidad para pruebas y para el modo entrenamiento: tiempo aproximado de vuelo hasta el arco. */
export function estimateFlightTime(power: number): number {
  const speed = powerToSpeed(power);
  let t = 0;
  const s: BallState = { p: { ...BALL_SPOT }, v: v3(0, 1.5, speed) };
  while (s.p.z < GOAL_LINE_Z && t < 3) {
    stepBall(s, 0);
    t += SIM_DT;
  }
  return t;
}
