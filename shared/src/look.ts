/** Apariencia del jugador: piel, pelo y nombre en la camiseta. */

export interface LookOption {
  id: string;
  label: string;
  /** Si existe, se compra en la tienda con este artículo. */
  shopId?: string;
}

export interface ColorOption extends LookOption {
  color: string;
}

export const SKIN_TONES: readonly ColorOption[] = [
  { id: 's1', label: 'Muy clara', color: '#f3d2bc' },
  { id: 's2', label: 'Clara', color: '#e2b394' },
  { id: 's3', label: 'Trigueña', color: '#c99372' },
  { id: 's4', label: 'Morena', color: '#a5704d' },
  { id: 's5', label: 'Oscura', color: '#7a4e33' },
  { id: 's6', label: 'Muy oscura', color: '#4f3122' },
];

export const HAIR_STYLES: readonly LookOption[] = [
  { id: 'corto', label: 'Corto' },
  { id: 'rapado', label: 'Rapado' },
  { id: 'rulos', label: 'Rulos' },
  { id: 'largo', label: 'Largo' },
  { id: 'cresta', label: 'Cresta' },
  { id: 'rodete', label: 'Rodete' },
  { id: 'pelado', label: 'Pelado' },
  { id: 'afro', label: 'Afro', shopId: 'hair-afro' },
  { id: 'trenzas', label: 'Trenzas', shopId: 'hair-trenzas' },
];

export const HAIR_COLORS: readonly ColorOption[] = [
  { id: 'negro', label: 'Negro', color: '#16110d' },
  { id: 'castano', label: 'Castaño', color: '#4a2f1d' },
  { id: 'claro', label: 'Castaño claro', color: '#8a5a33' },
  { id: 'rubio', label: 'Rubio', color: '#d8b46a' },
  { id: 'colorado', label: 'Colorado', color: '#a8481f' },
  { id: 'canoso', label: 'Canoso', color: '#c9c6c0' },
  { id: 'platinado', label: 'Platinado', color: '#efe9da' },
  { id: 'celeste', label: 'Teñido celeste', color: '#59c3ff' },
  { id: 'dorado', label: 'Teñido dorado', color: '#e3b23c', shopId: 'hair-dorado' },
  { id: 'rosa', label: 'Teñido rosa', color: '#ff5fa2', shopId: 'hair-rosa' },
  { id: 'verde', label: 'Teñido verde', color: '#3ddc84', shopId: 'hair-verde' },
];

export interface PlayerLook {
  skin: string;
  hairStyle: string;
  hairColor: string;
  /** Nombre en la espalda de la camiseta (null: se usa el nombre de usuario). */
  shirtName: string | null;
}

export const DEFAULT_LOOK: PlayerLook = { skin: 's3', hairStyle: 'corto', hairColor: 'negro', shirtName: null };

/** Letras (con tildes y ñ), espacios, punto, apóstrofo y guion; de 2 a 12 caracteres. */
export const SHIRT_NAME_RE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ .'-]{0,10}[A-Za-zÁÉÍÓÚÜÑáéíóúüñ.]$/;

export function normalizeShirtName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

const byId = <T extends LookOption>(list: readonly T[], id: string | null | undefined, fallback: string): T =>
  list.find((o) => o.id === id) ?? list.find((o) => o.id === fallback)!;

export const skinColor = (id: string | null | undefined) => byId(SKIN_TONES, id, DEFAULT_LOOK.skin).color;
export const hairColor = (id: string | null | undefined) => byId(HAIR_COLORS, id, DEFAULT_LOOK.hairColor).color;
export const hairStyle = (id: string | null | undefined) => byId(HAIR_STYLES, id, DEFAULT_LOOK.hairStyle).id;

/** Devuelve una apariencia válida (descarta valores desconocidos). */
export function sanitizeLook(input: Partial<PlayerLook> | null | undefined): PlayerLook {
  const name = typeof input?.shirtName === 'string' ? normalizeShirtName(input.shirtName) : '';
  return {
    skin: byId(SKIN_TONES, input?.skin, DEFAULT_LOOK.skin).id,
    hairStyle: byId(HAIR_STYLES, input?.hairStyle, DEFAULT_LOOK.hairStyle).id,
    hairColor: byId(HAIR_COLORS, input?.hairColor, DEFAULT_LOOK.hairColor).id,
    shirtName: SHIRT_NAME_RE.test(name) ? name : null,
  };
}

/** Apariencia variada pero estable a partir de un texto (para bots, rivales e invitados). */
export function lookFromSeed(seed: string): PlayerLook {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const pick = <T>(list: readonly T[], shift: number) => list[((h >>> shift) & 0xffff) % list.length]!;
  // Los teñidos llamativos quedan solo para quien los elige.
  const natural = HAIR_COLORS.filter((c) => !c.shopId && c.id !== 'celeste' && c.id !== 'platinado');
  const freeStyles = HAIR_STYLES.filter((o) => !o.shopId);
  return { skin: pick(SKIN_TONES, 0).id, hairStyle: pick(freeStyles, 5).id, hairColor: pick(natural, 11).id, shirtName: null };
}
