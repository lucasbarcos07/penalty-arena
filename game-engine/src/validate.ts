import {
  AIM_U_LIMIT,
  AIM_V_MAX,
  AIM_V_MIN,
  KEEPER_EARLIEST_DIVE,
  KEEPER_LATEST_DIVE,
} from './constants';
import type { KeeperInput, ShotInput } from './types';
import { clamp } from './vec';

export class InvalidInputError extends Error {}

function num(v: unknown, field: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new InvalidInputError(`Valor inválido: ${field}`);
  return v;
}

/** Normaliza y valida la decisión del pateador. Lo usará también el servidor (Etapa 3). */
export function sanitizeShot(input: unknown): ShotInput {
  if (typeof input !== 'object' || input === null) throw new InvalidInputError('Tiro inválido');
  const o = input as Record<string, unknown>;
  return {
    aimU: clamp(num(o.aimU, 'aimU'), -AIM_U_LIMIT, AIM_U_LIMIT),
    aimV: clamp(num(o.aimV, 'aimV'), AIM_V_MIN, AIM_V_MAX),
    power: clamp(num(o.power, 'power'), 0, 1),
    curve: clamp(num(o.curve, 'curve'), -1, 1),
  };
}

export function sanitizeKeeper(input: unknown, latestDive: number = KEEPER_LATEST_DIVE): KeeperInput {
  if (typeof input !== 'object' || input === null) throw new InvalidInputError('Atajada inválida');
  const o = input as Record<string, unknown>;
  const diveTime =
    o.diveTime === null || o.diveTime === undefined
      ? null
      : clamp(num(o.diveTime, 'diveTime'), KEEPER_EARLIEST_DIVE, latestDive);
  return {
    diveTime,
    dirU: clamp(num(o.dirU, 'dirU'), -1, 1),
    dirV: clamp(num(o.dirV, 'dirV'), 0, 1),
  };
}
