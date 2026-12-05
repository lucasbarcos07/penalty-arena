/**
 * Clubes iniciales de PENALTY ARENA.
 *
 * IMPORTANTE (derechos): estos datos describen DISEÑOS ORIGINALES inspirados en los colores
 * de cada club. No son equipaciones ni escudos oficiales (`official: false`). Cuando existan
 * licencias, se cargarán recursos oficiales desde administración (Etapa 2/9).
 *
 * La división aquí es la división INICIAL dentro de PENALTY ARENA; en producción la fuente de
 * verdad será la base de datos (tablas clubs / division_memberships), configurable por temporada.
 *
 * `colorsNeedReview: true` marca clubes cuyos colores deben confirmarse antes del lanzamiento.
 */

export type KitPattern = 'solid' | 'stripes' | 'hoops' | 'sash' | 'halves';

export interface KitDesign {
  pattern: KitPattern;
  /** Color base de la camiseta (hex). */
  primary: string;
  /** Color secundario: franjas, banda, mitad o vivos (hex). */
  secondary: string;
  /** Color del número y detalles. */
  accent: string;
  shorts: string;
  socks: string;
}

export type DivisionId = 'primera' | 'segunda';
export type SegundaSerie = 'A' | 'B';

export interface Club {
  id: string;
  name: string;
  shortName: string;
  /** Abreviatura de 3 letras para marcadores. */
  code: string;
  initialDivision: DivisionId;
  serie?: SegundaSerie;
  home: KitDesign;
  away: KitDesign;
  official: false;
  colorsNeedReview?: boolean;
}

const k = (
  pattern: KitPattern,
  primary: string,
  secondary: string,
  accent: string,
  shorts: string,
  socks: string,
): KitDesign => ({ pattern, primary, secondary, accent, shorts, socks });

const WHITE = '#f4f6f8';
const BLACK = '#111317';

export const CLUBS: readonly Club[] = [
  // ---------------- PRIMERA DIVISIÓN (16) ----------------
  { id: 'albion', name: 'Albion', shortName: 'Albion', code: 'ALB', initialDivision: 'primera',
    home: k('halves', '#c8102e', '#1d3f8f', WHITE, WHITE, '#1d3f8f'),
    away: k('solid', WHITE, '#c8102e', '#1d3f8f', '#1d3f8f', WHITE), official: false, colorsNeedReview: true },
  { id: 'central-espanol', name: 'Central Español', shortName: 'Central Esp.', code: 'CES', initialDivision: 'primera',
    home: k('stripes', '#c8102e', '#1d3f8f', WHITE, '#1d3f8f', '#c8102e'),
    away: k('solid', WHITE, '#c8102e', '#1d3f8f', WHITE, WHITE), official: false, colorsNeedReview: true },
  { id: 'cerro-largo', name: 'Cerro Largo', shortName: 'Cerro Largo', code: 'CLA', initialDivision: 'primera',
    home: k('solid', '#1d4fa3', '#f2c230', WHITE, '#1d4fa3', '#1d4fa3'),
    away: k('solid', '#f2c230', '#1d4fa3', '#1d4fa3', '#1d4fa3', '#f2c230'), official: false, colorsNeedReview: true },
  { id: 'boston-river', name: 'Boston River', shortName: 'Boston River', code: 'BOS', initialDivision: 'primera',
    home: k('hoops', '#118c4f', WHITE, WHITE, WHITE, '#118c4f'),
    away: k('solid', WHITE, '#118c4f', '#118c4f', '#118c4f', WHITE), official: false, colorsNeedReview: true },
  { id: 'cerro', name: 'Cerro', shortName: 'Cerro', code: 'CER', initialDivision: 'primera',
    home: k('stripes', '#6cace4', WHITE, BLACK, BLACK, '#6cace4'),
    away: k('solid', BLACK, '#6cace4', '#6cace4', BLACK, BLACK), official: false, colorsNeedReview: true },
  { id: 'juventud', name: 'Juventud de Las Piedras', shortName: 'Juventud', code: 'JUV', initialDivision: 'primera',
    home: k('sash', WHITE, '#118c4f', '#118c4f', '#118c4f', WHITE),
    away: k('solid', '#118c4f', WHITE, WHITE, WHITE, '#118c4f'), official: false, colorsNeedReview: true },
  { id: 'penarol', name: 'Peñarol', shortName: 'Peñarol', code: 'PEN', initialDivision: 'primera',
    home: k('stripes', '#f5c400', BLACK, WHITE, BLACK, BLACK),
    away: k('solid', WHITE, '#f5c400', BLACK, WHITE, WHITE), official: false },
  { id: 'progreso', name: 'Progreso', shortName: 'Progreso', code: 'PRO', initialDivision: 'primera',
    home: k('stripes', '#d81e05', '#f5c400', WHITE, BLACK, '#d81e05'),
    away: k('solid', WHITE, '#d81e05', '#d81e05', WHITE, WHITE), official: false },
  { id: 'deportivo-maldonado', name: 'Deportivo Maldonado', shortName: 'Dep. Maldonado', code: 'DMA', initialDivision: 'primera',
    home: k('stripes', '#c8102e', '#118c4f', WHITE, WHITE, '#118c4f'),
    away: k('solid', WHITE, '#118c4f', '#c8102e', WHITE, WHITE), official: false, colorsNeedReview: true },
  { id: 'nacional', name: 'Nacional', shortName: 'Nacional', code: 'NAC', initialDivision: 'primera',
    home: k('solid', WHITE, '#1d3f8f', '#1d3f8f', '#1d3f8f', '#c8102e'),
    away: k('solid', '#1d3f8f', '#c8102e', WHITE, '#1d3f8f', '#1d3f8f'), official: false },
  { id: 'danubio', name: 'Danubio', shortName: 'Danubio', code: 'DAN', initialDivision: 'primera',
    home: k('sash', WHITE, BLACK, BLACK, BLACK, WHITE),
    away: k('sash', BLACK, WHITE, WHITE, BLACK, BLACK), official: false },
  { id: 'defensor-sporting', name: 'Defensor Sporting', shortName: 'Defensor', code: 'DEF', initialDivision: 'primera',
    home: k('solid', '#5b2b82', WHITE, WHITE, WHITE, '#5b2b82'),
    away: k('solid', WHITE, '#5b2b82', '#5b2b82', '#5b2b82', WHITE), official: false },
  { id: 'liverpool', name: 'Liverpool', shortName: 'Liverpool', code: 'LIV', initialDivision: 'primera',
    home: k('stripes', BLACK, '#1d4fa3', WHITE, BLACK, BLACK),
    away: k('solid', WHITE, '#1d4fa3', BLACK, WHITE, WHITE), official: false },
  { id: 'mvd-city-torque', name: 'Montevideo City Torque', shortName: 'City Torque', code: 'MCT', initialDivision: 'primera',
    home: k('solid', '#6cace4', WHITE, WHITE, WHITE, '#6cace4'),
    away: k('solid', '#13284b', '#6cace4', '#6cace4', '#13284b', '#13284b'), official: false },
  { id: 'mvd-wanderers', name: 'Montevideo Wanderers', shortName: 'Wanderers', code: 'MWA', initialDivision: 'primera',
    home: k('stripes', WHITE, BLACK, BLACK, BLACK, BLACK),
    away: k('solid', BLACK, WHITE, WHITE, BLACK, BLACK), official: false },
  { id: 'racing', name: 'Racing de Montevideo', shortName: 'Racing', code: 'RAC', initialDivision: 'primera',
    home: k('stripes', '#118c4f', WHITE, WHITE, BLACK, '#118c4f'),
    away: k('solid', WHITE, '#118c4f', '#118c4f', WHITE, WHITE), official: false },

  // ---------------- SEGUNDA DIVISIÓN — SERIE A (7) ----------------
  { id: 'fenix', name: 'Centro Atlético Fénix', shortName: 'Fénix', code: 'FEN', initialDivision: 'segunda', serie: 'A',
    home: k('halves', '#5b2b82', WHITE, WHITE, WHITE, '#5b2b82'),
    away: k('solid', WHITE, '#5b2b82', '#5b2b82', '#5b2b82', WHITE), official: false, colorsNeedReview: true },
  { id: 'atenas', name: 'Club Atlético Atenas', shortName: 'Atenas', code: 'ATE', initialDivision: 'segunda', serie: 'A',
    home: k('stripes', '#1d4fa3', WHITE, WHITE, '#1d4fa3', WHITE),
    away: k('solid', WHITE, '#1d4fa3', '#1d4fa3', WHITE, '#1d4fa3'), official: false, colorsNeedReview: true },
  { id: 'cerrito', name: 'Club Sportivo Cerrito', shortName: 'Cerrito', code: 'CRT', initialDivision: 'segunda', serie: 'A',
    home: k('stripes', '#118c4f', '#f5c400', BLACK, BLACK, '#118c4f'),
    away: k('solid', '#f5c400', '#118c4f', '#118c4f', '#118c4f', '#f5c400'), official: false, colorsNeedReview: true },
  { id: 'huracan', name: 'Huracán Fútbol Club', shortName: 'Huracán', code: 'HUR', initialDivision: 'segunda', serie: 'A',
    home: k('hoops', '#c8102e', WHITE, WHITE, WHITE, '#c8102e'),
    away: k('solid', WHITE, '#c8102e', '#c8102e', '#c8102e', WHITE), official: false, colorsNeedReview: true },
  { id: 'la-luz', name: 'La Luz Fútbol Club', shortName: 'La Luz', code: 'LUZ', initialDivision: 'segunda', serie: 'A',
    home: k('solid', '#1d4fa3', WHITE, WHITE, WHITE, '#1d4fa3'),
    away: k('solid', WHITE, '#1d4fa3', '#1d4fa3', '#1d4fa3', WHITE), official: false, colorsNeedReview: true },
  { id: 'tacuarembo', name: 'Tacuarembó Fútbol Club', shortName: 'Tacuarembó', code: 'TAC', initialDivision: 'segunda', serie: 'A',
    home: k('solid', '#c8102e', WHITE, WHITE, WHITE, '#c8102e'),
    away: k('solid', WHITE, '#c8102e', '#c8102e', '#c8102e', WHITE), official: false, colorsNeedReview: true },
  { id: 'uruguay-montevideo', name: 'Uruguay Montevideo Football Club', shortName: 'Uruguay Mvd.', code: 'UMF', initialDivision: 'segunda', serie: 'A',
    home: k('solid', '#6cace4', WHITE, BLACK, BLACK, '#6cace4'),
    away: k('solid', WHITE, '#6cace4', '#6cace4', WHITE, WHITE), official: false, colorsNeedReview: true },

  // ---------------- SEGUNDA DIVISIÓN — SERIE B (7) ----------------
  { id: 'rentistas', name: 'Club Atlético Rentistas', shortName: 'Rentistas', code: 'REN', initialDivision: 'segunda', serie: 'B',
    home: k('solid', '#c8102e', WHITE, WHITE, WHITE, '#c8102e'),
    away: k('solid', WHITE, '#c8102e', '#c8102e', WHITE, WHITE), official: false, colorsNeedReview: true },
  { id: 'river-plate', name: 'Club Atlético River Plate', shortName: 'River Plate', code: 'RPL', initialDivision: 'segunda', serie: 'B',
    home: k('stripes', WHITE, '#c8102e', '#c8102e', WHITE, WHITE),
    away: k('solid', '#c8102e', WHITE, WHITE, '#c8102e', '#c8102e'), official: false, colorsNeedReview: true },
  { id: 'oriental', name: 'Club Oriental de Football', shortName: 'Oriental', code: 'ORI', initialDivision: 'segunda', serie: 'B',
    home: k('hoops', '#c8102e', WHITE, WHITE, WHITE, '#c8102e'),
    away: k('solid', WHITE, '#c8102e', '#c8102e', WHITE, WHITE), official: false, colorsNeedReview: true },
  { id: 'plaza-colonia', name: 'Club Plaza Colonia de Deportes', shortName: 'Plaza Colonia', code: 'PCO', initialDivision: 'segunda', serie: 'B',
    home: k('stripes', '#118c4f', WHITE, WHITE, WHITE, WHITE),
    away: k('solid', WHITE, '#118c4f', '#118c4f', '#118c4f', WHITE), official: false },
  { id: 'miramar-misiones', name: 'Club Sportivo Miramar Misiones', shortName: 'Miramar Misiones', code: 'MMI', initialDivision: 'segunda', serie: 'B',
    home: k('stripes', BLACK, '#6cace4', WHITE, BLACK, BLACK),
    away: k('solid', '#6cace4', BLACK, BLACK, '#6cace4', '#6cace4'), official: false },
  { id: 'colon', name: 'Colón Fútbol Club', shortName: 'Colón', code: 'COL', initialDivision: 'segunda', serie: 'B',
    home: k('stripes', '#c8102e', BLACK, WHITE, BLACK, BLACK),
    away: k('solid', WHITE, '#c8102e', BLACK, WHITE, WHITE), official: false, colorsNeedReview: true },
  { id: 'paysandu', name: 'Paysandú FC', shortName: 'Paysandú', code: 'PAY', initialDivision: 'segunda', serie: 'B',
    home: k('solid', '#1d4fa3', WHITE, WHITE, WHITE, '#1d4fa3'),
    away: k('solid', WHITE, '#1d4fa3', '#1d4fa3', '#1d4fa3', WHITE), official: false, colorsNeedReview: true },
];

export function getClub(id: string): Club {
  const club = CLUBS.find((c) => c.id === id);
  if (!club) throw new Error(`Club desconocido: ${id}`);
  return club;
}
