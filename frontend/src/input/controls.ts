import { AIM_U_LIMIT, AIM_V_MAX, BALL_RADIUS, GOAL_HALF_WIDTH, GOAL_HEIGHT } from '@pa/game-engine';

/** Segundos que tarda la barra de potencia en llenarse por completo. */
export const POWER_FILL_SECONDS = 1.1;
/** Velocidad de la mira con teclado (unidades normalizadas por segundo). */
export const KEY_AIM_SPEED = 1.3;
export const CURVE_STEP = 0.25;

export interface Aim {
  u: number;
  v: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Punto del plano del arco (metros) → mira normalizada del pateador. */
export function goalPointToShooterAim(x: number, y: number): Aim {
  return {
    u: clamp(x / (GOAL_HALF_WIDTH - BALL_RADIUS), -AIM_U_LIMIT, AIM_U_LIMIT),
    v: clamp((y - BALL_RADIUS) / (GOAL_HEIGHT - 2 * BALL_RADIUS), 0, AIM_V_MAX),
  };
}

/** Punto del plano del arco (metros) → dirección normalizada del arquero. */
export function goalPointToKeeperDir(x: number, y: number): Aim {
  return { u: clamp(x / GOAL_HALF_WIDTH, -1, 1), v: clamp(y / GOAL_HEIGHT, 0, 1) };
}

/** Potencia acumulada tras mantener presionado `heldSeconds`. */
export function powerFromHold(heldSeconds: number): number {
  return clamp(heldSeconds / POWER_FILL_SECONDS, 0, 1);
}

export function stepCurve(curve: number, dir: -1 | 1): number {
  return clamp(Math.round((curve + dir * CURVE_STEP) * 100) / 100, -1, 1);
}

export interface HeldKeys {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

/** Movimiento de la mira por teclado en un intervalo `dt`. */
export function moveAimWithKeys(aim: Aim, keys: HeldKeys, dt: number, limits: { u: number; vMax: number }): Aim {
  const du = (Number(keys.right) - Number(keys.left)) * KEY_AIM_SPEED * dt;
  const dv = (Number(keys.up) - Number(keys.down)) * KEY_AIM_SPEED * dt;
  return { u: clamp(aim.u + du, -limits.u, limits.u), v: clamp(aim.v + dv, 0, limits.vMax) };
}

export type DirectionKey = keyof HeldKeys;

export function keyToDirection(code: string): DirectionKey | null {
  switch (code) {
    case 'ArrowLeft':
    case 'KeyA':
      return 'left';
    case 'ArrowRight':
    case 'KeyD':
      return 'right';
    case 'ArrowUp':
    case 'KeyW':
      return 'up';
    case 'ArrowDown':
    case 'KeyS':
      return 'down';
    default:
      return null;
  }
}
