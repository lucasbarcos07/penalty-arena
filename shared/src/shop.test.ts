import { describe, expect, it } from 'vitest';
import { HAIR_COLORS, HAIR_STYLES } from './look';
import { DEFAULT_GEAR, sanitizeGear, SHOP_ITEMS, shopItem } from './shop';

describe('tienda', () => {
  it('identificadores únicos y precios positivos', () => {
    const ids = SHOP_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of SHOP_ITEMS) expect(i.price).toBeGreaterThan(0);
  });
  it('los peinados y colores pagos existen en la tienda y viceversa', () => {
    for (const o of [...HAIR_STYLES, ...HAIR_COLORS]) if (o.shopId) expect(shopItem(o.shopId)).not.toBeNull();
    for (const i of SHOP_ITEMS) {
      if (i.kind === 'hair_style') expect(HAIR_STYLES.find((o) => o.id === i.style)?.shopId).toBe(i.id);
      if (i.kind === 'hair_color') expect(HAIR_COLORS.find((o) => o.id === i.colorId)?.shopId).toBe(i.id);
    }
  });
  it('sanea lo equipado: descarta ids desconocidos o de otro tipo', () => {
    expect(sanitizeGear({ kit: 'boots-oro', boots: 'boots-oro', ball: 'nada', celebration: 'cel-avion' })).toEqual({ ...DEFAULT_GEAR, boots: 'boots-oro', celebration: 'cel-avion' });
    expect(sanitizeGear(null)).toEqual(DEFAULT_GEAR);
  });
});
