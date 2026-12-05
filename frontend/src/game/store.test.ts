import { beforeEach, describe, expect, it } from 'vitest';
import { KICK_TIME } from '@pa/game-engine';
import { live } from './live';
import { useGame } from './store';

function runKick(shot: { aimU: number; aimV: number; power: number; curve: number }) {
  const s = useGame.getState();
  if (s.phase === 'intro') s.confirmIntro();
  useGame.getState().lockShot(shot);
  if (useGame.getState().phase === 'handoff') useGame.getState().beginLive();
  // Avanzar el reloj hasta mostrar el resultado y pasar al siguiente penal.
  live.t = live.result!.decidedAt + 0.2;
  useGame.getState().showResult();
  live.t = live.result!.decidedAt + 3;
  const outcome = live.result!.outcome;
  useGame.getState().finishKick();
  return outcome;
}

describe('flujo de partida local', () => {
  beforeEach(() => {
    useGame.getState().startMatch({ mode: 'local', names: ['Ana', 'Beto'], clubIds: ['penarol', 'nacional'], firstShooter: 0 });
  });

  it('arranca en la presentación del primer penal', () => {
    expect(useGame.getState().screen).toBe('match');
    expect(useGame.getState().phase).toBe('intro');
  });

  it('el tiro bloqueado pasa al arquero (pantalla de traspaso) sin revelar la mira', () => {
    useGame.getState().confirmIntro();
    useGame.getState().lockShot({ aimU: 0.5, aimV: 0.5, power: 0.5, curve: 0 });
    expect(useGame.getState().phase).toBe('handoff');
    expect(live.result).toBeNull();
  });

  it('el arquero solo puede tirarse una vez y la simulación se recalcula', () => {
    const s = useGame.getState();
    s.confirmIntro();
    s.lockShot({ aimU: 0.7, aimV: 0.15, power: 0.5, curve: 0 });
    useGame.getState().beginLive();
    live.t = KICK_TIME;
    live.keeperDir = { u: 0.7, v: 0.1 };
    useGame.getState().keeperDive();
    expect(live.keeper.diveTime).toBeCloseTo(KICK_TIME);
    const first = live.keeper;
    live.t = KICK_TIME + 0.2;
    useGame.getState().keeperDive();
    expect(live.keeper).toBe(first);
  });

  it('una serie completa termina con ganador', () => {
    let guard = 0;
    while (useGame.getState().phase !== 'finished' && guard++ < 40) {
      const shooter = useGame.getState().match.kicks.length % 2;
      // Jugador 0 siempre apunta al ángulo; jugador 1 siempre afuera.
      runKick(shooter === 0 ? { aimU: 0.9, aimV: 0.85, power: 0.4, curve: 0 } : { aimU: 1.35, aimV: 0.5, power: 0.3, curve: 0 });
    }
    const st = useGame.getState();
    expect(st.phase).toBe('finished');
    expect(st.match.winner).toBe(0);
  });
});

describe('entrenamiento', () => {
  it('cuenta tiros y no termina nunca', () => {
    useGame.getState().startMatch({ mode: 'practice', names: ['Ana', ''], clubIds: ['danubio', null], firstShooter: 0 });
    expect(useGame.getState().phase).toBe('aim');
    for (let i = 0; i < 7; i++) runKick({ aimU: 0.2 * (i - 3), aimV: 0.5, power: 0.5, curve: 0 });
    const p = useGame.getState().practice;
    expect(p.kicks).toBe(7);
    expect(p.goals + p.saved + p.missed).toBe(7);
    expect(useGame.getState().phase).toBe('aim');
  });
});
