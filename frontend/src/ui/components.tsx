import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { KitDesign } from '@pa/shared';
import { OVERPOWER_THRESHOLD } from '@pa/game-engine';
import { live } from '../game/live';

interface MenuButtonProps {
  label: string;
  sub?: string;
  icon?: ReactNode;
  onClick?: () => void;
  /** Si se indica, el botón está deshabilitado y muestra en qué etapa se habilita. */
  stage?: number;
  variant?: 'primary' | 'secondary';
  testId?: string;
}

export function MenuButton({ label, sub, icon, onClick, stage, variant = 'secondary', testId }: MenuButtonProps) {
  const disabled = stage !== undefined;
  return (
    <button
      type="button"
      className={`menu-btn menu-btn--${variant} ${disabled ? 'is-locked' : ''}`}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      aria-disabled={disabled}
      data-testid={testId}
      title={disabled ? `Disponible en la Etapa ${stage}` : undefined}
    >
      <span className="menu-btn__icon" aria-hidden="true">{icon}</span>
      <span className="menu-btn__text">
        <span className="menu-btn__label">{label}</span>
        {disabled ? (
          <span className="menu-btn__sub menu-btn__sub--lock">Disponible en Etapa {stage}</span>
        ) : (
          sub && <span className="menu-btn__sub">{sub}</span>
        )}
      </span>
    </button>
  );
}

/** Vista previa 2D de una camiseta (mismo diseño que la textura 3D). */
export function KitSwatch({ kit, size = 44 }: { kit: KitDesign; size?: number }) {
  const { primary: p, secondary: s } = kit;
  let background = p;
  if (kit.pattern === 'stripes') background = `repeating-linear-gradient(90deg, ${p} 0 16.66%, ${s} 16.66% 33.33%)`;
  if (kit.pattern === 'hoops') background = `repeating-linear-gradient(0deg, ${p} 0 16.66%, ${s} 16.66% 33.33%)`;
  if (kit.pattern === 'halves') background = `linear-gradient(90deg, ${p} 50%, ${s} 50%)`;
  if (kit.pattern === 'sash') background = `linear-gradient(135deg, ${p} 40%, ${s} 40% 60%, ${p} 60%)`;
  if (kit.pattern === 'solid') background = `linear-gradient(180deg, ${s} 0 8%, ${p} 8%)`;
  return (
    <span className="kit-swatch" style={{ width: size, height: size * 1.05 }} aria-hidden="true">
      <span className="kit-swatch__shirt" style={{ background }} />
      <span className="kit-swatch__shorts" style={{ background: kit.shorts }} />
    </span>
  );
}

/** Barra de potencia: se actualiza con requestAnimationFrame leyendo el estado continuo. */
export function PowerBar({ band = null }: { band?: [number, number] | null }) {
  const fill = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = live.charging ? live.power : 0;
      if (fill.current) {
        fill.current.style.transform = `scaleX(${p})`;
        fill.current.classList.toggle('is-over', p > OVERPOWER_THRESHOLD);
      }
      if (label.current) label.current.textContent = live.charging ? `${Math.round(p * 100)}%` : 'POTENCIA';
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="power-bar" data-testid="power-bar">
      <div className="power-bar__track">
        {band && (
          <div
            className="power-bar__band"
            style={{ left: `${band[0] * 100}%`, width: `${(band[1] - band[0]) * 100}%` }}
            data-testid="power-band"
          />
        )}
        <div ref={fill} className="power-bar__fill" />
        <div className="power-bar__risk" style={{ left: `${OVERPOWER_THRESHOLD * 100}%` }} />
      </div>
      <span ref={label} className="power-bar__label">POTENCIA</span>
    </div>
  );
}

export function Modal({ children, opaque = false, top = false, testId }: { children: ReactNode; opaque?: boolean; top?: boolean; testId?: string }) {
  return (
    <div className={`modal ${opaque ? 'modal--opaque' : ''} ${top ? 'modal--top' : ''}`} role="dialog" aria-modal="true" data-testid={testId}>
      <div className="modal__card">{children}</div>
    </div>
  );
}

export const isCoarsePointer = (): boolean =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

/** Botón de pantalla completa (solo donde el navegador lo permite, p. ej. Android). */
export function FullscreenButton() {
  const [full, setFull] = useState(typeof document !== 'undefined' && !!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  if (typeof document === 'undefined' || !document.fullscreenEnabled || !isCoarsePointer()) return null;
  return (
    <button
      type="button"
      className="btn btn--ghost btn--small fs-btn"
      aria-label={full ? 'Salir de pantalla completa' : 'Pantalla completa'}
      data-testid="btn-fullscreen"
      onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      }}
    >
      {full ? '⤡' : '⤢'}
    </button>
  );
}
