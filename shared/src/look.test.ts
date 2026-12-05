import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, lookFromSeed, sanitizeLook, SHIRT_NAME_RE } from './look';

describe('apariencia del jugador', () => {
  it('acepta nombres de camiseta válidos y rechaza los raros', () => {
    for (const ok of ['Suárez', 'De Arrascaeta'.slice(0, 12), "O'Neill", 'Cavani', 'El Loco', 'J.P.']) expect(SHIRT_NAME_RE.test(ok)).toBe(true);
    for (const bad of ['', 'A', '1234', 'Nombre muy largo', 'hola<b>', ' Suárez', 'Juan  ']) expect(SHIRT_NAME_RE.test(bad)).toBe(false);
  });
  it('sanea valores desconocidos al valor por defecto', () => {
    expect(sanitizeLook({ skin: 'x', hairStyle: 'y', hairColor: 'z', shirtName: '<script>' })).toEqual(DEFAULT_LOOK);
    expect(sanitizeLook({ skin: 's6', hairStyle: 'rulos', hairColor: 'rubio', shirtName: '  Recoba  ' })).toEqual({
      skin: 's6', hairStyle: 'rulos', hairColor: 'rubio', shirtName: 'Recoba',
    });
    expect(sanitizeLook(null)).toEqual(DEFAULT_LOOK);
  });
  it('la apariencia por semilla es estable y válida', () => {
    expect(lookFromSeed('bot-nacional')).toEqual(lookFromSeed('bot-nacional'));
    expect(sanitizeLook(lookFromSeed('abc'))).toEqual(lookFromSeed('abc'));
  });
});
