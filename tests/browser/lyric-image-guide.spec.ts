import { expect, test } from '@playwright/test';

const photos = ['#b52e32', '#287cc7'].map((color, index) => ({
  name: `Foto ${index + 1}.svg`,
  mimeType: 'image/svg+xml',
  buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40"><rect width="60" height="40" fill="${color}" /></svg>`),
}));

for (const mobile of [false, true]) {
  test.describe(mobile ? 'mobile' : 'desktop', () => {
    if (mobile) test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    test('opens the file picker directly and offers multiple new photos in the following guide steps', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(async () => {
        await window.studioTest.seed();
        const key = 'sonceibe-projects-v2:owner';
        const projects = JSON.parse(localStorage.getItem(key)!);
        const settings = projects[0].settings;
        Object.assign(settings.background, { images: [], imageClips: [], photoClips: [], imageUrl: '' });
        localStorage.setItem(key, JSON.stringify(projects));
      });
      await page.goto('/?ui');
      await page.getByRole('button', { name: 'Abrir Prueba Studio', exact: true }).click();
      await page.getByRole('button', { name: mobile ? 'Formato' : '3. Formato', exact: true }).click();
      const guide = page.getByRole('region', { name: 'Ilustrar canción paso a paso' });
      const pickerReady = page.waitForEvent('filechooser');
      await guide.getByRole('button', { name: 'Ilustrar canción paso a paso' }).click();
      const picker = await pickerReady;
      expect(picker.isMultiple()).toBe(true);
      await picker.setFiles(photos);
      const options = guide.getByLabel('Imagen del proyecto').locator('option');
      await expect(options).toHaveText(['Elige una imagen', 'Foto 1.svg', 'Foto 2.svg']);
      await expect(guide.getByLabel('Imagen del proyecto')).toHaveValue('0');
      const saved = () => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings);
      await expect.poll(saved).toMatchObject({
        illustrationImages: [{ name: 'Foto 1.svg' }, { name: 'Foto 2.svg' }],
        background: { images: [], photoClips: [] },
      });
      const [first, second] = (await saved()).illustrationImages!;
      await guide.getByRole('button', { name: 'Insertar y continuar', exact: true }).click();
      await expect(guide.getByRole('heading')).toHaveText('Introducción · Imagen 2 de 2');
      await guide.getByLabel('Imagen del proyecto').selectOption({ label: 'Foto 2.svg' });
      await guide.getByRole('button', { name: 'Insertar y continuar', exact: true }).click();
      await expect.poll(async () => (await saved()).background.photoClips?.map(clip => clip.url)).toEqual([first.url, second.url]);
    });

    test('keeps photos selected before loading the song and uses them once the guide can start', async ({ page }) => {
      await page.goto('/');
      const original = await page.evaluate(async () => {
        await window.studioTest.seed();
        const key = 'sonceibe-projects-v2:owner';
        const projects = JSON.parse(localStorage.getItem(key)!);
        const project = projects[0];
        project.id = 'pending-song';
        const settings = project.settings;
        const song = { audioDuration: settings.audioDuration, lyrics: settings.lyrics };
        Object.assign(settings, { audioUrl: '', audioName: '', audioDuration: 0, lyrics: [] });
        Object.assign(settings.background, { images: [], imageClips: [], photoClips: [], imageUrl: '' });
        localStorage.setItem(key, JSON.stringify(projects));
        return song;
      });
      const openGuide = async () => {
        await page.getByRole('button', { name: 'Abrir Prueba Studio', exact: true }).click();
        await page.getByRole('button', { name: mobile ? 'Formato' : '3. Formato', exact: true }).click();
      };
      await page.goto('/?ui');
      await openGuide();
      const guide = page.getByRole('region', { name: 'Ilustrar canción paso a paso' });
      const pickerReady = page.waitForEvent('filechooser');
      await guide.getByRole('button', { name: 'Ilustrar canción paso a paso' }).click();
      await (await pickerReady).setFiles(photos);
      await expect(guide.getByRole('status')).toHaveText('2 imágenes disponibles');
      const saved = () => page.evaluate(async () => (await window.studioTest.savedProjects())[0].settings);
      await expect.poll(saved).toMatchObject({ audioDuration: 0, illustrationImages: [{ name: 'Foto 1.svg' }, { name: 'Foto 2.svg' }] });
      await page.reload();
      await openGuide();
      await expect(guide.getByRole('status')).toHaveText('2 imágenes disponibles');

      await page.evaluate(async song => {
        const projects = await window.studioTest.savedProjects();
        const project = projects[0];
        const audio = (await window.studioTest.getProjectAudio('owner', 'fixture'))!;
        await window.studioTest.saveProjectAudio('owner', project.id, audio);
        Object.assign(project.settings, song, { audioUrl: 'sonceibe-local://audio', audioName: audio.name });
        await window.studioTest.saveRecentProjects('sonceibe-projects-v2:owner', projects);
      }, original);
      await page.reload();
      await openGuide();
      await guide.getByRole('button', { name: 'Ilustrar canción paso a paso' }).click();
      await expect(guide.getByRole('heading')).toHaveText('Introducción · Imagen 1 de 2');
      await expect(guide.getByLabel('Imagen del proyecto').locator('option')).toHaveText(['Elige una imagen', 'Foto 1.svg', 'Foto 2.svg']);
    });

    test('walks through the intro, blocks of four lyrics, and ending with optional images', async ({ page }) => {
      await page.goto('/');
      const image = await page.evaluate(async () => {
        await window.studioTest.seed();
        const key = 'sonceibe-projects-v2:owner';
        const projects = JSON.parse(localStorage.getItem(key)!);
        const settings = projects[0].settings;
        settings.background.photoClips = [];
        settings.lyrics = Array.from({ length: 6 }, (_, index) => ({
          id: String(index),
          text: `Verso ${index + 1}`,
          start: 4 + index * 6,
          end: index === 5 ? settings.audioDuration : 8 + index * 6,
        }));
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 80;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#12ee34';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL();
        settings.background.images.push(url);
        localStorage.setItem(key, JSON.stringify(projects));
        return url;
      });
      await page.goto('/?ui');
      await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
      await page.getByRole('button', { name: mobile ? 'Formato' : '3. Formato', exact: true }).click();
      const guide = page.getByRole('region', { name: 'Ilustrar canción paso a paso' });
      await guide.getByRole('button', { name: 'Ilustrar canción paso a paso' }).click();
      const heading = guide.getByRole('heading');
      const insert = guide.getByRole('button', { name: 'Insertar y continuar' });
      await expect(heading).toHaveText('Introducción · Imagen 1 de 2');
      await guide.getByLabel('Imagen del proyecto').selectOption({ label: 'Imagen 2 de Formato' });
      await guide.getByRole('button', { name: 'Previsualizar tramo' }).click();
      const preview = guide.getByLabel('Vista previa del tramo');
      await expect.poll(() => preview.evaluate(canvas => {
        const frame = canvas as HTMLCanvasElement;
        const [r, g, b] = frame.getContext('2d')!.getImageData(frame.width / 4, frame.height / 2, 1, 1).data;
        return r < 50 && g > 200 && b < 90;
      })).toBe(true);
      await expect(preview).toHaveCount(0, { timeout: 5000 });
      await expect(page.getByLabel(mobile ? 'Posición de la música' : 'Posición del reproductor')).toHaveValue('2');
      await expect(heading).toHaveText('Introducción · Imagen 1 de 2');
      expect(await page.evaluate(async () => (
        (await window.studioTest.savedProjects())[0].settings.background.photoClips ?? []
      ).length)).toBe(0);
      await insert.click();
      await expect(heading).toHaveText('Introducción · Imagen 2 de 2');
      await guide.getByRole('button', { name: 'Saltar', exact: true }).click();
      await expect(heading).toHaveText('Líneas 1–4');
      await expect(guide.getByRole('listitem')).toHaveText(['Verso 1', 'Verso 2', 'Verso 3', 'Verso 4']);
      await insert.click();
      await expect(heading).toHaveText('Líneas 5–6');
      await insert.click();
      await expect(heading).toHaveText('Final · Imagen 1 de 2');
      await insert.click();
      await expect(heading).toHaveText('Final · Imagen 2 de 2');
      await insert.click();
      await expect(guide.getByRole('button', { name: 'Ilustrar canción paso a paso' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Ajustar foto 1', exact: true })).toBeVisible();

      await expect.poll(() => page.evaluate(async () => {
        const clips = (await window.studioTest.savedProjects())[0].settings.background.photoClips ?? [];
        return clips.map(({ start, end, url }) => [start, end, url]);
      })).toEqual([[0, 2, image], [4, 28, image], [28, 116, image], [116, 118, image], [118, 120, image]]);
    });

    test('suggests the first confirmed image for an unaligned refrain and allows confirming, changing and skipping', async ({ page }) => {
      await page.goto('/');
      const { original, alternative } = await page.evaluate(async () => {
        await window.studioTest.seed();
        const key = 'sonceibe-projects-v2:owner';
        const projects = JSON.parse(localStorage.getItem(key)!);
        const settings = projects[0].settings;
        const chorus = ['Volvemos cantar', 'Baixo as estrelas', 'Xuntos no camiño', 'Cara ao mar'];
        const repeated = ['[D] volvemos cantar!', 'Baixo as estrelas.', '[G] Xuntos no camino', 'Cara ao mar'];
        settings.lyrics = [
          'Comeza a viaxe', ...chorus, 'Sobes a montaña', ...repeated,
          'O vento fala', ...chorus, 'A pé do faro', ...chorus,
        ].map((text, index) => ({ id: String(index), text, start: 4 + index * 5, end: 8 + index * 5 }));
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 20;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#22ee44';
        ctx.fillRect(0, 0, 20, 20);
        const original = canvas.toDataURL();
        const alternative = settings.background.images[0];
        settings.background.images.push(original);
        settings.background.photoClips = [];
        localStorage.setItem(key, JSON.stringify(projects));
        return { original, alternative };
      });
      await page.goto('/?ui');
      await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
      await page.getByRole('button', { name: mobile ? 'Formato' : '3. Formato', exact: true }).click();
      const guide = page.getByRole('region', { name: 'Ilustrar canción paso a paso' });
      const skip = guide.getByRole('button', { name: 'Saltar', exact: true });
      const insert = guide.getByRole('button', { name: 'Insertar y continuar', exact: true });
      const confirm = guide.getByRole('button', { name: 'Confirmar imagen y continuar' });
      const image = guide.getByLabel('Imagen del proyecto');
      await guide.getByRole('button', { name: 'Ilustrar canción paso a paso' }).click();
      for (let index = 0; index < 3; index++) await skip.click();
      await expect(guide.getByRole('heading')).toHaveText('Líneas 2–5');
      await image.selectOption({ label: 'Imagen 2 de Formato' });
      await insert.click();
      await image.selectOption({ label: 'Imagen 1 de Formato' });
      await skip.click();
      await expect(guide.getByRole('status')).toContainText('Estribillo repetido');
      await expect(guide.getByAltText('Imagen elegida')).toHaveAttribute('src', original);
      await confirm.click();
      await skip.click();
      await expect(guide.getByAltText('Imagen elegida')).toHaveAttribute('src', original);
      await image.selectOption({ label: 'Imagen 1 de Formato' });
      await insert.click();
      await skip.click();
      await expect(guide.getByAltText('Imagen elegida')).toHaveAttribute('src', original);
      await skip.click();
      await expect(guide.getByRole('heading')).toHaveText('Final · Imagen 1 de 2');

      await expect.poll(() => page.evaluate(async () => {
        const clips = (await window.studioTest.savedProjects())[0].settings.background.photoClips ?? [];
        return clips.map(({ start, url }) => [start, url]);
      })).toEqual([[9, original], [34, original], [59, alternative]]);
    });
  });
}
