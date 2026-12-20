import { expect, type Download, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export const reelGuide = (page: Page) => page.getByRole('region', { name: 'Creación guiada de vídeo' });

export async function moveFragmentBoundary(slider: Locator, seconds: number) {
  const current = await slider.getAttribute('aria-valuenow');
  if (current === null) throw new Error('The fragment boundary has no current value');
  let distance = Math.round((seconds - Number(current)) * 100);
  const direction = distance < 0 ? 'ArrowLeft' : 'ArrowRight';
  distance = Math.abs(distance);
  await slider.focus();
  for (const [step, key] of [[50, `Shift+${direction}`], [10, direction], [1, `Alt+${direction}`]] as const) {
    while (distance >= step) {
      await slider.page().keyboard.press(key);
      distance -= step;
    }
  }
  await expect(slider).toHaveAttribute('aria-valuenow', String(seconds));
}

export async function chooseReelFragment(page: Page, start: number, end: number) {
  await page.getByRole('button', { name: 'Reel', exact: true }).click();
  const guide = reelGuide(page);
  await guide.getByRole('button', { name: '2. Fragmento', exact: true }).click();
  const startSlider = guide.getByRole('slider', { name: 'Inicio del fragmento', exact: true });
  const endSlider = guide.getByRole('slider', { name: 'Final del fragmento', exact: true });
  const position = guide.getByLabel('Situar fragmento de 30 segundos');
  const chooseAgain = guide.getByRole('button', { name: 'Elegir otro fragmento', exact: true });
  if (await chooseAgain.isVisible()) await chooseAgain.click();
  const maxStart = Number(await position.getAttribute('max'));
  if (maxStart > 0) await position.fill(String(Math.min(maxStart, Math.floor(start * 10) / 10)));
  await moveFragmentBoundary(endSlider, end);
  await moveFragmentBoundary(startSlider, start);
  await guide.getByRole('button', { name: 'Usar este fragmento', exact: true }).click();
  return guide;
}

export async function openReelExport(page: Page) {
  const guide = reelGuide(page);
  await guide.getByRole('button', { name: '6. Exportar', exact: true }).click();
  await guide.getByRole('button', { name: 'Revisar y exportar Reel', exact: true }).click();
  return page.getByRole('dialog', { name: 'Exportar contenido' });
}

export async function downloadDesktopReel(dialog: Locator) {
  const downloadReady = dialog.page().waitForEvent('download');
  await dialog.getByRole('button', { name: 'Crear Reel MP4', exact: true }).click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toMatch(/-reel.*\.mp4$/);
  expect(await download.failure()).toBeNull();
  await expect(dialog.getByText('Vídeo guardado correctamente')).toBeVisible();
  return download;
}

export async function inspectReelDownload(page: Page, download: Download, checkAudio = false) {
  const bytes = await readFile(await download.path());
  return page.evaluate(async ({ base64, checkAudio }) => {
    const data = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([data], { type: 'video/mp4' }));
    const video = document.createElement('video');
    try {
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('Invalid MP4'));
        video.src = url;
      });
      return {
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        audioRms: checkAudio ? await window.studioTest.videoSoundRms(url) : undefined,
      };
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }, { base64: bytes.toString('base64'), checkAudio });
}
