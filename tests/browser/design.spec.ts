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

test('named typography keeps the two sets of manual adjustments across projects and reloads', async ({ page }) => {
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await page.getByRole('combobox', { name: 'Fuente de la letra' }).click();
  await page.getByRole('option', { name: 'Verdana', exact: true }).click();
  await page.getByRole('combobox', { name: 'Fuente del título' }).click();
  await page.getByRole('option', { name: 'Uncial Antiqua · celta', exact: true }).click();
  await page.getByRole('slider', { name: 'Tamaño', exact: true }).fill('107');
  await page.getByRole('slider', { name: 'Tamaño título', exact: true }).fill('123');
  await page.getByLabel('Color de la letra', { exact: true }).fill('#7b48db');
  await page.getByLabel('Color del título', { exact: true }).fill('#f29970');
  const expected = {
    text: { fontFamily: 'Verdana', fontSize: 107, color: '#7b48db' },
    titleStyle: { fontFamily: 'Uncial Antiqua', fontSize: 123, color: '#f29970' },
  };
  await page.getByRole('button', { name: 'Mis estilos de texto', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Mis estilos de texto' });
  await library.getByLabel('Nombre del estilo').fill('Violeta y cobre');
  await library.getByRole('button', { name: 'Guardar estilo actual' }).click();
  await expect(library.getByRole('button', { name: 'Aplicar Violeta y cobre' })).toBeVisible();
  await library.getByLabel('Nombre del estilo').fill('violeta y cobre');
  await library.getByRole('button', { name: 'Guardar estilo actual' }).click();
  await expect(library.getByRole('alert')).toContainText('Ya hay un estilo con ese nombre');

  await page.reload();
  await page.getByRole('button', { name: 'Nuevo Proyecto', exact: true }).click();
  await page.getByLabel('Título de la canción (opcional)').fill('Otra canción');
  await page.getByRole('button', { name: 'Crear proyecto', exact: true }).click();
  await page.getByRole('button', { name: 'Estilo', exact: true }).click();
  await page.getByRole('button', { name: 'Mis estilos de texto', exact: true }).click();
  await library.getByRole('button', { name: 'Aplicar Violeta y cobre' }).click();
  const otherSong = () => page.evaluate(async () => (await window.studioTest.savedProjects()).find(project => project.settings.title === 'Otra canción')?.settings);
  await expect.poll(otherSong).toMatchObject({ ...expected, title: 'Otra canción', lyrics: [], background: { type: 'gradient' } });

  await page.getByRole('button', { name: /^Escena/ }).click();
  const preserve = page.getByRole('alertdialog', { name: '¿Conservar el estilo de texto?' });
  await preserve.getByRole('button', { name: 'Conservar estilo de texto' }).click();
  await expect.poll(otherSong).toMatchObject({ ...expected, visualStyle: 'escena' });
});

test('Áurea and Escena use distinct pairs of fonts and red shades', async ({ page }) => {
  await page.getByRole('button', { name: 'Estilo', exact: true }).click();
  await page.getByRole('button', { name: /^Áurea/ }).click();
  const settings = () => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings);
  await expect.poll(settings).toMatchObject({
    visualStyle: 'aurea',
    text: { fontFamily: 'IM Fell English', color: '#E13D3D', fontWeight: 400 },
    titleStyle: { fontFamily: 'Uncial Antiqua', color: '#F29B8B', fontWeight: 400 },
  });
  await page.getByRole('button', { name: /^Escena/ }).click();
  await expect.poll(settings).toMatchObject({
    visualStyle: 'escena',
    text: { fontFamily: 'Uncial Antiqua', color: '#EC6754', fontWeight: 400 },
    titleStyle: { fontFamily: 'IM Fell English', color: '#FFD0B3', fontWeight: 400 },
  });
});

test('effects are under Animation and keep the settings of an existing project', async ({ page }) => {
  const savedEffects = await page.evaluate(async () => {
    const [project] = await window.studioTest.savedProjects();
    project.settings.effects = { ...project.settings.effects, kenburns: true, kenburnsIntensity: 0.7, blur: 15, particles: true, vignette: true };
    await window.studioTest.saveRecentProjects('sonceibe-projects-v2:owner', [project]);
    return project.settings.effects;
  });
  await page.reload();
  await page.getByRole('button', { name: 'Abrir Prueba Studio', exact: true }).click();
  const tools = page.getByRole('navigation', { name: 'Herramientas del editor' });
  await expect(tools.getByRole('button', { name: 'Efectos', exact: true })).toHaveCount(0);
  await tools.getByRole('button', { name: 'Animación', exact: true }).click();
  const kenBurns = page.getByRole('switch', { name: 'Efecto Ken Burns', exact: true });
  await expect(kenBurns).toBeHidden();
  await page.getByText('Efectos', { exact: true }).click();
  await expect(kenBurns).toBeChecked();
  await expect(page.getByRole('slider', { name: 'Intensidad Ken Burns' })).toHaveValue('0.7');
  await expect(page.getByRole('slider', { name: 'Desenfoque de fondo' })).toHaveValue('15');
  await expect(page.getByRole('switch', { name: 'Partículas', exact: true })).toBeChecked();
  const vignette = page.getByRole('switch', { name: 'Viñeta', exact: true });
  await expect(vignette).toBeChecked();
  await vignette.click();
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.effects))
    .toEqual({ ...savedEffects, vignette: false });
});

test.describe('mobile design sections', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('the mobile Animation section also opens the saved effect controls', async ({ page }) => {
    await page.getByRole('button', { name: 'Estilo', exact: true }).click();
    await page.getByText('Animación', { exact: true }).click();
    await page.getByText('Efectos', { exact: true }).click();
    await page.getByRole('switch', { name: 'Fugas de luz', exact: true }).click();
    await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.effects.lightleaks)).toBe(true);
  });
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

  test('the phone can save and apply manual typography for the title and lyrics', async ({ page }) => {
    await page.getByRole('button', { name: 'Estilo', exact: true }).click();
    await page.getByText('Fuente y diseño del título', { exact: true }).click();
    const textFont = page.getByLabel('Fuente de la letra', { exact: true });
    const titleFont = page.getByLabel('Fuente del título', { exact: true });
    const titleColor = page.getByLabel('Color del título', { exact: true });
    await textFont.selectOption('Georgia');
    await titleFont.selectOption('IM Fell English');
    await titleColor.fill('#e9a29e');
    await page.getByRole('button', { name: 'Mis estilos de texto', exact: true }).click();
    const library = page.getByRole('dialog', { name: 'Mis estilos de texto' });
    await library.getByLabel('Nombre del estilo').fill('Mi estilo');
    await library.getByRole('button', { name: 'Guardar estilo actual' }).click();
    await library.getByRole('button', { name: 'Close', exact: true }).click();
    await titleFont.selectOption('Arial');
    await titleColor.fill('#ffffff');
    await page.getByRole('button', { name: 'Mis estilos de texto', exact: true }).click();
    await library.getByRole('button', { name: 'Aplicar Mi estilo' }).click();
    await expect(textFont).toHaveValue('Georgia');
    await expect(titleFont).toHaveValue('IM Fell English');
    await expect(titleColor).toHaveValue('#e9a29e');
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
