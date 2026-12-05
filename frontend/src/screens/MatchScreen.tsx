import { useEffect, useState } from 'react';
import { useSound } from '../audio/sound';
import {
  currentKeeper,
  currentShooter,
  isSuddenDeath,
  levelFromSkill,
  playerStats,
  score,
  type PlayerIndex,
} from '@pa/game-engine';
import { LEVEL_LABEL } from '../bot/botProfile';
import { Crest } from '../clubs/Crest';
import { WithStars } from '../clubs/TitleStars';
import { releaseShot, startCharge } from '../game/actions';
import { drillInfo } from '../game/drills';
import { live } from '../game/live';
import { botShoots, humanKeeps, onlineSender, useGame, type Side } from '../game/store';
import { CURVE_STEP } from '../input/controls';
import { FullscreenButton, isCoarsePointer, KitSwatch, Modal, PowerBar } from '../ui/components';

const OUTCOME_TEXT = {
  goal: { title: '¡GOOOL!', cls: 'is-goal' },
  save: { title: '¡ATAJADA!', cls: 'is-save' },
  miss: { title: 'AFUERA', cls: 'is-miss' },
  post: { title: '¡AL PALO!', cls: 'is-miss' },
} as const;

function sideLabel(s: Side) {
  return s.club ? `${s.name} · ${s.club.shortName}` : s.name;
}

function TeamBadge({ side, size = 26 }: { side: Side; size?: number }) {
  return (
    <WithStars count={side.titles} size={9}>
      {side.club ? <Crest club={side.club} size={size} /> : <KitSwatch kit={side.kit} size={size} />}
    </WithStars>
  );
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
      <TeamBadge side={sides[p]} />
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
  const drill = useGame((s) => s.drill);
  const bot = useGame((s) => s.bot);
  const info = drillInfo(drill);
  const pct = p.kicks ? Math.round(((drill === 'free' ? p.goals : p.successes) / p.kicks) * 100) : 0;
  return (
    <div className="practice-hud" data-testid="practice-hud">
      <span className="practice-hud__tag">
        ENTRENAMIENTO · {info.title}
        {drill === 'free' && ' · ARQUERO BÁSICO'}
        {drill === 'saves' && bot && ` · PATEADOR ${LEVEL_LABEL[levelFromSkill(bot.skill)].toUpperCase()}`}
      </span>
      <div className="practice-hud__stats">
        <span><b data-testid="practice-kicks">{p.kicks}</b>{info.series ? ` / ${info.series}` : ''} tiros</span>
        {drill === 'free' ? (
          <>
            <span><b data-testid="practice-goals">{p.goals}</b> goles</span>
            <span><b>{p.saved}</b> atajados</span>
            <span><b>{p.missed}</b> afuera</span>
          </>
        ) : (
          <>
            <span><b data-testid="practice-successes">{p.successes}</b> {drill === 'saves' ? 'evitados' : 'aciertos'}</span>
            <span><b data-testid="practice-points">{p.points}</b> puntos</span>
          </>
        )}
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

function DrillGoal() {
  const drill = useGame((s) => s.drill);
  const mode = useGame((s) => s.mode);
  if (mode !== 'practice') return null;
  const text =
    drill === 'aim'
      ? 'Embocá la pelota dentro del círculo verde'
      : drill === 'curve'
        ? 'Acertá al círculo verde con al menos 50 % de efecto'
        : drill === 'power' && live.powerBand
          ? `Hacé gol con potencia entre ${Math.round(live.powerBand[0] * 100)} % y ${Math.round(live.powerBand[1] * 100)} %`
          : null;
  return text ? <div className="drill-goal" data-testid="drill-goal">{text}</div> : null;
}

function AimPanel() {
  const coarse = isCoarsePointer();
  return (
    <div className="aim-panel" data-testid="aim-panel">
      <DrillGoal />
      <p className="hint">
        {coarse
          ? 'Arrastrá el dedo en cualquier parte para apuntar · mantené PATEAR y soltá'
          : 'Mouse: apuntá · mantené clic para cargar y soltá · Teclado: flechas/WASD + Espacio · Q/E o rueda: efecto'}
      </p>
      <div className="aim-panel__row">
        <CurveControl />
        <PowerBar band={live.powerBand} />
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

/** Cuenta regresiva de la decisión actual (online). */
function Countdown({ deadlineAt }: { deadlineAt: number | null }) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (deadlineAt === null) return;
    let raf = 0;
    const tick = () => {
      setLeft(Math.max(0, Math.ceil((deadlineAt - performance.now()) / 1000)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [deadlineAt]);
  if (deadlineAt === null) return null;
  return <span className={`countdown ${left <= 5 ? 'is-urgent' : ''}`} data-testid="countdown">{left}s</span>;
}

function OpponentAway({ since, graceSeconds }: { since: number; graceSeconds: number }) {
  const [left, setLeft] = useState(graceSeconds);
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil(graceSeconds - (performance.now() - since) / 1000))), 250);
    return () => clearInterval(id);
  }, [since, graceSeconds]);
  return (
    <div className="away-banner" data-testid="opponent-away">
      Tu rival se desconectó. Si no vuelve en <b>{left}s</b>, ganás la partida.
    </div>
  );
}

function MuteButton() {
  const muted = useSound((s) => s.muted);
  const toggle = useSound((s) => s.toggleMute);
  return (
    <button
      type="button"
      className="btn btn--ghost btn--small mute-btn"
      onClick={toggle}
      aria-label={muted ? 'Activar sonido' : 'Silenciar'}
      aria-pressed={muted}
      data-testid="btn-mute"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {muted ? (
          <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}

function formatPoints(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function KeeperInstructions() {
  const coarse = isCoarsePointer();
  return (
    <p className="modal__text">
      {coarse
        ? 'Durante la carrera del pateador, tocá la parte del arco hacia donde te querés tirar (podés cambiarla hasta el remate). El arquero se tira solo justo cuando le pegan a la pelota.'
        : 'Durante la carrera, apuntá con el mouse (o flechas) y hacé clic (o Espacio) para elegir hacia dónde tirarte; podés cambiarlo hasta el remate. El arquero se tira solo justo cuando le pegan a la pelota.'}
    </p>
  );
}

export function MatchScreen() {
  const state = useGame();
  const { mode, phase, match, sides, lastOutcome, lastVerdict, kickIndex, confirmIntro, beginLive, goToMenu, rematch, bot, drill, practice, goTo, online } = state;
  const [confirmExit, setConfirmExit] = useState(false);

  const versus = mode === 'local' || mode === 'bot' || mode === 'online';
  const shooter = versus && !match.finished ? currentShooter(match) : mode === 'practice' && drill === 'saves' ? 1 : 0;
  const keeper = versus && !match.finished ? currentKeeper(match) : shooter === 0 ? 1 : 0;
  const coarse = isCoarsePointer();
  const isBotShot = botShoots(state);

  return (
    <div className="screen match" data-testid="match-screen" data-phase={phase}>
      <div className="match__top">
        <button type="button" className="btn btn--ghost btn--small match__exit" onClick={() => setConfirmExit(true)} data-testid="btn-exit" aria-label="Salir">
          ✕<span className="match__exit-label"> SALIR</span>
        </button>
        <FullscreenButton />
        <MuteButton />
        {versus ? <ScoreHud /> : <PracticeHud />}
      </div>

      {phase === 'aim' && (
        <>
          <div className="turn-tag">
            PATEA: <b>{sideLabel(sides[shooter])}</b>
            {mode === 'bot' && bot && <> · ataja el bot ({LEVEL_LABEL[levelFromSkill(bot.skill)]})</>}
            {mode === 'online' && <> · <Countdown deadlineAt={online?.deadlineAt ?? null} /></>}
            {mode === 'online' && online && !online.ranked && <span className="friendly-tag" data-testid="friendly-tag">AMISTOSO · NO SUMA PUNTOS</span>}
          </div>
          <AimPanel />
        </>
      )}

      {phase === 'live' && humanKeeps(state) && (
        <div className="turn-tag turn-tag--keeper" data-testid="keeper-hint">
          ATAJA: <b>{mode === 'local' ? sides[keeper].name : 'VOS'}</b> · {coarse ? 'tocá hacia dónde te tirás' : 'apuntá y hacé clic o Espacio para elegir'}
          {' '}· se tira solo en el remate
        </div>
      )}

      {phase === 'wait' && mode === 'online' && online && (
        <div className="wait-card" data-testid="online-wait">
          {match.finished ? null : online.myShot ? (
            <>Tiro enviado. Esperando…</>
          ) : (
            <>
              <b>{sides[shooter].name}</b> está apuntando · <Countdown deadlineAt={online.deadlineAt} />
              <span className="wait-card__hint">Después atajás vos: {coarse ? 'tocá' : 'clic o Espacio'} antes del remate.</span>
            </>
          )}
        </div>
      )}

      {mode === 'online' && online?.opponentAway && phase !== 'finished' && (
        <OpponentAway since={online.opponentAway.since} graceSeconds={online.opponentAway.graceSeconds} />
      )}

      {phase === 'result' && lastOutcome && (
        <>
          <div className={`result-banner ${OUTCOME_TEXT[lastOutcome].cls}`} data-testid="result-banner" data-outcome={lastOutcome}>
            {mode === 'online' && online?.timeoutKick ? 'SIN TIRO' : OUTCOME_TEXT[lastOutcome].title}
          </div>
          {mode === 'online' && online?.timeoutKick && <div className="verdict is-bad">No pateó a tiempo: cuenta como errado</div>}
          {lastVerdict && mode === 'practice' && drill !== 'free' && (
            <div className={`verdict ${lastVerdict.success ? 'is-ok' : 'is-bad'}`} data-testid="drill-verdict">
              {lastVerdict.success ? `✓ ¡Bien! +${lastVerdict.points}` : `✕ ${lastVerdict.reason}${lastVerdict.points ? ` · +${lastVerdict.points}` : ''}`}
            </div>
          )}
        </>
      )}

      {phase === 'intro' && mode === 'local' && (
        <Modal testId="intro">
          <span className="modal__kicker">PENAL {kickIndex + 1}{isSuddenDeath(match) ? ' · MUERTE SÚBITA' : ''}</span>
          <h2 className="modal__title">LE TOCA PATEAR A {sides[shooter].name.toUpperCase()}</h2>
          <div className="matchup">
            <div><TeamBadge side={sides[shooter]} size={40} /> <span>Patea<br /><b>{sides[shooter].name}</b></span></div>
            <div><KitSwatch kit={sides[keeper].keeperKit} /> <span>Ataja<br /><b>{sides[keeper].name}</b></span></div>
          </div>
          <p className="modal__text"><b>{sides[keeper].name}</b>: no mires la pantalla mientras {sides[shooter].name} apunta.</p>
          <div className="modal__actions">
            <button type="button" className="btn btn--primary" onClick={confirmIntro} data-testid="btn-intro-ok">LISTO, A PATEAR</button>
          </div>
        </Modal>
      )}

      {phase === 'intro' && isBotShot && (
        <Modal testId="intro-bot">
          <span className="modal__kicker">
            {mode === 'bot' ? `PENAL ${kickIndex + 1}${isSuddenDeath(match) ? ' · MUERTE SÚBITA' : ''}` : `ATAJADA ${practice.kicks + 1} DE ${drillInfo(drill).series}`}
          </span>
          <h2 className="modal__title">PATEA EL BOT · ATAJÁS VOS</h2>
          <KeeperInstructions />
          <div className="modal__actions">
            <button type="button" className="btn btn--primary btn--big" onClick={confirmIntro} data-testid="btn-intro-ok">¡LISTO!</button>
          </div>
        </Modal>
      )}

      {phase === 'handoff' && mode === 'local' && (
        <Modal opaque testId="handoff">
          <span className="modal__kicker">TIRO DECIDIDO</span>
          <h2 className="modal__title">PASALE EL DISPOSITIVO A {sides[keeper].name.toUpperCase()}</h2>
          <KeeperInstructions />
          <div className="modal__actions">
            <button type="button" className="btn btn--primary btn--big" onClick={beginLive} data-testid="btn-keeper-ready">
              SOY {sides[keeper].name.toUpperCase()} · ¡LISTO!
            </button>
          </div>
        </Modal>
      )}

      {phase === 'finished' && mode === 'online' && online?.ended && (
        <Modal testId="finished">
          <span className="modal__kicker">FINAL · PARTIDA ONLINE</span>
          <h2 className="modal__title modal__title--win">
            {online.ended.winner === null ? 'PARTIDA ANULADA' : online.ended.winner === online.you ? '¡GANASTE!' : `GANÓ ${sides[online.ended.winner].name.toUpperCase()}`}
          </h2>
          <p className="modal__score">{online.ended.score.join(' - ')}</p>
          <p className="modal__text">
            {online.ended.reason === 'abandono' && 'La partida terminó por abandono. '}
            {online.ended.reason === 'desconexion' && 'La partida terminó por desconexión. '}
            {online.ended.saved
              ? `Partida registrada · +${online.ended.xp[online.you]} XP${online.ended.points ? ` · ${formatPoints(online.ended.points[online.you])} pts de ranking` : ' · sin puntos de ranking (ya jugaron 3 partidas con puntos hoy)'}${online.ended.coins ? (online.ended.coins[online.you] > 0 ? ` · +${online.ended.coins[online.you]} monedas` : ' · tope diario de monedas alcanzado') : ''}`
              : online.ranked
                ? 'Esta partida no se registró.'
                : 'Partida amistosa con invitado: no suma puntos ni estadísticas.'}
          </p>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={goToMenu} data-testid="btn-menu">MENÚ</button>
            <button type="button" className="btn btn--primary" onClick={() => goTo('online')} data-testid="btn-play-again">JUGAR OTRA</button>
          </div>
        </Modal>
      )}

      {phase === 'finished' && versus && mode !== 'online' && match.winner !== null && (
        <Modal testId="finished">
          <span className="modal__kicker">FINAL DEL PARTIDO</span>
          <h2 className="modal__title modal__title--win">
            {mode === 'bot' ? (match.winner === 0 ? '¡GANASTE!' : 'GANÓ EL BOT') : `¡GANÓ ${sides[match.winner].name.toUpperCase()}!`}
          </h2>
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
          {mode === 'bot' && bot?.adaptive && (
            <p className="modal__text" data-testid="bot-level-after">
              Nivel del bot para la próxima: <b>{LEVEL_LABEL[levelFromSkill(bot.skill)]}</b>. No cuenta para rankings.
            </p>
          )}
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={goToMenu} data-testid="btn-menu">MENÚ</button>
            <button type="button" className="btn btn--primary" onClick={rematch} data-testid="btn-rematch">REVANCHA</button>
          </div>
        </Modal>
      )}

      {phase === 'finished' && mode === 'practice' && (
        <Modal testId="series-done">
          <span className="modal__kicker">ENTRENAMIENTO · {drillInfo(drill).title}</span>
          <h2 className="modal__title modal__title--win">SERIE TERMINADA</h2>
          <p className="modal__score">{practice.successes} / {practice.kicks}</p>
          <p className="modal__text">{practice.points} puntos</p>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={() => goTo('training')}>OTRO ENTRENAMIENTO</button>
            <button type="button" className="btn btn--primary" onClick={rematch} data-testid="btn-rematch">REPETIR</button>
          </div>
        </Modal>
      )}

      {confirmExit && (
        <Modal top testId="confirm-exit">
          <h2 className="modal__title">¿SALIR DE LA PARTIDA?</h2>
          <p className="modal__text">
            {mode === 'practice'
              ? 'Se pierden las estadísticas de este entrenamiento.'
              : mode === 'online'
                ? 'Si salís ahora, perdés la partida por abandono.'
                : 'Se pierde el resultado de esta partida.'}
          </p>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={() => setConfirmExit(false)}>SEGUIR JUGANDO</button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                if (mode === 'online' && phase !== 'finished') onlineSender.leave();
                goToMenu();
              }}
              data-testid="btn-confirm-exit"
            >
              {mode === 'online' ? 'ABANDONAR' : 'SALIR'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
