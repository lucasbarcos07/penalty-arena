import { colorDistance, type KitDesign } from '@pa/shared';

const KEEPER_COLORS = ['#2ee86b', '#ff8c1a', '#ff3fa4', '#ffe600', '#00d5ff', '#9b5cff'];

/** Camiseta de arquero que contraste con ambos equipos. */
export function pickKeeperKit(avoid: KitDesign[]): KitDesign {
  let best = KEEPER_COLORS[0]!;
  let bestScore = -1;
  for (const c of KEEPER_COLORS) {
    const score = Math.min(...avoid.flatMap((k) => [colorDistance(c, k.primary), colorDistance(c, k.secondary)]));
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return { pattern: 'solid', primary: best, secondary: '#111317', accent: '#111317', shorts: '#111317', socks: best };
}

/** Camiseta neutra del arquero básico del modo práctica. */
export const PRACTICE_OPPONENT_KIT: KitDesign = {
  pattern: 'solid',
  primary: '#2a3550',
  secondary: '#59c3ff',
  accent: '#59c3ff',
  shorts: '#1a2236',
  socks: '#2a3550',
};
