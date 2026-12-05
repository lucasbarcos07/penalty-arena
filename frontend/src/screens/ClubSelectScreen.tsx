import { useState } from 'react';
import { myClubChoice, useSession } from '../auth/session';
import { ClubGrid } from '../clubs/ClubGrid';
import { useClubs, type ClubInfo } from '../clubs/clubsStore';
import { Crest } from '../clubs/Crest';
import { Jersey } from '../clubs/Jersey';
import { useGame } from '../game/store';

function ClubDetail({
  club,
  kit,
  onKit,
  onConfirm,
  saving,
  isCurrent,
  onClose,
}: {
  club: ClubInfo;
  kit: 'home' | 'away';
  onKit: (k: 'home' | 'away') => void;
  onConfirm: () => void;
  saving: boolean;
  isCurrent: boolean;
  onClose: () => void;
}) {
  const division = club.initialDivision === 'primera' ? 'Primera División' : `Segunda División · Serie ${club.serie ?? ''}`;
  return (
    <aside className="club-detail" data-testid="club-detail" style={{ ['--club' as string]: club.home.primary }}>
      <button type="button" className="club-detail__close" onClick={onClose} aria-label="Cerrar ficha">✕</button>
      <div className="club-detail__hero">
        <Crest club={club} size={118} />
        <div>
          <span className="chip">{division}</span>
          <h3 className="club-detail__name">{club.name}</h3>
          <div className="club-detail__palette">
            {[club.home.primary, club.home.secondary, club.away.primary].map((c, i) => (
              <span key={i} style={{ background: c }} />
            ))}
          </div>
        </div>
      </div>

      <h4 className="club-detail__label">CAMISETA PARA TUS PARTIDOS</h4>
      <div className="kit-options" role="radiogroup" aria-label="Camiseta">
        {(['home', 'away'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kit === k}
            className={`kit-option ${kit === k ? 'is-active' : ''}`}
            onClick={() => onKit(k)}
            data-testid={`kit-${k}`}
          >
            <span className="kit-option__shirts">
              <Jersey kit={club[k]} size={64} />
              <Jersey kit={club[k]} size={64} back number={10} />
            </span>
            <span className="kit-option__title">{k === 'home' ? 'TITULAR' : 'ALTERNATIVA'}</span>
          </button>
        ))}
      </div>
      <p className="club-detail__note">
        Diseños originales inspirados en los colores del club. No son camisetas ni escudos oficiales.
        {club.colorsNeedReview && ' Colores en revisión.'}
      </p>
      <button type="button" className="btn btn--primary btn--big club-detail__cta" onClick={onConfirm} disabled={saving} data-testid="btn-choose-club">
        {saving ? 'GUARDANDO…' : isCurrent ? 'GUARDAR CAMISETA' : `ELEGIR ${club.shortName.toUpperCase()}`}
      </button>
    </aside>
  );
}

export function ClubSelectScreen() {
  const goTo = useGame((s) => s.goTo);
  const returnTo = useGame((s) => s.clubsReturn);
  const session = useSession();
  const choice = myClubChoice(session);
  const byId = useClubs((s) => s.byId);
  const [selected, setSelected] = useState<ClubInfo | null>(byId(choice.clubId));
  const [kit, setKit] = useState<'home' | 'away'>(choice.kit);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const confirm = async () => {
    if (!selected) return;
    setSaving(true);
    setMessage(null);
    session.setGuest({ clubId: selected.id, preferredKit: kit });
    if (session.profile) {
      const r = await session.updateProfile({ favorite_club_id: selected.id, preferred_kit: kit });
      if (!r.ok) {
        setSaving(false);
        setMessage(r.error);
        return;
      }
    }
    setSaving(false);
    goTo(returnTo === 'clubs' ? 'menu' : returnTo);
  };

  return (
    <div className="screen clubs" data-testid="club-select">
      <div className="panel clubs__panel">
        <header className="clubs__header">
          <button type="button" className="btn btn--ghost btn--small" onClick={() => goTo(returnTo === 'clubs' ? 'menu' : returnTo)}>
            ← VOLVER
          </button>
          <div>
            <h2 className="clubs__title">SELECCIONAR CLUB</h2>
            <p className="clubs__subtitle">
              {session.profile ? 'Elegí el club que vas a representar.' : 'Elegí tu club. Iniciá sesión para guardarlo en tu cuenta.'}
            </p>
          </div>
        </header>
        <div className={`clubs__body ${selected ? 'has-detail' : ''}`}>
          <ClubGrid
            selectedId={selected?.id ?? null}
            currentId={choice.clubId}
            onSelect={(c) => {
              setSelected(c);
              if (c.id !== choice.clubId) setKit('home');
            }}
          />
          {selected ? (
            <ClubDetail
              club={selected}
              kit={kit}
              onKit={setKit}
              onConfirm={confirm}
              saving={saving}
              isCurrent={selected.id === choice.clubId}
              onClose={() => setSelected(null)}
            />
          ) : (
            <aside className="club-detail club-detail--empty">
              <p>Tocá un club para ver su ficha y sus camisetas.</p>
            </aside>
          )}
        </div>
        {message && <p className="form-error" role="alert">{message}</p>}
      </div>
    </div>
  );
}
