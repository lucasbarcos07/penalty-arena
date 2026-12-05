import type { Club, KitDesign } from '@pa/shared';

/**
 * ESCUDOS ORIGINALES generados a partir de los colores de cada club.
 * No reproducen escudos oficiales: combinan una silueta, el diseño de la camiseta titular
 * y la abreviatura del club. Si un club tiene escudo oficial con licencia (crest_url),
 * la interfaz usa ese en lugar del generado.
 */
export type CrestShape = 'heater' | 'round' | 'french' | 'pointed' | 'badge';

export const CREST_SHAPES: Record<CrestShape, string> = {
  heater: 'M50 4 L92 14 L92 52 C92 78 72 96 50 106 C28 96 8 78 8 52 L8 14 Z',
  french: 'M8 6 L92 6 L92 62 C92 86 72 102 50 108 C28 102 8 86 8 62 Z',
  pointed: 'M50 2 L94 18 L88 64 L50 108 L12 64 L6 18 Z',
  badge: 'M20 4 L80 4 L94 22 L94 70 L50 108 L6 70 L6 22 Z',
  round: 'M50 6 A50 50 0 1 1 49.99 6 Z',
};

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface CrestDesign {
  shape: CrestShape;
  kit: KitDesign;
  label: string;
  border: string;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function readableOn(hex: string): string {
  return luminance(hex) > 0.45 ? '#0b1222' : '#ffffff';
}

const shapes: CrestShape[] = ['heater', 'french', 'pointed', 'badge', 'round'];

export function crestDesign(club: Pick<Club, 'id' | 'code' | 'home'>): CrestDesign {
  const h = hashString(club.id);
  const shape = shapes[h % shapes.length]!;
  const border = '#f5c84b';
  return { shape, kit: club.home, label: club.code, border };
}
