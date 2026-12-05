import { KICK_TIME, type ShotResult } from '@pa/game-engine';
import { live } from '../game/live';
import type { GameState } from '../game/store';
import { engine } from './sound';

/**
 * Traduce la línea de tiempo del penal en sonidos: silbato, pasos, remate,
 * red / palo / atajada (eventos de la física) y la reacción de la tribuna.
 * Se llama en cada cuadro desde el director de la partida.
 */
let prevT = -Infinity;
let prevPhase: GameState['phase'] | null = null;
let result: ShotResult | null = null;
let fired = new Set<number>();
let reacted = false;
let kicked = false;
let lastStep = -1;

const versus = (s: GameState) => s.mode === 'local' || s.mode === 'bot' || s.mode === 'online';

function resetKick() {
  fired = new Set();
  reacted = false;
  kicked = false;
  lastStep = -1;
}

export function soundTick(s: GameState) {
  const inMatch = s.screen === 'match';
  if (!inMatch) {
    engine.setMood('menu');
    prevPhase = null;
    return;
  }
  const phase = s.phase;
  const t = live.t;

  // Nuevo penal: la línea de tiempo vuelve a empezar.
  if (phase === 'live' && prevPhase !== 'live') {
    resetKick();
    if (versus(s)) engine.whistle('short');
  }
  if (t < prevT - 0.5) resetKick();

  engine.setMood(phase === 'live' && t < KICK_TIME + 0.6 ? 'tension' : 'calm');

  if (live.running) {
    // Pasos de la carrera (coinciden con la animación del pateador).
    if (t > 0.05 && t < KICK_TIME - 0.08) {
      const step = Math.floor((t * 15) / Math.PI);
      if (step !== lastStep) {
        lastStep = step;
        engine.step(0.6 + Math.min(1, t / KICK_TIME) * 0.5);
      }
    }
    if (!kicked && prevT < KICK_TIME && t >= KICK_TIME) {
      kicked = true;
      engine.kick(live.shot?.power ?? 0.6);
    }
    if (live.result !== result) {
      result = live.result;
      // Al recalcularse la simulación (estirada del arquero) se conservan los eventos ya sonados.
    }
    if (result) {
      result.events.forEach((e, i) => {
        if (fired.has(i) || e.t > t) return;
        fired.add(i);
        if (t - e.t > 0.3) return; // llegó tarde (por ejemplo, resolución online): no suena
        if (e.type === 'keeper-touch') engine.glove();
        else if (e.type === 'post' || e.type === 'crossbar') engine.post();
        else if (e.type === 'net') engine.net();
      });
      if (!reacted && t >= result.decidedAt) {
        reacted = true;
        if (result.outcome === 'goal') engine.roar();
        else engine.groan(result.outcome === 'save');
      }
    }
  }

  if (phase === 'finished' && prevPhase !== 'finished' && versus(s)) engine.whistle('final');

  prevT = t;
  prevPhase = phase;
}

/** Solo para pruebas. */
export function _resetSoundDirector() {
  prevT = -Infinity;
  prevPhase = null;
  result = null;
  resetKick();
}
