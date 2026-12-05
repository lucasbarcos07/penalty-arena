import type { Vec3 } from './vec';

/**
 * Decisión del pateador.
 * aimU: coordenada x normalizada del arco: ±1 = palos (|aimU| > 1 apunta afuera).
 *       Por la convención de ejes, aimU > 0 es el palo IZQUIERDO del pateador.
 * aimV:  0 = a ras del piso, 1 = debajo del travesaño (aimV > 1 apunta por arriba).
 * power: 0..1. curve: -1 (comba a la izquierda del pateador) .. 1 (comba a la derecha).
 */
export interface ShotInput {
  aimU: number;
  aimV: number;
  power: number;
  curve: number;
}

/**
 * Decisión del arquero.
 * diveTime: instante (segundos de la línea de tiempo del penal) en que se tira; null = no se tira.
 * dirU: -1..1 hacia dónde se tira lateralmente, en el mismo eje x (relativo a su alcance máximo).
 * dirV: 0 (abajo) .. 1 (arriba).
 */
export interface KeeperInput {
  diveTime: number | null;
  dirU: number;
  dirV: number;
}

export type ShotOutcome = 'goal' | 'save' | 'miss' | 'post';

export type SimEventType = 'kick' | 'keeper-touch' | 'post' | 'crossbar' | 'goal-line' | 'out' | 'net';

export interface SimEvent {
  type: SimEventType;
  t: number;
  pos: Vec3;
}

export interface BallFrame {
  t: number;
  x: number;
  y: number;
  z: number;
}

export interface ShotResult {
  outcome: ShotOutcome;
  /** Momento de la línea de tiempo en que se decidió el resultado. */
  decidedAt: number;
  /** Cuadros de la pelota desde el impacto (60 por segundo). */
  frames: BallFrame[];
  events: SimEvent[];
  /** Punto donde la pelota cruzó (o habría cruzado) el plano de la línea de gol. */
  goalPlanePoint: Vec3 | null;
  launchSpeed: number;
  /** Semilla usada (para auditar / reproducir en el servidor). */
  seed: number;
}

export type KeeperPhase = 'ready' | 'diving' | 'air' | 'falling' | 'ground';

export interface KeeperState {
  phase: KeeperPhase;
  center: Vec3;
  /** Extremo "pies" del cuerpo. */
  feet: Vec3;
  /** Extremo "manos" del cuerpo. */
  hands: Vec3;
  radius: number;
  /** 0..1 progreso de la estirada. */
  diveProgress: number;
}
