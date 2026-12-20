import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/'); await page.evaluate(() => window.studioTest.seed()); await page.goto('/?ui');
  await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
});

test('format contains photos and style contains a single preset picker which preserves the montage', async ({ page }) => {
  const guide = page.getByRole('region', { name: 'Creación guiada de vídeo' });
  await guide.getByRole('button', { name: '3. Formato', exact: true }).click();
  await expect(page.getByRole('button', { name: /Rústico · Ramas/ })).toHaveCount(0);
  await guide.getByLabel('Fotos múltiples', { exact: true }).setInputFiles([
    { name: 'one.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="blue"/></svg>') },
    { name: 'two.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="green"/></svg>') },
  ]);
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.background.images.length)).toBe(3);
  const background = await page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.background);
  await guide.getByRole('button', { name: '4. Estilo', exact: true }).click();
  await expect(page.getByLabel('Fotos múltiples', { exact: true })).toHaveCount(0);
  const rustic = page.getByRole('button', { name: /Rústico · Ramas/ });
  await expect(rustic).toHaveCount(1);
  await rustic.click();
  await expect(rustic).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.visualStyle)).toBe('rustico-ramas');
  const saved = await page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.background);
  expect(saved.type).toBe('images'); expect(saved.images).toEqual(background.images);
  expect(saved.imageClips).toEqual(background.imageClips); expect(saved.photoClips).toEqual(background.photoClips);
  // The manual tools also show one section at a time.
  await page.getByRole('button', { name: 'Formato', exact: true }).click();
  await expect(rustic).toHaveCount(0);
  await expect(page.getByLabel('Fotos múltiples', { exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Estilo', exact: true }).click();
  await expect(rustic).toHaveCount(1);
  await page.reload(); await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
  await page.getByRole('button', { name: 'Estilo', exact: true }).click();
  await expect(rustic).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Quitar estilo preparado', exact: true }).click();
  await rustic.click();
  await page.locator('.studio-preview-stage canvas').screenshot({ path: 'test-results/rustic-style-preview.png' });
});

test('a prepared style gives the choice to keep or replace the customized lyric font and color', async ({ page }) => {
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await page.getByRole('combobox').filter({ hasText: /^Inter$/ }).click();
  await page.getByRole('option', { name: 'Verdana', exact: true }).click();
  await page.locator('div.space-y-2').filter({ has: page.getByText('Color de texto', { exact: true }) })
    .locator('input[type="color"]').fill('#3478bc');

  await page.getByRole('button', { name: 'Estilo', exact: true }).click();
  const rustic = page.getByRole('button', { name: /Rústico · Ramas/ });
  const dialog = page.getByRole('alertdialog', { name: '¿Conservar la fuente y el color de la letra?' });
  await rustic.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Rústico · Ramas');
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(rustic).toBeFocused();
  await expect(rustic).toHaveAttribute('aria-pressed', 'false');

  await rustic.click();
  await dialog.getByRole('button', { name: 'Conservar fuente y color', exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings)).toMatchObject({
    visualStyle: 'rustico-ramas', text: { fontFamily: 'Verdana', color: '#3478bc' },
    background: { type: 'images', gradientFrom: '#30271e' }, effects: { vignette: true },
  });

  const rock = page.getByRole('button', { name: /Rock Galego/ });
  await rock.click();
  await dialog.getByRole('button', { name: 'Usar los del estilo', exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings)).toMatchObject({
    visualStyle: 'rock-galego', text: { fontFamily: 'Impact', color: '#f4eee5' },
  });

  await rustic.click();
  await expect(rustic).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog).toHaveCount(0);
});

test.describe('mobile design sections', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('a prepared style can keep the mobile lyric color', async ({ page }) => {
    await page.getByRole('button', { name: 'Estilo', exact: true }).click();
    const color = page.getByLabel('Color de la letra', { exact: true });
    await color.fill('#3478bc');
    await page.getByRole('button', { name: /Rústico · Ramas/ }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Conservar fuente y color', exact: true }).click();
    await expect(color).toHaveValue('#3478bc');
    await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings)).toMatchObject({
      visualStyle: 'rustico-ramas', text: { fontFamily: 'Inter', color: '#3478bc' },
    });
  });

  test('photos and styles have separate steps and the new frame works with existing photos', async ({ page }) => {
    await page.getByRole('button', { name: 'Formato', exact: true }).click();
    await expect(page.getByRole('button', { name: /Rústico · Ramas/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Añadir más fotos', exact: true })).toBeVisible();
    const background = await page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.background);
    await page.getByRole('button', { name: 'Estilo', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Añadir más fotos', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: /Rústico · Ramas/ }).click();
    await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.visualStyle)).toBe('rustico-ramas');
    const saved = await page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.background);
    expect(saved.type).toBe('images'); expect(saved.images).toEqual(background.images); expect(saved.photoClips).toEqual(background.photoClips);
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Crear MP4 para móvil', exact: true })).toBeVisible();
  });
});


test('fixed guide access returns from advanced lyrics and keeps the current step', async ({ page }) => {
  const guide = page.getByRole('region', { name: 'Creación guiada de vídeo' });
  const fixedGuide = page.getByRole('button', { name: 'Guía paso a paso', exact: true });
  await guide.getByRole('button', { name: '2. Letra', exact: true }).click();
  await guide.getByRole('button', { name: 'Abrir editor de letra', exact: true }).click();
  await expect(guide).toHaveCount(0);
  await expect(fixedGuide).toBeVisible();
  await page.getByRole('button', { name: 'Continuar con la guía paso a paso', exact: true }).click();
  await expect(guide.getByRole('button', { name: '2. Letra', exact: true })).toHaveAttribute('aria-current', 'step');
  await expect(fixedGuide).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Letra', exact: true }).click();
  await fixedGuide.click();
  await expect(guide.getByRole('button', { name: '2. Letra', exact: true })).toHaveAttribute('aria-current', 'step');
  await guide.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(guide.getByRole('button', { name: '3. Formato', exact: true })).toHaveAttribute('aria-current', 'step');
});
