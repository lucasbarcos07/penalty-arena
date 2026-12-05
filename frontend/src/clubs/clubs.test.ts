import { describe, expect, it } from 'vitest';
import { CLUBS } from '@pa/shared';
import { crestDesign, readableOn } from './crest';
import { normalize, searchClubs, useClubs } from './clubsStore';

describe('clubes en el frontend', () => {
  it('busca sin importar tildes ni mayúsculas', () => {
    const clubs = useClubs.getState().clubs;
    expect(searchClubs(clubs, 'penarol').map((c) => c.id)).toEqual(['penarol']);
    expect(searchClubs(clubs, 'FÉNIX').map((c) => c.id)).toEqual(['fenix']);
    expect(searchClubs(clubs, 'montevideo').length).toBeGreaterThanOrEqual(3);
    expect(normalize('  Tacuarembó ')).toBe('tacuarembo');
  });

  it('cada club tiene un escudo original determinista con su abreviatura', () => {
    for (const c of CLUBS) {
      const a = crestDesign(c);
      expect(a).toEqual(crestDesign(c));
      expect(a.label).toBe(c.code);
    }
  });

  it('el texto del escudo siempre contrasta', () => {
    expect(readableOn('#ffffff')).toBe('#0b1222');
    expect(readableOn('#111317')).toBe('#ffffff');
  });
});
