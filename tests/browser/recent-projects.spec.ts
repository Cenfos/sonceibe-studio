import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function seedRecents(page: Page, backedUp: number[] = [], count = 6) {
  await page.goto('/');
  await page.evaluate(() => window.studioTest.seed());
  await page.evaluate(async ({ backedUp, count }) => {
    const key = 'sonceibe-projects-v2:owner';
    const original = JSON.parse(localStorage.getItem(key)!)[0];
    const audio = await window.studioTest.getProjectAudio('owner', 'fixture');
    const projects = Array.from({ length: count }, (_, index) => ({
      id: `recent-${count - index}`, settings: { ...structuredClone(original.settings), title: `Proyecto ${count - index}`, updatedAt: Date.now() + count - index },
    }));
    if (audio) await window.studioTest.saveProjectAudio('owner', 'recent-1', audio);
    const copies = Object.fromEntries(projects.filter(project => backedUp.includes(Number(project.id.split('-')[1]))).map(project => [project.id, { updatedAt: project.settings.updatedAt, savedAt: Date.now() }]));
    await window.studioTest.saveRecentProjects(key, projects, copies);
    localStorage.removeItem(key);
  }, { backedUp, count });
  await page.goto('/?ui');
  await expect(page.getByRole('heading', { name: 'Proyecto 1', exact: true })).toBeVisible();
}

async function createProject(page: Page, title: string) {
  await page.getByRole('button', { name: 'Nuevo Proyecto', exact: true }).click();
  await page.getByLabel('Título de la canción (opcional)').fill(title);
  await page.getByRole('button', { name: 'Crear proyecto', exact: true }).click();
}

test('all six browser projects are visible after creating the sixth', async ({ page }) => {
  await seedRecents(page, [], 5);
  const recent = page.getByRole('tabpanel', { name: 'En Studio' });
  const createAnother = recent.getByRole('button', { name: 'Crear otro proyecto', exact: true });
  const existing = recent.getByRole('button', { name: /^Abrir Proyecto \d$/ });
  await expect(existing).toHaveCount(5);
  await expect(createAnother).toBeVisible();
  const image = existing.first().locator('img');
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await createAnother.click();
  await page.getByLabel('Título de la canción (opcional)').fill('Sexto proyecto');
  await page.getByRole('button', { name: 'Crear proyecto', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Sexto proyecto');
  await page.reload();
  await expect(recent.getByRole('heading', { level: 3 })).toHaveCount(6);
  await expect(createAnother).toHaveCount(0);
});

test('the seventh project can be cancelled and never silently evicts unsaved work', async ({ page }) => {
  await seedRecents(page);
  await createProject(page, 'Séptimo proyecto');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Proyecto 1');
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
  expect((await page.evaluate(() => window.studioTest.savedProjects())).map(project => project.id)).toContain('recent-1');
  await expect(page.getByRole('heading', { name: 'Proyecto 1', exact: true })).toBeVisible();
  await createProject(page, 'Séptimo proyecto');
  await dialog.getByRole('button', { name: 'Descartar cambios y retirar de recientes', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Séptimo proyecto');
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.savedProjects()).length)).toBe(6);
  expect((await page.evaluate(() => window.studioTest.savedProjects())).some(project => project.id === 'recent-1')).toBe(false);
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.getProjectAudio('owner', 'recent-1')) === null)).toBe(true);
});

test('a confirmed current copy can leave recent projects and its PC folder is preserved', async ({ page }) => {
  await seedRecents(page, [1]);
  // Use an actual browser filesystem handle as the connected PC-folder stand-in.
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const app = await root.getDirectoryHandle('SonCeibe Studio', { create: true });
    const users = await app.getDirectoryHandle('users', { create: true });
    const owner = await users.getDirectoryHandle('owner', { create: true });
    const projects = await owner.getDirectoryHandle('projects', { create: true });
    const old = await projects.getDirectoryHandle('recent-1', { create: true });
    const file = await old.getFileHandle('project.json', { create: true });
    const writable = await file.createWritable(); await writable.write('KEEP THIS PC COPY'); await writable.close();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('sonceibe-studio-workspace-v1', 1);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('handles', 'readwrite');
        tx.objectStore('handles').put({ userId: 'owner', handle: root, updatedAt: Date.now() });
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
      };
      request.onerror = () => reject(request.error);
    });
  });
  await createProject(page, 'Séptimo proyecto');
  await expect(page.locator('.studio-project-title')).toHaveText('Séptimo proyecto');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => page.evaluate(async () => (await window.studioTest.getProjectAudio('owner', 'recent-1')) === null)).toBe(true);
  expect(await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const app = await root.getDirectoryHandle('SonCeibe Studio');
    const users = await app.getDirectoryHandle('users'); const owner = await users.getDirectoryHandle('owner');
    const projects = await owner.getDirectoryHandle('projects'); const old = await projects.getDirectoryHandle('recent-1');
    return (await (await old.getFileHandle('project.json')).getFile()).text();
  })).toBe('KEEP THIS PC COPY');
});

test('download confirmation protects the oldest project and the saved file reopens with audio and photos', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true }));
  await seedRecents(page, [2]);
  await createProject(page, 'Séptimo proyecto');
  let downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar .scs y retirar de recientes', exact: true }).click();
  await downloading;
  await page.getByRole('button', { name: 'Volver sin confirmar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Límite de 6 proyectos recientes', exact: true })).toBeVisible();
  expect((await page.evaluate(() => window.studioTest.savedProjects())).some(project => project.id === 'recent-1')).toBe(true);
  downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar .scs y retirar de recientes', exact: true }).click();
  const downloaded = await downloading;
  const bytes = await readFile((await downloaded.path())!);
  const copy = JSON.parse(bytes.toString());
  expect(copy.project.settings.title).toBe('Proyecto 1');
  expect(copy.project.settings.background.photoClips[0].url).toMatch(/^data:image/);
  expect(copy.audioDataUrl).toMatch(/^data:audio/);
  await page.getByRole('button', { name: 'Sí, guardé la copia', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Séptimo proyecto');
  await page.getByRole('button', { name: 'Volver al inicio de SonCeibe Studio', exact: true }).click();
  await page.locator('input[accept=".scs,application/json"]').setInputFiles({ name: downloaded.suggestedFilename(), mimeType: 'application/json', buffer: bytes });
  await expect(page.locator('.studio-project-title')).toHaveText('Proyecto 1');
  await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeEnabled();
  const projects = await page.evaluate(() => window.studioTest.savedProjects());
  expect(projects).toHaveLength(6);
  expect(projects[0].settings.background.photoClips?.[0].placement).toEqual({ x: 25, y: 75, scale: 65 });
  expect(await page.evaluate(async id => (await window.studioTest.getProjectAudio('owner', id))!.size, projects[0].id)).toBeGreaterThan(1000);
});

test('saving to a chosen file marks only that revision and edits require a new copy', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: async () => ({ createWritable: async () => ({ write: async () => {}, close: async () => {} }) }) });
  });
  await seedRecents(page);
  await page.getByRole('heading', { name: 'Proyecto 1', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar proyecto .scs', exact: true }).click();
  await expect(page.getByText('Copia guardada en tu equipo', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Texto', exact: true }).click();
  await page.getByRole('switch', { name: 'Mostrar título en el vídeo', exact: true }).click();
  await expect(page.getByText('Sólo en este navegador', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Volver al inicio de SonCeibe Studio', exact: true }).click();
  await createProject(page, 'Séptimo proyecto');
  await expect(page.getByRole('dialog')).toContainText('Proyecto 1');
});
