const draftsPicker = document.getElementById('drafts');
const title = document.getElementById('title');
const lyrics = document.getElementById('lyrics');
const fileInput = document.getElementById('file');
const statusMessage = document.getElementById('status');
const saveButton = document.getElementById('save');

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
try { current = drafts.find(draft => draft.id === localStorage.getItem(selectedKey)) || current; } catch { /* The editor can still save a file. */ }
if (!current) {
  current = newDraft();
  drafts = [current];
}

function rememberDrafts() {
  if (!storageScope) {
    statusMessage.textContent = 'Guarda tu letra en el PC. Abre el editor desde Studio para conservar borradores.';
    return;
  }
  try {
    localStorage.setItem(`${draftsPrefix}${current.id}`, JSON.stringify(current));
    localStorage.setItem(selectedKey, current.id);
    statusMessage.textContent = 'Borrador guardado en este dispositivo';
  } catch { statusMessage.textContent = 'El borrador no pudo guardarse automáticamente. Guarda una copia en el PC.'; }
}

function renderDrafts() {
  draftsPicker.replaceChildren(...drafts.map(draft => new Option(draft.name.trim() || 'Sin título', draft.id)));
  draftsPicker.value = current.id;
}

function selectDraft(draft) {
  current = draft;
  title.value = draft.name;
  lyrics.value = draft.text;
  renderDrafts();
  saveButton.disabled = saving || !draft.text.trim();
  rememberDrafts();
}

function recordEdits() {
  current.name = title.value;
  current.text = lyrics.value;
  draftsPicker.selectedOptions[0].text = current.name.trim() || 'Sin título';
  saveButton.disabled = saving || !current.text.trim();
  rememberDrafts();
}

async function saveToComputer() {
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
        statusMessage.textContent = `Guardado en el PC · ${handle.name}`;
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

document.querySelectorAll('[data-section]').forEach(button => button.addEventListener('click', () => {
  const start = lyrics.selectionStart;
  const before = start > 0 && !lyrics.value.slice(0, start).endsWith('\n') ? '\n\n' : '';
  lyrics.setRangeText(`${before}[${button.dataset.section}]\n`, start, lyrics.selectionEnd, 'end');
  lyrics.focus();
  recordEdits();
}));

lyrics.addEventListener('input', recordEdits);
title.addEventListener('input', recordEdits);
saveButton.addEventListener('click', saveToComputer);
window.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    void saveToComputer();
  }
});

selectDraft(current);
