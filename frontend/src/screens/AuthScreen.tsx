import { useState, type FormEvent } from 'react';
import { useSession } from '../auth/session';
import { useGame } from '../game/store';
import { Logo } from '../ui/Logo';
import { Modal } from '../ui/components';

type Tab = 'login' | 'signup' | 'reset';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}

export function AuthScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const { signIn, signUp, signInWithGoogle, sendPasswordReset } = useSession();
  const [tab, setTab] = useState<Tab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const r = tab === 'login' ? await signIn(email, password) : tab === 'signup' ? await signUp(email, password) : await sendPasswordReset(email);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    if (r.info) return setInfo(r.info);
    goToMenu();
  };

  const google = async () => {
    setError(null);
    const r = await signInWithGoogle();
    if (!r.ok) setError(r.error);
  };

  return (
    <div className="screen auth" data-testid="auth-screen">
      <div className="panel auth__panel">
        <button type="button" className="btn btn--ghost btn--small auth__back" onClick={goToMenu}>← VOLVER</button>
        <Logo compact />
        {tab !== 'reset' && (
          <div className="tabs tabs--wide" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'login'} className={`tab ${tab === 'login' ? 'is-active' : ''}`} onClick={() => { setTab('login'); setError(null); setInfo(null); }} data-testid="tab-login">
              INICIAR SESIÓN
            </button>
            <button type="button" role="tab" aria-selected={tab === 'signup'} className={`tab ${tab === 'signup' ? 'is-active' : ''}`} onClick={() => { setTab('signup'); setError(null); setInfo(null); }} data-testid="tab-signup">
              CREAR CUENTA
            </button>
          </div>
        )}
        {tab === 'reset' && <h3 className="auth__title">RECUPERAR CONTRASEÑA</h3>}

        {tab !== 'reset' && (
          <>
            <button type="button" className="btn-google" onClick={google} data-testid="btn-google">
              <GoogleIcon /> Continuar con Google
            </button>
            <div className="divider"><span>o con tu correo</span></div>
          </>
        )}

        <form className="auth__form" onSubmit={submit}>
          <label className="field">
            <span className="field__label">Correo electrónico</span>
            <input className="field__input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="auth-email" />
          </label>
          {tab !== 'reset' && (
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
              {tab === 'signup' && <span className="field__hint">Mínimo 6 caracteres.</span>}
            </label>
          )}
          {error && <p className="form-error" role="alert" data-testid="auth-error">{error}</p>}
          {info && <p className="form-info" role="status" data-testid="auth-info">{info}</p>}
          <button type="submit" className="btn btn--primary btn--big" disabled={busy} data-testid="auth-submit">
            {busy ? 'UN MOMENTO…' : tab === 'login' ? 'ENTRAR' : tab === 'signup' ? 'CREAR CUENTA' : 'ENVIAR ENLACE'}
          </button>
        </form>

        {tab === 'login' && (
          <button type="button" className="link-btn" onClick={() => { setTab('reset'); setError(null); setInfo(null); }}>
            ¿Olvidaste tu contraseña?
          </button>
        )}
        {tab === 'reset' && (
          <button type="button" className="link-btn" onClick={() => { setTab('login'); setError(null); setInfo(null); }}>
            Volver a iniciar sesión
          </button>
        )}
      </div>
    </div>
  );
}

/** Se muestra al volver desde el enlace de recuperación de contraseña. */
export function NewPasswordModal() {
  const recovering = useSession((s) => s.recovering);
  const updatePassword = useSession((s) => s.updatePassword);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!recovering) return null;
  return (
    <Modal top testId="new-password">
      <h2 className="modal__title">ELEGÍ UNA CONTRASEÑA NUEVA</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await updatePassword(password);
          setBusy(false);
          if (!r.ok) setError(r.error);
        }}
      >
        <label className="field">
          <span className="field__label">Nueva contraseña</span>
          <input className="field__input" type="password" minLength={6} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="modal__actions">
          <button className="btn btn--primary" type="submit" disabled={busy}>GUARDAR</button>
        </div>
      </form>
    </Modal>
  );
}
