import { useMemo, useState } from 'react';
import type { DivisionId } from '@pa/shared';
import { Crest } from './Crest';
import { searchClubs, useClubs, type ClubInfo } from './clubsStore';

interface Props {
  selectedId: string | null;
  currentId?: string | null;
  onSelect: (club: ClubInfo) => void;
  initialDivision?: DivisionId;
  compact?: boolean;
}

/** Buscador + pestañas de división + grilla de clubes con escudo. */
export function ClubGrid({ selectedId, currentId, onSelect, initialDivision, compact = false }: Props) {
  const clubs = useClubs((s) => s.clubs);
  const byId = useClubs((s) => s.byId);
  const start = initialDivision ?? byId(selectedId)?.initialDivision ?? 'primera';
  const [division, setDivision] = useState<DivisionId>(start);
  const [query, setQuery] = useState('');

  const results = useMemo(() => searchClubs(clubs, query), [clubs, query]);
  const searching = query.trim().length > 0;
  const groups: { title: string | null; items: ClubInfo[] }[] = searching
    ? [{ title: `${results.length} resultado${results.length === 1 ? '' : 's'}`, items: results }]
    : division === 'primera'
      ? [{ title: null, items: results.filter((c) => c.initialDivision === 'primera') }]
      : [
          { title: 'SERIE A', items: results.filter((c) => c.initialDivision === 'segunda' && c.serie === 'A') },
          { title: 'SERIE B', items: results.filter((c) => c.initialDivision === 'segunda' && c.serie === 'B') },
        ];
  const count = (d: DivisionId) => clubs.filter((c) => c.initialDivision === d).length;

  return (
    <div className={`club-grid ${compact ? 'club-grid--compact' : ''}`}>
      <div className="club-grid__toolbar">
        <label className="search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M16.5 16.5L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            placeholder="Buscar club"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar club por nombre"
            data-testid="club-search"
          />
        </label>
        {!searching && (
          <div className="tabs" role="tablist" aria-label="División">
            {(['primera', 'segunda'] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={division === d}
                className={`tab ${division === d ? 'is-active' : ''}`}
                onClick={() => setDivision(d)}
                data-testid={`tab-${d}`}
              >
                {d === 'primera' ? 'PRIMERA' : 'SEGUNDA'}
                <span className="tab__count">{count(d)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="club-grid__scroll">
        {groups.map((g) => (
          <section key={g.title ?? 'all'} className="club-grid__group">
            {g.title && <h4 className="club-grid__group-title">{g.title}</h4>}
            {g.items.length === 0 ? (
              <p className="club-grid__empty">No encontramos clubes con ese nombre.</p>
            ) : (
              <ul className="club-grid__list">
                {g.items.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={`club-card ${selectedId === c.id ? 'is-selected' : ''}`}
                      onClick={() => onSelect(c)}
                      data-testid={`club-${c.id}`}
                      aria-pressed={selectedId === c.id}
                    >
                      <span className="club-card__glow" style={{ background: c.home.primary }} />
                      <Crest club={c} size={compact ? 40 : 54} />
                      <span className="club-card__name">{c.shortName}</span>
                      <span className="club-card__colors" aria-hidden="true">
                        <i style={{ background: c.home.primary }} />
                        <i style={{ background: c.home.secondary }} />
                      </span>
                      {currentId === c.id && <span className="club-card__badge">TU CLUB</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
