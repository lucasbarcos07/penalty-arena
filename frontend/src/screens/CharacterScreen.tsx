import { useMemo, useState } from 'react';
import {
  getClub,
  HAIR_COLORS,
  HAIR_STYLES,
  normalizeShirtName,
  SHIRT_NAME_RE,
  SKIN_TONES,
  type PlayerLook,
} from '@pa/shared';
import { myClubChoice, profileLook, useSession } from '../auth/session';
import { useClubs } from '../clubs/clubsStore';
import { useGame } from '../game/store';
import { CharacterPreview } from '../scene/CharacterPreview';

/** Editor del personaje: piel, peinado, color de pelo y nombre en la camiseta. */
export function CharacterScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const goTo = useGame((s) => s.goTo);
  const returnTo = useGame((s) => s.characterReturn);
  const session = useSession();
  const { profile, inventory } = session;
  const locked = (shopId?: string) => !!shopId && !inventory.includes(shopId);
  const choice = myClubChoice(session);
  const club = useClubs((s) => s.byId(choice.clubId)) ?? getClub('penarol');
  const kit = choice.kit === 'away' ? club.away : club.home;

  const initial = useMemo(() => profileLook(profile), [profile]);
  const [look, setLook] = useState<PlayerLook | null>(initial);
  const [name, setName] = useState(initial?.shirtName ?? '');
  const [view, setView] = useState<'front' | 'back'>('front');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const back = () => (returnTo === 'profile' && profile ? goTo('profile') : goToMenu());

  if (!profile || !look) {
    return (
      <div className="screen character" data-testid="character-screen">
        <div className="panel setup__panel character__login">
          <h2 className="setup__title">TU JUGADOR</h2>
          <p className="setup__desc">Iniciá sesión para crear tu jugador: color de piel, peinado, color de pelo y el nombre de tu camiseta. Se guarda en tu cuenta y tus rivales online lo ven.</p>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={goToMenu}>VOLVER</button>
            <button type="button" className="btn btn--primary" onClick={() => goTo('auth')} data-testid="character-login">INICIAR SESIÓN</button>
          </div>
        </div>
      </div>
    );
  }

  const cleanName = normalizeShirtName(name);
  const nameValid = cleanName === '' || SHIRT_NAME_RE.test(cleanName);
  const shownName = (nameValid && cleanName ? cleanName : profile.username ?? '').slice(0, 12);
  const dirty =
    look.skin !== initial!.skin || look.hairStyle !== initial!.hairStyle || look.hairColor !== initial!.hairColor || (cleanName || null) !== initial!.shirtName;

  const set = (patch: Partial<PlayerLook>) => {
    setLook({ ...look, ...patch });
    setMessage(null);
  };

  const save = async () => {
    if (!nameValid) return;
    setSaving(true);
    setMessage(null);
    const r = await session.updateProfile({
      skin_tone: look.skin,
      hair_style: look.hairStyle,
      hair_color: look.hairColor,
      shirt_name: cleanName || null,
    });
    setSaving(false);
    setMessage(r.ok ? { ok: true, text: '¡Listo! Tu jugador quedó guardado.' } : { ok: false, text: r.error });
  };

  return (
    <div className="screen character" data-testid="character-screen">
      <div className="panel character__panel">
        <header className="setup__header character__header">
          <button type="button" className="btn btn--ghost btn--small" onClick={back}>← VOLVER</button>
          <h2 className="setup__title">TU JUGADOR</h2>
        </header>

        <div className="character__body">
          <div className="character__preview">
            <CharacterPreview kit={kit} look={{ ...look, shirtName: shownName }} name={shownName} number={10} code={club.code} view={view} />
            <div className="character__view">
              <button type="button" className={`pick-chip ${view === 'front' ? 'is-active' : ''}`} onClick={() => setView('front')}>FRENTE</button>
              <button type="button" className={`pick-chip ${view === 'back' ? 'is-active' : ''}`} onClick={() => setView('back')} data-testid="character-view-back">ESPALDA</button>
            </div>
            <p className="character__hint">Arrastrá para girarlo</p>
          </div>

          <div className="character__options">
            <label className="field">
              <span className="field__label">Nombre en la camiseta</span>
              <input
                className="field__input"
                value={name}
                maxLength={12}
                placeholder={profile.username ?? 'Tu nombre'}
                onChange={(e) => {
                  setName(e.target.value);
                  setMessage(null);
                }}
                data-testid="shirt-name"
                aria-invalid={!nameValid}
              />
              <span className={`field__hint ${nameValid ? '' : 'is-bad'}`}>
                {nameValid ? 'De 2 a 12 letras. Si lo dejás vacío se usa tu usuario.' : 'Solo letras, espacios, punto o apóstrofo (2 a 12).'}
              </span>
            </label>

            <div className="field">
              <span className="field__label">Color de piel</span>
              <div className="swatches" role="radiogroup" aria-label="Color de piel">
                {SKIN_TONES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={look.skin === o.id}
                    aria-label={o.label}
                    title={o.label}
                    className={`swatch ${look.skin === o.id ? 'is-active' : ''}`}
                    style={{ background: o.color }}
                    onClick={() => set({ skin: o.id })}
                    data-testid={`skin-${o.id}`}
                  />
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field__label">Peinado</span>
              <div className="chips" role="radiogroup" aria-label="Peinado">
                {HAIR_STYLES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={look.hairStyle === o.id}
                    className={`pick-chip ${look.hairStyle === o.id ? 'is-active' : ''} ${locked(o.shopId) ? 'is-locked' : ''}`}
                    onClick={() => (locked(o.shopId) ? setMessage({ ok: false, text: `${o.label} se consigue en la TIENDA.` }) : set({ hairStyle: o.id }))}
                    data-testid={`hair-${o.id}`}
                  >
                    {locked(o.shopId) && <span aria-label="Bloqueado">🔒 </span>}
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field__label">Color de pelo</span>
              <div className="swatches" role="radiogroup" aria-label="Color de pelo">
                {HAIR_COLORS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={look.hairColor === o.id}
                    aria-label={o.label}
                    title={o.label}
                    className={`swatch ${look.hairColor === o.id ? 'is-active' : ''} ${locked(o.shopId) ? 'is-locked' : ''}`}
                    style={{ background: o.color }}
                    onClick={() => (locked(o.shopId) ? setMessage({ ok: false, text: `${o.label} se consigue en la TIENDA.` }) : set({ hairColor: o.id }))}
                    data-testid={`haircolor-${o.id}`}
                  />
                ))}
              </div>
            </div>

            {message && (
              <p className={message.ok ? 'form-ok' : 'form-error'} role={message.ok ? 'status' : 'alert'} data-testid="character-message">
                {message.text}
                {message.text.includes('TIENDA') && (
                  <>
                    {' '}
                    <button type="button" className="link-btn" onClick={() => goTo('shop')}>Ir a la tienda</button>
                  </>
                )}
              </p>
            )}
            <div className="setup__actions">
              <button type="button" className="btn btn--primary btn--big" onClick={save} disabled={!dirty || !nameValid || saving} data-testid="character-save">
                {saving ? 'GUARDANDO…' : dirty ? 'GUARDAR JUGADOR' : 'GUARDADO'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
