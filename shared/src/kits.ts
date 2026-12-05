import type { Club, KitDesign } from './clubs';

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Distancia perceptual aproximada ("redmean") entre dos colores, 0..~765. */
export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

function kitsClash(a: KitDesign, b: KitDesign, threshold: number): boolean {
  const primaries = colorDistance(a.primary, b.primary) < threshold;
  // Camisetas con dos colores fuertes: comparamos también el secundario cruzado.
  const twoTone = (k: KitDesign) => k.pattern === 'stripes' || k.pattern === 'halves' || k.pattern === 'hoops';
  const secondaries =
    twoTone(a) && twoTone(b) && colorDistance(a.secondary, b.secondary) < threshold && primaries;
  return primaries || secondaries;
}

export const KIT_CLASH_THRESHOLD = 150;

/**
 * Regla de choque de colores: el local usa titular; si el visitante choca con el local,
 * usa la alternativa. Si también choca la alternativa, se elige la de menor choque.
 */
export function resolveKits(local: Club, visitor: Club, threshold = KIT_CLASH_THRESHOLD): {
  local: KitDesign;
  visitor: KitDesign;
  visitorUsesAway: boolean;
} {
  const localKit = local.home;
  if (!kitsClash(localKit, visitor.home, threshold)) {
    return { local: localKit, visitor: visitor.home, visitorUsesAway: false };
  }
  if (!kitsClash(localKit, visitor.away, threshold)) {
    return { local: localKit, visitor: visitor.away, visitorUsesAway: true };
  }
  const dHome = colorDistance(localKit.primary, visitor.home.primary);
  const dAway = colorDistance(localKit.primary, visitor.away.primary);
  return dAway >= dHome
    ? { local: localKit, visitor: visitor.away, visitorUsesAway: true }
    : { local: localKit, visitor: visitor.home, visitorUsesAway: false };
}
