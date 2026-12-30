import { expect, test } from '@playwright/test';
import { chooseReelFragment, downloadDesktopReel, inspectReelDownload, moveFragmentBoundary, openReelExport, reelGuide } from '../reel-ui';

test.beforeEach(async ({ page }) => {
  await page.goto('/'); await page.evaluate(() => window.studioTest.seed()); await page.goto('/?ui');
  await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
});

for (const closeWith of ['button', 'x'] as const) {
  test(`cancel full video generation with ${closeWith} and retry as a Reel`, async ({ page }) => {
    const downloads: string[] = [];
    page.on('download', download => downloads.push(download.suggestedFilename()));
    await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    const dialog = page.getByRole('dialog');
    // Keep cancellation independent of the browser capturing the full song's audio track.
    await dialog.getByLabel('Incluir música', { exact: true }).uncheck();
    await dialog.getByRole('button', { name: 'Crear MP4 móvil 9:16', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Cancelar creación', exact: true })).toBeVisible();
    await expect.poll(() => page.locator('canvas').count()).toBeGreaterThan(1);
    await dialog.getByRole('button', { name: closeWith === 'x' ? 'Close' : 'Cancelar creación', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect.poll(() => page.locator('canvas').count()).toBe(1);
    await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeVisible();
    expect(downloads).toEqual([]);
    await chooseReelFragment(page, 0, 2);
    await downloadDesktopReel(await openReelExport(page));
    expect(downloads).toHaveLength(1);
  });
}

test('cancel Reel generation and reopen its settings', async ({ page }) => {
  await chooseReelFragment(page, 0, 3);
  const dialog = await openReelExport(page);
  await dialog.getByRole('button', { name: 'Crear Reel MP4', exact: true }).click();
  await dialog.getByRole('button', { name: 'Cancelar creación', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect.poll(() => page.locator('canvas').count()).toBe(1);
  await page.getByRole('button', { name: 'Reel', exact: true }).click();
  const guide = reelGuide(page);
  await expect(guide.getByRole('slider', { name: 'Final del fragmento', exact: true })).toHaveAttribute('aria-valuenow', '3');
  await expect(guide.getByRole('button', { name: 'Continuar', exact: true })).toBeEnabled();
});

test('advanced Reel text changes reach the canvas with a cover and title visibility stays in sync', async ({ page }) => {
  const guide = await chooseReelFragment(page, 2, 6);
  await guide.getByLabel('Portada del fragmento (opcional)').setInputFiles({ name: 'cover.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="108" height="192"><rect width="108" height="192" fill="black"/></svg>') });
  await expect(guide.getByRole('button', { name: 'Quitar portada y usar el montaje' })).toBeVisible();
  await page.evaluate(() => {
    const original = CanvasRenderingContext2D.prototype.fillText;
    (window as any).reelDraws = [];
    CanvasRenderingContext2D.prototype.fillText = function(text, x, y, maxWidth) {
      (window as any).reelDraws.push({ text, color: this.fillStyle, font: this.font });
      if (maxWidth === undefined) original.call(this, text, x, y);
      else original.call(this, text, x, y, maxWidth);
    };
  });
  await page.getByRole('slider', { name: 'Posición del reproductor', exact: true }).fill('3');
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await page.getByText('Color de texto', { exact: true }).locator('..').locator('input[type=color]').fill('#00ff00');
  await page.getByRole('combobox').filter({ hasText: /^Inter$/ }).click();
  await page.getByRole('option', { name: 'Georgia', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).reelDraws.some((draw: any) => draw.text.includes('Primera') && draw.color === '#00ff00' && draw.font.includes('Georgia')))).toBe(true);
  await page.getByRole('switch', { name: 'Mostrar título en el vídeo' }).click();
  await expect(page.getByRole('switch', { name: 'Mostrar título en el vídeo' })).toHaveAttribute('aria-checked', 'false');
  await page.evaluate(() => { (window as any).reelDraws = []; });
  await page.getByRole('slider', { name: 'Posición del reproductor', exact: true }).fill('3.2');
  await expect.poll(() => page.evaluate(() => (window as any).reelDraws.length)).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as any).reelDraws.some((draw: any) => draw.text.includes('Prueba Studio')))).toBe(false);
  await page.getByRole('button', { name: 'Reel', exact: true }).click();
  await expect(guide.getByLabel('Mostrar título en el Reel', { exact: true })).not.toBeChecked();
  await guide.getByLabel('Mostrar título en el Reel', { exact: true }).check();
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await expect(page.getByRole('switch', { name: 'Mostrar título en el vídeo' })).toHaveAttribute('aria-checked', 'true');
});

test('Reels saves the range and cover, exports only the fragment and preserves the original', async ({ page }) => {
  await page.getByLabel('Zoom horizontal', { exact: true }).fill('20');
  await page.getByRole('button', { name: 'Seleccionar Reel', exact: true }).click();
  const ruler = page.getByRole('slider', { name: 'Cursor de reproducción', exact: true });
  await ruler.click({ position: { x: 40, y: 12 } });
  await page.getByRole('button', { name: 'Marcar inicio aquí' }).click();
  await ruler.click({ position: { x: 80, y: 12 } });
  await page.getByRole('button', { name: 'Marcar fin aquí' }).click();
  await expect(page.getByRole('slider', { name: 'Inicio de Reel', exact: true })).toHaveAttribute('aria-valuenow', '2');
  await expect(page.getByRole('slider', { name: 'Final de Reel', exact: true })).toHaveAttribute('aria-valuenow', '4');
  await page.screenshot({ path: 'test-results/reel-timeline.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Ajustar Reel en la guía', exact: true }).click();
  const guide = reelGuide(page);
  await guide.getByLabel('Portada del fragmento (opcional)').setInputFiles({ name: 'cover.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="108" height="192"><rect width="108" height="192" fill="red"/></svg>') });
  await expect(guide.getByRole('button', { name: 'Quitar portada y usar el montaje' })).toBeVisible();
  await page.screenshot({ path: 'test-results/reel-desktop.png' });
  const download = await downloadDesktopReel(await openReelExport(page));
  const video = await inspectReelDownload(page, download);
  expect(video.duration).toBeGreaterThan(1.5);
  expect(video.duration).toBeLessThan(3);
  expect([video.width, video.height]).toEqual([1080, 1920]);
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.reel?.end)).toBe(4);
  const settings = await page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings);
  expect(settings.audioDuration).toBe(120); expect(settings.lyrics[1].end).toBe(120);
  expect(settings.background.photoClips).toHaveLength(1);
  await page.reload(); await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Inicio de Reel', exact: true })).toHaveAttribute('aria-valuenow', '2');
  await page.getByRole('button', { name: 'Ajustar Reel en la guía', exact: true }).click();
  await expect(guide.getByRole('button', { name: 'Quitar portada y usar el montaje' })).toBeVisible();

});


test('timeline Reel handles drag after scroll, support fine keys and undo', async ({ page }) => {
  await page.getByLabel('Zoom horizontal', { exact: true }).fill('20');
  await page.getByRole('button', { name: 'Seleccionar Reel', exact: true }).click();
  const end = page.getByRole('slider', { name: 'Final de Reel', exact: true });
  await end.scrollIntoViewIfNeeded();
  await page.locator('.studio-timeline-scroll').evaluate(el => el.scrollLeft = 200);
  const box = (await end.boundingBox())!;
  await page.mouse.move(box.x + 4, box.y + 12); await page.mouse.down();
  await page.mouse.move(box.x + 104, box.y + 12, { steps: 8 }); await page.mouse.up();
  await expect(end).toHaveAttribute('aria-valuenow', '35');
  await end.focus(); await page.keyboard.press('Alt+ArrowLeft');
  await expect(end).toHaveAttribute('aria-valuenow', '34.99');
  await page.keyboard.press('Control+z');
  await expect(end).toHaveAttribute('aria-valuenow', '35');
  await page.keyboard.press('Control+z');
  await expect(end).toHaveAttribute('aria-valuenow', '30');
  await page.locator('.studio-timeline-scroll').evaluate(el => el.scrollLeft = 1000);
  const area = (await page.locator('.studio-timeline-scroll').boundingBox())!;
  const ruler = (await page.getByRole('slider', { name: 'Cursor de reproducción', exact: true }).boundingBox())!;
  await page.mouse.click(area.x + 400, ruler.y + 12);
  await page.getByRole('button', { name: 'Marcar inicio aquí' }).click();
  await expect(page.getByRole('slider', { name: 'Inicio de Reel', exact: true })).toHaveAttribute('aria-valuenow', '70');
  await expect(end).toHaveAttribute('aria-valuenow', '100');
});

test('removing a preset preserves the montage and can be undone', async ({ page }) => {
  await page.getByRole('button', { name: 'Estilo', exact: true }).click();
  await page.getByRole('button', { name: /Rock Galego/ }).click();
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.visualStyle)).toBe('rock-galego');
  await page.getByRole('button', { name: 'Quitar estilo preparado', exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.visualStyle)).toBe('default');
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.background.type)).toBe('images');
  await page.keyboard.press('Control+z');
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.visualStyle)).toBe('rock-galego');
});

test.describe('phone', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test('mobile exposes Reels and does not restore a cleared style on export', async ({ page }) => {
  await page.getByRole('button', { name: 'Estilo', exact: true }).click();
  await page.getByRole('button', { name: 'Quitar estilo preparado', exact: true }).click();
  await page.getByRole('button', { name: /Rock Galego/ }).click();
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.visualStyle)).toBe('rock-galego');
  await page.getByRole('button', { name: 'Quitar estilo preparado', exact: true }).click();
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reels', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reels', exact: true }).click();
  await page.screenshot({ path: 'test-results/reel-mobile.png', animations: 'disabled' });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Crear MP4 para móvil', exact: true }).click();
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.visualStyle)).toBe('default');
});

});


test('guided Reel offers a 30-second selection and keeps exact boundary edits', async ({ page }) => {
  await page.getByRole('button', { name: 'Reel', exact: true }).click();
  const guide = reelGuide(page);
  const start = guide.getByRole('slider', { name: 'Inicio del fragmento', exact: true });
  const end = guide.getByRole('slider', { name: 'Final del fragmento', exact: true });
  await expect(end).toHaveAttribute('aria-valuenow', '30');
  await guide.getByRole('button', { name: 'Usar este fragmento', exact: true }).click();
  await expect(guide.getByLabel('Portada del fragmento (opcional)')).toBeVisible();
  await moveFragmentBoundary(start, 2);
  await moveFragmentBoundary(end, 7);
  await guide.getByRole('button', { name: '6. Exportar', exact: true }).click();
  await expect(guide).toContainText('2.0–7.0 s · 5.0 s');
  await guide.getByRole('button', { name: '2. Fragmento', exact: true }).click();
  await expect(start).toHaveAttribute('aria-valuenow', '2');
  await expect(page.getByRole('button', { name: 'Seleccionar Reel', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('slider', { name: 'Inicio de Reel', exact: true })).toHaveAttribute('aria-valuenow', '2');
});

test('video guide allows manual editing and format selection', async ({ page }) => {
  const guide = page.getByRole('region', { name: 'Creación guiada de vídeo' });
  await guide.getByRole('button', { name: 'Editar manualmente' }).click();
  await expect(guide.getByRole('button', { name: '1. Audio' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Estilo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quitar estilo preparado', exact: true })).toBeVisible();
  await guide.getByRole('button', { name: 'Abrir guía' }).click();
  await guide.getByRole('button', { name: '3. Formato', exact: true }).click();
  await guide.getByRole('button', { name: 'Horizontal · 16:9' }).click();
  await expect(guide.getByRole('button', { name: 'Horizontal · 16:9' })).toHaveAttribute('aria-pressed', 'true');
  await guide.getByRole('button', { name: '5. Exportar', exact: true }).click();
  await guide.getByRole('button', { name: 'Revisar y exportar vídeo' }).click();
  await expect(page.getByRole('dialog')).toContainText('Duración completa');
});


test('video guide offers optional lyrics between audio and format and imports TXT and timed LRC', async ({ page }) => {
  await page.evaluate(async () => {
    const key = 'sonceibe-projects-v2:owner';
    const projects = await window.studioTest.savedProjects();
    projects[0].settings.lyrics = [];
    await window.studioTest.saveRecentProjects(key, projects);
  });
  await page.reload();
  await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
  const guide = page.getByRole('region', { name: 'Creación guiada de vídeo' });
  await expect(page.locator('.studio-topbar input[type="file"]')).toHaveCount(0);
  await guide.getByLabel('Archivo de audio de la guía').evaluate(async (input: HTMLInputElement) => {
    const audio = await window.studioTest.getProjectAudio('owner', 'fixture');
    if (!audio) throw new Error('Missing fixture audio');
    const selection = new DataTransfer();
    selection.items.add(new File([audio], 'guia.wav', { type: 'audio/wav' }));
    input.files = selection.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(guide.getByText('Audio listo: guia.wav')).toBeVisible();
  await guide.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(guide.getByRole('button', { name: '2. Letra', exact: true })).toHaveAttribute('aria-current', 'step');
  await guide.getByRole('button', { name: 'Continuar sin letra', exact: true }).click();
  await expect(guide.getByRole('button', { name: '3. Formato', exact: true })).toHaveAttribute('aria-current', 'step');
  await guide.getByRole('button', { name: '2. Letra', exact: true }).click();
  await guide.getByLabel('Archivo de letra de la guía').setInputFiles({ name: 'letra.txt', mimeType: 'text/plain', buffer: Buffer.from('[Am] Unha frase\nOutra frase') });
  await expect(guide.getByRole('status')).toContainText('Letra cargada: 2 frases');
  await guide.getByRole('button', { name: 'Sincronizar letra con la canción', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Sincronizar letra con la música' })).toBeVisible();
  await page.keyboard.press('Escape');
  await guide.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(guide.getByRole('button', { name: '3. Formato', exact: true })).toHaveAttribute('aria-current', 'step');
  await guide.getByRole('button', { name: '2. Letra', exact: true }).click();
  await guide.getByLabel('Archivo de letra de la guía').setInputFiles({ name: 'letra.lrc', mimeType: 'text/plain', buffer: Buffer.from('[00:02.00]Letra con tempo') });
  await expect(guide.getByRole('status')).toContainText('Letra cargada: 1 frase.');
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings.lyrics[0].start)).toBe(2);
  await guide.getByRole('button', { name: 'Abrir editor de letra', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Letra 1', exact: true })).toContainText('Letra con tempo');
  await page.getByRole('button', { name: 'Cargar archivo desde la guía', exact: true }).click();
  await expect(guide.getByRole('button', { name: '2. Letra', exact: true })).toHaveAttribute('aria-current', 'step');
});

test('Reel lyrics sync only the selected audio and persist separately from project lyrics', async ({ page }) => {
  const guide = await chooseReelFragment(page, 40, 43);
  await guide.getByRole('button', { name: '3. Letra', exact: true }).click();
  await guide.getByRole('button', { name: 'Letra sólo para este Reel' }).click();
  await guide.getByLabel('Frases del Reel', { exact: true }).fill('Frase exclusiva');
  await guide.getByRole('button', { name: 'Preparar frases', exact: true }).click();
  await guide.getByRole('button', { name: 'Sincronizar sólo este fragmento' }).click();
  await expect.poll(async () => parseFloat(await guide.getByLabel('Posición de sincronización').innerText())).toBeGreaterThan(0);
  await guide.getByRole('button', { name: 'Marcar entrada de frase' }).click();
  await expect(guide.getByRole('button', { name: 'Marcar final y terminar' })).toBeVisible();
  await expect(guide.getByRole('button', { name: 'Sincronizar sólo este fragmento' })).toBeVisible({ timeout: 6000 });
  await downloadDesktopReel(await openReelExport(page));
  const saved = await page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings);
  expect(saved.lyrics[0].text).toBe('Primera frase');
  expect(saved.lyrics[1].start).toBe(110);
  expect(saved.reel!.lyrics![0]).toMatchObject({ text: 'Frase exclusiva', end: 3 });
  expect(saved.reel!.lyrics![0].start).toBeLessThan(3);
  await page.reload(); await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
  await page.getByRole('button', { name: 'Reel', exact: true }).click();
  await guide.getByRole('button', { name: '3. Letra', exact: true }).click();
  await expect(guide.getByLabel('Frases del Reel', { exact: true })).toHaveValue('Frase exclusiva');
  await guide.getByRole('button', { name: 'Usar letra del proyecto' }).click();
  await expect(guide.getByText('No hay letra sincronizada en este fragmento.', { exact: false })).toBeVisible();
});


test('fragment boundaries and playback preserve an arbitrary Reel length', async ({ page }) => {
  const guide = await chooseReelFragment(page, 50.01, 83.71);
  const seek = guide.getByLabel('Posición dentro del fragmento');
  await expect(seek).toHaveAttribute('min', '50.01');
  await expect(seek).toHaveAttribute('max', '83.71');
  await seek.fill('51');
  await expect(seek).toHaveValue('51');
  await moveFragmentBoundary(guide.getByRole('slider', { name: 'Final del fragmento', exact: true }), 52.71);
  await guide.getByRole('button', { name: 'Escuchar fragmento', exact: true }).click();
  await expect(guide.getByRole('button', { name: 'Parar fragmento', exact: true })).toBeVisible();
  await expect(guide.getByRole('button', { name: 'Escuchar fragmento', exact: true })).toBeVisible({ timeout: 6000 });
  const download = await downloadDesktopReel(await openReelExport(page));
  const video = await inspectReelDownload(page, download);
  expect(video.duration).toBeGreaterThan(2.5);
  expect(video.duration).toBeLessThan(3);
});


test('guided and advanced Reel editing share lyrics, range and full-song selection', async ({ page }) => {
  const guide = await chooseReelFragment(page, 40, 45);
  await guide.getByRole('button', { name: '3. Letra', exact: true }).click();
  await guide.getByRole('button', { name: 'Letra sólo para este Reel' }).click();
  await guide.getByLabel('Frases del Reel', { exact: true }).fill('Letra desde la guía');
  await guide.getByRole('button', { name: 'Preparar frases', exact: true }).click();
  await page.getByRole('button', { name: 'Letra', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Editor avanzado · Letra del Reel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Seleccionar Reel', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('slider', { name: 'Inicio de Reel', exact: true })).toHaveAttribute('aria-valuenow', '40');
  const advancedLyrics = page.getByRole('region', { name: 'Letra del Reel', exact: true });
  await advancedLyrics.getByText('Ajustar tiempos manualmente · segundos dentro del Reel').click();
  await advancedLyrics.getByLabel('Texto frase 1 del Reel').fill('Editada a mano');
  await advancedLyrics.getByLabel('Inicio frase 1 del Reel').fill('1');
  await advancedLyrics.getByLabel('Fin frase 1 del Reel').fill('4');
  await page.getByRole('button', { name: 'Continuar con la guía paso a paso', exact: true }).click();
  await guide.getByRole('button', { name: '3. Letra', exact: true }).click();
  await expect(guide.getByLabel('Frases del Reel', { exact: true })).toHaveValue('Editada a mano');
  await guide.getByText('Ajustar tiempos manualmente · segundos dentro del Reel').click();
  await expect(guide.getByLabel('Inicio frase 1 del Reel')).toHaveValue('1');
  await page.getByText('Vista y edición', { exact: true }).click();
  await page.getByRole('button', { name: 'Canción completa', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Seleccionar Reel', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('slider', { name: 'Inicio de Reel', exact: true })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Letra 1', exact: true })).toContainText('Primera frase');
  await page.getByRole('button', { name: 'Reel', exact: true }).click();
  await expect(guide.getByRole('slider', { name: 'Inicio del fragmento', exact: true })).toHaveAttribute('aria-valuenow', '40');
  await moveFragmentBoundary(guide.getByRole('slider', { name: 'Final del fragmento', exact: true }), 46);
  await guide.getByRole('button', { name: '3. Letra', exact: true }).click();
  await expect(guide.getByLabel('Frases del Reel', { exact: true })).toHaveValue('Editada a mano');
  await expect(page.getByRole('slider', { name: 'Final de Reel', exact: true })).toHaveAttribute('aria-valuenow', '46');
  await page.reload(); await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Seleccionar Reel', exact: true })).toHaveAttribute('aria-pressed', 'true');
});


test.describe('simple mobile editing', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('Reels only exposes guided steps and retains its settings after reload', async ({ page }) => {
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    await page.getByRole('button', { name: 'Reels', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('navigation', { name: 'Pasos del Reel' })).toBeVisible();
    await expect(page.getByRole('button', { name: /avanzad|Ajustar manualmente|Editar diseño a mano|Volver a la guía/ })).toHaveCount(0);
    await dialog.getByLabel('Inicio (segundos)').fill('40');
    await dialog.getByLabel('Fin (segundos)').fill('45');
    await dialog.getByRole('button', { name: 'Continuar', exact: true }).click();
    await dialog.getByRole('button', { name: 'Letra sólo para este Reel' }).click();
    await dialog.getByLabel('Frases del Reel', { exact: true }).fill('Frase desde el móvil');
    await dialog.getByRole('button', { name: 'Preparar frases', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Sincronizar sólo este fragmento' })).toBeVisible();
    await expect(dialog.getByText('Ajustar tiempos manualmente', { exact: false })).toHaveCount(0);
    await expect(dialog.getByLabel('Inicio frase 1 del Reel')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(dialog.getByLabel('Resumen del Reel')).toContainText('40.0–45.0');
    await page.keyboard.press('Escape');
    await page.reload(); await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    await page.getByRole('button', { name: 'Reels', exact: true }).click();
    await expect(dialog.getByLabel('Inicio (segundos)')).toHaveValue('40');
    await dialog.getByRole('button', { name: '2. Diseño', exact: true }).click();
    await expect(dialog.getByLabel('Frases del Reel', { exact: true })).toHaveValue('Frase desde el móvil');
    await page.screenshot({ path: 'test-results/reel-mobile-guided.png', animations: 'disabled' });
  });
});


test.describe('mobile music player', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('loaded music can be played, paused and stopped from any guided step', async ({ page }) => {
    const player = page.getByRole('region', { name: 'Escuchar proyecto', exact: true });
    await expect(player.getByRole('button', { name: 'Escuchar', exact: true })).toBeEnabled();
    await player.getByRole('button', { name: 'Escuchar', exact: true }).click();
    await expect(player.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
    await expect.poll(() => player.getByLabel('Tiempo de escucha').innerText()).not.toBe('0:00');
    await page.getByRole('button', { name: 'Estilo', exact: true }).click();
    await expect(player.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
    await player.getByRole('button', { name: 'Pausar', exact: true }).click();
    await expect(player.getByRole('button', { name: 'Escuchar', exact: true })).toBeVisible();
    await player.getByRole('button', { name: 'Detener música', exact: true }).click();
    await expect(player.getByLabel('Tiempo de escucha')).toHaveText('0:00');
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    await expect(player.getByRole('button', { name: 'Escuchar', exact: true })).toBeInViewport();
    await page.screenshot({ path: 'test-results/mobile-music-player.png', animations: 'disabled' });
  });
});


test('audio stays usable when changing Reel, full song and responsive mobile view', async ({ page }) => {
  await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
  await expect.poll(() => page.getByLabel('Tiempo de reproducción').innerText()).not.toBe('00:00:00');
  await page.setViewportSize({ width: 390, height: 844 });
  const player = page.getByRole('region', { name: 'Escuchar proyecto', exact: true });
  await expect(player.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
  await player.getByRole('button', { name: 'Pausar', exact: true }).click();
  await expect(player.getByRole('button', { name: 'Escuchar', exact: true })).toBeVisible();
  await player.getByRole('button', { name: 'Escuchar', exact: true }).click();
  const before = await player.getByLabel('Tiempo de escucha').innerText();
  await expect.poll(() => player.getByLabel('Tiempo de escucha').innerText()).not.toBe(before);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Detener', exact: true }).click();
  await chooseReelFragment(page, 40, 43);
  if (await page.locator('details').filter({ has: page.getByText('Vista y edición', { exact: true }) }).getAttribute('open') === null) await page.getByText('Vista y edición', { exact: true }).click();
  await page.getByRole('button', { name: 'Canción completa', exact: true }).click();
  await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
  await expect.poll(() => page.getByLabel('Tiempo de reproducción').innerText()).not.toBe('00:00:00');
  if (await page.locator('details').filter({ has: page.getByText('Vista y edición', { exact: true }) }).getAttribute('open') === null) await page.getByText('Vista y edición', { exact: true }).click();
  await page.getByRole('button', { name: 'Reel · 40.0–43.0 s', exact: true }).click();
  await page.getByRole('button', { name: 'Reproducir', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible();
  await expect.poll(() => page.getByLabel('Tiempo de reproducción').innerText()).not.toBe('00:40:00');
});


test('advanced lyrics mark Reel boundaries directly and update the normal timeline', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Canción completa', exact: true })).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Zona segura', exact: true })).not.toBeVisible();
  await page.getByRole('button', { name: 'Letra', exact: true }).click();
  await page.getByRole('button', { name: 'Empezar Reel en Primera frase', exact: true }).click();
  await page.getByRole('button', { name: 'Terminar Reel en Primera frase', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Corte del Reel desde la letra' })).toContainText('2.00–6.00 s');
  await expect(page.getByRole('slider', { name: 'Inicio de Reel', exact: true })).toHaveAttribute('aria-valuenow', '2');
  await expect(page.getByRole('slider', { name: 'Final de Reel', exact: true })).toHaveAttribute('aria-valuenow', '6');
  const seek = page.getByRole('slider', { name: 'Buscar posición para el corte del Reel', exact: true });
  await seek.press('Home'); await seek.press('ArrowRight');
  await page.getByRole('button', { name: 'Marcar inicio en la posición actual' }).click();
  await expect(page.getByRole('slider', { name: 'Inicio de Reel', exact: true })).toHaveAttribute('aria-valuenow', '0.01');
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Final de Reel', exact: true })).toHaveAttribute('aria-valuenow', '6');
  await page.getByText('Vista y edición', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Zona segura', exact: true })).toBeVisible();
});
