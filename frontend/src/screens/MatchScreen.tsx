import { useState } from 'react';
import {
  currentKeeper,
  currentShooter,
  isSuddenDeath,
  playerStats,
  score,
  type PlayerIndex,
} from '@pa/game-engine';
import { releaseShot, startCharge } from '../game/actions';
import { useGame, type Side } from '../game/store';
import { isCoarsePointer, KitSwatch, Modal, PowerBar } from '../ui/components';
import { CURVE_STEP } from '../input/controls';

const OUTCOME_TEXT = {
  goal: { title: '¡GOOOL!', cls: 'is-goal' },
  save: { title: '¡ATAJADA!', cls: 'is-save' },
  miss: { title: 'AFUERA', cls: 'is-miss' },
  post: { title: '¡AL PALO!', cls: 'is-miss' },
} as const;

function sideLabel(s: Side) {
  return s.club ? `${s.name} · ${s.club.shortName}` : s.name;
}

function ScoreHud() {
  const match = useGame((s) => s.match);
  const sides = useGame((s) => s.sides);
  const [g0, g1] = score(match);
  const shooter = match.finished ? null : currentShooter(match);
  const dots = (p: PlayerIndex) => {
    const kicks = match.kicks.filter((k) => k.shooter === p);
    const total = Math.max(match.config.kicksEach, kicks.length);
    return (
      <span className="score-hud__dots">
        {Array.from({ length: total }, (_, i) => {
          const k = kicks[i];
          const cls = !k ? '' : k.outcome === 'goal' ? 'is-goal' : 'is-fail';
          return <span key={i} className={`dot ${cls}`} />;
        })}
      </span>
    );
  };
  const team = (p: PlayerIndex) => (
    <div className={`score-hud__team ${shooter === p ? 'is-shooting' : ''}`}>
      <KitSwatch kit={sides[p].kit} size={26} />
      <div className="score-hud__info">
        <span className="score-hud__code">{sides[p].club?.code ?? `J${p + 1}`}</span>
        <span className="score-hud__name">{sides[p].name}</span>
        {dots(p)}
      </div>
    </div>
  );
  return (
    <div className="score-hud" data-testid="score-hud">
      {team(0)}
      <div className="score-hud__score" data-testid="score">
        <span>{g0}</span>
        <span className="score-hud__sep">-</span>
        <span>{g1}</span>
        {isSuddenDeath(match) && !match.finished && <span className="score-hud__sd">MUERTE SÚBITA</span>}
      </div>
      {team(1)}
    </div>
  );
}

function PracticeHud() {
  const p = useGame((s) => s.practice);
  const pct = p.kicks ? Math.round((p.goals / p.kicks) * 100) : 0;
  return (
    <div className="practice-hud" data-testid="practice-hud">
      <span className="practice-hud__tag">ENTRENAMIENTO · ARQUERO BÁSICO</span>
      <div className="practice-hud__stats">
        <span><b data-testid="practice-kicks">{p.kicks}</b> tiros</span>
        <span><b data-testid="practice-goals">{p.goals}</b> goles</span>
        <span><b>{p.saved}</b> atajados</span>
        <span><b>{p.missed}</b> afuera</span>
        <span><b>{pct}%</b> efectividad</span>
      </div>
    </div>
  );
}

function CurveControl() {
  const curve = useGame((s) => s.curve);
  const setCurve = useGame((s) => s.setCurve);
  const label = curve === 0 ? 'SIN EFECTO' : `${curve < 0 ? '◀' : ''} ${Math.round(Math.abs(curve) * 100)}% ${curve > 0 ? '▶' : ''}`;
  return (
    <div className="curve-control" data-testid="curve-control">
      <button type="button" className="curve-control__btn" onClick={() => setCurve(curve - CURVE_STEP)} aria-label="Efecto a la izquierda">◀</button>
      <div className="curve-control__meter">
        <span className="curve-control__title">EFECTO</span>
        <div className="curve-control__track">
          <div className="curve-control__knob" style={{ left: `${50 + curve * 50}%` }} />
        </div>
        <span className="curve-control__value" data-testid="curve-value">{label}</span>
      </div>
      <button type="button" className="curve-control__btn" onClick={() => setCurve(curve + CURVE_STEP)} aria-label="Efecto a la derecha">▶</button>
    </div>
  );
}

function AimPanel() {
  const coarse = isCoarsePointer();
  return (
    <div className="aim-panel" data-testid="aim-panel">
      <p className="hint">
        {coarse
          ? 'Arrastrá sobre el arco para apuntar · mantené PATEAR para cargar y soltá'
          : 'Mouse: apuntá · mantené clic para cargar y soltá · Teclado: flechas/WASD + Espacio · Q/E o rueda: efecto'}
      </p>
      <div className="aim-panel__row">
        <CurveControl />
        <PowerBar />
        <button
          type="button"
          className="kick-btn"
          data-testid="btn-kick"
          onPointerDown={(e) => {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              /* algunos navegadores no permiten capturar este puntero */
            }
            startCharge();
          }}
          onPointerUp={() => releaseShot()}
          onPointerCancel={() => releaseShot()}
          onContextMenu={(e) => e.preventDefault()}
        >
          PATEAR
        </button>
      </div>
    </div>
  );
}

export function MatchScreen() {
  const mode = useGame((s) => s.mode);
  const phase = useGame((s) => s.phase);
  const match = useGame((s) => s.match);
  const sides = useGame((s) => s.sides);
  const lastOutcome = useGame((s) => s.lastOutcome);
  const kickIndex = useGame((s) => s.kickIndex);
  const confirmIntro = useGame((s) => s.confirmIntro);
  const beginLive = useGame((s) => s.beginLive);
  const goToMenu = useGame((s) => s.goToMenu);
  const rematch = useGame((s) => s.rematch);
  const [confirmExit, setConfirmExit] = useState(false);

  const local = mode === 'local';
  const shooter = local && !match.finished ? currentShooter(match) : 0;
  const keeper = local && !match.finished ? currentKeeper(match) : 1;
  const coarse = isCoarsePointer();

  return (
    <div className="screen match" data-testid="match-screen" data-phase={phase}>
      <div className="match__top">
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setConfirmExit(true)} data-testid="btn-exit">
          ✕ SALIR
        </button>
        {local ? <ScoreHud /> : <PracticeHud />}
      </div>

      {phase === 'aim' && (
        <>
          <div className="turn-tag">
            PATEA: <b>{sideLabel(sides[shooter])}</b>
          </div>
          <AimPanel />
        </>
      )}

      {phase === 'live' && local && (
        <div className="turn-tag turn-tag--keeper" data-testid="keeper-hint">
          ATAJA: <b>{sides[keeper].name}</b> · {coarse ? 'tocá donde te querés tirar' : 'apuntá y hacé clic o Espacio'} en el momento justo
        </div>
      )}

      {phase === 'result' && lastOutcome && (
        <div className={`result-banner ${OUTCOME_TEXT[lastOutcome].cls}`} data-testid="result-banner" data-outcome={lastOutcome}>
          {OUTCOME_TEXT[lastOutcome].title}
        </div>
      )}

      {phase === 'intro' && local && (
        <Modal testId="intro">
          <span className="modal__kicker">PENAL {kickIndex + 1}{isSuddenDeath(match) ? ' · MUERTE SÚBITA' : ''}</span>
          <h2 className="modal__title">LE TOCA PATEAR A {sides[shooter].name.toUpperCase()}</h2>
          <div className="matchup">
            <div><KitSwatch kit={sides[shooter].kit} /> <span>Patea<br /><b>{sides[shooter].name}</b></span></div>
            <div><KitSwatch kit={sides[keeper].keeperKit} /> <span>Ataja<br /><b>{sides[keeper].name}</b></span></div>
          </div>
          <p className="modal__text"><b>{sides[keeper].name}</b>: no mires la pantalla mientras {sides[shooter].name} apunta.</p>
          <div className="modal__actions">
            <button type="button" className="btn btn--primary" onClick={confirmIntro} data-testid="btn-intro-ok">LISTO, A PATEAR</button>
          </div>
        </Modal>
      )}

      {phase === 'handoff' && (
        <Modal opaque testId="handoff">
          <span className="modal__kicker">TIRO DECIDIDO</span>
          <h2 className="modal__title">PASALE EL DISPOSITIVO A {sides[keeper].name.toUpperCase()}</h2>
          <p className="modal__text">
            {coarse
              ? 'Durante la carrera del pateador, tocá la parte del arco hacia donde te querés tirar. El momento en que tocás es el momento en que te tirás.'
              : 'Durante la carrera del pateador, apuntá con el mouse (o flechas) y hacé clic (o Espacio) para tirarte. Si te tirás muy temprano, caés antes de que llegue la pelota; muy tarde, no llegás.'}
          </p>
          <div className="modal__actions">
            <button type="button" className="btn btn--primary btn--big" onClick={beginLive} data-testid="btn-keeper-ready">
              SOY {sides[keeper].name.toUpperCase()} · ¡LISTO!
            </button>
          </div>
        </Modal>
      )}

      {phase === 'finished' && match.winner !== null && (
        <Modal testId="finished">
          <span className="modal__kicker">FINAL DEL PARTIDO</span>
          <h2 className="modal__title modal__title--win">¡GANÓ {sides[match.winner].name.toUpperCase()}!</h2>
          <p className="modal__score">{score(match).join(' - ')}</p>
          <table className="stats-table">
            <thead>
              <tr><th /> <th>Goles</th><th>Fallos</th><th>Le atajaron</th><th>Atajadas</th></tr>
            </thead>
            <tbody>
              {([0, 1] as const).map((p) => {
                const st = playerStats(match, p);
                return (
                  <tr key={p}>
                    <td>{sides[p].name}</td><td>{st.goals}</td><td>{st.misses}</td><td>{st.savedAgainst}</td><td>{st.saves}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={goToMenu} data-testid="btn-menu">MENÚ</button>
            <button type="button" className="btn btn--primary" onClick={rematch} data-testid="btn-rematch">REVANCHA</button>
          </div>
        </Modal>
      )}

      {confirmExit && (
        <Modal top testId="confirm-exit">
          <h2 className="modal__title">¿SALIR DE LA PARTIDA?</h2>
          <p className="modal__text">{local ? 'Se pierde el resultado de esta partida local.' : 'Se reinician las estadísticas del entrenamiento.'}</p>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={() => setConfirmExit(false)}>SEGUIR JUGANDO</button>
            <button type="button" className="btn btn--danger" onClick={goToMenu} data-testid="btn-confirm-exit">SALIR</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
