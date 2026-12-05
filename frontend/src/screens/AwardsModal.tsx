import { useEffect, useState } from 'react';
import { useSession } from '../auth/session';
import { Star } from '../clubs/TitleStars';
import { useGame } from '../game/store';
import { supabase } from '../lib/supabase';
import { Modal } from '../ui/components';

interface AwardRow {
  id: number;
  position: number;
  kind: 'campeon' | 'monedas';
  coins: number;
  points: number;
  seasons: { number: number } | { number: number }[] | null;
}

/** Premios ya cerrados en esta sesión (por si la marca de visto tarda en llegar). */
const dismissed = new Set<number>();

const seasonNumber = (a: AwardRow) => (Array.isArray(a.seasons) ? a.seasons[0]?.number : a.seasons?.number) ?? 0;

/** Avisa al jugador los premios de temporada que todavía no vio. */
export function AwardsModal() {
  const userId = useSession((s) => s.profile?.id ?? null);
  const screen = useGame((s) => s.screen);
  const [awards, setAwards] = useState<AwardRow[]>([]);

  useEffect(() => {
    if (!userId || screen === 'match') return;
    let alive = true;
    void supabase()
      .from('season_awards')
      .select('id,position,kind,coins,points,seasons(number)')
      .eq('user_id', userId)
      .eq('seen', false)
      .order('id', { ascending: true })
      .then(({ data }) => alive && setAwards(((data as AwardRow[] | null) ?? []).filter((a) => !dismissed.has(a.id))));
    return () => {
      alive = false;
    };
  }, [userId, screen]);

  if (!userId || awards.length === 0 || screen === 'match') return null;
  const titles = awards.filter((a) => a.kind === 'campeon');
  const coins = awards.reduce((sum, a) => sum + a.coins, 0);

  const close = () => {
    for (const a of awards) dismissed.add(a.id);
    setAwards([]);
    void supabase()
      .rpc('mark_awards_seen')
      .then(() => useSession.getState().refresh());
  };

  return (
    <Modal top testId="awards-modal">
      <div className="award-modal">
        {titles.length > 0 ? (
          <>
            <div className="award-modal__star"><Star size={96} /></div>
            <span className="modal__kicker">TEMPORADA {titles.map(seasonNumber).join(', ')}</span>
            <h2 className="modal__title">¡SOS CAMPEÓN!</h2>
            <p className="modal__text">Terminaste primero en la tabla general. Desde ahora tu escudo lleva {titles.length === 1 ? 'una estrella' : `${titles.length} estrellas`} más, en el menú, en la tabla y en tu camiseta.</p>
          </>
        ) : (
          <>
            <div className="award-modal__star"><i className="coin" style={{ fontSize: 72 }} /></div>
            <span className="modal__kicker">TEMPORADA {awards.map(seasonNumber).join(', ')}</span>
            <h2 className="modal__title">¡GANASTE MONEDAS!</h2>
          </>
        )}
        {awards
          .filter((a) => a.kind === 'monedas')
          .map((a) => (
            <p key={a.id} className="modal__text">
              Temporada {seasonNumber(a)}: terminaste <b>{a.position}.º</b> → <i className="coin" /><b>{a.coins}</b> monedas.
            </p>
          ))}
        {coins > 0 && <p className="muted small">Las monedas se van a poder canjear en la tienda, que llega más adelante.</p>}
        <div className="modal__actions">
          <button type="button" className="btn btn--primary" onClick={close} data-testid="awards-ok">¡GENIAL!</button>
        </div>
      </div>
    </Modal>
  );
}
