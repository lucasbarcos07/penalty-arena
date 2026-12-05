import type { KeeperInput, ShotInput, ShotResult } from '@pa/game-engine';
import type { Aim, HeldKeys } from '../input/controls';

/**
 * Estado continuo de la partida (cambia en cada cuadro).
 * Vive fuera de React para no re-renderizar la interfaz 60 veces por segundo:
 * la escena 3D lo lee dentro de useFrame y los indicadores del HUD con requestAnimationFrame.
 */
export const live = {
  /** Tiempo de la línea de tiempo del penal (s). Negativo = cuenta previa. */
  t: 0,
  running: false,
  aim: { u: 0, v: 0.45 } as Aim,
  keeperDir: { u: 0, v: 0.45 } as Aim,
  /** Dirección elegida por el arquero (se ejecuta en el remate). */
  keeperChoice: null as Aim | null,
  keys: { left: false, right: false, up: false, down: false } as HeldKeys,
  charging: false,
  chargeStart: 0,
  power: 0,
  shot: null as ShotInput | null,
  keeper: { diveTime: null, dirU: 0, dirV: 0 } as KeeperInput,
  result: null as ShotResult | null,
  seed: 0,
  /** Arco vacío (entrenamientos de puntería, potencia y efecto). */
  emptyGoal: false,
  /** Objetivo del entrenamiento sobre el arco (coordenadas de mira normalizadas, radio en metros). */
  target: null as { u: number; v: number; r: number } | null,
  /** Banda de potencia pedida en el entrenamiento de potencia. */
  powerBand: null as [number, number] | null,
  /** Marca de tiempo (performance.now) del último gol, para animar red e hinchada. */
  lastGoalAt: -1e9,
};

export function resetLiveForKick(): void {
  live.t = 0;
  live.running = false;
  live.charging = false;
  live.power = 0;
  live.shot = null;
  live.result = null;
  live.keeper = { diveTime: null, dirU: 0, dirV: 0 };
  live.aim = { u: 0, v: 0.45 };
  live.keeperDir = { u: 0, v: 0.45 };
  live.keeperChoice = null;
  live.target = null;
  live.powerBand = null;
}
