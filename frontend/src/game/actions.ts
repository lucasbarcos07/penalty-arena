import { live } from './live';
import { useGame } from './store';

/** Empieza a cargar la potencia (mantener presionado). */
export function startCharge(): void {
  if (useGame.getState().phase !== 'aim' || live.charging) return;
  live.charging = true;
  live.chargeStart = performance.now();
  live.power = 0;
}

/** Suelta el disparo con la potencia acumulada. */
export function releaseShot(): void {
  const s = useGame.getState();
  if (s.phase !== 'aim' || !live.charging) return;
  live.charging = false;
  s.lockShot({ aimU: live.aim.u, aimV: live.aim.v, power: live.power, curve: s.curve });
}

export function cancelCharge(): void {
  live.charging = false;
  live.power = 0;
}
