import { KEEPER_DIVE_DURATION, KICK_TIME } from './constants';
import { createRng } from './rng';
import type { KeeperInput } from './types';

/**
 * ARQUERO BÁSICO (Etapa 1, modo práctica).
 * No es la IA adaptativa de la Etapa 4: decide al azar, sin analizar al jugador
 * y SIN conocer el tiro (solo recibe una semilla).
 */
export function basicKeeperDecision(seed: number): KeeperInput {
  const rng = createRng(seed ^ 0x5eed);
  const r = rng();
  if (r < 0.12) {
    // Se queda en el medio y salta.
    return { diveTime: KICK_TIME + 0.05 + rng() * 0.15, dirU: 0, dirV: 0.6 + rng() * 0.4 };
  }
  const side = rng() < 0.5 ? -1 : 1;
  const dirU = side * (0.45 + rng() * 0.55);
  const dirV = rng() < 0.55 ? rng() * 0.35 : 0.35 + rng() * 0.65;
  // Llegar a destino cerca de cuando llega una pelota típica (~0.5 s de vuelo).
  const typicalArrival = KICK_TIME + 0.5;
  const diveTime = typicalArrival - KEEPER_DIVE_DURATION + (rng() - 0.5) * 0.3;
  return { diveTime, dirU, dirV };
}
