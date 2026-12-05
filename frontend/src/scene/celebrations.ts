import type { BodyRefs } from './Footballer';

/**
 * Festejos de gol de la tienda. Pisan la pose del jugador (que ya mira a la cámara).
 * `baseY` es la altura normal del jugador (0 = parado en el piso).
 */
export function applyCelebration(refs: BodyRefs, id: string, time: number, baseY = 0) {
  const root = refs.root.current;
  const legL = refs.legL.current;
  const legR = refs.legR.current;
  const armL = refs.armL.current;
  const armR = refs.armR.current;
  const torso = refs.torso.current;
  const head = refs.head?.current ?? null;
  const kneeL = refs.kneeL?.current ?? null;
  const kneeR = refs.kneeR?.current ?? null;
  if (!root || !legL || !legR || !armL || !armR || !torso) return;
  const reset = () => {
    root.rotation.z = 0;
    for (const g of [legL, legR, armL, armR]) g.rotation.set(0, 0, 0);
    torso.rotation.set(0, 0, 0);
    torso.position.y = 0;
    if (head) head.rotation.set(0, 0, 0);
    if (kneeL) kneeL.rotation.x = 0.05;
    if (kneeR) kneeR.rotation.x = 0.05;
  };
  switch (id) {
    case 'cel-avion': {
      reset();
      const w = Math.sin(time * 2.2);
      root.position.y = baseY + Math.abs(Math.sin(time * 9)) * 0.04;
      root.rotation.y += w * 0.7;
      root.rotation.z = w * 0.28;
      armL.rotation.z = -1.5;
      armR.rotation.z = 1.5;
      legL.rotation.x = Math.sin(time * 9) * 0.6;
      legR.rotation.x = -Math.sin(time * 9) * 0.6;
      if (kneeL) kneeL.rotation.x = 0.3 + Math.max(0, Math.sin(time * 9)) * 0.9;
      if (kneeR) kneeR.rotation.x = 0.3 + Math.max(0, -Math.sin(time * 9)) * 0.9;
      break;
    }
    case 'cel-rodillas': {
      reset();
      // De rodillas en el pasto, mirando al cielo con los brazos abiertos.
      root.position.y = baseY - 0.43;
      legL.rotation.x = -0.12;
      legR.rotation.x = -0.12;
      if (kneeL) kneeL.rotation.x = 1.65;
      if (kneeR) kneeR.rotation.x = 1.65;
      torso.rotation.x = -0.35;
      if (head) head.rotation.x = -0.45;
      armL.rotation.z = -2.2 - Math.sin(time * 3) * 0.08;
      armR.rotation.z = 2.2 + Math.sin(time * 3) * 0.08;
      armL.rotation.x = -0.3;
      armR.rotation.x = -0.3;
      break;
    }
    case 'cel-saludo': {
      reset();
      root.position.y = baseY;
      // Mano derecha (brazo en x local negativa) a la frente.
      armL.rotation.x = -2.35;
      armL.rotation.z = 0.95;
      armR.rotation.z = 0.08;
      if (head) head.rotation.x = -0.08;
      torso.rotation.x = -0.04;
      break;
    }
    case 'cel-baile': {
      reset();
      const b = Math.sin(time * 7.5);
      root.position.y = baseY + Math.abs(b) * 0.03;
      root.rotation.z = b * 0.12;
      torso.rotation.z = -b * 0.15;
      armL.rotation.x = -1.2 + b * 0.9;
      armR.rotation.x = -1.2 - b * 0.9;
      armL.rotation.z = -0.5;
      armR.rotation.z = 0.5;
      if (kneeL) kneeL.rotation.x = 0.25 + Math.max(0, b) * 0.7;
      if (kneeR) kneeR.rotation.x = 0.25 + Math.max(0, -b) * 0.7;
      legL.rotation.x = -Math.max(0, b) * 0.35;
      legR.rotation.x = -Math.max(0, -b) * 0.35;
      if (head) head.rotation.z = b * 0.15;
      break;
    }
    default:
      break;
  }
}
