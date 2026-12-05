import { shopItemOfKind } from '@pa/shared';

export const BALL_SKINS_DEFAULT = { base: '#f7f7f7', panels: '#121a2c', stripe: '#59c3ff' };

/** Colores de la pelota según el artículo de la tienda (o la clásica). */
export function ballSkin(id: string | null | undefined) {
  const item = shopItemOfKind(id, 'ball');
  return item ? { base: item.base, panels: item.panels, stripe: item.stripe } : BALL_SKINS_DEFAULT;
}
