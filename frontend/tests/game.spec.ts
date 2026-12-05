import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // Errores de red hacia Supabase no son fallas del juego (el juego sigue sin conexión).
    if (m.type() === 'error' && !/Failed to load resource|ERR_|supabase/i.test(m.text())) errors.push(m.text());
  });
  return errors;
}

test.describe('menú principal', () => {
  test('carga el estadio 3D, el logo y todos los botones con estado real', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByRole('img', { name: 'PENALTY ARENA' })).toBeVisible();
    for (const id of ['btn-bot', 'btn-local', 'btn-online', 'btn-training', 'btn-profile', 'btn-settings', 'btn-my-club']) {
      await expect(page.getByTestId(id)).toBeEnabled();
    }
    const locked: [string, number][] = [
      ['btn-compete', 7], ['btn-leagues', 6],
    ];
    for (const [id, stage] of locked) {
      const b = page.getByTestId(id);
      await expect(b).toBeDisabled();
      await expect(b).toContainText(`Disponible en Etapa ${stage}`);
    }
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });

  test('ajustes: la calidad gráfica elegida se guarda', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-settings').click();
    await page.getByTestId('quality-bajo').click();
    await expect(page.getByTestId('quality-bajo')).toHaveAttribute('aria-checked', 'true');
    await page.reload();
    await page.getByTestId('btn-settings').click();
    await expect(page.getByTestId('quality-bajo')).toHaveAttribute('aria-checked', 'true');
  });
});

test.describe('escritorio (teclado y mouse)', () => {
  test.skip(({ isMobile }) => isMobile, 'solo escritorio');

  test('entrenamiento: cargar potencia con Espacio y patear', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('btn-training').click();
    await page.getByTestId('drill-free').click();
    await page.getByTestId('btn-start').click();
    await expect(page.getByTestId('match-screen')).toHaveAttribute('data-phase', 'aim');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(250);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('curve-value')).toContainText('25%');
    await page.keyboard.down('Space');
    await page.waitForTimeout(450);
    await page.keyboard.up('Space');
    await expect(page.getByTestId('result-banner')).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('practice-kicks')).toHaveText('1', { timeout: 8000 });
    await expect(page.getByTestId('match-screen')).toHaveAttribute('data-phase', 'aim');
    expect(errors).toEqual([]);
  });

  test('partida local: patea J1, traspaso, ataja J2 con Espacio, se actualiza el marcador', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-local').click();
    await page.getByTestId('name-0').fill('Ana');
    await page.getByTestId('name-1').fill('Beto');
    await page.getByTestId('club-1').click();
    await page.getByTestId('club-1-modal').getByTestId('club-search').fill('wanderers');
    await page.getByTestId('club-1-modal').getByTestId('club-mvd-wanderers').click();
    await expect(page.getByTestId('club-1')).toContainText('Montevideo Wanderers');
    await page.getByTestId('first-shooter').selectOption('0');
    await page.getByTestId('btn-start').click();
    await expect(page.getByTestId('intro')).toContainText('ANA');
    await page.getByTestId('btn-intro-ok').click();
    // Mouse: apuntar y mantener clic.
    const canvas = page.locator('canvas');
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.waitForTimeout(400);
    await page.mouse.up();
    await expect(page.getByTestId('handoff')).toContainText('BETO');
    await page.getByTestId('btn-keeper-ready').click();
    await expect(page.getByTestId('keeper-hint')).toBeVisible();
    await page.waitForTimeout(1500);
    await page.keyboard.press('Space');
    const banner = page.getByTestId('result-banner');
    await expect(banner).toBeVisible({ timeout: 8000 });
    const outcome = await banner.getAttribute('data-outcome');
    expect(['goal', 'save', 'miss', 'post']).toContain(outcome);
    // Siguiente penal: le toca a Beto.
    await expect(page.getByTestId('intro')).toContainText('BETO', { timeout: 8000 });
    const goals = await page.locator('.score-hud__team').first().locator('.dot.is-goal').count();
    expect(goals).toBe(outcome === 'goal' ? 1 : 0);
    // Salir con confirmación.
    await page.getByTestId('btn-exit').click();
    await page.getByTestId('btn-confirm-exit').click();
    await expect(page.getByTestId('main-menu')).toBeVisible();
  });
});

test.describe('celular (táctil)', () => {
  test.skip(({ isMobile }) => !isMobile, 'solo celular');

  test('entrenamiento con el botón PATEAR', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('btn-training').tap();
    await page.getByTestId('drill-free').tap();
    await page.getByTestId('btn-start').tap();
    await expect(page.getByTestId('aim-panel')).toBeVisible();
    await expect(page.getByTestId('btn-kick')).toBeVisible();
    const kick = page.getByTestId('btn-kick');
    await kick.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
    await page.waitForTimeout(400);
    await kick.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
    await expect(page.getByTestId('result-banner')).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('practice-kicks')).toHaveText('1', { timeout: 8000 });
    expect(errors).toEqual([]);
  });

  test('el menú entra en pantalla sin desbordar', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    await expect(page.getByTestId('btn-settings')).toBeInViewport();
  });
});

test.describe('Etapa 2: clubes y cuenta', () => {
  test('seleccionar club: buscar, ver ficha, elegir camiseta alternativa y guardarlo', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('btn-my-club').click();
    await expect(page.getByTestId('club-select')).toBeVisible();
    await page.getByTestId('tab-segunda').click();
    await expect(page.getByText('SERIE A')).toBeVisible();
    await expect(page.getByText('SERIE B')).toBeVisible();
    await page.getByTestId('club-search').fill('danubio');
    await page.getByTestId('club-danubio').click();
    await expect(page.getByTestId('club-detail')).toContainText('Danubio');
    await page.getByTestId('kit-away').click();
    await page.getByTestId('btn-choose-club').click();
    await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.getByTestId('btn-my-club')).toContainText('DAN');
    await page.reload();
    await expect(page.getByTestId('btn-my-club')).toContainText('DAN');
    expect(errors).toEqual([]);
  });

  test('pantalla de cuenta: usuario y contraseña, sin correo ni Google', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-profile').click();
    await expect(page.getByTestId('auth-screen')).toBeVisible();
    await expect(page.getByTestId('btn-google')).toHaveCount(0);
    await expect(page.getByTestId('auth-username')).toBeVisible();
    await page.getByTestId('tab-signup').click();
    await expect(page.getByTestId('auth-password2')).toBeVisible();
    await page.getByTestId('auth-username').fill('ab');
    await expect(page.getByTestId('username-status')).toContainText('3 a 16');
    await expect(page.getByTestId('auth-submit')).toBeDisabled();
  });
});

test.describe('Etapa 4: bot y entrenamiento', () => {
  test.skip(({ isMobile }) => isMobile, 'solo escritorio');

  test('contra el bot: el bot patea, vos atajás, y después pateás vos', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('btn-bot').click();
    await page.getByTestId('level-experto').click();
    await page.getByTestId('first-shooter').selectOption('1');
    await page.getByTestId('btn-start').click();
    await expect(page.getByTestId('intro-bot')).toBeVisible();
    await page.getByTestId('btn-intro-ok').click();
    await expect(page.getByTestId('keeper-hint')).toBeVisible();
    await page.waitForTimeout(1300);
    await page.keyboard.press('Space');
    await expect(page.getByTestId('result-banner')).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('match-screen')).toHaveAttribute('data-phase', 'aim', { timeout: 8000 });
    await page.keyboard.down('Space');
    await page.waitForTimeout(350);
    await page.keyboard.up('Space');
    await expect(page.getByTestId('result-banner')).toBeVisible({ timeout: 8000 });
    expect(errors).toEqual([]);
  });

  test('entrenamiento de dirección: objetivo, veredicto y puntaje', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-training').click();
    await page.getByTestId('drill-aim').click();
    await page.getByTestId('btn-start').click();
    await expect(page.getByTestId('drill-goal')).toContainText('círculo verde');
    await page.keyboard.down('Space');
    await page.waitForTimeout(250);
    await page.keyboard.up('Space');
    await expect(page.getByTestId('drill-verdict')).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('practice-kicks')).toHaveText('1', { timeout: 8000 });
  });

  test('entrenamiento de potencia muestra la franja pedida', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-training').click();
    await page.getByTestId('drill-power').click();
    await page.getByTestId('btn-start').click();
    await expect(page.getByTestId('power-band')).toBeVisible();
  });
});

test.describe('Etapa 3 y 5: online', () => {
  test('sin cuenta, JUGAR ONLINE avisa que no suma puntos y deja ir a registrarse', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-online').click();
    const warning = page.getByTestId('online-guest-warning');
    await expect(warning).toContainText('no sumás puntos a la tabla general');
    await expect(warning).toContainText('recompensas');
    await page.getByTestId('online-login').click();
    await expect(page.getByTestId('auth-screen')).toBeVisible();
  });

  test('sin cuenta se puede entrar como invitado', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-online').click();
    await page.getByTestId('online-guest').click();
    await expect(page.getByTestId('online-mode')).toContainText('Modo invitado');
    const id = await page.evaluate(() => localStorage.getItem('pa.guestId'));
    expect(id).toMatch(/^[a-zA-Z0-9-]{16,64}$/);
    await page.getByRole('button', { name: 'CANCELAR' }).click();
    await expect(page.getByTestId('main-menu')).toBeVisible();
  });
});

test.describe('Etapa 5: tabla general y hinchadas', () => {
  test('el menú abre la tabla general y se cambia a clubes', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-ranking').click();
    await expect(page.getByTestId('ranking-screen')).toContainText('TABLA GENERAL');
    await expect(page.getByTestId('season-head')).toContainText('TEMPORADA');
    await expect(page.getByTestId('ranking-screen')).toContainText('Estrella sobre el escudo');
    await page.getByTestId('tab-champions').click();
    await expect(page.getByTestId('ranking-screen')).toContainText('CAMPEONES');
    await page.getByTestId('tab-clubs').click();
    await expect(page.getByTestId('ranking-screen')).toContainText('HINCHADAS');
    await page.getByTestId('ranking-back').click();
    await page.getByTestId('btn-fans').click();
    await expect(page.getByTestId('tab-clubs')).toHaveAttribute('aria-selected', 'true');
    // Sin desbordes en pantalla.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  });
});

test.describe('Personaje', () => {
  test('sin cuenta, TU JUGADOR pide iniciar sesión', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-custom').click();
    await expect(page.getByTestId('character-screen')).toContainText('Iniciá sesión');
    await page.getByTestId('character-login').click();
    await expect(page.getByTestId('auth-screen')).toBeVisible();
  });
});

test.describe('Sonido', () => {
  test('se puede apagar desde ajustes y la preferencia queda guardada', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-settings').click();
    const toggle = page.getByTestId('sound-toggle');
    await expect(toggle).toHaveText('SONIDO ENCENDIDO');
    await toggle.click();
    await expect(toggle).toHaveText('SONIDO APAGADO');
    await page.reload();
    await page.getByTestId('btn-settings').click();
    await expect(page.getByTestId('sound-toggle')).toHaveText('SONIDO APAGADO');
  });
});

test.describe('Tienda', () => {
  test('se puede ver el catálogo sin cuenta y pide iniciar sesión para comprar', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('btn-shop').click();
    await expect(page.getByTestId('shop-screen')).toContainText('TIENDA');
    await expect(page.getByTestId('shop-item-kit-dorada')).toBeVisible();
    await page.getByTestId('shop-tab-celebration').click();
    await page.getByTestId('shop-item-cel-avion').click();
    await expect(page.getByTestId('shop-screen')).toContainText('El avioncito');
    await page.getByTestId('shop-login').click();
    await expect(page.getByTestId('auth-screen')).toBeVisible();
  });
});
