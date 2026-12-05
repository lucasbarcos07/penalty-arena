/**
 * BOTS ADAPTATIVOS (Etapa 4)
 *
 * Reglas de diseño:
 *  - El bot NUNCA recibe la decisión actual del jugador. Sus funciones solo aceptan
 *    el modelo del jugador (lo que ya pasó), su habilidad y una semilla.
 *  - Aprende de acciones ya ejecutadas: direcciones de tiro, potencia, precisión,
 *    lado y momento de las estiradas, atajadas y resultados recientes.
 *  - Siempre conserva un margen de error: nunca es imposible de vencer.
 */
import {
  AIM_U_LIMIT,
  KEEPER_DIVE_DURATION,
  KICK_TIME,
} from './constants';
import { createRng, gaussian, type Rng } from './rng';
import { estimateFlightTime } from './shot';
import type { KeeperInput, ShotInput, ShotOutcome } from './types';
import { clamp } from './vec';

export type BotLevel = 'principiante' | 'intermedio' | 'avanzado' | 'experto';

export const BOT_LEVELS: readonly BotLevel[] = ['principiante', 'intermedio', 'avanzado', 'experto'];

/** Habilidad de referencia (0..1) de cada nivel. */
export const BOT_LEVEL_SKILL: Record<BotLevel, number> = {
  principiante: 0.15,
  intermedio: 0.4,
  avanzado: 0.65,
  experto: 0.88,
};

export const BOT_SKILL_MIN = 0.05;
/** Techo de habilidad: deja siempre margen de error. */
export const BOT_SKILL_MAX = 0.95;

export function levelFromSkill(skill: number): BotLevel {
  if (skill < 0.28) return 'principiante';
  if (skill < 0.53) return 'intermedio';
  if (skill < 0.77) return 'avanzado';
  return 'experto';
}

/** Zonas del arco: columna (0 = x negativa, 1 = centro, 2 = x positiva) × fila (0 = abajo, 1 = arriba). */
export const ZONES = 6;
export const zoneIndex = (col: number, row: number) => row * 3 + col;

export function shotZone(aimU: number, aimV: number): number {
  const col = aimU < -0.33 ? 0 : aimU > 0.33 ? 2 : 1;
  const row = aimV > 0.5 ? 1 : 0;
  return zoneIndex(col, row);
}

export interface PlayerModel {
  version: 1;
  /** Cantidad de tiros del jugador por zona. */
  shotZones: number[];
  shots: number;
  onTarget: number;
  goals: number;
  powerSum: number;
  /** Lado de las estiradas del jugador como arquero: [x negativa, centro, x positiva]. */
  keeperSides: [number, number, number];
  /** Suma de (momento de estirada − impacto) para estimar si se anticipa o reacciona tarde. */
  diveOffsetSum: number;
  dives: number;
  keeperFaced: number;
  keeperSaves: number;
  /** Últimos resultados desde la perspectiva del jugador (true = le fue bien en ese penal). */
  recent: boolean[];
}

export function createPlayerModel(): PlayerModel {
  return {
    version: 1,
    shotZones: Array<number>(ZONES).fill(0),
    shots: 0,
    onTarget: 0,
    goals: 0,
    powerSum: 0,
    keeperSides: [0, 0, 0],
    diveOffsetSum: 0,
    dives: 0,
    keeperFaced: 0,
    keeperSaves: 0,
    recent: [],
  };
}

const pushRecent = (m: PlayerModel, ok: boolean) => {
  m.recent = [...m.recent, ok].slice(-10);
};

/** Registra un tiro YA EJECUTADO del jugador. Devuelve un modelo nuevo. */
export function recordPlayerShot(model: PlayerModel, shot: ShotInput, outcome: ShotOutcome): PlayerModel {
  const m: PlayerModel = { ...model, shotZones: [...model.shotZones], keeperSides: [...model.keeperSides] };
  m.shotZones[shotZone(shot.aimU, shot.aimV)]! += 1;
  m.shots += 1;
  m.powerSum += shot.power;
  if (outcome === 'goal' || outcome === 'save') m.onTarget += 1;
  if (outcome === 'goal') m.goals += 1;
  pushRecent(m, outcome === 'goal');
  return m;
}

/** Registra una atajada/intento YA EJECUTADO del jugador como arquero. */
export function recordPlayerKeeping(model: PlayerModel, keeper: KeeperInput, outcome: ShotOutcome): PlayerModel {
  const m: PlayerModel = { ...model, shotZones: [...model.shotZones], keeperSides: [...model.keeperSides] };
  m.keeperFaced += 1;
  if (outcome === 'save') m.keeperSaves += 1;
  if (keeper.diveTime !== null) {
    const side = keeper.dirU < -0.3 ? 0 : keeper.dirU > 0.3 ? 2 : 1;
    m.keeperSides[side] += 1;
    m.diveOffsetSum += keeper.diveTime - KICK_TIME;
    m.dives += 1;
  } else {
    m.keeperSides[1] += 1;
  }
  pushRecent(m, outcome !== 'goal');
  return m;
}

/** Resumen legible del análisis (para mostrar en pantalla y depurar). */
export function analyzePlayer(m: PlayerModel) {
  const avgPower = m.shots ? m.powerSum / m.shots : 0.55;
  const accuracy = m.shots ? m.onTarget / m.shots : 0;
  const effectiveness = m.shots ? m.goals / m.shots : 0;
  const saveRate = m.keeperFaced ? m.keeperSaves / m.keeperFaced : 0;
  const recentRate = m.recent.length ? m.recent.filter(Boolean).length / m.recent.length : 0.5;
  let favoriteZone = -1;
  let max = 0;
  m.shotZones.forEach((n, i) => {
    if (n > max) {
      max = n;
      favoriteZone = i;
    }
  });
  return { avgPower, accuracy, effectiveness, saveRate, recentRate, favoriteZone };
}

function sampleIndex(weights: number[], rng: Rng): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]!;
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

/**
 * Decisión del bot como ARQUERO. No recibe el tiro: solo el historial.
 * Con más habilidad, explota más las zonas preferidas del jugador y calcula mejor el momento.
 */
export function botKeeperDecision(model: PlayerModel, skill: number, seed: number): KeeperInput {
  const s = clamp(skill, BOT_SKILL_MIN, BOT_SKILL_MAX);
  const rng = createRng(seed ^ 0xb07);
  const confidence = Math.min(1, model.shots / 6);
  const exploit = s * confidence;

  // Distribución base: más peso a los costados que al centro.
  const base = [1, 0.55, 1, 0.9, 0.4, 0.9];
  const history = model.shotZones.map((n) => n + 0.5);
  const histTotal = history.reduce((a, b) => a + b, 0);
  const baseTotal = base.reduce((a, b) => a + b, 0);
  const weights = base.map((b, i) => (1 - exploit) * (b / baseTotal) + exploit * (history[i]! / histTotal));
  const zone = sampleIndex(weights, rng);
  const col = zone % 3;
  const row = Math.floor(zone / 3);

  // Momento: llegar al destino cuando llega una pelota con la potencia habitual del jugador.
  const { avgPower } = analyzePlayer(model);
  const flight = estimateFlightTime(model.shots ? avgPower : 0.55);
  const ideal = KICK_TIME + flight - KEEPER_DIVE_DURATION * 0.85;
  const timingNoise = 0.04 + 0.26 * (1 - s);
  let diveTime = ideal + gaussian(rng) * timingNoise;

  if (col === 1) {
    // Se queda en el medio: salto vertical.
    diveTime = KICK_TIME + 0.05 + rng() * 0.15;
    return { diveTime, dirU: 0, dirV: row === 1 ? 0.75 + rng() * 0.25 : 0.2 + rng() * 0.3 };
  }
  const side = col === 0 ? -1 : 1;
  const reach = 0.55 + rng() * 0.45;
  const dirV = row === 1 ? 0.55 + rng() * 0.45 : rng() * 0.35;
  return { diveTime: Math.max(0, diveTime), dirU: side * reach, dirV };
}

/**
 * Decisión del bot como PATEADOR. No conoce la decisión actual del arquero:
 * usa cómo se tiró el jugador en penales anteriores.
 */
export function botShotDecision(model: PlayerModel, skill: number, seed: number): ShotInput {
  const s = clamp(skill, BOT_SKILL_MIN, BOT_SKILL_MAX);
  const rng = createRng(seed ^ 0x5407);
  const confidence = Math.min(1, model.keeperFaced / 5);
  const exploit = s * confidence;

  // Preferencia de columna: evitar el lado al que más se tira el jugador.
  const sides = model.keeperSides.map((n) => n + 1);
  const total = sides.reduce((a, b) => a + b, 0);
  const avoid = sides.map((n) => n / total);
  const colBase = [1, 0.35 + 0.4 * (1 - s), 1];
  const colWeights = colBase.map((b, i) => b * (1 - exploit) + exploit * (1 - avoid[i]!) * (i === 1 ? 1.5 : 3));
  // Si el jugador se anticipa mucho, el centro gana valor.
  const anticipation = model.dives ? model.diveOffsetSum / model.dives : 0;
  if (exploit > 0.3 && anticipation < -0.15) colWeights[1]! += 0.8 * exploit;
  const col = sampleIndex(colWeights, rng);
  const high = rng() < 0.35 + 0.3 * s;

  const precision = 0.08 + 0.4 * (1 - s);
  const targetU = col === 1 ? 0 : (col === 0 ? -1 : 1) * (0.45 + 0.45 * s);
  let aimU = targetU + gaussian(rng) * precision;
  let aimV = (high ? 0.62 + 0.25 * s : 0.12) + gaussian(rng) * precision * 0.6;

  // Potencia: los mejores eligen fuerte pero sin pasarse; los novatos son irregulares.
  const power = clamp(0.5 + 0.22 * s + gaussian(rng) * (0.06 + 0.25 * (1 - s)), 0.15, 1);

  // Efecto: solo a partir de nivel avanzado, compensando la curva al apuntar.
  let curve = 0;
  if (s > 0.55 && rng() < (s - 0.5) * 0.9) {
    curve = (rng() < 0.5 ? -1 : 1) * (0.25 + 0.5 * rng());
    // curve > 0 desplaza hacia -x: se compensa apuntando hacia +x.
    aimU += curve * 0.16;
  }
  aimU = clamp(aimU, -AIM_U_LIMIT, AIM_U_LIMIT);
  aimV = clamp(aimV, 0, 1.2);
  return { aimU, aimV, power, curve };
}

/** Ajuste progresivo de habilidad tras cada penal (pequeño) y tras cada partido (mayor). */
export function adaptSkillAfterKick(skill: number, playerSucceeded: boolean): number {
  return clamp(skill + (playerSucceeded ? 0.012 : -0.01), BOT_SKILL_MIN, BOT_SKILL_MAX);
}

export function adaptSkillAfterMatch(skill: number, playerWon: boolean): number {
  return clamp(skill + (playerWon ? 0.06 : -0.05), BOT_SKILL_MIN, BOT_SKILL_MAX);
}
