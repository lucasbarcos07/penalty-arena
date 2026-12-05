import { useEffect, useMemo, useState } from 'react';
import {
  COINS_PER_LOSS,
  COINS_PER_WIN,
  DAILY_LOGIN_COINS,
  DAILY_MATCH_COIN_CAP,
  getClub,
  HAIR_COLORS,
  SHOP_ITEMS,
  SHOP_KIND_LABEL,
  shopItemOfKind,
  type ShopItem,
  type ShopKind,
} from '@pa/shared';
import { myClubChoice, profileGear, profileLook, useSession, type EquipSlot } from '../auth/session';
import { useClubs } from '../clubs/clubsStore';
import { Jersey } from '../clubs/Jersey';
import { useGame } from '../game/store';
import { ballSkin } from '../scene/ballSkins';
import { CharacterPreview } from '../scene/CharacterPreview';

const KINDS: ShopKind[] = ['kit', 'boots', 'celebration', 'ball', 'hair_style', 'hair_color'];

const SLOT: Partial<Record<ShopKind, EquipSlot>> = { kit: 'kit', boots: 'boots', celebration: 'celebration', ball: 'ball' };

function ItemIcon({ item }: { item: ShopItem }) {
  switch (item.kind) {
    case 'kit':
      return <Jersey kit={item.design} size={54} />;
    case 'boots':
      return (
        <svg viewBox="0 0 60 40" width={58} height={40} aria-hidden="true">
          <path d="M6 12c6 0 10-6 18-6l4 10c8 1 18 3 24 9 2 2 1 6-3 6H8c-3 0-4-2-4-5z" fill={item.color} stroke="rgba(0,0,0,.4)" strokeWidth="1.5" />
          {[14, 24, 34, 44].map((x) => <circle key={x} cx={x} cy={33} r={2.2} fill={item.accent} />)}
          <path d="M26 15l6 2M30 12l5 2" stroke={item.accent} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'ball': {
      const s = ballSkin(item.id);
      return (
        <svg viewBox="0 0 40 40" width={44} height={44} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill={s.base} stroke="rgba(0,0,0,.35)" strokeWidth="1.5" />
          <path d="M20 11l6 4.5-2.3 7h-7.4L14 15.5z" fill={s.panels} />
          <path d="M5 24h30" stroke={s.stripe} strokeWidth="2.5" />
        </svg>
      );
    }
    case 'hair_color': {
      const c = HAIR_COLORS.find((h) => h.id === item.colorId)?.color ?? '#999';
      return <span className="swatch swatch--icon" style={{ background: c }} />;
    }
    case 'hair_style':
      return <span className="shop-card__glyph" aria-hidden="true">{item.style === 'afro' ? '🌑' : '〰️'}</span>;
    case 'celebration':
      return <span className="shop-card__glyph" aria-hidden="true">{item.id === 'cel-avion' ? '✈️' : item.id === 'cel-rodillas' ? '🙌' : item.id === 'cel-saludo' ? '🫡' : '💃'}</span>;
  }
}

/** Tienda: todo cosmético. Se compra con monedas que se ganan jugando. */
export function ShopScreen() {
  const goToMenu = useGame((s) => s.goToMenu);
  const goTo = useGame((s) => s.goTo);
  const session = useSession();
  const { profile, stats, inventory } = session;
  const coins = stats?.coins ?? 0;
  const choice = myClubChoice(session);
  const club = useClubs((s) => s.byId(choice.clubId)) ?? getClub('penarol');
  const gear = profileGear(profile);
  const look = profileLook(profile);

  const [kind, setKind] = useState<ShopKind>('kit');
  const items = useMemo(() => SHOP_ITEMS.filter((i) => i.kind === kind), [kind]);
  const [selectedId, setSelectedId] = useState<string>(items[0]!.id);
  const selected = SHOP_ITEMS.find((i) => i.id === selectedId) ?? items[0]!;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setSelectedId(items[0]!.id);
  }, [items]);
  useEffect(() => {
    setConfirming(false);
    setMessage(null);
  }, [selectedId]);
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(t);
  }, [confirming]);

  const owned = inventory.includes(selected.id);
  const slot = SLOT[selected.kind];
  const equipped =
    (slot && gear?.[slot] === selected.id) ||
    (selected.kind === 'hair_style' && look?.hairStyle === selected.style) ||
    (selected.kind === 'hair_color' && look?.hairColor === selected.colorId);

  // Vista previa: se prueba el artículo elegido sobre tu jugador.
  const previewLook = look ?? { skin: 's3', hairStyle: 'corto', hairColor: 'negro', shirtName: null };
  const tryLook = {
    ...previewLook,
    ...(selected.kind === 'hair_style' ? { hairStyle: selected.style } : {}),
    ...(selected.kind === 'hair_color' ? { hairColor: selected.colorId } : {}),
  };
  const tryKit =
    selected.kind === 'kit' ? selected.design : (shopItemOfKind(gear?.kit, 'kit')?.design ?? (choice.kit === 'away' ? club.away : club.home));
  const bootsItem = selected.kind === 'boots' ? selected : shopItemOfKind(gear?.boots, 'boots');
  const shirtName = (look?.shirtName ?? profile?.username ?? '').slice(0, 12);

  const buy = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    const r = await session.buyItem(selected.id);
    setBusy(false);
    setConfirming(false);
    setMessage(r.ok ? { ok: true, text: `¡Listo! ${selected.name} ya es tuyo.` } : { ok: false, text: r.error });
  };

  const equip = async () => {
    setBusy(true);
    let r;
    if (slot) r = await session.equip(slot, equipped ? null : selected.id);
    else if (selected.kind === 'hair_style') r = await session.updateProfile({ hair_style: selected.style });
    else if (selected.kind === 'hair_color') r = await session.updateProfile({ hair_color: selected.colorId });
    setBusy(false);
    if (r) setMessage(r.ok ? { ok: true, text: equipped ? 'Listo, lo sacaste.' : '¡Equipado! Lo vas a ver en tus partidos.' } : { ok: false, text: r.error });
  };

  return (
    <div className="screen character shop" data-testid="shop-screen">
      <div className="panel character__panel">
        <header className="setup__header character__header shop__header">
          <button type="button" className="btn btn--ghost btn--small" onClick={goToMenu}>← VOLVER</button>
          <h2 className="setup__title">TIENDA</h2>
          <span className="shop__balance" data-testid="shop-balance" title="Tus monedas">
            <i className="coin" />
            {profile ? coins : '—'}
          </span>
        </header>

        <div className="ranking__tabs shop__tabs" role="tablist">
          {KINDS.map((k) => (
            <button key={k} type="button" role="tab" className="ranking__tab" aria-selected={kind === k} onClick={() => setKind(k)} data-testid={`shop-tab-${k}`}>
              {SHOP_KIND_LABEL[k].toUpperCase()}
            </button>
          ))}
        </div>

        <div className="character__body">
          <div className="character__preview">
            <CharacterPreview
              kit={tryKit}
              look={tryLook}
              name={shirtName}
              number={10}
              code={club.code}
              stars={stats?.season_titles ?? 0}
              boots={bootsItem ? { color: bootsItem.color, accent: bootsItem.accent } : null}
              celebration={selected.kind === 'celebration' ? selected.id : null}
              ball={selected.kind === 'ball' ? selected.id : undefined}
            />
            <p className="character__hint">{selected.kind === 'celebration' ? 'Así festejás tus goles' : 'Probándote el artículo · arrastrá para girar'}</p>
          </div>

          <div className="character__options">
            <ul className="shop-grid" data-testid="shop-grid">
              {items.map((it) => {
                const mine = inventory.includes(it.id);
                return (
                  <li key={it.id}>
                    <button
                      type="button"
                      className={`shop-card ${selected.id === it.id ? 'is-active' : ''} ${mine ? 'is-owned' : ''}`}
                      onClick={() => setSelectedId(it.id)}
                      data-testid={`shop-item-${it.id}`}
                    >
                      <span className="shop-card__icon"><ItemIcon item={it} /></span>
                      <span className="shop-card__name">{it.name}</span>
                      <span className="shop-card__price">{mine ? 'TUYO' : <><i className="coin" />{it.price}</>}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="shop-detail">
              <strong>{selected.name}</strong>
              <span className="muted small">{selected.description}</span>
            </div>

            {message && (
              <p className={message.ok ? 'form-ok' : 'form-error'} role={message.ok ? 'status' : 'alert'} data-testid="shop-message">{message.text}</p>
            )}

            <div className="setup__actions">
              {!profile ? (
                <button type="button" className="btn btn--primary btn--big" onClick={() => goTo('auth')} data-testid="shop-login">INICIÁ SESIÓN PARA COMPRAR</button>
              ) : owned ? (
                <button type="button" className={`btn btn--big ${equipped && !slot ? 'btn--ghost' : 'btn--primary'}`} onClick={equip} disabled={busy || (equipped && !slot)} data-testid="shop-equip">
                  {equipped ? (slot ? 'QUITAR' : 'EN USO') : 'EQUIPAR'}
                </button>
              ) : coins < selected.price ? (
                <button type="button" className="btn btn--ghost btn--big" disabled data-testid="shop-buy">TE FALTAN {selected.price - coins} MONEDAS</button>
              ) : (
                <button type="button" className="btn btn--primary btn--big" onClick={buy} disabled={busy} data-testid="shop-buy">
                  {busy ? 'COMPRANDO…' : confirming ? `CONFIRMAR · ${selected.price} MONEDAS` : `COMPRAR · ${selected.price}`}
                </button>
              )}
            </div>

            <details className="shop-help">
              <summary>¿Cómo gano monedas?</summary>
              <ul>
                <li>Partidas online con puntos: <b>{COINS_PER_WIN}</b> si ganás, <b>{COINS_PER_LOSS}</b> si perdés (hasta {DAILY_MATCH_COIN_CAP} por día).</li>
                <li>Entrar al juego cada día: <b>{DAILY_LOGIN_COINS}</b>.</li>
                <li>Terminar 2.º a 5.º en la temporada: 300, 200, 150 o 100.</li>
              </ul>
              <p className="muted small">Todo lo de la tienda es estético: no te hace patear ni atajar mejor.</p>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}
