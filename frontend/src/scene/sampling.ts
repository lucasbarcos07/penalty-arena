import { BALL_RADIUS, KICK_TIME, type ShotResult } from '@pa/game-engine';

export interface Pos {
  x: number;
  y: number;
  z: number;
}

const SPOT: Pos = { x: 0, y: BALL_RADIUS, z: 0 };

/** Posición de la pelota en el instante `t` interpolando los cuadros de la simulación. */
export function sampleBall(result: ShotResult | null, t: number): Pos {
  if (!result || t <= KICK_TIME) return SPOT;
  const f = result.frames;
  if (f.length === 0) return SPOT;
  const last = f[f.length - 1]!;
  if (t >= last.t) return { x: last.x, y: last.y, z: last.z };
  // Cuadros equiespaciados → búsqueda directa.
  const step = f.length > 1 ? f[1]!.t - f[0]!.t : 1;
  const i = Math.min(f.length - 2, Math.max(0, Math.floor((t - f[0]!.t) / step)));
  const a = f[i]!;
  const b = f[i + 1]!;
  const k = (t - a.t) / (b.t - a.t);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
}
