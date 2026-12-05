import { describe, expect, it } from 'vitest';
import { CLUBS, colorDistance, getClub, resolveKits } from '../src';

describe('clubes', () => {
  it('hay 30 clubes: 16 en Primera y 14 en Segunda (7 + 7)', () => {
    expect(CLUBS).toHaveLength(30);
    expect(CLUBS.filter((c) => c.initialDivision === 'primera')).toHaveLength(16);
    const segunda = CLUBS.filter((c) => c.initialDivision === 'segunda');
    expect(segunda).toHaveLength(14);
    expect(segunda.filter((c) => c.serie === 'A')).toHaveLength(7);
    expect(segunda.filter((c) => c.serie === 'B')).toHaveLength(7);
  });

  it('ids y códigos únicos', () => {
    expect(new Set(CLUBS.map((c) => c.id)).size).toBe(30);
    expect(new Set(CLUBS.map((c) => c.code)).size).toBe(30);
  });

  it('ningún diseño se presenta como oficial', () => {
    expect(CLUBS.every((c) => c.official === false)).toBe(true);
  });

  it('colores en formato hex válido', () => {
    for (const c of CLUBS) {
      for (const kit of [c.home, c.away]) {
        for (const col of [kit.primary, kit.secondary, kit.accent, kit.shorts, kit.socks]) {
          expect(col).toMatch(/^#[0-9a-f]{6}$/i);
        }
      }
    }
  });
});

describe('choque de camisetas', () => {
  it('colores iguales tienen distancia 0', () => {
    expect(colorDistance('#ffffff', '#ffffff')).toBe(0);
  });

  it('Nacional vs Wanderers (ambas blancas) ⇒ el visitante usa alternativa', () => {
    const r = resolveKits(getClub('nacional'), getClub('mvd-wanderers'));
    expect(r.visitorUsesAway).toBe(true);
  });

  it('Peñarol vs Defensor (amarillo vs violeta) ⇒ ambos titulares', () => {
    const r = resolveKits(getClub('penarol'), getClub('defensor-sporting'));
    expect(r.visitorUsesAway).toBe(false);
  });

  it('mismo club contra sí mismo ⇒ el visitante cambia', () => {
    const r = resolveKits(getClub('penarol'), getClub('penarol'));
    expect(r.visitorUsesAway).toBe(true);
  });
});
