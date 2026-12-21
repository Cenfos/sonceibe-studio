import { expect, it } from 'vitest';
import { createDefaultProjectSettings } from '../../lib/types';
import { getVisualPreset, settingsWithVisualPreset } from '../../lib/visual-presets';
import { validateProject, parseProjectList } from '../../lib/project-validation';
import { loadProjectStorage, saveProjectStorage } from '../../lib/project-storage';
import { createPortableProjectBlob, readPortableProjectFile, downloadCurrentProject } from '../../lib/project/download-current-project';

const project = () => ({ id: 'safe-project', settings: createDefaultProjectSettings() });
function storage() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
}

it('validates projects and supplies older settings without losing Reel lyrics or images', () => {
  const saved = project();
  saved.settings.reel = { start: 40, end: 45, coverUrl: 'data:image/jpeg;base64,abc', showTitle: false, showLyrics: true, lyricsMode: 'custom', lyrics: [{ id: 'line', text: 'Amores cegos', start: -1, end: 4 }] };
  expect(validateProject(saved)).toEqual(saved);
  expect(validateProject({ id: 'old', settings: { title: 'Antigua' } }).settings.background).toEqual(saved.settings.background);
  // In-progress boundary edits must survive reload even before the end is fixed.
  saved.settings.reel.end = 30;
  expect(validateProject(saved).settings.reel?.start).toBe(40);
});

it.each(['bosque-da-triquetra', 'pedra-do-trisquel'] as const)('restores the %s preset after saving a project', (id) => {
  const saved = project();
  const preset = getVisualPreset(id);
  expect(preset).not.toBeNull();
  saved.settings = { ...saved.settings, ...settingsWithVisualPreset(saved.settings, preset!) };
  const db = storage();

  saveProjectStorage(db, 'projects', [saved]);

  expect(loadProjectStorage(db, 'projects').projects?.[0]?.settings).toMatchObject({
    visualStyle: id,
    titleStyle: { fontFamily: 'Uncial Antiqua' },
  });
});

it('persists optional prepared-style background animation', () => {
  const saved = project();
  const db = storage();
  saved.settings.visualStyle = 'noite-estrelada';
  for (const enabled of [true, false]) {
    saved.settings.animateStyleBackground = enabled;
    saveProjectStorage(db, 'projects', [saved]);
    expect(loadProjectStorage(db, 'projects').projects[0]?.settings.animateStyleBackground).toBe(enabled);
  }
});

it('persists the selected photo transition and accepts projects without it', () => {
  const saved = project();
  const db = storage();
  expect(validateProject(saved).settings.animation.photoTransition).toBeUndefined();
  saved.settings.animation.photoTransition = 'fade';
  saveProjectStorage(db, 'projects', [saved]);
  expect(loadProjectStorage(db, 'projects').projects[0]?.settings.animation.photoTransition).toBe('fade');
});

it('rejects malformed nested settings, unsafe resources and nonfinite times', () => {
  const saved = project();
  for (const settings of [null, { title: 'Bad', lyrics: {} }, { title: 'Bad', effects: { particlesCount: 1e9 } }, { title: 'Bad', audioUrl: 'javascript:alert(1)' }, { title: 'Bad', audioDuration: NaN }]) {
    expect(() => validateProject({ ...saved, settings })).toThrow();
  }
  expect(() => parseProjectList('{}')).toThrow();
  expect(() => parseProjectList(JSON.stringify([saved, saved]))).toThrow();
});

it('retains the previous valid state and refuses to overwrite unreadable originals', () => {
  const db = storage();
  const saved = project();
  saveProjectStorage(db, 'projects', [saved]);
  const original = db.getItem('projects');
  saved.settings.title = 'Changed';
  saveProjectStorage(db, 'projects', [saved]);
  expect(db.getItem('projects:backup')).toBe(original);
  db.setItem('projects', '{broken');
  const loaded = loadProjectStorage(db, 'projects');
  expect(loaded).toMatchObject({ recovery: true, raw: '{broken', projects: [] });
  expect(loaded.backup?.[0].settings.title).toBe(project().settings.title);
  expect(() => saveProjectStorage(db, 'projects', [])).toThrow();
  expect(db.getItem('projects')).toBe('{broken');
});

it('keeps the current project intact if saving the backup runs out of space', () => {
  const db = storage();
  saveProjectStorage(db, 'projects', [project()]);
  const original = db.getItem('projects');
  const full = { getItem: db.getItem, setItem: () => { throw new Error('QuotaExceeded'); } };
  expect(() => saveProjectStorage(full, 'projects', [])).toThrow('QuotaExceeded');
  expect(db.getItem('projects')).toBe(original);
});

it('imports portable audio and rejects corrupted or oversized files before saving', async () => {
  const payload = { format: 'sonceibe-studio', version: 1, project: project(), audioDataUrl: 'data:audio/wav;base64,YWJj' };
  const file = (value: unknown) => new File([JSON.stringify(value)], 'project.scs');
  const imported = await readPortableProjectFile(file(payload));
  expect(await imported.audioFile?.text()).toBe('abc');
  expect(imported.project.id).toBe('safe-project');
  await expect(readPortableProjectFile(file({ ...payload, project: { id: 'bad', settings: { title: {}, lyrics: [] } } }))).rejects.toThrow();
  await expect(readPortableProjectFile(file({ ...payload, audioDataUrl: 'data:text/html;base64,WA==' }))).rejects.toThrow('audio');
  await expect(readPortableProjectFile({ size: 257 * 1024 * 1024 } as File)).rejects.toThrow('256 MB');
});

it('does not download an apparently complete backup if the original audio is missing', async () => {
  const saved = project(); saved.settings.audioName = 'missing.mp3';
  await expect(downloadCurrentProject(saved)).rejects.toThrow('incluir el audio');
});

it('keeps unassigned illustration photos in the portable project without adding them to the montage', async () => {
  const saved = project();
  const image = { name: 'Introducción.webp', url: 'data:image/webp;base64,YQ==' };
  saved.settings.illustrationImages = [image];
  const backup = new File([await createPortableProjectBlob(saved)], 'illustration.scs');
  const reopened = await readPortableProjectFile(backup);
  expect(reopened.project.settings.illustrationImages).toEqual([image]);
  expect(reopened.project.settings.background).toEqual({ ...saved.settings.background, photoClips: [] });
});
