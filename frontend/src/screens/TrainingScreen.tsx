import { useState } from 'react';
import { BOT_LEVELS, type BotLevel } from '@pa/game-engine';
import { myClubChoice, profileGear, profileLook, useSession } from '../auth/session';
import { LEVEL_LABEL } from '../bot/botProfile';
import { ClubPickerField } from '../clubs/ClubPicker';
import { DRILLS, type DrillType } from '../game/drills';
import { useGame } from '../game/store';
import { Icon, type IconName } from '../ui/Icons';

const DRILL_ICON: Record<DrillType, IconName> = { free: 'target', aim: 'crosshair', power: 'bolt', curve: 'curve', saves: 'glove' };

export function TrainingScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const startMatch = useGame((s) => s.startMatch);
  const session = useSession();
  const choice = myClubChoice(session);
  const [drill, setDrill] = useState<DrillType>('free');
  const [club, setClub] = useState(choice.clubId ?? 'penarol');
  const [level, setLevel] = useState<BotLevel>('intermedio');

  const start = () =>
    startMatch({
      mode: 'practice',
      drill,
      names: [session.profile?.username ?? 'Jugador', ''],
      clubIds: [club, null],
      firstShooter: 0,
      preferredKit: club === choice.clubId ? choice.kit : 'home',
      botLevel: level,
      userId: session.profile?.id ?? null,
      looks: [profileLook(session.profile), null],
      titles: [session.stats?.season_titles ?? 0, 0],
      gear: [profileGear(session.profile), null],
    });

  return (
    <div className="screen setup" data-testid="training-screen">
      <div className="panel setup__panel">
        <header className="setup__header">
          <button type="button" className="btn btn--ghost btn--small" onClick={goToMenu}>← VOLVER</button>
          <h2 className="setup__title">ENTRENAMIENTO</h2>
        </header>
        <p className="setup__desc">Practicá sin presión. Nada de esto cuenta para rankings.</p>
        <div className="drill-grid" role="radiogroup" aria-label="Tipo de entrenamiento">
          {DRILLS.map((d) => (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={drill === d.id}
              className={`drill-card ${drill === d.id ? 'is-active' : ''}`}
              onClick={() => setDrill(d.id)}
              data-testid={`drill-${d.id}`}
            >
              <span className="drill-card__icon"><Icon name={DRILL_ICON[d.id]} /></span>
              <strong>{d.title}</strong>
              <span>{d.desc}</span>
              <em>{d.series ? `Serie de ${d.series}` : 'Sin límite'}</em>
            </button>
          ))}
        </div>
        <div className="setup__row">
          <ClubPickerField label="Tu club" value={club} onChange={setClub} testId="training-club" />
          {drill === 'saves' && (
            <label className="field">
              <span className="field__label">Nivel del pateador</span>
              <select className="field__input" value={level} onChange={(e) => setLevel(e.target.value as BotLevel)} data-testid="training-level">
                {BOT_LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="setup__actions">
          <button type="button" className="btn btn--primary btn--big" onClick={start} data-testid="btn-start">EMPEZAR</button>
        </div>
      </div>
    </div>
  );
}
