import { aimToGoalPoint, createRng, type ShotInput, type ShotResult } from '@pa/game-engine';

export type DrillType = 'free' | 'aim' | 'power' | 'curve' | 'saves';

export interface DrillInfo {
  id: DrillType;
  title: string;
  desc: string;
  /** Penales por serie (0 = sin límite). */
  series: number;
}

export const DRILLS: DrillInfo[] = [
  { id: 'free', title: 'PENALES LIBRES', desc: 'Pateá contra un arquero básico que se tira al azar.', series: 0 },
  { id: 'aim', title: 'DIRECCIÓN', desc: 'Arco vacío: embocá la pelota en el objetivo que aparece.', series: 10 },
  { id: 'power', title: 'POTENCIA', desc: 'Hacé gol cargando la potencia justo dentro de la franja pedida.', series: 10 },
  { id: 'curve', title: 'EFECTO', desc: 'Acertá al objetivo usando efecto (al menos 50 %). La curva no se corrige sola.', series: 10 },
  { id: 'saves', title: 'ATAJADAS', desc: 'El bot patea y vos atajás. Elegí el nivel del pateador.', series: 10 },
];

export const drillInfo = (id: DrillType) => DRILLS.find((d) => d.id === id)!;

export interface DrillSetup {
  target: { u: number; v: number; r: number } | null;
  powerBand: [number, number] | null;
}

/** Objetivo/banda de cada penal del entrenamiento, determinista por semilla. */
export function drillSetup(type: DrillType, seed: number): DrillSetup {
  const rng = createRng(seed ^ 0xd1);
  if (type === 'aim' || type === 'curve') {
    const side = rng() < 0.5 ? -1 : 1;
    const u = side * (0.35 + rng() * 0.55);
    const v = 0.15 + rng() * 0.75;
    return { target: { u, v, r: type === 'curve' ? 0.6 : 0.5 }, powerBand: null };
  }
  if (type === 'power') {
    const lo = 0.3 + Math.round(rng() * 8) * 0.05;
    return { target: null, powerBand: [lo, Math.min(1, lo + 0.12)] };
  }
  return { target: null, powerBand: null };
}

export interface DrillVerdict {
  success: boolean;
  points: number;
  reason: string;
}

/** Evalúa un penal del entrenamiento a partir del resultado REAL de la simulación. */
export function judgeDrill(type: DrillType, shot: ShotInput, result: ShotResult, setup: DrillSetup): DrillVerdict {
  switch (type) {
    case 'free':
      return { success: result.outcome === 'goal', points: result.outcome === 'goal' ? 100 : 0, reason: '' };
    case 'saves': {
      const ok = result.outcome !== 'goal';
      return { success: ok, points: result.outcome === 'save' ? 100 : ok ? 50 : 0, reason: ok ? '' : 'Te hicieron el gol' };
    }
    case 'power': {
      const [lo, hi] = setup.powerBand!;
      const inBand = shot.power >= lo && shot.power <= hi;
      const goal = result.outcome === 'goal';
      return {
        success: inBand && goal,
        points: inBand && goal ? 100 : goal ? 25 : 0,
        reason: !goal ? 'No fue gol' : inBand ? '' : `Potencia ${Math.round(shot.power * 100)} %: fuera de la franja`,
      };
    }
    case 'aim':
    case 'curve': {
      const t = setup.target!;
      if (result.outcome !== 'goal' || !result.goalPlanePoint) return { success: false, points: 0, reason: 'No fue gol' };
      const tp = aimToGoalPoint(t.u, t.v);
      const d = Math.hypot(result.goalPlanePoint.x - tp.x, result.goalPlanePoint.y - tp.y);
      const needsCurve = type === 'curve' && Math.abs(shot.curve) < 0.5;
      const hit = d <= t.r && !needsCurve;
      const points = needsCurve ? 0 : Math.max(0, Math.round(100 * (1 - d / (t.r * 2.5))));
      return {
        success: hit,
        points: hit ? Math.max(points, 60) : points,
        reason: needsCurve ? 'Faltó efecto (mínimo 50 %)' : hit ? '' : `A ${d.toFixed(2)} m del objetivo`,
      };
    }
  }
}
