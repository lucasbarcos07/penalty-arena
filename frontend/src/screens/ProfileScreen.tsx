import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { levelFromSkill } from '@pa/game-engine';
import { Avatar, AVATARS } from '../auth/Avatar';
import { myClubChoice, useSession } from '../auth/session';
import { LEVEL_LABEL, loadBotProfile } from '../bot/botProfile';
import { useClubs } from '../clubs/clubsStore';
import { Crest } from '../clubs/Crest';
import { WithStars } from '../clubs/TitleStars';
import { Jersey } from '../clubs/Jersey';
import { useGame } from '../game/store';
import { Modal } from '../ui/components';

/** Editor de avatar (el nombre de usuario es fijo: se usa para iniciar sesión). */
function AvatarEditor({ onDone }: { onDone: () => void }) {
  const profile = useSession((s) => s.profile);
  const updateProfile = useSession((s) => s.updateProfile);
  const [avatar, setAvatar] = useState(profile?.avatar_id ?? 'a01');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await updateProfile({ avatar_id: avatar });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onDone();
  };
  return (
    <div className="profile-editor">
      <div className="avatar-grid" role="radiogroup" aria-label="Avatar">
        {AVATARS.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={avatar === a.id} className="avatar-btn" onClick={() => setAvatar(a.id)}>
            <Avatar id={a.id} size={46} selected={avatar === a.id} />
          </button>
        ))}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="button" className="btn btn--primary" disabled={busy} onClick={save} data-testid="btn-save-avatar">
        {busy ? 'GUARDANDO…' : 'GUARDAR'}
      </button>
    </div>
  );
}

function PasswordEditor({ onDone }: { onDone: () => void }) {
  const updatePassword = useSession((s) => s.updatePassword);
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="profile-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (p1 !== p2) return setMsg({ ok: false, text: 'Las contraseñas no coinciden.' });
        setBusy(true);
        const r = await updatePassword(p1);
        setBusy(false);
        if (!r.ok) return setMsg({ ok: false, text: r.error });
        setMsg({ ok: true, text: 'Contraseña actualizada.' });
        setTimeout(onDone, 900);
      }}
    >
      <label className="field">
        <span className="field__label">Nueva contraseña</span>
        <input className="field__input" type="password" minLength={6} required autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} />
      </label>
      <label className="field">
        <span className="field__label">Repetir contraseña</span>
        <input className="field__input" type="password" minLength={6} required autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} />
      </label>
      {msg && <p className={msg.ok ? 'form-info' : 'form-error'}>{msg.text}</p>}
      <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? 'GUARDANDO…' : 'CAMBIAR CONTRASEÑA'}</button>
    </form>
  );
}

interface HistoryRow {
  id: string;
  ended_at: string;
  score1: number;
  score2: number;
  player1_id: string;
  player2_id: string;
  winner_id: string | null;
  end_reason: string;
  p1: { username: string } | null;
  p2: { username: string } | null;
}

/** Historial de encuentros online (últimos 8). */
function MatchHistory({ userId }: { userId: string }) {
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  useEffect(() => {
    let alive = true;
    void supabase()
      .from('matches')
      .select('id,ended_at,score1,score2,player1_id,player2_id,winner_id,end_reason,p1:profiles!matches_player1_id_fkey(username),p2:profiles!matches_player2_id_fkey(username)')
      .or(`player1_id.eq.${userId},player2_id.eq.${userId}`)
      .order('ended_at', { ascending: false })
      .limit(8)
      .then(({ data }) => alive && setRows((data as unknown as HistoryRow[]) ?? []));
    return () => {
      alive = false;
    };
  }, [userId]);
  if (rows === null) return <p className="muted small">Cargando…</p>;
  if (rows.length === 0) return <p className="muted small" data-testid="history-empty">Todavía no jugaste partidas online.</p>;
  return (
    <ul className="history" data-testid="history">
      {rows.map((r) => {
        const me1 = r.player1_id === userId;
        const opp = (me1 ? r.p2 : r.p1)?.username ?? 'Jugador';
        const mine = me1 ? r.score1 : r.score2;
        const theirs = me1 ? r.score2 : r.score1;
        const res = r.winner_id === null ? 'A' : r.winner_id === userId ? 'G' : 'P';
        return (
          <li key={r.id} className={`history__row is-${res}`}>
            <span className="history__res">{res === 'G' ? 'GANÓ' : res === 'P' ? 'PERDIÓ' : 'ANULADA'}</span>
            <span className="history__opp">vs {opp}</span>
            <span className="history__score">{mine} - {theirs}</span>
            <span className="history__date">
              {new Date(r.ended_at).toLocaleDateString('es-UY', { day: '2-digit', month: '2-digit' })}
              {r.end_reason !== 'normal' && ' · ' + r.end_reason}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function ProfileScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const openClubs = useGame((s) => s.openClubs);
  const session = useSession();
  const { profile, stats } = session;
  const choice = myClubChoice(session);
  const club = useClubs((s) => s.byId(choice.clubId));
  const openCharacter = useGame((s) => s.openCharacter);
  const [editing, setEditing] = useState<'avatar' | 'password' | null>(null);
  const bot = loadBotProfile(profile?.id ?? null);

  if (!profile) return null;
  const rows: [string, string | number][] = stats
    ? [
        ['Temporadas ganadas', stats.season_titles],
        ['Monedas', stats.coins],
        ['Partidos online', stats.matches_played],
        ['Victorias', stats.wins],
        ['Derrotas', stats.losses],
        ['Goles', stats.goals],
        ['Atajadas', stats.saves],
        ['Efectividad', stats.shots ? `${Math.round((stats.goals / stats.shots) * 100)} %` : '—'],
      ]
    : [];

  return (
    <div className="screen profile" data-testid="profile-screen">
      <div className="panel profile__panel">
        <header className="setup__header">
          <button type="button" className="btn btn--ghost btn--small" onClick={goToMenu}>← VOLVER</button>
          <h2 className="setup__title">PERFIL</h2>
        </header>
        <div className="profile__hero">
          <Avatar id={profile.avatar_id} size={84} />
          <div className="profile__id">
            <span className="profile__username" data-testid="profile-username">{profile.username ?? 'Sin usuario'}</span>
            <span className="profile__level">NIVEL {stats?.level ?? 1} · {stats?.experience ?? 0} XP</span>
          </div>
          <div className="profile__hero-actions">
            <button type="button" className="btn btn--primary btn--small" onClick={() => openCharacter('profile')} data-testid="btn-edit-character">PERSONALIZAR JUGADOR</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing('avatar')} data-testid="btn-edit-profile">CAMBIAR AVATAR</button>
          </div>
        </div>

        <section className="profile__club" style={{ ['--club' as string]: club?.home.primary ?? '#59c3ff' }}>
          {club ? (
            <>
              <WithStars count={stats?.season_titles ?? 0} size={16}>
                <Crest club={club} size={72} />
              </WithStars>
              <div className="profile__club-info">
                <span className="field__label">MI CLUB</span>
                <strong>{club.name}</strong>
                <span>{choice.kit === 'home' ? 'Camiseta titular' : 'Camiseta alternativa'}</span>
              </div>
              <Jersey kit={club[choice.kit]} size={60} back number={10} />
            </>
          ) : (
            <div className="profile__club-info"><strong>Todavía no elegiste club</strong></div>
          )}
          <button type="button" className="btn btn--primary btn--small" onClick={() => openClubs('profile')} data-testid="btn-change-club">
            {club ? 'CAMBIAR' : 'ELEGIR CLUB'}
          </button>
        </section>

        <h3 className="profile__section-title">ESTADÍSTICAS COMPETITIVAS</h3>
        <div className="stat-grid">
          {rows.map(([k, v]) => (
            <div key={k} className="stat"><b>{v}</b><span>{k}</span></div>
          ))}
        </div>
        <p className="muted small">Se suman con partidas online. Las partidas contra bots y los entrenamientos no cuentan.</p>

        <h3 className="profile__section-title">ÚLTIMAS PARTIDAS ONLINE</h3>
        <MatchHistory userId={profile.id} />

        <h3 className="profile__section-title">CONTRA EL BOT</h3>
        <p className="muted small">
          Nivel actual del bot adaptativo: <b>{LEVEL_LABEL[levelFromSkill(bot.skill)]}</b> · {bot.matches} partidos · {bot.wins} ganados
        </p>

        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={() => setEditing('password')} data-testid="btn-change-password">CAMBIAR CONTRASEÑA</button>
          <button type="button" className="btn btn--danger" onClick={async () => { await session.signOut(); goToMenu(); }} data-testid="btn-logout">
            CERRAR SESIÓN
          </button>
        </div>
      </div>
      {editing && (
        <Modal top>
          <h2 className="modal__title">{editing === 'avatar' ? 'ELEGÍ TU AVATAR' : 'CAMBIAR CONTRASEÑA'}</h2>
          {editing === 'avatar' ? <AvatarEditor onDone={() => setEditing(null)} /> : <PasswordEditor onDone={() => setEditing(null)} />}
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(null)}>CANCELAR</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
