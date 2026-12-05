import { useEffect, useState } from 'react';
import { myClubChoice, useSession } from '../auth/session';
import { Avatar } from '../auth/Avatar';
import { useClubs } from '../clubs/clubsStore';
import { Crest } from '../clubs/Crest';
import { useGame } from '../game/store';
import { guestId, onlineAvailable, useOnline } from '../online/client';

export function OnlineScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const goTo = useGame((s) => s.goTo);
  const openSetup = useGame((s) => s.openSetup);
  const session = useSession();
  const { profile } = session;
  const club = useClubs((s) => s.byId(myClubChoice(session).clubId));
  const online = useOnline();
  const [guestAccepted, setGuestAccepted] = useState(false);
  const playing = !!profile || guestAccepted;

  useEffect(() => {
    if (playing && onlineAvailable()) useOnline.getState().joinQueue();
  }, [playing, profile]);

  const cancel = () => {
    useOnline.getState().leaveQueue();
    goToMenu();
  };

  if (!playing) {
    return (
      <div className="screen online" data-testid="online-screen">
        <div className="panel online__panel">
          <h2 className="setup__title">JUGAR ONLINE</h2>
          <div className="guest-warning" role="note" data-testid="online-guest-warning">
            <strong>Vas a jugar como invitado</strong>
            <p>
              Sin cuenta podés jugar online igual, pero <b>no sumás puntos a la tabla general</b> ni estadísticas.
              Los primeros puestos de la tabla general van a recibir recompensas.
            </p>
            <p className="muted small">Registrarte es gratis y solo pide nombre de usuario y contraseña.</p>
          </div>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={goToMenu}>VOLVER</button>
            <button type="button" className="btn btn--ghost" onClick={() => {
                guestId();
                setGuestAccepted(true);
              }} data-testid="online-guest">
              JUGAR COMO INVITADO
            </button>
            <button type="button" className="btn btn--primary" onClick={() => goTo('auth')} data-testid="online-login">
              REGISTRARME / ENTRAR
            </button>
          </div>
        </div>
      </div>
    );
  }

  const waiting = online.queue?.waitingSeconds ?? 0;
  const mm = String(Math.floor(waiting / 60)).padStart(1, '0');
  const ss = String(waiting % 60).padStart(2, '0');

  return (
    <div className="screen online" data-testid="online-screen">
      <div className="panel online__panel">
        <span className="modal__kicker">JUGAR ONLINE</span>
        <div className="online__me">
          {profile ? <Avatar id={profile.avatar_id} size={64} /> : <span className="profile-card__avatar online__guest-avatar" aria-hidden="true">?</span>}
          <div>
            <strong>{profile ? profile.username : 'Invitado'}</strong>
            {club && <span><Crest club={club} size={22} /> {club.shortName}</span>}
          </div>
        </div>
        {profile ? (
          <p className="online__mode online__mode--ranked" data-testid="online-mode">Partida con puntos: sumás a la tabla general (si tu rival también tiene cuenta).</p>
        ) : (
          <p className="online__mode online__mode--guest" data-testid="online-mode">
            Modo invitado: no sumás puntos.{' '}
            <button type="button" className="link-btn" onClick={() => { useOnline.getState().leaveQueue(); goTo('auth'); }}>Registrarme</button>
          </p>
        )}

        {online.status === 'error' ? (
          <>
            <p className="form-error" role="alert" data-testid="online-error">{online.error}</p>
            <div className="modal__actions">
              <button type="button" className="btn btn--ghost" onClick={goToMenu}>VOLVER</button>
              {onlineAvailable() && (
                <button type="button" className="btn btn--primary" onClick={() => useOnline.getState().joinQueue()}>REINTENTAR</button>
              )}
            </div>
          </>
        ) : online.status === 'connecting' ? (
          <>
            <div className="radar" aria-hidden="true"><span /><span /><span /></div>
            <h2 className="online__title">CONECTANDO…</h2>
            <p className="muted small">{online.slowStart ? 'Despertando el servidor (puede tardar hasta un minuto la primera vez).' : 'Un momento.'}</p>
            <button type="button" className="btn btn--ghost" onClick={cancel}>CANCELAR</button>
          </>
        ) : online.queueTimedOut ? (
          <>
            <h2 className="online__title">NO ENCONTRAMOS RIVAL</h2>
            <p className="muted small">Hay {online.queue?.playersOnline ?? 1} jugador(es) conectado(s). Podés seguir esperando o jugar contra el bot.</p>
            <div className="modal__actions">
              <button type="button" className="btn btn--ghost" onClick={cancel} data-testid="online-cancel">CANCELAR</button>
              <button type="button" className="btn btn--ghost" onClick={() => useOnline.setState({ queueTimedOut: false })}>SEGUIR ESPERANDO</button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  useOnline.getState().leaveQueue();
                  openSetup('bot');
                }}
                data-testid="online-bot"
              >
                JUGAR CONTRA EL BOT
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="radar" aria-hidden="true"><span /><span /><span /></div>
            <h2 className="online__title" data-testid="online-searching">BUSCANDO RIVAL</h2>
            <p className="online__timer">{mm}:{ss}</p>
            <p className="muted small">{online.queue ? `${online.queue.playersOnline} jugador(es) conectado(s)` : 'Entrando a la cola…'}</p>
            <button type="button" className="btn btn--ghost" onClick={cancel} data-testid="online-cancel">CANCELAR</button>
          </>
        )}
      </div>
    </div>
  );
}
