import { expect, test } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chooseReelFragment, downloadDesktopReel, openReelExport } from '../reel-ui';

test('the Windows home offers an update action and opens an editor that saves lyrics locally', async ({ page }) => {
  await page.addInitScript(() => {
    // Exercise the file-download fallback used when the system's save picker is unavailable.
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined });
  });
  await page.goto('/?ui');
  const updated = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Actualizar Studio', exact: true }).click();
  await updated;
  await page.getByRole('link', { name: 'Crear letras', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Crear letras', exact: true })).toBeVisible();
  await page.getByLabel('Título', { exact: true }).fill('Cantiga de proba');
  await page.getByRole('button', { name: 'Estrofa', exact: true }).click();
  const lyrics = page.getByLabel('Letra', { exact: true });
  await expect(lyrics).toHaveValue('[Estrofa]\n');
  await lyrics.press('Control+End');
  await lyrics.pressSequentially('O mar volve cantar');
  await page.reload();
  await expect(lyrics).toHaveValue('[Estrofa]\nO mar volve cantar');
  await page.context().setOffline(true);
  const downloadReady = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar en el PC', exact: true }).click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toBe('Cantiga de proba.txt');
  expect(await readFile(await download.path(), 'utf8')).toBe('[Estrofa]\nO mar volve cantar');
  await page.context().setOffline(false);
  await page.locator('#file').setInputFiles({ name: 'Alalá.lrc', mimeType: 'text/plain', buffer: Buffer.from('[00:02.30]Letra sincronizada') });
  await expect(lyrics).toHaveValue('[00:02.30]Letra sincronizada');
  await page.getByLabel('Abrir un borrador').selectOption({ label: 'Cantiga de proba' });
  await expect(lyrics).toHaveValue('[Estrofa]\nO mar volve cantar');
});

test('a saved export can be played, reopened as edits, or imported from a PC folder as video', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.evaluate(() => window.studioTest.seed());
  await page.goto('/?ui');
  await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
  await chooseReelFragment(page, 0, 2);
  const download = await downloadDesktopReel(await openReelExport(page));
  const filename = download.suggestedFilename();
  await page.reload();
  await page.getByRole('tab', { name: 'Vídeos guardados', exact: true }).click();
  await page.getByRole('button', { name: `Ver ${filename}`, exact: true }).click();
  const player = page.getByRole('dialog', { name: filename }).locator('video');
  await expect.poll(() => player.evaluate((video: HTMLVideoElement) => video.duration)).toBeGreaterThan(1.5);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Seguir editando', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Prueba Studio');

  const folder = testInfo.outputPath('videos');
  await mkdir(join(folder, 'ensayo'), { recursive: true });
  await download.saveAs(join(folder, 'ensayo', 'Ensayo.mp4'));
  await download.saveAs(join(folder, 'Segunda toma.mp4'));
  const soundOnly = await page.evaluate(async () => {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const output = audio.createMediaStreamDestination();
    oscillator.connect(output);
    const recorder = new MediaRecorder(output.stream, { mimeType: 'audio/webm' });
    const recording = new Promise<Blob>(resolve => { recorder.ondataavailable = event => resolve(event.data); });
    oscillator.start();
    recorder.start();
    await audio.resume();
    await new Promise(resolve => setTimeout(resolve, 200));
    recorder.stop();
    const blob = await recording;
    await audio.close();
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await writeFile(join(folder, 'Sin imagen.webm'), Buffer.from(soundOnly));
  await writeFile(join(folder, 'notas.txt'), 'Este archivo no es un vídeo.');
  await page.getByRole('button', { name: 'Volver al inicio de SonCeibe Studio', exact: true }).click();
  await page.getByLabel('Carpeta de vídeos', { exact: true }).setInputFiles(folder);
  const library = page.getByRole('tabpanel', { name: 'Vídeos guardados' });
  await expect(library.getByRole('status')).toContainText('4 vídeos disponibles');
  for (const name of [filename, 'Ensayo.mp4', 'Segunda toma.mp4']) {
    const card = library.getByRole('listitem').filter({ has: page.getByRole('button', { name: `Ver ${name}`, exact: true }) });
    await expect(card.locator('canvas')).toBeVisible();
    expect(await card.locator('canvas').evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext('2d')!.getImageData(0, 0, 1, 1).data[3]
    )).toBe(255);
  }
  const noImage = library.getByRole('listitem').filter({ hasText: 'Sin imagen.webm' });
  await expect(noImage.locator('canvas')).toBeHidden();
  await expect(noImage.locator('svg.lucide-film')).toBeVisible();
  await library.getByRole('searchbox', { name: 'Buscar vídeos' }).fill('ensayo');
  await expect(library.getByRole('status')).toContainText('1 de 4 vídeos');
  await page.getByRole('button', { name: 'Editar como vídeo', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Ensayo');
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects()).find(project => project.settings.title === 'Ensayo')?.settings.background.type)).toBe('video');
  await page.getByRole('button', { name: 'Volver al inicio de SonCeibe Studio', exact: true }).click();
  await expect(library.getByRole('status')).toContainText('4 vídeos disponibles');
  await library.getByRole('listitem').filter({ hasText: 'Segunda toma.mp4' })
    .getByRole('button', { name: 'Editar como vídeo', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Segunda toma');
});
