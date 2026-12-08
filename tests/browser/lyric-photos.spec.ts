import { expect, test } from '@playwright/test';

for (const mobile of [false, true]) {
  test.describe(mobile ? 'mobile' : 'desktop', () => {
    if (mobile) test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    test('assigns a photo to a verse block and reuses it during playback', async ({ page }) => {
      await page.goto('/');
      const image = await page.evaluate(async () => {
        await window.studioTest.seed();
        const key = 'sonceibe-projects-v2:owner';
        const projects = JSON.parse(localStorage.getItem(key)!);
        const settings = projects[0].settings;
        settings.background.photoClips = [];
        settings.lyrics = ['Primera frase', 'Segunda frase', 'Estribillo', 'Última frase']
          .map((text, index) => ({ id: String(index), text, start: index * 6, end: index * 6 + 4 }));
        localStorage.setItem(key, JSON.stringify(projects));
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 80;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#12ee34';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return canvas.toDataURL().split(',')[1];
      });
      await page.goto('/?ui');
      await page.getByRole('heading', { name: 'Prueba Studio', exact: true }).click();
      const panel = page.getByRole('region', { name: 'Asignar imágenes a versos' });
      await page.getByRole('button', { name: 'Formato', exact: true }).click();
      await expect(panel).toBeVisible();
      await page.getByRole('button', { name: 'Letra', exact: true }).click();
      await page.getByRole('button', { name: 'Asignar imágenes a versos', exact: true }).click();
      await expect(panel).toBeVisible();

      const first = panel.getByLabel('Primer verso');
      const last = panel.getByLabel('Último verso');
      await first.selectOption('0');
      await last.selectOption('1');
      await expect(panel.getByText(/^2 versos/)).toBeVisible();
      await panel.getByLabel('Asignar imagen a los versos').setInputFiles({
        name: 'ilustracion.png',
        mimeType: 'image/png',
        buffer: Buffer.from(image, 'base64'),
      });
      await first.selectOption('2');
      await panel.getByLabel('Imagen ya usada').selectOption({ index: 1 });
      await panel.getByRole('button', { name: 'Reutilizar imagen' }).click();

      await expect.poll(() => page.evaluate(async () => {
        const clips = (await window.studioTest.savedProjects())[0].settings.background.photoClips ?? [];
        return { intervals: clips.map(({ start, end }) => [start, end]), sameImage: clips.length === 2 && clips[0].url === clips[1].url };
      })).toEqual({ intervals: [[0, 12], [12, 18]], sameImage: true });

      await panel.getByRole('button', { name: 'Reproducir desde aquí' }).click();
      await expect(page.getByRole('button', { name: mobile ? 'Pausar vista previa' : 'Pausar', exact: true })).toBeVisible();
      const preview = mobile
        ? page.getByRole('dialog', { name: 'Vista previa del proyecto' }).locator('canvas')
        : page.locator('.studio-preview-stage canvas');
      await expect.poll(() => preview.evaluate(canvas => {
        const { width, height } = canvas as HTMLCanvasElement;
        const ctx = (canvas as HTMLCanvasElement).getContext('2d')!;
        const [r, g, b] = ctx.getImageData(width * 0.25, height * 0.5, 1, 1).data;
        return r < 50 && g > 200 && b < 90;
      })).toBe(true);
    });
  });
}
