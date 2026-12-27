const draftsPicker = document.getElementById('drafts');
const title = document.getElementById('title');
const workspaceSidebar = document.getElementById('workspace-sidebar');
const editorControls = document.getElementById('editor-controls');
const saveControls = document.getElementById('save-controls');
const lyricColumns = document.getElementById('lyric-columns');
const lyricFields = Array.from(lyricColumns.querySelectorAll('textarea'));
const layoutControl = document.getElementById('layout-control');
const columnCount = document.getElementById('column-count');
const wideEditor = window.matchMedia('(min-width: 62rem)');
const layoutKey = 'sonceibe-lyrics-columns';
const fileInput = document.getElementById('file');
const statusMessage = document.getElementById('status');
const saveButton = document.getElementById('save');
const chorusButton = document.getElementById('insert-chorus');
const editChorusButton = document.getElementById('edit-chorus');
const chorusDialog = document.getElementById('chorus-dialog');
const chorusForm = document.getElementById('chorus-form');
const chorusHeading = document.getElementById('chorus-heading');
const chorusText = document.getElementById('chorus-text');
const saveChorusButton = document.getElementById('save-chorus');

try {
  const savedCount = sessionStorage.getItem(layoutKey);
  if (Array.from(columnCount.options).some(option => option.value === savedCount)) columnCount.value = savedCount;
} catch { /* The column selector works without browser storage. */ }

const isDesktop = location.hostname === 'tauri.localhost' || location.protocol === 'tauri:';
if (isDesktop) {
  document.getElementById('back').hidden = true;
}

let storageScope = 'windows';
if (!isDesktop) {
  try { storageScope = sessionStorage.getItem('sonceibe-lyrics-account'); }
  catch { storageScope = null; }
}
const draftsPrefix = `sonceibe-lyrics-draft-v1:${storageScope}:`;
const selectedKey = `sonceibe-lyrics-selected-v1:${storageScope}`;

function newDraft(name = '', text = '', format = 'txt') {
  return { id: crypto.randomUUID(), name, text, format };
}

function readDrafts() {
  if (!storageScope) return [];
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(draftsPrefix)).flatMap(key => {
      try {
        const draft = JSON.parse(localStorage.getItem(key));
        if (draft && `${draftsPrefix}${draft.id}` === key && typeof draft.name === 'string'
          && typeof draft.text === 'string' && ['txt', 'lrc'].includes(draft.format)) return [draft];
      } catch { /* Continue opening the other drafts. */ }
      return [];
    });
  } catch { return []; }
}

let drafts = readDrafts();
let current = drafts[0];
let saving = false;
let activeLyricField = lyricFields[0];
try { current = drafts.find(draft => draft.id === localStorage.getItem(selectedKey)) || current; } catch { /* The editor can still save a file. */ }
if (!current) {
  current = newDraft();
  drafts = [current];
}

function rememberDrafts() {
  if (!storageScope) {
    statusMessage.textContent = 'Guarda tu letra en el dispositivo. Abre el editor desde Studio para conservar borradores.';
    return;
  }
  try {
    localStorage.setItem(`${draftsPrefix}${current.id}`, JSON.stringify(current));
    localStorage.setItem(selectedKey, current.id);
    statusMessage.textContent = 'Borrador guardado en este dispositivo';
  } catch { statusMessage.textContent = 'El borrador no pudo guardarse automáticamente. Guarda una copia en el dispositivo.'; }
}

function renderDrafts() {
  draftsPicker.replaceChildren(...drafts.map(draft => new Option(draft.name.trim() || 'Sin título', draft.id)));
  draftsPicker.value = current.id;
}

function getChorus() {
  return typeof current.chorus === 'string' ? current.chorus.trim() : '';
}

function renderChorusActions() {
  const hasChorus = Boolean(getChorus());
  editChorusButton.hidden = !hasChorus;
  chorusButton.setAttribute('aria-haspopup', hasChorus ? 'false' : 'dialog');
}

function openChorusEditor() {
  const chorus = getChorus();
  chorusHeading.textContent = chorus ? 'Editar estribillo' : 'Crear estribillo';
  chorusText.value = chorus;
  saveChorusButton.textContent = chorus ? 'Guardar cambios' : 'Guardar e insertar';
  saveChorusButton.disabled = !chorus;
  chorusDialog.showModal();
}

function placeEditorControls() {
  const focused = document.activeElement;
  if (wideEditor.matches) {
    workspaceSidebar.append(editorControls, saveControls);
  } else {
    lyricColumns.before(editorControls);
    lyricColumns.after(saveControls);
  }
  if (document.activeElement !== focused) focused?.focus();
}

function renderLyrics() {
  const count = wideEditor.matches ? Number(columnCount.value) : 1;
  const lines = current.text.replace(/\r\n?/g, '\n').split('\n');
  const lastWrittenLine = lines.findLastIndex(line => line.length > 0);
  const savedCuts = current.columnCuts;
  const hasSavedCuts = Array.isArray(savedCuts) && savedCuts.length === count - 1
    && savedCuts.every((cut, index) => Number.isInteger(cut) && cut >= (savedCuts[index - 1] ?? 0) && cut <= lines.length);
  const cuts = hasSavedCuts ? savedCuts : Array.from({ length: count - 1 }, (_, index) => {
    const cut = Math.ceil((index + 1) * (lastWrittenLine + 1) / count);
    return cut <= lastWrittenLine ? cut : lines.length;
  });
  const ends = [...cuts, lines.length];

  if (lyricFields.indexOf(activeLyricField) >= count) {
    if (document.activeElement === activeLyricField) lyricFields[0].focus();
    activeLyricField = lyricFields[0];
  }
  lyricColumns.dataset.columns = count;
  layoutControl.hidden = !wideEditor.matches;
  lyricFields.forEach((field, index) => {
    field.parentElement.hidden = index >= count;
    field.value = index < count ? lines.slice(ends[index - 1] ?? 0, ends[index]).join('\n') : '';
  });
}

function selectDraft(draft) {
  if (chorusDialog.open) chorusDialog.close();
  current = draft;
  title.value = draft.name;
  activeLyricField = lyricFields[0];
  renderLyrics();
  renderDrafts();
  renderChorusActions();
  saveButton.disabled = saving || !draft.text.trim();
  rememberDrafts();
}

function recordTitle() {
  current.name = title.value;
  draftsPicker.selectedOptions[0].text = current.name.trim() || 'Sin título';
  rememberDrafts();
}

function recordLyrics() {
  const parts = lyricFields.slice(0, Number(lyricColumns.dataset.columns)).map(field => field.value);
  const last = parts.findLastIndex(part => part.length > 0);
  current.text = parts.slice(0, last + 1).join('\n');
  // Keep the draft as one text file and remember the visible line breaks between its columns.
  if (parts.length > 1) {
    let lines = 0;
    current.columnCuts = parts.slice(0, -1).map((part, index) => {
      if (index <= last) lines += part.split('\n').length;
      return lines;
    });
  } else {
    delete current.columnCuts;
  }
  saveButton.disabled = saving || !current.text.trim();
  rememberDrafts();
}

async function saveToDevice() {
  if (!current.text.trim() || saving) return;
  const name = current.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().replace(/\.+$/, '') || 'letra';
  const filename = `${name.slice(0, 120)}.${current.format}`;
  const blob = new Blob([current.text], { type: 'text/plain;charset=utf-8' });
  saving = true;
  saveButton.disabled = true;
  try {
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          startIn: 'documents',
          types: [{ description: 'Letra de canción', accept: { 'text/plain': [`.${current.format}`] } }],
        });
        const writer = await handle.createWritable();
        try { await writer.write(blob); await writer.close(); }
        catch (error) { await writer.abort().catch(() => {}); throw error; }
        statusMessage.textContent = `Guardado en el dispositivo · ${handle.name}`;
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (error.name !== 'SecurityError' && error.name !== 'NotSupportedError') throw error;
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    statusMessage.textContent = `Descarga solicitada · ${filename}`;
  } catch { statusMessage.textContent = 'No se pudo guardar el archivo. Prueba otra carpeta.'; }
  finally { saving = false; saveButton.disabled = !current.text.trim(); }
}

draftsPicker.addEventListener('change', () => {
  const draft = drafts.find(item => item.id === draftsPicker.value);
  if (draft) selectDraft(draft);
});

document.getElementById('new-draft').addEventListener('click', () => {
  const draft = newDraft();
  drafts.unshift(draft);
  selectDraft(draft);
  title.focus();
});

document.getElementById('open-file').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  if (!file) return;
  try {
    const extension = file.name.match(/\.(txt|lrc)$/i);
    if (!extension) { statusMessage.textContent = 'Selecciona un archivo TXT o LRC.'; return; }
    const draft = newDraft(file.name.slice(0, -extension[0].length), (await file.text()).replace(/^\uFEFF/, ''), extension[1].toLowerCase());
    drafts.unshift(draft);
    selectDraft(draft);
  } catch { statusMessage.textContent = 'No se pudo abrir la letra.'; }
});

function insertSection(text) {
  const lyrics = activeLyricField;
  const start = lyrics.selectionStart;
  const before = start > 0 && !lyrics.value.slice(0, start).endsWith('\n') ? '\n\n' : '';
  lyrics.setRangeText(`${before}${text}\n`, start, lyrics.selectionEnd, 'end');
  lyrics.focus();
  recordLyrics();
}

function insertChorus(text) {
  insertSection(/^\[Estribillo\](?:\n|$)/.test(text) ? text : `[Estribillo]\n${text}`);
}

document.querySelectorAll('[data-section]').forEach(button => button.addEventListener('click', () => {
  insertSection(`[${button.dataset.section}]`);
}));

chorusButton.addEventListener('click', () => {
  const chorus = getChorus();
  if (chorus) insertChorus(chorus);
  else openChorusEditor();
});
editChorusButton.addEventListener('click', openChorusEditor);
document.getElementById('cancel-chorus').addEventListener('click', () => chorusDialog.close());
chorusText.addEventListener('input', () => { saveChorusButton.disabled = !chorusText.value.trim(); });
chorusForm.addEventListener('submit', event => {
  event.preventDefault();
  const text = chorusText.value.trim();
  if (!text) return;
  const insertOnSave = !getChorus();
  current.chorus = text;
  renderChorusActions();
  chorusDialog.close();
  if (insertOnSave) insertChorus(text);
  else rememberDrafts();
});

lyricFields.forEach(field => {
  field.addEventListener('focus', () => { activeLyricField = field; });
  field.addEventListener('input', recordLyrics);
});
columnCount.addEventListener('change', () => {
  try { sessionStorage.setItem(layoutKey, columnCount.value); } catch { /* The selection still applies to this page. */ }
  renderLyrics();
});
wideEditor.addEventListener('change', () => {
  placeEditorControls();
  renderLyrics();
});
title.addEventListener('input', recordTitle);
saveButton.addEventListener('click', saveToDevice);
window.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    if (chorusDialog.open) chorusForm.requestSubmit();
    else void saveToDevice();
  }
});

placeEditorControls();
selectDraft(current);
