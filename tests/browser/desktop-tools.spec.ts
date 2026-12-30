import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chooseReelFragment, downloadDesktopReel, openReelExport } from '../reel-ui';

async function lyricRowCapacity(column: Locator) {
  return column.evaluate(field => {
    const style = getComputedStyle(field);
    return Math.floor((field.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / parseFloat(style.lineHeight));
  });
}

async function openLyricsInSpanish(page: Page) {
  await page.goto('/studio/crear-letras.html');
  await page.locator('#page-language').selectOption('es');
}

test('the Studio home links to the Windows installer and opens an editor that saves lyrics locally', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await page.addInitScript(() => {
    // Exercise the file-download fallback used when the system's save picker is unavailable.
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined });
  });
  await page.goto('/?ui');
  const studioLinks = page.getByRole('navigation', { name: 'Enlaces de Studio' });
  await expect(studioLinks.getByRole('link', { name: 'Windows', exact: true })).toHaveAttribute('href', '/studio/download/windows');
  await expect(studioLinks.getByText('Actualizar Studio', { exact: true })).toHaveCount(0);
  const createLyrics = page.getByRole('link', { name: 'Crear letras', exact: true });
  const newProject = page.getByRole('button', { name: 'Nuevo Proyecto', exact: true });
  const [lyricsButton, projectButton] = await Promise.all([createLyrics.boundingBox(), newProject.boundingBox()]);
  expect(lyricsButton!.x).toBeGreaterThan(projectButton!.x + projectButton!.width);
  expect(lyricsButton!.height).toBeGreaterThan(projectButton!.height);
  await expect(createLyrics).toHaveCSS('border-top-width', '2px');
  await expect.poll(() => createLyrics.locator('img').evaluate((logo: HTMLImageElement) => logo.naturalWidth)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(createLyrics).toBeInViewport({ ratio: 1 });
  await createLyrics.click();
  const lyricsHeading = page.getByRole('heading', { name: 'Crear letras', exact: true });
  await expect(lyricsHeading).toBeVisible();
  await expect(lyricsHeading).toHaveCSS('color', 'rgb(102, 196, 241)');
  expect(await page.evaluate(async () => (await document.fonts.load('16px "Uncial Antiqua"')).some(font => font.status === 'loaded'))).toBe(true);
  await expect(page.locator('#page-language')).toHaveValue('gl');
  await expect(page.getByRole('heading', { name: 'Os teus borradores', exact: true })).toBeVisible();
  await page.getByLabel('Título', { exact: true }).fill('Cantiga de proba');
  await page.getByRole('button', { name: 'Estrofa', exact: true }).click();
  const lyrics = page.getByLabel('Letra', { exact: true });
  await expect(lyrics).toHaveAttribute('lang', 'gl');
  await expect(lyrics).toHaveValue('[Estrofa 1]\n');
  await lyrics.press('Control+End');
  await lyrics.pressSequentially('O mar volve cantar');
  await page.reload();
  await expect(lyrics).toHaveValue('[Estrofa 1]\nO mar volve cantar');
  await page.context().setOffline(true);
  const downloadReady = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Gardar no dispositivo', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Gardar', exact: true }).click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toBe('Cantiga de proba.txt');
  expect(await readFile(await download.path(), 'utf8')).toBe('[Estrofa 1]\nO mar volve cantar');
  await page.context().setOffline(false);
  await page.locator('#file').setInputFiles({ name: 'Alalá.lrc', mimeType: 'text/plain', buffer: Buffer.from('[00:02.30]Letra sincronizada') });
  await expect(lyrics).toHaveValue('[00:02.30]Letra sincronizada');
  await page.getByLabel('Abrir un borrador').selectOption({ label: 'Cantiga de proba' });
  await expect(lyrics).toHaveValue('[Estrofa 1]\nO mar volve cantar');
});

test('editable lyric columns use the desktop width and keep one complete lyric on mobile', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await page.addInitScript(() => {
    sessionStorage.setItem('sonceibe-lyrics-account', 'column-test');
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined });
  });
  await openLyricsInSpanish(page);

  const first = page.getByLabel('Letra', { exact: true });
  const second = page.getByLabel('Columna 2', { exact: true });
  const third = page.getByLabel('Columna 3', { exact: true });
  const fourth = page.getByLabel('Columna 4', { exact: true });
  const view = page.getByLabel('Vista', { exact: true });
  const language = page.locator('header').getByRole('combobox', { name: /^Idioma / });
  const sidebar = page.getByRole('complementary', { name: 'Biblioteca de letras' });
  await expect(sidebar.getByLabel('Título', { exact: true })).toBeVisible();
  await expect(sidebar.getByLabel('Vista', { exact: true })).toBeVisible();
  await expect(sidebar.getByRole('button', { name: 'Estribillo', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('button', { name: 'Preestribillo', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('group', { name: 'Añadir una sección' }).getByRole('button')).toHaveText([
    'Intro', 'Estrofa', 'Preestribillo', 'Estribillo', 'Puente', 'Instrumental', 'Final',
  ]);
  await expect(page.getByLabel('Más secciones')).toBeHidden();
  await expect(sidebar.getByRole('button', { name: 'Guardar en el Dispositivo', exact: true })).toBeVisible();
  await expect.poll(() => page.locator('.page-identity img').evaluate((logo: HTMLImageElement) => logo.naturalWidth)).toBeGreaterThan(0);
  const [brand, heading, languageBox] = await Promise.all([
    page.getByRole('link', { name: 'SonCeibe Studio', exact: true }).boundingBox(),
    page.getByRole('heading', { name: 'Crear letras', exact: true }).boundingBox(),
    language.boundingBox(),
  ]);
  expect(Math.abs((brand!.y + brand!.height / 2) - (heading!.y + heading!.height / 2))).toBeLessThan(1);
  expect(Math.abs(heading!.x + heading!.width / 2 - 720)).toBeLessThan(1);
  expect(languageBox!.x).toBeGreaterThan(heading!.x + heading!.width);
  await expect(view).toHaveValue('4');
  await expect(second).toBeVisible();
  await expect(third).toBeVisible();
  await expect(fourth).toBeVisible();
  const workspace = await page.locator('.workspace').boundingBox();
  expect(workspace?.width).toBeGreaterThan(1300);

  await view.selectOption('2');
  await expect(fourth).toBeHidden();
  await page.reload();
  await expect(view).toHaveValue('4');
  const imported = '[00:01.00]Primeira liña\n[00:02.00]Segunda liña\n[00:03.00]Terceira liña\n[00:04.00]Cuarta liña';
  await page.locator('#file').setInputFiles({
    name: 'Mariña.lrc',
    mimeType: 'text/plain',
    buffer: Buffer.from(imported),
  });
  await expect(first).toHaveValue(imported);
  await expect(second).toHaveValue('');
  await expect(third).toHaveValue('');
  await expect(fourth).toHaveValue('');
  const boxes = await Promise.all([first, second, third, fourth].map(column => column.boundingBox()));
  for (const [index, box] of boxes.entries()) {
    expect(box!.y).toBe(boxes[0]!.y);
    if (index > 0) expect(box!.x).toBeGreaterThan(boxes[index - 1]!.x + boxes[index - 1]!.width);
  }
  expect(boxes[3]!.x + boxes[3]!.width).toBeLessThan(1440);
  expect(boxes[0]!.height).toBeGreaterThan(890);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(1000);

  await page.setViewportSize({ width: 1280, height: 720 });
  await expect.poll(() => first.boundingBox().then(box => box?.height ?? 0)).toBeGreaterThan(610);
  const save = sidebar.getByRole('button', { name: 'Guardar en el Dispositivo', exact: true });
  await expect(save).toBeInViewport({ ratio: 1 });
  await expect(sidebar.getByRole('button', { name: 'Abrir en Studio', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(sidebar.getByRole('button', { name: 'Copiar para Suno', exact: true })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(720);

  const continuation = '[00:05.00]Mariña';
  await second.fill(continuation);
  await page.reload();
  await expect(view).toHaveValue('4');
  await expect(second).toHaveValue(continuation);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(view).toBeHidden();
  await expect(second).toBeHidden();
  await expect(third).toBeHidden();
  await expect(fourth).toBeHidden();
  const editor = page.getByRole('region', { name: 'Editor de letras' });
  await expect(editor.getByLabel('Título', { exact: true })).toBeVisible();
  await expect(editor.getByRole('button', { name: 'Estribillo', exact: true })).toBeVisible();
  await expect(editor.getByLabel('Más secciones')).toBeVisible();
  await expect(editor.getByRole('button', { name: 'Preestribillo', exact: true })).toBeHidden();
  const fullLyric = `${imported}\n${continuation}`;
  await expect(first).toHaveValue(fullLyric);
  await expect(language).toBeInViewport({ ratio: 1 });
  await language.selectOption('gl');
  await expect(editor.getByRole('button', { name: 'Retrouso', exact: true })).toBeVisible();
  await expect(editor.getByLabel('Máis seccións')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await language.selectOption('es');
  await expect(first).toHaveValue(fullLyric);

  const downloadReady = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar en el Dispositivo', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar', exact: true }).click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toBe('Mariña.lrc');
  expect(await readFile(await download.path(), 'utf8')).toBe(fullLyric);
});

test('a draft chorus can be created, inserted at the cursor and edited for future repeats', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await page.addInitScript(() => sessionStorage.setItem('sonceibe-lyrics-account', 'chorus-test'));
  await openLyricsInSpanish(page);

  const first = page.getByLabel('Letra', { exact: true });
  const second = page.getByLabel('Columna 2', { exact: true });
  const chorus = page.getByRole('button', { name: 'Estribillo', exact: true });
  const edit = page.getByRole('button', { name: 'Editar estribillo', exact: true });
  const dialog = page.getByRole('dialog');
  const text = dialog.getByLabel('Texto del estribillo');
  const original = 'Vento do norte\nLeva a miña voz';
  const revised = 'Vento do norte\nLeva esta canción';

  await page.getByLabel('Título', { exact: true }).fill('Proba de estribillo');
  await first.fill('Primeira estrofa');
  await second.fill('Segunda estrofa');
  await second.press('End');
  await chorus.click();
  await expect(dialog).toHaveAccessibleName('Crear estribillo');
  await expect(text).toBeFocused();
  const create = dialog.getByRole('button', { name: 'Guardar e insertar', exact: true });
  await expect(create).toBeDisabled();
  await text.fill(original);
  await create.click();
  await expect(dialog).toBeHidden();
  await expect(second).toHaveValue(`Segunda estrofa\n\n[Estribillo]\n${original}\n`);
  const chorusTag = page.locator('.lyric-tag').filter({ hasText: '[Estribillo]' });
  await expect(chorusTag).toBeVisible();
  await expect(chorusTag).toHaveCSS('color', 'rgb(255, 119, 134)');

  await page.reload();
  await first.press('Control+End');
  await chorus.click();
  await expect(dialog).toBeHidden();
  await expect(first).toHaveValue(`Primeira estrofa\n\n[Estribillo]\n${original}\n`);

  await edit.click();
  await expect(dialog).toHaveAccessibleName('Editar estribillo');
  await expect(text).toHaveValue(original);
  await text.fill(revised);
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(second).toHaveValue(`Segunda estrofa\n\n[Estribillo]\n${original}\n`);
  await second.press('Control+End');
  await chorus.click();
  await expect(second).toHaveValue(`Segunda estrofa\n\n[Estribillo]\n${original}\n[Estribillo]\n${revised}\n`);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Nuevo borrador', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar y continuar', exact: true }).click();
  await expect(edit).toBeHidden();
  await chorus.click();
  await expect(dialog).toHaveAccessibleName('Crear estribillo');
  await text.fill('Outro estribillo');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(first).toHaveValue('');
  await page.getByLabel('Abrir un borrador').selectOption({ label: 'Proba de estribillo' });
  await edit.click();
  await expect(text).toHaveValue(revised);
});

test('pasting fills the columns in order and only the last column scrolls', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.addInitScript(() => {
    sessionStorage.setItem('sonceibe-lyrics-account', 'flow-test');
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined });
  });
  await openLyricsInSpanish(page);
  await page.getByLabel('Vista', { exact: true }).selectOption('4');

  const first = page.getByLabel('Letra', { exact: true });
  const second = page.getByLabel('Columna 2', { exact: true });
  const rows = await lyricRowCapacity(first);
  const fullColumn = Array.from({ length: rows }, (_, index) => `Verso ${index + 1}`).join('\n');
  await first.fill(fullColumn);
  await first.press('Control+End');
  await first.press('Enter');
  await expect(second).toBeFocused();
  await page.keyboard.type('Continúa aquí');
  await expect(second).toHaveValue('Continúa aquí');

  await page.getByRole('button', { name: 'Nuevo borrador', exact: true }).click();
  await page.getByRole('button', { name: 'No guardar', exact: true }).click();
  const columns = [first, second, page.getByLabel('Columna 3'), page.getByLabel('Columna 4')];
  const paste = async (text: string) => {
    await page.evaluate(value => navigator.clipboard.writeText(value), text);
    await first.press('Control+V');
  };
  await paste('Primeira liña\nSegunda liña\nTerceira liña');
  await expect(first).toHaveValue('Primeira liña\nSegunda liña\nTerceira liña');
  for (const column of columns.slice(1)) await expect(column).toHaveValue('');

  const lines = Array.from({ length: rows * 4 + 5 }, (_, index) => `Liña ${index + 1}`);
  const fits = lines.slice(0, rows * 3 + 2).join('\n');
  await first.press('Control+A');
  await paste(fits);
  await expect(columns[3]).toHaveValue(lines.slice(rows * 3, rows * 3 + 2).join('\n'));
  for (const column of columns) {
    expect(await column.evaluate(field => field.scrollHeight - field.clientHeight)).toBeLessThanOrEqual(1);
  }

  await page.getByRole('button', { name: 'Nuevo borrador', exact: true }).click();
  await page.getByRole('button', { name: 'No guardar', exact: true }).click();
  const pasted = lines.join('\n') + '\n';
  await paste(pasted);
  for (const [index, column] of columns.slice(0, 3).entries()) {
    await expect(column).toHaveValue(lines.slice(index * rows, (index + 1) * rows).join('\n'));
    expect(await column.evaluate(field => field.scrollHeight - field.clientHeight)).toBeLessThanOrEqual(1);
  }
  await expect(columns[3]).toHaveValue(lines.slice(rows * 3).join('\n') + '\n');
  expect(await columns[3].evaluate(field => field.scrollHeight - field.clientHeight)).toBeGreaterThan(1);

  const downloadReady = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar en el Dispositivo', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre para guardar').fill('Copia de la canción');
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toBe('Copia de la canción.txt');
  expect(await readFile(await download.path(), 'utf8')).toBe(pasted);
});

test('deleting lyrics pulls lines forward from every following column', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.addInitScript(() => {
    sessionStorage.setItem('sonceibe-lyrics-account', 'deletion-flow-test');
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined });
  });
  await openLyricsInSpanish(page);
  const first = page.getByLabel('Letra', { exact: true });
  const second = page.getByLabel('Columna 2', { exact: true });
  const columns = [first, second, page.getByLabel('Columna 3'), page.getByLabel('Columna 4')];
  const rows = await lyricRowCapacity(first);
  const lines = Array.from({ length: rows * 3 + 9 }, (_, index) => `Liña ${index + 1}`);
  const expectColumnsInOrder = async () => {
    for (const [index, column] of columns.entries()) {
      await expect(column).toHaveValue(lines.slice(index * rows, (index + 1) * rows).join('\n'));
    }
  };
  await first.fill(lines.join('\n'));
  await expectColumnsInOrder();

  const cursor = lines.slice(0, 3).join('\n').length + 1;
  const end = lines.slice(0, 5).join('\n').length + 1;
  await first.evaluate((field: HTMLTextAreaElement, selection) => field.setSelectionRange(...selection), [cursor, end] as const);
  await first.press('Delete');
  lines.splice(3, 2);
  await expectColumnsInOrder();
  await expect(first).toBeFocused();
  expect(await first.evaluate((field: HTMLTextAreaElement) => field.selectionStart)).toBe(cursor);

  const secondTail = lines.slice(rows, rows * 2 - 2).join('\n').length + 1;
  await second.evaluate((field: HTMLTextAreaElement, start) => field.setSelectionRange(start, field.value.length), secondTail);
  await second.press('Delete');
  lines.splice(rows * 2 - 2, 2);
  await expectColumnsInOrder();

  await first.press('Control+A');
  await first.press('Delete');
  const deleted = lines.splice(0, rows);
  await expectColumnsInOrder();
  await expect(first).toBeFocused();
  expect(await first.evaluate((field: HTMLTextAreaElement) => field.selectionStart)).toBe(0);

  await first.press('Control+z');
  lines.unshift(...deleted);
  await expectColumnsInOrder();
  await expect(first).toBeFocused();
  expect(await first.evaluate((field: HTMLTextAreaElement) => field.selectionStart)).toBe(0);

  await first.press('Control+Shift+z');
  lines.splice(0, rows);
  await expectColumnsInOrder();
  await first.press('Control+z');
  lines.unshift(...deleted);
  await expectColumnsInOrder();

  const downloadReady = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar en el Dispositivo', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar', exact: true }).click();
  const download = await downloadReady;
  expect(await readFile(await download.path(), 'utf8')).toBe(lines.join('\n'));
});

test('leaving a changed song can cancel, save under a new name, or discard the edits', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('sonceibe-lyrics-account', 'save-test'));
  await openLyricsInSpanish(page);
  const title = page.getByLabel('Título', { exact: true });
  const lyrics = page.getByLabel('Letra', { exact: true });
  const drafts = page.getByLabel('Abrir un borrador');
  const newDraft = page.getByRole('button', { name: 'Nuevo borrador', exact: true });
  const prompt = page.getByRole('dialog', { name: '¿Guardar los cambios?' });
  const name = prompt.getByLabel('Nombre para guardar');

  await title.fill('Canción original');
  await lyrics.fill('Primeira versión');
  await newDraft.click();
  await expect(name).toHaveValue('Canción original');
  await prompt.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(lyrics).toHaveValue('Primeira versión');
  await newDraft.click();
  await prompt.getByRole('button', { name: 'Guardar y continuar' }).click();
  await expect(lyrics).toHaveValue('');

  await drafts.selectOption({ label: 'Canción original' });
  await lyrics.fill('Versión revisada');
  await newDraft.click();
  await name.fill('Copia de seguridad');
  await prompt.getByRole('button', { name: 'Guardar y continuar' }).click();
  await drafts.selectOption({ label: 'Canción original' });
  await expect(lyrics).toHaveValue('Primeira versión');
  await drafts.selectOption({ label: 'Copia de seguridad' });
  await expect(lyrics).toHaveValue('Versión revisada');
  await lyrics.fill('Cambios para descartar');
  await drafts.selectOption({ label: 'Canción original' });
  await prompt.getByRole('button', { name: 'No guardar', exact: true }).click();
  await expect(lyrics).toHaveValue('Primeira versión');
  await drafts.selectOption({ label: 'Copia de seguridad' });
  await expect(lyrics).toHaveValue('Versión revisada');

  await lyrics.fill('Otro cambio');
  await page.getByRole('link', { name: 'SonCeibe Studio', exact: true }).click();
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'No guardar', exact: true }).click();
  await expect(page).toHaveURL(/\/studio\/$/);
});

test('only the confirmed draft is deleted even when several have no title', async ({ page }) => {
  await page.addInitScript(() => {
    const account = 'deletion-test';
    if (sessionStorage.getItem('sonceibe-lyrics-account') === account) return;
    sessionStorage.setItem('sonceibe-lyrics-account', account);
    for (const draft of [
      { id: 'keep-test', name: '', text: 'Primera prueba' },
      { id: 'delete-test', name: '', text: 'Segunda prueba' },
      { id: 'keep-song', name: 'Canción para guardar', text: 'Letra guardada' },
    ]) {
      localStorage.setItem(`sonceibe-lyrics-draft-v1:${account}:${draft.id}`, JSON.stringify({ ...draft, format: 'txt' }));
    }
  });
  await openLyricsInSpanish(page);

  const drafts = page.getByLabel('Abrir un borrador');
  const lyrics = page.getByLabel('Letra', { exact: true });
  const remove = page.getByRole('button', { name: 'Eliminar borrador', exact: true });
  const confirmation = page.getByRole('dialog', { name: '¿Eliminar el borrador?' });
  await drafts.selectOption('delete-test');
  await remove.click();
  await expect(confirmation).toContainText('«Sin título»');
  const cancel = confirmation.getByRole('button', { name: 'Cancelar', exact: true });
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(drafts).toHaveValue('delete-test');
  await expect(lyrics).toHaveValue('Segunda prueba');

  await lyrics.fill('Cambios en la prueba');
  await remove.click();
  await expect(confirmation).toContainText('También se eliminarán sus cambios pendientes');
  await confirmation.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Borrador eliminado');
  await expect(drafts.locator('option[value="delete-test"]')).toHaveCount(0);

  await page.reload();
  await expect(drafts.locator('option[value="delete-test"]')).toHaveCount(0);
  await drafts.selectOption('keep-test');
  await expect(lyrics).toHaveValue('Primera prueba');
  await drafts.selectOption('keep-song');
  await expect(lyrics).toHaveValue('Letra guardada');
});

test('new section labels copy to Suno and the saved song opens directly in Studio', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/?ui');
  await page.getByRole('link', { name: 'Crear letras', exact: true }).click();
  await page.locator('#page-language').selectOption('es');
  await page.getByLabel('Título', { exact: true }).fill('Cantiga do mar');
  const lyrics = page.getByLabel('Letra', { exact: true });
  await page.getByRole('button', { name: 'Intro', exact: true }).click();
  await expect(lyrics).toHaveValue('[Intro]\n');
  await lyrics.pressSequentially('Medra a luz');
  await page.getByRole('button', { name: 'Preestribillo', exact: true }).click();
  await lyrics.pressSequentially('Chega o vento');
  await page.getByRole('button', { name: 'Instrumental', exact: true }).click();
  await page.getByRole('button', { name: 'Final', exact: true }).click();
  await lyrics.pressSequentially('Volve o mar');
  const original = '[Intro]\nMedra a luz\n\n[Preestribillo]\nChega o vento\n\n[Instrumental]\n[Final]\nVolve o mar';
  await expect(lyrics).toHaveValue(original);

  await page.getByRole('button', { name: 'Copiar para Suno', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Letra copiada para Suno');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replace(/\r\n/g, '\n')).toBe(
    original.replace('[Preestribillo]', '[Pre-Chorus]').replace('[Final]', '[Outro]'),
  );
  await expect(lyrics).toHaveValue(original);

  await page.getByRole('button', { name: 'Abrir en Studio', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: '¿Guardar los cambios?' });
  await confirm.getByLabel('Nombre para guardar').fill('Cantiga do mar · versión final');
  await confirm.getByRole('button', { name: 'Guardar y continuar' }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('Cantiga do mar · versión final');
  const projects = await page.evaluate(() => window.studioTest.savedProjects());
  expect(projects).toHaveLength(1);
  expect(projects[0].settings.lyrics.map(line => line.text).filter(Boolean)).toEqual([
    'Medra a luz', 'Chega o vento', 'Volve o mar',
  ]);
  expect(await page.evaluate(() => sessionStorage.getItem('sonceibe-pending-lyrics-v1'))).toBeNull();
});

test('Suno receives plain lyrics from LRC while Studio preserves the timestamps', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('sonceibe-lyrics-account', 'owner');
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('Unavailable')) } });
  });
  await openLyricsInSpanish(page);
  await page.locator('#file').setInputFiles({
    name: 'A mariña.lrc',
    mimeType: 'text/plain',
    buffer: Buffer.from('[ti:A mariña]\n[Estrofa 1]\n[00:02.30]Medra a luz\n[Estribillo]\n[00:05.00]Volve o mar\n[Puente]'),
  });
  await page.getByRole('button', { name: 'Copiar para Suno', exact: true }).click();
  const copy = page.getByRole('dialog', { name: 'Copiar para Suno' });
  await expect(copy.getByLabel('Letra para copiar')).toHaveValue('[Verse 1]\nMedra a luz\n[Chorus]\nVolve o mar\n[Bridge]');
  await copy.getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: 'Abrir en Studio', exact: true }).click();
  await expect(page.locator('.studio-project-title')).toHaveText('A mariña');
  const projects = await page.evaluate(() => window.studioTest.savedProjects());
  expect(projects[0].settings.lyrics.filter(line => line.text).map(line => [line.start, line.text])).toEqual([
    [2.3, 'Medra a luz'], [5, 'Volve o mar'],
  ]);
});

test('verse numbering continues across columns and is preserved by the Suno copy', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('Unavailable')) } });
  });
  await page.goto('/studio/crear-letras.html');
  const first = page.getByLabel('Letra', { exact: true });
  const second = page.getByLabel('Columna 2', { exact: true });
  const verse = page.getByRole('button', { name: 'Estrofa', exact: true });
  await first.fill('[Estrofa]\nEntre a brétema');
  await second.focus();
  await verse.click();
  await expect(second).toHaveValue('[Estrofa 2]\n');
  await second.pressSequentially('Hai unha luz');
  await verse.click();
  await expect(second).toHaveValue('[Estrofa 2]\nHai unha luz\n\n[Estrofa 3]\n');

  await page.getByRole('button', { name: 'Copiar para Suno', exact: true }).click();
  const copy = page.getByRole('dialog', { name: 'Copiar para Suno' });
  await expect(copy.getByLabel('Letra para copiar')).toHaveValue('[Verse 1]\nEntre a brétema\n[Verse 2]\nHai unha luz\n\n[Verse 3]\n');
});

test('the header language restores the previous preference and keeps an edited draft intact', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => {
    sessionStorage.setItem('sonceibe-lyrics-account', 'language-test');
    localStorage.setItem('sonceibe-lyrics-spelling-v1', 'gl');
  });
  page.on('dialog', dialog => dialog.accept());
  await page.goto('/studio/crear-letras.html');

  const language = page.locator('header').getByRole('combobox', { name: /^Idioma / });
  const lyrics = page.getByLabel('Letra', { exact: true });
  await expect(language).toHaveValue('gl');
  await expect(page.getByPlaceholder('Nome da canción')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gardar no dispositivo' })).toBeVisible();

  await page.getByRole('button', { name: 'Ponte', exact: true }).click();
  await lyrics.pressSequentially('Chega a luz');
  await page.getByRole('button', { name: 'Retrouso', exact: true }).click();
  const chorus = page.getByRole('dialog', { name: 'Crear retrouso' });
  await chorus.getByLabel('Texto do retrouso').fill('Outra vez');
  await chorus.getByRole('button', { name: 'Gardar e inserir' }).click();
  const written = '[Ponte]\nChega a luz\n\n[Retrouso]\nOutra vez\n';
  await expect(lyrics).toHaveValue(written);
  await expect(page.locator('.lyric-tag')).toHaveText(['[Ponte]', '[Retrouso]']);

  await page.getByRole('button', { name: 'Novo borrador' }).click();
  const save = page.getByRole('dialog', { name: 'Gardar os cambios?' });
  await expect(save.getByLabel('Nome para gardar')).toHaveValue('Letra sen título');
  await save.getByRole('button', { name: 'Cancelar' }).click();

  await language.selectOption('es');
  await expect(page.getByPlaceholder('Nombre de la canción')).toBeVisible();
  await expect(lyrics).toHaveValue(written);
  await expect(lyrics).toHaveAttribute('lang', 'es');
  await page.getByRole('button', { name: 'Copiar para Suno' }).click();
  await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n'))
    .toBe('[Bridge]\nChega a luz\n\n[Chorus]\nOutra vez\n');

  await page.reload();
  await expect(language).toHaveValue('es');
  await expect(lyrics).toHaveValue(written);
});

test('the page language configures Galician and Spanish spellcheck without changing the lyrics', async ({ page }) => {
  await page.goto('/studio/crear-letras.html');
  const language = page.locator('header').getByRole('combobox', { name: /^Idioma / });
  const lyrics = page.getByLabel('Letra', { exact: true });
  const underlined = page.locator('.lyric-misspelling');
  const suggestions = page.getByRole('region', { name: /^(Diccionario|Dicionario)$/ });

  await expect(language).toHaveValue('gl');
  await expect(page.getByLabel('Idioma del corrector')).toHaveCount(0);
  await language.selectOption('gl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'gl');
  await expect(page.getByRole('heading', { name: 'Os teus borradores' })).toBeVisible();
  const galician = '[Estrofa 1]\nMañá irei á beiramar.\nBeiramarr.';
  await lyrics.fill(galician);
  await expect(underlined).toHaveText(['Beiramarr']);
  await expect(underlined.first()).toHaveCSS('text-decoration-style', 'wavy');
  await expect(underlined.first()).toHaveCSS('text-decoration-color', 'rgb(255, 119, 134)');
  await expect(lyrics).toHaveValue(galician);
  await expect(lyrics).toHaveAttribute('lang', 'gl');
  await expect(lyrics).toHaveAttribute('autocorrect', 'off');
  const word = await underlined.first().boundingBox();
  await page.mouse.dblclick(word!.x + word!.width / 2, word!.y + word!.height / 2);
  const galicianOption = suggestions.getByRole('listitem').filter({ hasText: /^Beiramar$/ });
  await expect(galicianOption).toBeVisible();
  await expect(suggestions).toBeInViewport();
  await galicianOption.click();
  await expect(lyrics).toHaveValue(galician);
  await suggestions.getByRole('button', { name: 'Pechar as suxestións' }).click();
  await expect(suggestions).toBeHidden();
  await expect(lyrics).toBeFocused();

  await language.selectOption('es');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { name: 'Tus borradores' })).toBeVisible();
  const spanish = '[Estrofa 1]\nLa canción empieza mañana.\nLa cansión.';
  await lyrics.fill(spanish);
  await expect(underlined).toHaveText(['cansión']);
  await expect(lyrics).toHaveValue(spanish);
  await expect(lyrics).toHaveAttribute('lang', 'es');
  await lyrics.evaluate((field: HTMLTextAreaElement) => {
    const position = field.value.indexOf('cansión') + 2;
    field.setSelectionRange(position, position);
  });
  await lyrics.press('Alt+ArrowDown');
  await expect(suggestions.getByRole('listitem').filter({ hasText: /^canción$/ })).toBeVisible();
  await expect(lyrics).toHaveValue(spanish);
  await lyrics.press('Escape');
  await expect(suggestions).toBeHidden();
});

test('the personal dictionary persists and ignoring a word only affects its draft', async ({ page }) => {
  const text = 'Xanamaruxiña Luarfento';
  await page.addInitScript((lyrics) => {
    const account = 'word-choice-test';
    if (sessionStorage.getItem('sonceibe-lyrics-account') === account) return;
    sessionStorage.setItem('sonceibe-lyrics-account', account);
    for (const id of ['first', 'second']) {
      localStorage.setItem(`sonceibe-lyrics-draft-v1:${account}:${id}`, JSON.stringify({
        id, name: id, text: lyrics, format: 'txt',
      }));
    }
  }, text);
  await page.goto('/studio/crear-letras.html');

  const drafts = page.getByLabel('Abrir un borrador');
  const lyrics = page.getByLabel('Letra', { exact: true });
  const language = page.locator('#page-language');
  const underlined = page.locator('.lyric-misspelling');
  const dictionary = page.getByRole('region', { name: 'Dicionario' });
  const openWord = async (word: string) => {
    await lyrics.evaluate((field: HTMLTextAreaElement, selected) => {
      const position = field.value.indexOf(selected) + 2;
      field.setSelectionRange(position, position);
    }, word);
    await lyrics.press('Alt+ArrowDown');
  };

  await language.selectOption('gl');
  await drafts.selectOption('first');
  await expect(underlined).toHaveText(['Xanamaruxiña', 'Luarfento']);
  await openWord('Xanamaruxiña');
  await dictionary.getByRole('button', { name: 'Ignorar nesta letra' }).click();
  await expect(underlined).toHaveText(['Luarfento']);
  await openWord('Luarfento');
  await dictionary.getByRole('button', { name: 'Gardar no meu dicionario' }).click();
  await expect(underlined).toHaveCount(0);
  await expect(lyrics).toHaveValue(text);

  await page.reload();
  await drafts.selectOption('second');
  await expect(underlined).toHaveText(['Xanamaruxiña']);
  await drafts.selectOption('first');
  await expect(underlined).toHaveCount(0);
  await openWord('Xanamaruxiña');
  await dictionary.getByRole('button', { name: 'Revisar de novo' }).click();
  await expect(underlined).toHaveText(['Xanamaruxiña']);
  await openWord('Luarfento');
  await dictionary.getByRole('button', { name: 'Quitar do meu dicionario' }).click();
  await expect(underlined).toHaveText(['Xanamaruxiña', 'Luarfento']);
  await expect(lyrics).toHaveValue(text);
});

test('double-clicking lyric words selects them and shows synonyms in Galician and Spanish', async ({ page }) => {
  await page.goto('/studio/crear-letras.html');
  const lyrics = page.getByLabel('Letra', { exact: true });
  const language = page.locator('#page-language');
  const dictionary = page.getByRole('region', { name: /^(Diccionario|Dicionario)$/ });
  const query = dictionary.getByLabel('Sinónimos');
  const synonyms = dictionary.locator('#synonym-list');

  await language.selectOption('gl');
  await lyrics.fill('camiños do mar');
  await lyrics.click({ position: { x: 27, y: 22 } });
  await expect(dictionary).toBeHidden();
  await lyrics.dblclick({ position: { x: 27, y: 22 } });
  await expect.poll(() => lyrics.evaluate((field: HTMLTextAreaElement) =>
    field.value.slice(field.selectionStart, field.selectionEnd).trimEnd())).toBe('camiños');
  await expect(query).toHaveValue('camiños');
  await expect(dictionary.locator('#synonym-status')).toHaveText('Galnet · camiño');
  await expect(synonyms.getByText('ruta', { exact: true })).toBeVisible();
  await query.fill('fogar');
  await dictionary.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(synonyms.getByText('morada', { exact: true })).toBeVisible();
  await expect(dictionary.getByRole('link', { name: /Real Academia Galega/ })).toHaveAttribute(
    'href', 'https://academia.gal/dicionario/-/termo/sinonimos/fogar',
  );
  await expect(lyrics).toHaveValue('camiños do mar');
  await lyrics.click({ position: { x: 27, y: 22 } });
  await expect(dictionary).toBeHidden();

  await language.selectOption('es');
  await lyrics.fill('casa');
  await lyrics.dblclick({ position: { x: 27, y: 22 } });
  await expect(synonyms.getByText('vivienda', { exact: true })).toBeVisible();
  await query.fill('canciones');
  await dictionary.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(synonyms.getByText('melodía', { exact: true })).toBeVisible();
  await expect(dictionary.locator('#synonym-status')).toHaveText('OpenThesaurus · canción');
  await expect(dictionary.getByRole('link', { name: /Consultar en la RAE/ })).toHaveAttribute(
    'href', 'https://dle.rae.es/canci%C3%B3n',
  );
  await expect(lyrics).toHaveValue('casa');
});

test('synonym lookup tries infinitives for conjugated lyrics in both languages', async ({ page }) => {
  await page.goto('/studio/crear-letras.html');
  const lyrics = page.getByLabel('Letra', { exact: true });
  const language = page.locator('#page-language');
  const dictionary = page.getByRole('region', { name: /^(Diccionario|Dicionario)$/ });
  const query = dictionary.getByLabel('Sinónimos');
  const status = dictionary.locator('#synonym-status');

  await language.selectOption('gl');
  await lyrics.fill('encaixaba');
  await lyrics.dblclick({ position: { x: 27, y: 22 } });
  await expect(query).toHaveValue('encaixaba');
  await expect(status).toHaveText('Galnet · encaixar');
  await expect(dictionary.getByRole('listitem').filter({ hasText: /^concordar$/ })).toBeVisible();
  await expect(dictionary.getByRole('link', { name: /Real Academia Galega/ })).toHaveAttribute(
    'href', 'https://academia.gal/dicionario/-/termo/sinonimos/encaixar',
  );
  await expect(lyrics).toHaveValue('encaixaba');

  await language.selectOption('es');
  await lyrics.fill('cantábamos');
  await lyrics.dblclick({ position: { x: 27, y: 22 } });
  await expect(status).toHaveText('OpenThesaurus · cantar');
  await expect(dictionary.getByRole('listitem').filter({ hasText: /^recitar$/ })).toBeVisible();
  await query.fill('zzzzaba');
  await query.press('Enter');
  await expect(status).toHaveText('No hay coincidencias en OpenThesaurus. Si es un verbo, prueba en infinitivo.');
  await expect(lyrics).toHaveValue('cantábamos');
});

test('a failed synonym download leaves orthographic alternatives and the academy link available', async ({ page }) => {
  await page.route('**/crear-letras-corrector-gl-sinonimos-v2.txt', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><title>Accede a Studio</title>',
  }));
  await page.goto('/studio/crear-letras.html');
  await page.locator('#page-language').selectOption('gl');
  const lyrics = page.getByLabel('Letra', { exact: true });
  await lyrics.fill('Beiramarr');
  const word = await page.locator('.lyric-misspelling').boundingBox();
  await page.mouse.dblclick(word!.x + word!.width / 2, word!.y + word!.height / 2);
  const dictionary = page.getByRole('region', { name: 'Dicionario' });
  await expect(dictionary.getByText('Beiramar', { exact: true })).toBeVisible();
  await expect(dictionary.getByText('Non se puido cargar o repertorio de sinónimos.')).toBeVisible();
  await expect(dictionary.getByRole('link', { name: /Real Academia Galega/ })).toBeVisible();
  await expect(lyrics).toHaveValue('Beiramarr');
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
