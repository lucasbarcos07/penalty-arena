import { useEffect, useState } from 'react';
import { Avatar } from '../auth/Avatar';
import { useSession } from '../auth/session';
import { useClubs } from '../clubs/clubsStore';
import { Crest } from '../clubs/Crest';
import { useGame } from '../game/store';
import { supabase } from '../lib/supabase';

export interface PlayerRankRow {
  position: number;
  user_id: string;
  username: string;
  avatar_id: string;
  favorite_club_id: string | null;
  ranking_points: number;
  ranked_matches: number;
  ranked_wins: number;
  ranked_losses: number;
}

export interface ClubRankRow {
  position: number;
  club_id: string;
  points: number;
  matches: number;
  wins: number;
  fans: number;
}

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ok'; rows: T[] };

const PLAYER_COLS = 'position,user_id,username,avatar_id,favorite_club_id,ranking_points,ranked_matches,ranked_wins,ranked_losses';
const TOP = 100;

function topClass(pos: number) {
  return pos <= 3 ? ` ranking__row--top${pos}` : '';
}

function PlayersTable() {
  const me = useSession((s) => s.profile);
  const byId = useClubs((s) => s.byId);
  const [data, setData] = useState<Load<PlayerRankRow>>({ status: 'loading' });
  const [mine, setMine] = useState<PlayerRankRow | null>(null);

  useEffect(() => {
    let alive = true;
    void supabase()
      .from('ranking_players')
      .select(PLAYER_COLS)
      .order('position', { ascending: true })
      .limit(TOP)
      .then(({ data: rows, error }) => {
        if (!alive) return;
        setData(error ? { status: 'error' } : { status: 'ok', rows: (rows as PlayerRankRow[]) ?? [] });
      });
    if (me) {
      void supabase()
        .from('ranking_players')
        .select(PLAYER_COLS)
        .eq('user_id', me.id)
        .maybeSingle()
        .then(({ data: row }) => alive && setMine((row as PlayerRankRow | null) ?? null));
    }
    return () => {
      alive = false;
    };
  }, [me]);

  if (data.status === 'loading') return <p className="ranking__empty">Cargando la tabla…</p>;
  if (data.status === 'error') return <p className="ranking__empty" role="alert">No se pudo cargar la tabla. Revisá tu conexión y probá de nuevo.</p>;

  return (
    <>
      {me ? (
        <div className="ranking__me-card" data-testid="ranking-me">
          {mine ? (
            <>
              <span>Tu posición: <b>#{mine.position}</b></span>
              <span><b>{mine.ranking_points}</b> pts · {mine.ranked_wins}G {mine.ranked_losses}P</span>
            </>
          ) : (
            <span>Todavía no estás en la tabla: jugá una partida online contra alguien con cuenta para entrar.</span>
          )}
        </div>
      ) : (
        <div className="ranking__me-card" data-testid="ranking-me">
          <span>Jugás como invitado: creá tu cuenta para aparecer en la tabla.</span>
        </div>
      )}
      {data.rows.length === 0 ? (
        <p className="ranking__empty" data-testid="ranking-empty">Todavía nadie jugó partidas con puntos. ¡Podés ser el primero!</p>
      ) : (
        <ol className="ranking__list" data-testid="ranking-players">
          {data.rows.map((r) => {
            const club = byId(r.favorite_club_id);
            return (
              <li key={r.user_id} className={`ranking__row${topClass(r.position)}${me?.id === r.user_id ? ' ranking__row--me' : ''}`}>
                <span className="ranking__pos">{r.position}</span>
                <Avatar id={r.avatar_id} size={38} />
                <span className="ranking__who">
                  <strong>{r.username}</strong>
                  <span>
                    {club && <><Crest club={club} size={16} /> {club.shortName} · </>}
                    {r.ranked_matches} PJ · {r.ranked_wins}G {r.ranked_losses}P
                  </span>
                </span>
                <span className="ranking__pts"><b>{r.ranking_points}</b><span>PUNTOS</span></span>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

function ClubsTable() {
  const myClub = useSession((s) => s.profile?.favorite_club_id ?? s.guest.clubId);
  const byId = useClubs((s) => s.byId);
  const [data, setData] = useState<Load<ClubRankRow>>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    void supabase()
      .from('ranking_clubs')
      .select('position,club_id,points,matches,wins,fans')
      .order('position', { ascending: true })
      .then(({ data: rows, error }) => {
        if (!alive) return;
        setData(error ? { status: 'error' } : { status: 'ok', rows: (rows as ClubRankRow[]) ?? [] });
      });
    return () => {
      alive = false;
    };
  }, []);

  if (data.status === 'loading') return <p className="ranking__empty">Cargando las hinchadas…</p>;
  if (data.status === 'error') return <p className="ranking__empty" role="alert">No se pudo cargar la tabla. Revisá tu conexión y probá de nuevo.</p>;

  return (
    <>
      <p className="muted small">
        Cada partida online con puntos le suma a la hinchada de cada jugador: <b>3</b> si gana y <b>1</b> si pierde. Elegí tu club en el perfil para sumar.
      </p>
      <ol className="ranking__list" data-testid="ranking-clubs">
        {data.rows.map((r) => {
          const club = byId(r.club_id);
          if (!club) return null;
          return (
            <li key={r.club_id} className={`ranking__row${topClass(r.position)}${myClub === r.club_id ? ' ranking__row--me' : ''}`}>
              <span className="ranking__pos">{r.position}</span>
              <Crest club={club} size={34} />
              <span className="ranking__who">
                <strong>{club.name}</strong>
                <span>{r.fans} {r.fans === 1 ? 'hincha' : 'hinchas'} · {r.matches} PJ · {r.wins} G</span>
              </span>
              <span className="ranking__pts"><b>{r.points}</b><span>PUNTOS</span></span>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function RankingScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const tab = useGame((s) => s.rankingTab);
  const setTab = useGame((s) => s.openRanking);

  return (
    <div className="screen ranking" data-testid="ranking-screen">
      <div className="panel ranking__panel setup__panel">
        <div className="ranking__head">
          <h2 className="setup__title">{tab === 'players' ? 'TABLA GENERAL' : 'HINCHADAS'}</h2>
          <div className="ranking__tabs" role="tablist">
            <button type="button" role="tab" className="ranking__tab" aria-selected={tab === 'players'} onClick={() => setTab('players')} data-testid="tab-players">
              JUGADORES
            </button>
            <button type="button" role="tab" className="ranking__tab" aria-selected={tab === 'clubs'} onClick={() => setTab('clubs')} data-testid="tab-clubs">
              CLUBES
            </button>
          </div>
        </div>
        {tab === 'players' && (
          <p className="ranking__rewards">
            Los primeros puestos de la tabla general van a recibir recompensas. Solo suman las partidas online entre jugadores con cuenta
            (todos arrancan con 1000 puntos; ganarle a alguien mejor ubicado da más).
          </p>
        )}
        {tab === 'players' ? <PlayersTable /> : <ClubsTable />}
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={goToMenu} data-testid="ranking-back">VOLVER</button>
        </div>
      </div>
    </div>
  );
}
