import { describe, expect, it } from 'vitest';
import { INTERNAL_EMAIL_DOMAIN, USERNAME_RE, usernameToEmail } from './session';

describe('cuentas con nombre de usuario', () => {
  it('el correo interno no depende de mayúsculas', () => {
    expect(usernameToEmail('Lucas_10')).toBe(`lucas_10@${INTERNAL_EMAIL_DOMAIN}`);
    expect(usernameToEmail(' LUCAS_10 ')).toBe(usernameToEmail('lucas_10'));
  });
  it('valida el formato del usuario', () => {
    expect(USERNAME_RE.test('pepe')).toBe(true);
    expect(USERNAME_RE.test('ab')).toBe(false);
    expect(USERNAME_RE.test('con espacio')).toBe(false);
    expect(USERNAME_RE.test('ñandú')).toBe(false);
    expect(USERNAME_RE.test('a'.repeat(17))).toBe(false);
  });
});
