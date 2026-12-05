import {
  KEEPER_AIR_HOLD,
  KEEPER_BODY_RADIUS,
  KEEPER_DIVE_DURATION,
  KEEPER_FALL_DURATION,
  KEEPER_HALF_SPAN,
  KEEPER_MAX_REACH_X,
  KEEPER_MAX_REACH_Y,
  KEEPER_STAND_CENTER_Y,
  KEEPER_START_Z,
} from './constants';
import type { KeeperInput, KeeperState } from './types';
import { add, clamp, lerp, normalize, scale, sub, v3, type Vec3 } from './vec';

const UP = v3(0, 1, 0);
const LOW_DIVE_Y = 0.35;
const GROUND_Y = 0.22;

const easeOutQuad = (s: number) => 1 - (1 - s) * (1 - s);
const easeInQuad = (s: number) => s * s;

/** Centro objetivo de la estirada según la dirección elegida. */
export function diveTarget(input: KeeperInput): Vec3 {
  const x = clamp(input.dirU, -1, 1) * KEEPER_MAX_REACH_X;
  const y = LOW_DIVE_Y + clamp(input.dirV, 0, 1) * (KEEPER_MAX_REACH_Y - LOW_DIVE_Y);
  return v3(x, y, KEEPER_START_Z);
}

function bodyAxis(target: Vec3): Vec3 {
  const standCenter = v3(0, KEEPER_STAND_CENTER_Y, KEEPER_START_Z);
  const d = sub(target, standCenter);
  // Si casi no se mueve lateralmente, salta hacia arriba con el cuerpo vertical.
  if (Math.abs(d.x) < 0.35) return UP;
  return normalize(d);
}

function capsule(center: Vec3, axis: Vec3) {
  return {
    feet: sub(center, scale(axis, KEEPER_HALF_SPAN)),
    hands: add(center, scale(axis, KEEPER_HALF_SPAN)),
  };
}

/**
 * Estado del arquero en el instante `t` de la línea de tiempo.
 * Es una función pura: el cliente la usa para dibujar y el servidor para validar.
 */
export function keeperStateAt(input: KeeperInput, t: number): KeeperState {
  const stand = v3(0, KEEPER_STAND_CENTER_Y, KEEPER_START_Z);
  if (input.diveTime === null || t < input.diveTime) {
    return { phase: 'ready', center: stand, ...capsule(stand, UP), radius: KEEPER_BODY_RADIUS, diveProgress: 0 };
  }

  const target = diveTarget(input);
  const axisEnd = bodyAxis(target);
  const elapsed = t - input.diveTime;

  if (elapsed < KEEPER_DIVE_DURATION) {
    const s = easeOutQuad(elapsed / KEEPER_DIVE_DURATION);
    const center = lerp(stand, target, s);
    const axis = normalize(lerp(UP, axisEnd, s));
    return { phase: 'diving', center, ...capsule(center, axis), radius: KEEPER_BODY_RADIUS, diveProgress: s };
  }

  const afterDive = elapsed - KEEPER_DIVE_DURATION;
  if (afterDive < KEEPER_AIR_HOLD) {
    return { phase: 'air', center: target, ...capsule(target, axisEnd), radius: KEEPER_BODY_RADIUS, diveProgress: 1 };
  }

  const fallT = afterDive - KEEPER_AIR_HOLD;
  const isJumpUp = axisEnd === UP;
  const groundCenter = v3(target.x, isJumpUp ? KEEPER_STAND_CENTER_Y : GROUND_Y, target.z);
  const groundAxis = isJumpUp ? UP : normalize(v3(axisEnd.x, 0, 0));
  if (fallT < KEEPER_FALL_DURATION) {
    const s = easeInQuad(fallT / KEEPER_FALL_DURATION);
    const center = lerp(target, groundCenter, s);
    const axis = normalize(lerp(axisEnd, groundAxis, s));
    return { phase: 'falling', center, ...capsule(center, axis), radius: KEEPER_BODY_RADIUS, diveProgress: 1 };
  }
  return {
    phase: 'ground',
    center: groundCenter,
    ...capsule(groundCenter, groundAxis),
    radius: KEEPER_BODY_RADIUS,
    diveProgress: 1,
  };
}
