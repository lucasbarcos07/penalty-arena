import { beforeEach, describe, expect, it } from 'vitest';
import { KICK_TIME, simulatePenalty } from '@pa/game-engine';
import { live } from './live';
import { AUTO_DIVE_TIME, useGame } from './store';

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

  it('el arquero elige la dirección durante la carrera y se tira recién en el remate', () => {
    const s = useGame.getState();
    s.confirmIntro();
    s.lockShot({ aimU: 0.7, aimV: 0.15, power: 0.5, curve: 0 });
    useGame.getState().beginLive();
    live.t = 0.2;
    live.keeperDir = { u: -0.7, v: 0.3 };
    useGame.getState().keeperChoose();
    // Elegir no lo tira: sigue quieto.
    expect(live.keeper.diveTime).toBeNull();
    // Puede cambiar de idea antes del remate.
    live.t = 0.6;
    live.keeperDir = { u: 0.7, v: 0.1 };
    useGame.getState().keeperChoose();
    expect(live.keeperChoice).toEqual({ u: 0.7, v: 0.1 });
    useGame.getState().executeKeeperDive();
    expect(live.keeper.diveTime).toBeCloseTo(AUTO_DIVE_TIME);
    expect(live.keeper.dirU).toBeCloseTo(0.7);
    const first = live.keeper;
    // Ya tirado: no se puede volver a elegir ni a tirar.
    live.keeperDir = { u: -0.7, v: 0.1 };
    useGame.getState().keeperChoose();
    useGame.getState().executeKeeperDive();
    expect(live.keeper).toBe(first);
  });

  it('tirarse en el remate hacia el lado del tiro permite atajar', () => {
    const s = useGame.getState();
    s.confirmIntro();
    s.lockShot({ aimU: 0.6, aimV: 0.3, power: 0.5, curve: 0 });
    useGame.getState().beginLive();
    live.t = 0.5;
    live.keeperDir = { u: 0.6, v: 0.3 };
    useGame.getState().keeperChoose();
    useGame.getState().executeKeeperDive();
    // El resultado es el de la física con la estirada en el remate.
    expect(live.result).toEqual(simulatePenalty(live.shot!, live.keeper, live.seed));
    // Y adivinando el lado se ataja la mayoría de estos tiros (con cualquier semilla).
    let saves = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const r = simulatePenalty({ aimU: 0.6, aimV: 0.3, power: 0.5, curve: 0 }, { diveTime: AUTO_DIVE_TIME, dirU: 0.6, dirV: 0.3 }, seed);
      if (r.outcome === 'save') saves++;
    }
    expect(saves).toBeGreaterThan(20);
  });

  it('después del remate ya no se puede elegir', () => {
    const s = useGame.getState();
    s.confirmIntro();
    s.lockShot({ aimU: 0.7, aimV: 0.15, power: 0.5, curve: 0 });
    useGame.getState().beginLive();
    live.t = KICK_TIME + 0.1;
    useGame.getState().keeperChoose();
    expect(live.keeperChoice).toBeNull();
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

describe('apariencia de los jugadores', () => {
  it('usa la apariencia elegida y el nombre de camiseta; el rival recibe una estable', () => {
    const look = { skin: 's5', hairStyle: 'rulos', hairColor: 'rubio', shirtName: 'Recoba' };
    useGame.getState().startMatch({ mode: 'bot', names: ['ana', 'Bot'], clubIds: ['penarol', 'nacional'], firstShooter: 0, looks: [look, null] });
    const [me, bot] = useGame.getState().sides;
    expect(me.look).toEqual(look);
    expect(me.shirtName).toBe('Recoba');
    expect(bot.shirtName).toBe('BOT');
    const again = useGame.getState().sides[1].look;
    useGame.getState().startMatch({ mode: 'bot', names: ['ana', 'Bot'], clubIds: ['penarol', 'nacional'], firstShooter: 0 });
    expect(useGame.getState().sides[1].look).toEqual(again);
    // Las estrellas de campeón viajan con el jugador.
    useGame.getState().startMatch({ mode: 'bot', names: ['ana', 'Bot'], clubIds: ['penarol', 'nacional'], firstShooter: 0, titles: [2, 0] });
    expect(useGame.getState().sides.map((x) => x.titles)).toEqual([2, 0]);
    useGame.getState().startMatch({ mode: 'bot', names: ['ana', 'Bot'], clubIds: ['penarol', 'nacional'], firstShooter: 0 });
    // La camiseta especial de la tienda reemplaza a la del club.
    useGame.getState().startMatch({ mode: 'bot', names: ['ana', 'Bot'], clubIds: ['penarol', 'nacional'], firstShooter: 0, gear: [{ kit: 'kit-dorada', boots: 'boots-oro', celebration: 'cel-avion', ball: null }, null] });
    expect(useGame.getState().sides[0].kit.primary).toBe('#d9a520');
    expect(useGame.getState().sides[0].gear.celebration).toBe('cel-avion');
    useGame.getState().startMatch({ mode: 'bot', names: ['ana', 'Bot'], clubIds: ['penarol', 'nacional'], firstShooter: 0 });
    // Sin nombre de camiseta se usa el nombre del jugador.
    expect(useGame.getState().sides[0].shirtName).toBe('ana');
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

describe('contra el bot', () => {
  beforeEach(() => {
    localStorage.clear();
    useGame.getState().startMatch({
      mode: 'bot', names: ['Ana', 'Bot'], clubIds: ['penarol', 'nacional'], firstShooter: 0, botAdaptive: true, userId: null,
    });
  });

  it('el jugador patea primero sin pantalla de traspaso y el bot ataja sin conocer el tiro', () => {
    expect(useGame.getState().phase).toBe('aim');
    useGame.getState().lockShot({ aimU: 0.8, aimV: 0.8, power: 0.5, curve: 0 });
    expect(useGame.getState().phase).toBe('live');
    expect(live.keeper.diveTime).not.toBeNull();
  });

  it('cuando patea el bot, el jugador ataja en vivo', () => {
    runKick({ aimU: 0.8, aimV: 0.8, power: 0.5, curve: 0 });
    expect(useGame.getState().phase).toBe('intro');
    useGame.getState().confirmIntro();
    expect(useGame.getState().phase).toBe('live');
    expect(live.shot).not.toBeNull();
    live.t = 0.5;
    live.keeperDir = { u: 0.5, v: 0.3 };
    useGame.getState().keeperChoose();
    useGame.getState().executeKeeperDive();
    expect(live.keeper.diveTime).toBeCloseTo(AUTO_DIVE_TIME);
  });

  it('aprende del jugador y guarda la habilidad adaptativa al terminar', () => {
    let guard = 0;
    while (useGame.getState().phase !== 'finished' && guard++ < 40) {
      const st = useGame.getState();
      if (st.phase === 'intro') {
        st.confirmIntro();
        live.t = live.result!.decidedAt + 0.2;
        useGame.getState().showResult();
        useGame.getState().finishKick();
      } else {
        runKick({ aimU: 0.9, aimV: 0.85, power: 0.45, curve: 0 });
      }
    }
    const st = useGame.getState();
    expect(st.phase).toBe('finished');
    expect(st.bot!.model.shots).toBeGreaterThan(0);
    expect(st.bot!.model.keeperFaced).toBeGreaterThan(0);
    const saved = JSON.parse(localStorage.getItem('pa.bot.invitado')!);
    expect(saved.matches).toBe(1);
  });
});

describe('entrenamientos', () => {
  it('dirección: arco vacío, objetivo y serie de 10', () => {
    useGame.getState().startMatch({ mode: 'practice', drill: 'aim', names: ['Ana', ''], clubIds: ['danubio', null], firstShooter: 0 });
    expect(live.target).not.toBeNull();
    for (let i = 0; i < 10; i++) {
      const t = live.target!;
      runKick({ aimU: t.u, aimV: t.v, power: 0.2, curve: 0 });
    }
    const st = useGame.getState();
    expect(st.phase).toBe('finished');
    expect(st.practice.kicks).toBe(10);
    // Apuntando al centro del objetivo con poca potencia, casi todos deberían ser aciertos.
    expect(st.practice.successes).toBeGreaterThanOrEqual(7);
  });

  it('potencia: hay una franja pedida', () => {
    useGame.getState().startMatch({ mode: 'practice', drill: 'power', names: ['Ana', ''], clubIds: ['danubio', null], firstShooter: 0 });
    expect(live.powerBand).not.toBeNull();
  });

  it('atajadas: patea el bot y ataja el jugador', () => {
    useGame.getState().startMatch({ mode: 'practice', drill: 'saves', names: ['Ana', ''], clubIds: ['danubio', null], firstShooter: 0, botLevel: 'experto' });
    expect(useGame.getState().phase).toBe('intro');
    useGame.getState().confirmIntro();
    expect(useGame.getState().phase).toBe('live');
  });
});
