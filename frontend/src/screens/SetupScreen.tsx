import { useMemo, useState } from 'react';
import { BOT_LEVELS, levelFromSkill, type BotLevel, type PlayerIndex } from '@pa/game-engine';
import { getClub, resolveKits, shopItemOfKind } from '@pa/shared';
import { myClubChoice, profileGear, profileLook, useSession } from '../auth/session';
import { LEVEL_LABEL, loadBotProfile } from '../bot/botProfile';
import { ClubPickerField } from '../clubs/ClubPicker';
import { useClubs } from '../clubs/clubsStore';
import { Jersey } from '../clubs/Jersey';
import { useGame } from '../game/store';

const cleanName = (s: string, fallback: string) => s.trim().slice(0, 16) || fallback;

export function SetupScreen() {
  const mode = useGame((s) => s.setupMode);
  const goToMenu = useGame((s) => s.goToMenu);
  const startMatch = useGame((s) => s.startMatch);
  const session = useSession();
  const choice = myClubChoice(session);
  const byId = useClubs((s) => s.byId);
  const myName = session.profile?.username ?? 'Jugador 1';
  const bot = mode === 'bot';

  const [names, setNames] = useState<[string, string]>([myName, 'Jugador 2']);
  const [clubs, setClubs] = useState<[string, string]>([choice.clubId ?? 'penarol', choice.clubId === 'nacional' ? 'penarol' : 'nacional']);
  const [first, setFirst] = useState<'sorteo' | '0' | '1'>('sorteo');
  const botProfile = useMemo(() => loadBotProfile(session.profile?.id ?? null), [session.profile?.id]);
  const [level, setLevel] = useState<BotLevel | 'adaptativo'>('adaptativo');

  const c0 = byId(clubs[0]) ?? getClub(clubs[0]);
  const c1 = byId(clubs[1]) ?? getClub(clubs[1]);
  const kit0Kind = clubs[0] === choice.clubId ? choice.kit : 'home';
  const special = shopItemOfKind(session.profile?.equipped_kit, 'kit');
  const kits = resolveKits({ ...c0, home: special?.design ?? c0[kit0Kind] }, c1);

  const start = () =>
    startMatch({
      mode,
      names: [cleanName(names[0], 'Jugador 1'), bot ? `Bot ${LEVEL_LABEL[level === 'adaptativo' ? levelFromSkill(botProfile.skill) : level]}` : cleanName(names[1], 'Jugador 2')],
      clubIds: [clubs[0], clubs[1]],
      firstShooter: first === 'sorteo' ? 'sorteo' : (Number(first) as PlayerIndex),
      preferredKit: kit0Kind,
      botAdaptive: level === 'adaptativo',
      ...(level !== 'adaptativo' ? { botLevel: level } : {}),
      userId: session.profile?.id ?? null,
      looks: [profileLook(session.profile), null],
      titles: [session.stats?.season_titles ?? 0, 0],
      gear: [profileGear(session.profile), null],
    });

  const player = (i: 0 | 1) => (
    <section className="setup-player" key={i}>
      <h3 className="setup-player__title">{bot ? (i === 0 ? 'VOS' : 'RIVAL (BOT)') : `JUGADOR ${i + 1}`}</h3>
      {(!bot || i === 0) && (
        <label className="field">
          <span className="field__label">Nombre</span>
          <input
            className="field__input"
            value={names[i]}
            maxLength={16}
            onChange={(e) => setNames((n) => (i === 0 ? [e.target.value, n[1]] : [n[0], e.target.value]))}
            data-testid={`name-${i}`}
          />
        </label>
      )}
      <ClubPickerField
        label={bot && i === 1 ? 'Club del bot' : 'Club'}
        value={clubs[i]}
        onChange={(v) => setClubs((c) => (i === 0 ? [v, c[1]] : [c[0], v]))}
        testId={`club-${i}`}
      />
      <div className="setup-player__kit">
        <Jersey kit={i === 0 ? kits.local : kits.visitor} size={46} />
        <span>
          {i === 1 && kits.visitorUsesAway
            ? 'Usa la camiseta alternativa (colores parecidos al rival)'
            : i === 0 && special
              ? `Camiseta especial: ${special.name}`
              : i === 0 && kit0Kind === 'away'
              ? 'Camiseta alternativa (tu elección)'
              : 'Camiseta titular'}
        </span>
      </div>
    </section>
  );

  return (
    <div className="screen setup" data-testid="setup-screen">
      <div className="panel setup__panel">
        <header className="setup__header">
          <button type="button" className="btn btn--ghost btn--small" onClick={goToMenu}>← VOLVER</button>
          <h2 className="setup__title">{bot ? 'CONTRA EL BOT' : 'PARTIDA LOCAL'}</h2>
        </header>
        <p className="setup__desc">
          {bot
            ? 'Pateás y atajás contra un bot que aprende de cómo jugás: tus direcciones, tu potencia y cuándo te tirás. No cuenta para rankings.'
            : 'Dos jugadores en el mismo dispositivo. Se alternan: uno patea y el otro ataja. 5 penales cada uno y, si hay empate, muerte súbita. Cuando le toca patear a uno, el otro no tiene que mirar.'}
        </p>
        <div className="setup__players">
          {player(0)}
          {player(1)}
        </div>

        {bot && (
          <div className="level-picker" role="radiogroup" aria-label="Nivel del bot">
            <button type="button" role="radio" aria-checked={level === 'adaptativo'} className={`level-option ${level === 'adaptativo' ? 'is-active' : ''}`} onClick={() => setLevel('adaptativo')} data-testid="level-adaptativo">
              <strong>ADAPTATIVO</strong>
              <span>Arranca en {LEVEL_LABEL[levelFromSkill(botProfile.skill)]} y se ajusta a tus resultados</span>
            </button>
            {BOT_LEVELS.map((l) => (
              <button key={l} type="button" role="radio" aria-checked={level === l} className={`level-option ${level === l ? 'is-active' : ''}`} onClick={() => setLevel(l)} data-testid={`level-${l}`}>
                <strong>{LEVEL_LABEL[l].toUpperCase()}</strong>
                <span>Nivel fijo</span>
              </button>
            ))}
          </div>
        )}

        <label className="field field--inline">
          <span className="field__label">Patea primero</span>
          <select className="field__input" value={first} onChange={(e) => setFirst(e.target.value as typeof first)} data-testid="first-shooter">
            <option value="sorteo">Sorteo</option>
            <option value="0">{cleanName(names[0], 'Jugador 1')}</option>
            <option value="1">{bot ? 'El bot' : cleanName(names[1], 'Jugador 2')}</option>
          </select>
        </label>
        <div className="setup__actions">
          <button type="button" className="btn btn--primary btn--big" onClick={start} data-testid="btn-start">
            ¡A LA CANCHA!
          </button>
        </div>
      </div>
    </div>
  );
}
