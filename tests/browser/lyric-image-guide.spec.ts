import { expect, test } from '@playwright/test';

for (const mobile of [false, true]) {
  test.describe(mobile ? 'mobile' : 'desktop', () => {
    if (mobile) test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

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
