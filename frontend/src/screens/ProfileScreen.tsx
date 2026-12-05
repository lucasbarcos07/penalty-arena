import { useEffect, useState } from 'react';
import { levelFromSkill } from '@pa/game-engine';
import { Avatar, AVATARS } from '../auth/Avatar';
import { myClubChoice, USERNAME_RE, useSession } from '../auth/session';
import { LEVEL_LABEL, loadBotProfile } from '../bot/botProfile';
import { useClubs } from '../clubs/clubsStore';
import { Crest } from '../clubs/Crest';
import { Jersey } from '../clubs/Jersey';
import { useGame } from '../game/store';
import { Modal } from '../ui/components';

/** Editor de usuario y avatar. Se usa en el perfil y en el alta (onboarding). */
function ProfileEditor({ onDone, submitLabel }: { onDone?: () => void; submitLabel: string }) {
  const profile = useSession((s) => s.profile);
  const updateProfile = useSession((s) => s.updateProfile);
  const usernameAvailable = useSession((s) => s.usernameAvailable);
  const [username, setUsername] = useState(profile?.username ?? '');
  const [avatar, setAvatar] = useState(profile?.avatar_id ?? 'a01');
  const [status, setStatus] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'invalid'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!username) return setStatus('idle');
    if (!USERNAME_RE.test(username)) return setStatus('invalid');
    if (username.toLowerCase() === profile?.username?.toLowerCase()) return setStatus('ok');
    setStatus('checking');
    const t = setTimeout(async () => setStatus((await usernameAvailable(username)) ? 'ok' : 'taken'), 350);
    return () => clearTimeout(t);
  }, [username, profile?.username, usernameAvailable]);

  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await updateProfile({ username, avatar_id: avatar });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onDone?.();
  };

  const hint = {
    idle: '3 a 16 caracteres: letras, números o guion bajo.',
    checking: 'Comprobando…',
    ok: '✓ Disponible',
    taken: '✕ Ya está en uso',
    invalid: '3 a 16 caracteres: letras, números o guion bajo.',
  }[status];

  return (
    <div className="profile-editor">
      <label className="field">
        <span className="field__label">Nombre de usuario</span>
        <input className="field__input" value={username} maxLength={16} onChange={(e) => setUsername(e.target.value.trim())} data-testid="username-input" />
        <span className={`field__hint ${status === 'ok' ? 'is-ok' : status === 'taken' ? 'is-bad' : ''}`} data-testid="username-status">{hint}</span>
      </label>
      <span className="field__label">Avatar</span>
      <div className="avatar-grid" role="radiogroup" aria-label="Avatar">
        {AVATARS.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={avatar === a.id} className="avatar-btn" onClick={() => setAvatar(a.id)}>
            <Avatar id={a.id} size={46} selected={avatar === a.id} />
          </button>
        ))}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="button" className="btn btn--primary" disabled={busy || status !== 'ok'} onClick={save} data-testid="btn-save-profile">
        {busy ? 'GUARDANDO…' : submitLabel}
      </button>
    </div>
  );
}

/** Primer ingreso: elegir nombre de usuario único (obligatorio para jugar con cuenta). */
export function OnboardingModal() {
  const profile = useSession((s) => s.profile);
  const openClubs = useGame((s) => s.openClubs);
  if (!profile || profile.username) return null;
  return (
    <Modal top testId="onboarding">
      <span className="modal__kicker">BIENVENIDO A PENALTY ARENA</span>
      <h2 className="modal__title">CREÁ TU PERFIL</h2>
      <ProfileEditor
        submitLabel="CONTINUAR"
        onDone={() => {
          if (!profile.favorite_club_id) openClubs('menu');
        }}
      />
    </Modal>
  );
}

export function ProfileScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const openClubs = useGame((s) => s.openClubs);
  const session = useSession();
  const { profile, stats } = session;
  const choice = myClubChoice(session);
  const club = useClubs((s) => s.byId(choice.clubId));
  const [editing, setEditing] = useState(false);
  const bot = loadBotProfile(profile?.id ?? null);

  if (!profile) return null;
  const rows: [string, string | number][] = stats
    ? [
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
            <span className="profile__email">{session.session?.user.email}</span>
            <span className="profile__level">NIVEL {stats?.level ?? 1} · {stats?.experience ?? 0} XP</span>
          </div>
          <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(true)} data-testid="btn-edit-profile">EDITAR</button>
        </div>

        <section className="profile__club" style={{ ['--club' as string]: club?.home.primary ?? '#59c3ff' }}>
          {club ? (
            <>
              <Crest club={club} size={72} />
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
        <p className="muted small">Se suman con partidas online verificadas (Etapa 3). Las partidas contra bots y los entrenamientos no cuentan.</p>

        <h3 className="profile__section-title">CONTRA EL BOT</h3>
        <p className="muted small">
          Nivel actual del bot adaptativo: <b>{LEVEL_LABEL[levelFromSkill(bot.skill)]}</b> · {bot.matches} partidos · {bot.wins} ganados
        </p>

        <div className="modal__actions">
          <button type="button" className="btn btn--danger" onClick={async () => { await session.signOut(); goToMenu(); }} data-testid="btn-logout">
            CERRAR SESIÓN
          </button>
        </div>
      </div>
      {editing && (
        <Modal top>
          <h2 className="modal__title">EDITAR PERFIL</h2>
          <ProfileEditor submitLabel="GUARDAR" onDone={() => setEditing(false)} />
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(false)}>CANCELAR</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
