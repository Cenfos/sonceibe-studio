import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { createDefaultProjectSettings, type Project } from '../../lib/types';

const cover = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="2" height="2"%3E%3Cpath fill="red" d="M0 0h2v2H0z"/%3E%3C/svg%3E';
const background = cover.replace('red', 'blue');
const firstPhoto = { id: 'primera', url: background, start: 5, end: 10 };
const laterPhoto = { id: 'segunda', url: cover, start: 15, end: 20 };

function libraryProject(index: number): Project {
  const settings = createDefaultProjectSettings();
  settings.title = `Canción ${index}`;
  settings.updatedAt += index;
  if (index <= 2) settings.background = { ...settings.background, type: 'image', imageUrl: background };
  if (index === 1) settings.reel = { start: 0, end: 15, coverUrl: cover, showLyrics: true, showTitle: true };
  if (index === 4) settings.background.photoClips = [laterPhoto, firstPhoto];
  if (index === 5) settings.background = { ...settings.background, type: 'images', imageMode: 'manual', imageClips: [laterPhoto, firstPhoto] };
  if (index === 6) settings.background = { ...settings.background, type: 'images', images: ['data:image/png;base64,YnJva2Vu', background] };
  if (index === 7) settings.background = { ...settings.background, type: 'images', images: [background, cover] };
  return { id: `library-${index}`, settings };
}

test('lists all projects in a selected folder and uses their saved covers', async ({ page }, testInfo) => {
  const folder = testInfo.outputPath('proyectos');
  await mkdir(join(folder, 'otra-carpeta'), { recursive: true });
  for (let index = 1; index <= 8; index++) {
    const directory = index % 2 ? folder : join(folder, 'otra-carpeta');
    const payload = { format: 'sonceibe-studio', version: 1, project: libraryProject(index), audioDataUrl: null };
    await writeFile(join(directory, `proyecto-${index}.scs`), JSON.stringify(payload));
  }
  await writeFile(join(folder, 'incompleto.scs'), '{}');

  await page.goto('/?ui');
  const deviceTab = page.getByRole('tab', { name: 'En este dispositivo' });
  await deviceTab.click();
  const library = page.getByRole('tabpanel', { name: 'En este dispositivo' });
  await library.getByLabel('Carpeta con proyectos .scs').setInputFiles(folder);
  await expect(library.getByRole('heading', { level: 3 })).toHaveCount(8);
  const reelImage = library.getByRole('button', { name: 'Abrir Canción 1', exact: true }).locator('img');
  await expect(reelImage).toHaveAttribute('src', cover);
  await expect.poll(() => reelImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(library.getByRole('button', { name: 'Abrir Canción 2', exact: true }).locator('img')).toHaveAttribute('src', background);
  await expect(library.getByRole('button', { name: 'Abrir Canción 3', exact: true }).locator('img')).toHaveCount(0);
  for (const index of [4, 5, 6, 7]) {
    const image = library.getByRole('button', { name: `Abrir Canción ${index}`, exact: true }).locator('img');
    await expect(image).toHaveAttribute('src', background);
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  await library.getByRole('button', { name: 'Abrir Canción 1', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Canción 1');
  await page.getByRole('button', { name: 'Volver al inicio de SonCeibe Studio', exact: true }).click();
  await expect(deviceTab).toHaveAttribute('aria-selected', 'true');
  await expect(library.getByRole('heading', { level: 3 })).toHaveCount(8);
  await page.getByRole('tab', { name: 'En Studio' }).click();
  await expect(page.getByRole('button', { name: 'Abrir Canción 1', exact: true }).locator('img')).toHaveAttribute('src', cover);
});

test('lists workspace backups outside recents and opens them without creating another workspace copy', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async projects => {
    const root = await navigator.storage.getDirectory();
    const app = await root.getDirectoryHandle('SonCeibe Studio', { create: true });
    const users = await app.getDirectoryHandle('users', { create: true });
    const owner = await users.getDirectoryHandle('owner', { create: true });
    const directory = await owner.getDirectoryHandle('projects', { create: true });
    for (const project of projects) {
      const backup = await directory.getDirectoryHandle(project.id, { create: true });
      const writable = await (await backup.getFileHandle('project.json', { create: true })).createWritable();
      await writable.write(JSON.stringify({ project }));
      await writable.close();
    }
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('sonceibe-studio-workspace-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('handles', { keyPath: 'userId' });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('handles', 'readwrite');
        tx.objectStore('handles').put({ userId: 'owner', handle: root, updatedAt: Date.now() });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      };
    });
  }, Array.from({ length: 8 }, (_, index) => libraryProject(index + 1)));

  await page.goto('/?ui');
  await page.getByRole('tab', { name: 'En este dispositivo' }).click();
  const library = page.getByRole('tabpanel', { name: 'En este dispositivo' });
  await expect(library.getByRole('heading', { level: 3 })).toHaveCount(8);
  expect(await page.evaluate(() => window.studioTest.savedProjects())).toHaveLength(0);
  await library.getByRole('button', { name: 'Abrir Canción 1', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Canción 1');
  expect((await page.evaluate(() => window.studioTest.savedProjects())).map(project => project.id)).toEqual(['library-1']);
  await page.getByRole('button', { name: 'Volver al inicio de SonCeibe Studio', exact: true }).click();
  await expect(library.getByRole('heading', { level: 3 })).toHaveCount(8);
});
