import { useEffect, useState, type FormEvent } from 'react';
import { USERNAME_RE, useSession } from '../auth/session';
import { useGame } from '../game/store';
import { Logo } from '../ui/Logo';

type Tab = 'login' | 'signup';

export function AuthScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const openClubs = useGame((s) => s.openClubs);
  const guestClub = useSession((s) => s.guest.clubId);
  const { signIn, signUp, usernameAvailable } = useSession();
  const [tab, setTab] = useState<Tab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameStatus, setNameStatus] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'invalid'>('idle');

  useEffect(() => {
    if (tab !== 'signup' || !username) return setNameStatus('idle');
    if (!USERNAME_RE.test(username)) return setNameStatus('invalid');
    setNameStatus('checking');
    const t = setTimeout(async () => setNameStatus((await usernameAvailable(username)) ? 'ok' : 'taken'), 350);
    return () => clearTimeout(t);
  }, [tab, username, usernameAvailable]);

  const switchTab = (t: Tab) => {
    setTab(t);
    setError(null);
    setPassword('');
    setPassword2('');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (tab === 'signup' && password !== password2) return setError('Las contraseñas no coinciden.');
    setBusy(true);
    const r = tab === 'login' ? await signIn(username, password) : await signUp(username, password);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    // Cuenta nueva sin club elegido: lo llevamos a elegir su club.
    if (tab === 'signup' && !guestClub) openClubs('menu');
    else goToMenu();
  };

  const hint = {
    idle: '3 a 16 caracteres: letras, números o guion bajo. No se puede cambiar después.',
    checking: 'Comprobando…',
    ok: '✓ Disponible',
    taken: '✕ Ya está en uso',
    invalid: '3 a 16 caracteres: letras, números o guion bajo.',
  }[nameStatus];

  return (
    <div className="screen auth" data-testid="auth-screen">
      <div className="panel auth__panel">
        <button type="button" className="btn btn--ghost btn--small auth__back" onClick={goToMenu}>← VOLVER</button>
        <Logo compact />
        <div className="tabs tabs--wide" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'login'} className={`tab ${tab === 'login' ? 'is-active' : ''}`} onClick={() => switchTab('login')} data-testid="tab-login">
            INICIAR SESIÓN
          </button>
          <button type="button" role="tab" aria-selected={tab === 'signup'} className={`tab ${tab === 'signup' ? 'is-active' : ''}`} onClick={() => switchTab('signup')} data-testid="tab-signup">
            CREAR CUENTA
          </button>
        </div>

        <form className="auth__form" onSubmit={submit}>
          <label className="field">
            <span className="field__label">Nombre de usuario</span>
            <input
              className="field__input"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={16}
              value={username}
              onChange={(e) => setUsername(e.target.value.trim())}
              data-testid="auth-username"
            />
            {tab === 'signup' && (
              <span className={`field__hint ${nameStatus === 'ok' ? 'is-ok' : nameStatus === 'taken' ? 'is-bad' : ''}`} data-testid="username-status">
                {hint}
              </span>
            )}
          </label>
          <label className="field">
            <span className="field__label">Contraseña</span>
            <input
              className="field__input"
              type="password"
              autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="auth-password"
            />
          </label>
          {tab === 'signup' && (
            <label className="field">
              <span className="field__label">Repetir contraseña</span>
              <input
                className="field__input"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                data-testid="auth-password2"
              />
              <span className="field__hint">Mínimo 6 caracteres. Guardala bien: no hay recuperación por correo.</span>
            </label>
          )}
          {error && <p className="form-error" role="alert" data-testid="auth-error">{error}</p>}
          <button
            type="submit"
            className="btn btn--primary btn--big"
            disabled={busy || (tab === 'signup' && nameStatus !== 'ok')}
            data-testid="auth-submit"
          >
            {busy ? 'UN MOMENTO…' : tab === 'login' ? 'ENTRAR' : 'CREAR CUENTA'}
          </button>
        </form>
        {tab === 'login' && (
          <p className="muted small auth__note">
            ¿Te olvidaste la contraseña? Pedile al administrador del juego que te la reinicie.
          </p>
        )}
      </div>
    </div>
  );
}
