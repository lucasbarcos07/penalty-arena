import { useEffect } from 'react';
import { myClubChoice, useSession } from '../auth/session';
import { Avatar } from '../auth/Avatar';
import { useClubs } from '../clubs/clubsStore';
import { Crest } from '../clubs/Crest';
import { useGame } from '../game/store';
import { onlineAvailable, useOnline } from '../online/client';

export function OnlineScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const goTo = useGame((s) => s.goTo);
  const openSetup = useGame((s) => s.openSetup);
  const session = useSession();
  const { profile } = session;
  const club = useClubs((s) => s.byId(myClubChoice(session).clubId));
  const online = useOnline();

  useEffect(() => {
    if (profile && onlineAvailable()) useOnline.getState().joinQueue();
  }, [profile]);

  const cancel = () => {
    useOnline.getState().leaveQueue();
    goToMenu();
  };

  if (!profile) {
    return (
      <div className="screen online" data-testid="online-screen">
        <div className="panel online__panel">
          <h2 className="setup__title">JUGAR ONLINE</h2>
          <p className="setup__desc">Para jugar online y sumar estadísticas necesitás una cuenta.</p>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={goToMenu}>VOLVER</button>
            <button type="button" className="btn btn--primary" onClick={() => goTo('auth')} data-testid="online-login">INICIAR SESIÓN</button>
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
          <Avatar id={profile.avatar_id} size={64} />
          <div>
            <strong>{profile.username}</strong>
            {club && <span><Crest club={club} size={22} /> {club.shortName}</span>}
          </div>
        </div>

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
