import type { KitDesign } from './clubs';

/**
 * Catálogo de la tienda. Todo es cosmético: nada cambia cómo se patea o se ataja.
 * Los diseños son originales. Precio y existencia se validan en la base de datos
 * (tabla shop_items, con los mismos identificadores).
 */

export type ShopKind = 'kit' | 'boots' | 'hair_style' | 'hair_color' | 'celebration' | 'ball';

export interface ShopItemBase {
  id: string;
  kind: ShopKind;
  name: string;
  description: string;
  price: number;
}

export interface KitItem extends ShopItemBase {
  kind: 'kit';
  design: KitDesign;
}
export interface BootsItem extends ShopItemBase {
  kind: 'boots';
  color: string;
  accent: string;
}
export interface HairStyleItem extends ShopItemBase {
  kind: 'hair_style';
  /** Identificador del peinado (en look.ts). */
  style: string;
}
export interface HairColorItem extends ShopItemBase {
  kind: 'hair_color';
  /** Identificador del color (en look.ts). */
  colorId: string;
}
export interface CelebrationItem extends ShopItemBase {
  kind: 'celebration';
}
export interface BallItem extends ShopItemBase {
  kind: 'ball';
  base: string;
  panels: string;
  stripe: string;
}

export type ShopItem = KitItem | BootsItem | HairStyleItem | HairColorItem | CelebrationItem | BallItem;

export const SHOP_ITEMS: readonly ShopItem[] = [
  // Camisetas especiales (reemplazan la del club en tus partidos; el escudo sigue siendo el de tu club).
  { id: 'kit-dorada', kind: 'kit', name: 'Edición Dorada', description: 'Para los que ya se sienten campeones.', price: 800,
    design: { pattern: 'solid', primary: '#d9a520', secondary: '#7a5a12', accent: '#1a1205', shorts: '#1a1205', socks: '#d9a520' } },
  { id: 'kit-noche', kind: 'kit', name: 'Noche Celeste', description: 'Azul noche con bastones celestes finos.', price: 600,
    design: { pattern: 'stripes', primary: '#0f1d3d', secondary: '#59c3ff', accent: '#ffffff', shorts: '#0f1d3d', socks: '#59c3ff' } },
  { id: 'kit-fuego', kind: 'kit', name: 'Fuego', description: 'Franjas horizontales rojo y naranja.', price: 500,
    design: { pattern: 'hoops', primary: '#c8102e', secondary: '#ff7a1a', accent: '#ffffff', shorts: '#1a1a1a', socks: '#c8102e' } },
  { id: 'kit-selva', kind: 'kit', name: 'Selva', description: 'Verde profundo con banda lima.', price: 500,
    design: { pattern: 'sash', primary: '#0f5132', secondary: '#9be15d', accent: '#ffffff', shorts: '#0f5132', socks: '#9be15d' } },
  { id: 'kit-retro', kind: 'kit', name: 'Retro 1930', description: 'Blanca clásica con cuello y vivos bordó.', price: 450,
    design: { pattern: 'solid', primary: '#f4efe4', secondary: '#7b1e2b', accent: '#7b1e2b', shorts: '#1c1c1c', socks: '#7b1e2b' } },
  { id: 'kit-mitad', kind: 'kit', name: 'Mitad y Mitad', description: 'Mitad violeta, mitad negra.', price: 450,
    design: { pattern: 'halves', primary: '#5b2a86', secondary: '#121212', accent: '#ffffff', shorts: '#121212', socks: '#5b2a86' } },

  // Botines
  { id: 'boots-oro', kind: 'boots', name: 'Botines de oro', description: 'Brillan con cada gol.', price: 300, color: '#d9a520', accent: '#fff3c4' },
  { id: 'boots-neon', kind: 'boots', name: 'Neón', description: 'Amarillo flúor imposible de no ver.', price: 200, color: '#d8ff1a', accent: '#111216' },
  { id: 'boots-blancos', kind: 'boots', name: 'Blancos clásicos', description: 'Elegancia de los de antes.', price: 150, color: '#f2f2f2', accent: '#c8102e' },
  { id: 'boots-celestes', kind: 'boots', name: 'Celestes', description: 'Celeste con tapones blancos.', price: 150, color: '#59c3ff', accent: '#ffffff' },
  { id: 'boots-rosa', kind: 'boots', name: 'Rosa', description: 'Para animarse.', price: 150, color: '#ff5fa2', accent: '#ffffff' },

  // Peinados y colores extra (los básicos son gratis)
  { id: 'hair-afro', kind: 'hair_style', name: 'Afro', description: 'Volumen total.', price: 200, style: 'afro' },
  { id: 'hair-trenzas', kind: 'hair_style', name: 'Trenzas', description: 'Trenzas pegadas y atadas atrás.', price: 200, style: 'trenzas' },
  { id: 'hair-dorado', kind: 'hair_color', name: 'Teñido dorado', description: 'Pelo color oro.', price: 120, colorId: 'dorado' },
  { id: 'hair-rosa', kind: 'hair_color', name: 'Teñido rosa', description: 'Rosa fuerte.', price: 120, colorId: 'rosa' },
  { id: 'hair-verde', kind: 'hair_color', name: 'Teñido verde', description: 'Verde loro.', price: 120, colorId: 'verde' },

  // Festejos de gol
  { id: 'cel-avion', kind: 'celebration', name: 'El avioncito', description: 'Brazos abiertos, a volar.', price: 300 },
  { id: 'cel-rodillas', kind: 'celebration', name: 'De rodillas', description: 'Se tira de rodillas y mira al cielo.', price: 300 },
  { id: 'cel-saludo', kind: 'celebration', name: 'El saludo', description: 'Firme y con la mano en la frente.', price: 250 },
  { id: 'cel-baile', kind: 'celebration', name: 'El bailecito', description: 'Un pasito para la tribuna.', price: 350 },

  // Pelotas
  { id: 'ball-dorada', kind: 'ball', name: 'Pelota dorada', description: 'La de las finales.', price: 250, base: '#e8c25a', panels: '#7a5a12', stripe: '#ffffff' },
  { id: 'ball-nocturna', kind: 'ball', name: 'Nocturna', description: 'Negra con detalles flúor.', price: 200, base: '#1a1d24', panels: '#d8ff1a', stripe: '#59c3ff' },
  { id: 'ball-retro', kind: 'ball', name: 'Retro de cuero', description: 'Como en el Centenario.', price: 200, base: '#8a5a33', panels: '#6b4325', stripe: '#c9a27a' },
  { id: 'ball-celeste', kind: 'ball', name: 'Celeste', description: 'Celeste y blanca.', price: 150, base: '#ffffff', panels: '#59c3ff', stripe: '#0f1d3d' },
];

export const SHOP_KIND_LABEL: Record<ShopKind, string> = {
  kit: 'Camisetas',
  boots: 'Botines',
  hair_style: 'Peinados',
  hair_color: 'Colores de pelo',
  celebration: 'Festejos',
  ball: 'Pelotas',
};

export function shopItem(id: string | null | undefined): ShopItem | null {
  return SHOP_ITEMS.find((i) => i.id === id) ?? null;
}

export function shopItemOfKind<K extends ShopKind>(id: string | null | undefined, kind: K): Extract<ShopItem, { kind: K }> | null {
  const item = shopItem(id);
  return item && item.kind === kind ? (item as Extract<ShopItem, { kind: K }>) : null;
}

/** Lo que el jugador lleva puesto (identificadores de la tienda; null = lo de siempre). */
export interface PlayerGear {
  kit: string | null;
  boots: string | null;
  celebration: string | null;
  ball: string | null;
}

export const DEFAULT_GEAR: PlayerGear = { kit: null, boots: null, celebration: null, ball: null };

/** Descarta identificadores desconocidos o de otro tipo. */
export function sanitizeGear(g: Partial<PlayerGear> | null | undefined): PlayerGear {
  return {
    kit: shopItemOfKind(g?.kit, 'kit')?.id ?? null,
    boots: shopItemOfKind(g?.boots, 'boots')?.id ?? null,
    celebration: shopItemOfKind(g?.celebration, 'celebration')?.id ?? null,
    ball: shopItemOfKind(g?.ball, 'ball')?.id ?? null,
  };
}

/** Monedas por partida online con puntos (el tope diario lo aplica la base de datos). */
export const COINS_PER_WIN = 10;
export const COINS_PER_LOSS = 4;
export const DAILY_MATCH_COIN_CAP = 100;
export const DAILY_LOGIN_COINS = 20;
