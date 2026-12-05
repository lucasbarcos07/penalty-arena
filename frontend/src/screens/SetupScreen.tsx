import { useMemo, useState } from 'react';
import type { PlayerIndex } from '@pa/game-engine';
import { CLUBS, getClub, resolveKits } from '@pa/shared';
import { useGame } from '../game/store';
import { KitSwatch } from '../ui/components';

function ClubSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  const primera = CLUBS.filter((c) => c.initialDivision === 'primera');
  const segA = CLUBS.filter((c) => c.serie === 'A');
  const segB = CLUBS.filter((c) => c.serie === 'B');
  return (
    <select id={id} className="field__input" value={value} onChange={(e) => onChange(e.target.value)} data-testid={id}>
      <optgroup label="Primera División">
        {primera.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </optgroup>
      <optgroup label="Segunda División · Serie A">
        {segA.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </optgroup>
      <optgroup label="Segunda División · Serie B">
        {segB.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </optgroup>
    </select>
  );
}

const cleanName = (s: string, fallback: string) => s.trim().slice(0, 16) || fallback;

export function SetupScreen() {
  const mode = useGame((s) => s.setupMode);
  const goToMenu = useGame((s) => s.goToMenu);
  const startMatch = useGame((s) => s.startMatch);
  const [names, setNames] = useState<[string, string]>(['Jugador 1', 'Jugador 2']);
  const [clubs, setClubs] = useState<[string, string]>(['penarol', 'nacional']);
  const [first, setFirst] = useState<'sorteo' | '0' | '1'>('sorteo');

  const kits = useMemo(() => resolveKits(getClub(clubs[0]), getClub(clubs[1])), [clubs]);
  const local = mode === 'local';

  const start = () =>
    startMatch({
      mode,
      names: [cleanName(names[0], 'Jugador 1'), cleanName(names[1], 'Jugador 2')],
      clubIds: [clubs[0], local ? clubs[1] : null],
      firstShooter: first === 'sorteo' ? 'sorteo' : (Number(first) as PlayerIndex),
    });

  const playerCard = (i: 0 | 1) => (
    <section className="setup-player" key={i}>
      <h3 className="setup-player__title">{local ? `JUGADOR ${i + 1}` : 'TU CLUB'}</h3>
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
      <label className="field" htmlFor={`club-${i}`}>
        <span className="field__label">Club</span>
        <ClubSelect id={`club-${i}`} value={clubs[i]} onChange={(v) => setClubs((c) => (i === 0 ? [v, c[1]] : [c[0], v]))} />
      </label>
      <div className="setup-player__kit">
        <KitSwatch kit={i === 0 ? (local ? kits.local : getClub(clubs[0]).home) : kits.visitor} size={52} />
        <span>
          {i === 1 && kits.visitorUsesAway ? 'Camiseta alternativa (colores parecidos al rival)' : 'Camiseta titular'}
        </span>
      </div>
    </section>
  );

  return (
    <div className="screen setup" data-testid="setup-screen">
      <div className="panel setup__panel">
        <header className="setup__header">
          <button type="button" className="btn btn--ghost" onClick={goToMenu}>← VOLVER</button>
          <h2 className="setup__title">{local ? 'PARTIDA LOCAL' : 'ENTRENAMIENTO'}</h2>
        </header>
        <p className="setup__desc">
          {local
            ? 'Dos jugadores en el mismo dispositivo. Se alternan: uno patea y el otro ataja. 5 penales cada uno y, si hay empate, muerte súbita. Cuando le toca patear a uno, el otro no tiene que mirar.'
            : 'Practicá dirección, potencia y efecto contra un arquero básico que se tira al azar. No cuenta para rankings. (Más modos de entrenamiento en la Etapa 4.)'}
        </p>
        <div className={`setup__players ${local ? '' : 'setup__players--single'}`}>
          {playerCard(0)}
          {local && playerCard(1)}
        </div>
        {local && (
          <label className="field field--inline">
            <span className="field__label">Patea primero</span>
            <select className="field__input" value={first} onChange={(e) => setFirst(e.target.value as typeof first)} data-testid="first-shooter">
              <option value="sorteo">Sorteo</option>
              <option value="0">{cleanName(names[0], 'Jugador 1')}</option>
              <option value="1">{cleanName(names[1], 'Jugador 2')}</option>
            </select>
          </label>
        )}
        <div className="setup__actions">
          <button type="button" className="btn btn--primary btn--big" onClick={start} data-testid="btn-start">
            {local ? '¡A LA CANCHA!' : 'EMPEZAR A PATEAR'}
          </button>
        </div>
      </div>
    </div>
  );
}
