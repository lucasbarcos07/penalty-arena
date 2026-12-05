import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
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
    await expect(page.getByTestId('btn-local')).toBeEnabled();
    await expect(page.getByTestId('btn-training')).toBeEnabled();
    await expect(page.getByTestId('btn-settings')).toBeEnabled();
    const locked: [string, number][] = [
      ['btn-online', 3], ['btn-bot', 4], ['btn-compete', 7], ['btn-leagues', 6],
      ['btn-fans', 5], ['btn-custom', 8], ['btn-profile', 2],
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
    await page.getByTestId('club-1').selectOption('mvd-wanderers');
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
