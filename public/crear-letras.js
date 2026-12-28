const galician = {
  'Idioma de la página': 'Idioma da páxina',
  'Tus borradores': 'Os teus borradores',
  'Nuevo borrador': 'Novo borrador',
  'Abrir TXT o LRC': 'Abrir TXT ou LRC',
  'Sin título': 'Sen título',
  'Nombre de la canción': 'Nome da canción',
  'Escribe o pega aquí la letra de tu canción': 'Escribe ou pega aquí a letra da túa canción',
  'Añadir una sección': 'Engadir unha sección',
  'Más secciones': 'Máis seccións',
  'Preestribillo': 'Prerretrouso',
  'Estribillo': 'Retrouso',
  'Puente': 'Ponte',
  'Crear estribillo': 'Crear retrouso',
  'Editar estribillo': 'Editar retrouso',
  'Texto del estribillo': 'Texto do retrouso',
  'Guardar e insertar': 'Gardar e inserir',
  'Guardar cambios': 'Gardar os cambios',
  'Guardar en el Dispositivo': 'Gardar no dispositivo',
  '¿Guardar los cambios?': 'Gardar os cambios?',
  'Nombre para guardar': 'Nome para gardar',
  'Usa otro nombre para guardar una copia en Tus borradores.': 'Usa outro nome para gardar unha copia nos teus borradores.',
  'Elige el nombre del archivo.': 'Escolle o nome do ficheiro.',
  'Guardar': 'Gardar',
  'Guardar y continuar': 'Gardar e continuar',
  'No guardar': 'Non gardar',
  'Letra sin título': 'Letra sen título',
  'Guardado en el dispositivo · {name}': 'Gardado no dispositivo · {name}',
  'Descarga solicitada · {name}': 'Descarga solicitada · {name}',
  'Escribe un nombre.': 'Escribe un nome.',
  'No se pudo guardar el archivo. Prueba otra carpeta.': 'Non se puido gardar o ficheiro. Proba noutro cartafol.',
  'No se pudo guardar el borrador. Puedes cancelar y guardar una copia en el dispositivo.': 'Non se puido gardar o borrador. Podes cancelar e gardar unha copia no dispositivo.',
  'Cambios pendientes. Puedes guardar una copia en el dispositivo.': 'Cambios pendentes. Podes gardar unha copia no dispositivo.',
  'Cambios pendientes de guardar': 'Cambios pendentes de gardar',
  'Borrador guardado en este dispositivo': 'Borrador gardado neste dispositivo',
  'Guarda una copia en el dispositivo.': 'Garda unha copia no dispositivo.',
  '¿Eliminar el borrador?': 'Eliminar o borrador?',
  'Se eliminará «{name}» de Tus borradores.{pending}': 'Eliminarase «{name}» dos teus borradores.{pending}',
  ' También se eliminarán sus cambios pendientes.': ' Tamén se eliminarán os cambios pendentes.',
  'No se pudo eliminar el borrador. Puedes volver a intentarlo.': 'Non se puido eliminar o borrador. Podes volver intentalo.',
  'Selecciona un archivo TXT o LRC.': 'Escolle un ficheiro TXT ou LRC.',
  'No se pudo abrir la letra.': 'Non se puido abrir a letra.',
  'No se pudo preparar la letra. Puedes guardarla como archivo e importarla en Studio.': 'Non se puido preparar a letra. Podes gardala como ficheiro e importala en Studio.',
  'La letra es demasiado larga para abrirla directamente. Guárdala como archivo para importarla.': 'A letra é demasiado longa para abrila directamente. Gárdaa como ficheiro para importala.',
  'Cerrar': 'Pechar',
  'Diccionario': 'Dicionario',
  'Cerrar sugerencias': 'Pechar as suxestións',
  'No se pudo cargar el corrector.': 'Non se puido cargar o corrector.',
  'Ignorar en esta letra': 'Ignorar nesta letra',
  'Volver a revisar': 'Revisar de novo',
  'Guardar en mi diccionario': 'Gardar no meu dicionario',
  'Quitar de mi diccionario': 'Quitar do meu dicionario',
  'No se pudo guardar la elección en este dispositivo.': 'Non se puido gardar a elección neste dispositivo.',
  'Palabra guardada en mi diccionario.': 'Palabra gardada no meu dicionario.',
  'Palabra ignorada en esta letra.': 'Palabra ignorada nesta letra.',
  'Palabra pendiente de revisión.': 'Palabra pendente de revisión.',
  'No se pudieron consultar las alternativas.': 'Non se puideron consultar as alternativas.',
  'El diccionario no ofrece alternativas para esta palabra.': 'O dicionario non ofrece alternativas para esta palabra.',
  'Escribe una palabra para buscar.': 'Escribe unha palabra para buscar.',
  'No se pudo cargar el repertorio de sinónimos.': 'Non se puido cargar o repertorio de sinónimos.',
  'No hay coincidencias en {source}. Si es un verbo, prueba en infinitivo.': 'Non hai coincidencias en {source}. Se é un verbo, proba en infinitivo.',
  'Consultar en la Real Academia Galega ↗': 'Consultar na Real Academia Galega ↗',
};
const languageKey = 'sonceibe-lyrics-language-v1';
const languageSelect = document.getElementById('page-language');
const localizedLabels = [
  ['data-i18n', null],
  ['data-i18n-label', 'aria-label'],
  ['data-i18n-placeholder', 'placeholder'],
].flatMap(([marker, attribute]) => Array.from(document.querySelectorAll(`[${marker}]`), element => ({
  element,
  attribute,
  text: attribute ? element.getAttribute(attribute) : element.textContent.trim(),
})));
let pageLanguage = 'gl';
try {
  const savedLanguage = localStorage.getItem(languageKey) ?? localStorage.getItem('sonceibe-lyrics-spelling-v1');
  if (savedLanguage === 'gl' || savedLanguage === 'es') pageLanguage = savedLanguage;
} catch { /* The language can still be changed for the current page. */ }

function translate(message, values) {
  const localized = pageLanguage === 'gl' ? galician[message] ?? message : message;
  return values ? localized.replace(/\{(\w+)\}/g, (_, key) => values[key]) : localized;
}

function renderPageLanguage() {
  document.documentElement.lang = pageLanguage;
  languageSelect.value = pageLanguage;
  for (const { element, attribute, text } of localizedLabels) {
    if (attribute) element.setAttribute(attribute, translate(text));
    else element.textContent = translate(text);
  }
}

const draftsPicker = document.getElementById('drafts');
const backLink = document.getElementById('back');
const title = document.getElementById('title');
const workspaceSidebar = document.getElementById('workspace-sidebar');
const editorControls = document.getElementById('editor-controls');
const saveControls = document.getElementById('save-controls');
const lyricColumns = document.getElementById('lyric-columns');
const lyricFields = Array.from(lyricColumns.querySelectorAll('textarea'));
const noMisspellings = [];
const lyricViews = lyricFields.map(field => {
  const column = field.parentElement;
  const input = document.createElement('div');
  input.className = 'lyric-input';
  const highlight = document.createElement('div');
  highlight.className = 'lyric-highlight';
  highlight.setAttribute('aria-hidden', 'true');
  highlight.hidden = true;
  field.before(input);
  input.append(field, highlight);
  return { column, field, highlight, highlightedText: '', highlightedErrors: noMisspellings, spelling: null };
});
const spellingError = document.getElementById('spelling-error');
const spellingPanel = document.getElementById('spelling-suggestions');
const spellingPanelWord = document.getElementById('spelling-suggestion-word');
const spellingPanelStatus = document.getElementById('spelling-suggestion-status');
const spellingPanelList = document.getElementById('spelling-suggestion-list');
const spellingAlternatives = document.getElementById('spelling-alternatives');
const spellingWordActions = document.getElementById('spelling-word-actions');
const spellingIgnore = document.getElementById('spelling-ignore');
const spellingRemember = document.getElementById('spelling-remember');
const spellingWordStatus = document.getElementById('spelling-word-status');
const synonymForm = document.getElementById('synonym-search');
const synonymWord = document.getElementById('synonym-word');
const synonymStatus = document.getElementById('synonym-status');
const synonymList = document.getElementById('synonym-list');
const synonymAcademy = document.getElementById('synonym-academy');
let spellingWorker;
let spellingTimer;
let spellingRequest;
let suggestionRequest;
let synonymRequest;
let spellingId = 0;
let personalWords = new Set();
let ignoredWords = new Set();
const layoutControl = document.getElementById('layout-control');
const columnCount = document.getElementById('column-count');
const wideEditor = window.matchMedia('(min-width: 62rem)');
const fileInput = document.getElementById('file');
const statusMessage = document.getElementById('status');
let editorStatus = [''];
const saveButton = document.getElementById('save');
const openStudioButton = document.getElementById('open-studio');
const copySunoButton = document.getElementById('copy-suno');
const extraSection = document.getElementById('extra-section');
const chorusButton = document.getElementById('insert-chorus');
const editChorusButton = document.getElementById('edit-chorus');
const chorusDialog = document.getElementById('chorus-dialog');
const chorusForm = document.getElementById('chorus-form');
const chorusHeading = document.getElementById('chorus-heading');
const chorusText = document.getElementById('chorus-text');
const saveChorusButton = document.getElementById('save-chorus');
const saveDialog = document.getElementById('save-dialog');
const saveForm = document.getElementById('save-form');
const saveName = document.getElementById('save-name');
const saveError = document.getElementById('save-error');
const discardButton = document.getElementById('discard-changes');
const confirmSave = document.getElementById('confirm-save');
const deleteDraftButton = document.getElementById('delete-draft');
const deleteDialog = document.getElementById('delete-dialog');
const deleteError = document.getElementById('delete-error');
const meter = document.createElement('textarea');
meter.className = 'lyric-measure';
meter.tabIndex = -1;
meter.setAttribute('aria-hidden', 'true');
lyricViews[0].column.append(meter);

const isDesktop = location.hostname === 'tauri.localhost' || location.protocol === 'tauri:';
if (isDesktop) {
  backLink.removeAttribute('href');
  openStudioButton.hidden = true;
}

let storageScope = 'windows';
if (!isDesktop) {
  try { storageScope = sessionStorage.getItem('sonceibe-lyrics-account'); }
  catch { storageScope = null; }
}
const draftsPrefix = `sonceibe-lyrics-draft-v1:${storageScope}:`;
const selectedKey = `sonceibe-lyrics-selected-v1:${storageScope}`;
const recoveryPrefix = `sonceibe-lyrics-recovery-v1:${storageScope}:`;
const personalWordsPrefix = `sonceibe-lyrics-dictionary-v1:${storageScope ?? 'device'}:`;
const ignoredWordsPrefix = `sonceibe-lyrics-ignored-v1:${storageScope ?? 'device'}:`;

function newDraft(name = '', text = '', format = 'txt') {
  return { id: crypto.randomUUID(), name, text, format };
}

function isDraft(draft) {
  return draft && typeof draft.id === 'string' && typeof draft.name === 'string'
    && typeof draft.text === 'string' && ['txt', 'lrc'].includes(draft.format);
}

function readDrafts() {
  if (!storageScope) return [];
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(draftsPrefix)).flatMap(key => {
      try {
        const draft = JSON.parse(localStorage.getItem(key));
        if (isDraft(draft) && `${draftsPrefix}${draft.id}` === key) return [draft];
      } catch { /* Continue opening the other drafts. */ }
      return [];
    });
  } catch { return []; }
}

const drafts = readDrafts();
let initialDraft = drafts[0];
let saving = false;
let nextAction = null;
let allowUnload = false;
let activeLyricField = lyricFields[0];
let parts = [];
const undoLyrics = [];
const redoLyrics = [];
let lastLyricEdit;
try {
  if (storageScope) {
    const selected = sessionStorage.getItem(selectedKey) ?? localStorage.getItem(selectedKey);
    const recovery = JSON.parse(localStorage.getItem(recoveryPrefix + selected));
    initialDraft = isDraft(recovery) && recovery.id === selected ? recovery
      : drafts.find(draft => draft.id === selected) || initialDraft;
  }
} catch { /* The editor can still save a file. */ }
let current;

function savedVersion() {
  return drafts.find(draft => draft.id === current.id);
}

function hasChanges() {
  const saved = savedVersion();
  return current.name !== (saved?.name ?? '') || current.text !== (saved?.text ?? '')
    || getChorus() !== (typeof saved?.chorus === 'string' ? saved.chorus.trim() : '');
}

function clearRecovery(draftId) {
  if (!storageScope) return;
  try {
    localStorage.removeItem(recoveryPrefix + draftId);
  } catch { /* Drafts already saved remain available. */ }
}

function showStatus(message, values) {
  editorStatus = [message, values];
  statusMessage.textContent = translate(message, values);
}

function rememberDrafts() {
  const dirty = hasChanges();
  deleteDraftButton.disabled = !dirty && !savedVersion();
  openStudioButton.disabled = copySunoButton.disabled = !current.text.trim();
  if (!storageScope) {
    showStatus(dirty ? 'Cambios pendientes. Puedes guardar una copia en el dispositivo.' : '');
    return;
  }
  try {
    sessionStorage.setItem(selectedKey, current.id);
    localStorage.setItem(selectedKey, current.id);
    if (dirty) localStorage.setItem(recoveryPrefix + current.id, JSON.stringify(current));
    else clearRecovery(current.id);
    showStatus(dirty ? 'Cambios pendientes de guardar'
      : savedVersion() ? 'Borrador guardado en este dispositivo' : '');
  } catch { showStatus('Guarda una copia en el dispositivo.'); }
}

function renderDrafts() {
  const list = savedVersion() ? drafts.map(draft => draft.id === current.id ? current : draft) : [current, ...drafts];
  draftsPicker.replaceChildren(...list.map(draft => new Option(draft.name.trim() || translate('Sin título'), draft.id)));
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
  chorusHeading.textContent = translate(chorus ? 'Editar estribillo' : 'Crear estribillo');
  chorusText.value = chorus;
  saveChorusButton.textContent = translate(chorus ? 'Guardar cambios' : 'Guardar e insertar');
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

function restoreLegacyColumns(text, count) {
  const lines = text.split('\n');
  const cuts = current.columnCuts;
  if (!Array.isArray(cuts) || cuts.length !== count - 1
    || !cuts.every((cut, index) => Number.isInteger(cut) && cut >= (cuts[index - 1] ?? 0) && cut <= lines.length)) return;
  return [...cuts, lines.length].flatMap((end, index) => {
    const start = cuts[index - 1] ?? 0;
    if (start === lines.length) return [];
    return [{ text: lines.slice(start, end).join('\n'), separator: end < lines.length && end > start ? '\n' : '' }];
  });
}

function restoreColumns(text, count) {
  const layout = current.columnLayout;
  if (layout?.count !== count || !Array.isArray(layout.cuts) || layout.cuts.length >= count) return;
  let start = 0;
  const restored = [];
  for (const cut of layout.cuts) {
    if (!Array.isArray(cut)) return;
    const [length, separator] = cut;
    const end = start + length;
    if (!Number.isInteger(length) || length < 0 || end > text.length
      || !['', '\n'].includes(separator) || !text.startsWith(separator, end)) return;
    restored.push({ text: text.slice(start, end), separator });
    start = end + separator.length;
  }
  return [...restored, { text: text.slice(start), separator: '' }];
}

function columnCountVisible() {
  return Number(lyricColumns.dataset.columns);
}

function alignLyricHighlight({ field, highlight }) {
  if (highlight.hidden) return;
  highlight.style.width = `${field.clientWidth}px`;
  highlight.style.height = `${field.clientHeight}px`;
  highlight.scrollTop = field.scrollTop;
  highlight.scrollLeft = field.scrollLeft;
}

function updateLyricHighlight(view) {
  const { field, highlight } = view;
  const text = field.value;
  const errors = view.spelling?.text === text ? view.spelling.ranges : noMisspellings;
  if (view.highlightedText !== text || view.highlightedErrors !== errors) {
    view.highlightedText = text;
    view.highlightedErrors = errors;
    const marks = [...text.matchAll(/\[([^\[\]\r\n]+?)(?:[ \t]+\d+)?\]/g)]
      .filter(tag => sunoSections.has(tag[1].toLowerCase()))
      .map(tag => ({ index: tag.index, size: tag[0].length, className: 'lyric-tag' }));
    for (const [index, size] of errors) marks.push({ index, size, className: 'lyric-misspelling' });
    marks.sort((a, b) => a.index - b.index);
    highlight.hidden = marks.length === 0;
    field.classList.toggle('has-lyric-highlights', !highlight.hidden);
    if (highlight.hidden) {
      highlight.replaceChildren();
    } else {
      const painted = document.createDocumentFragment();
      let start = 0;
      for (const mark of marks) {
        painted.append(text.slice(start, mark.index));
        const label = document.createElement('span');
        label.className = mark.className;
        label.textContent = text.slice(mark.index, mark.index + mark.size);
        painted.append(label);
        start = mark.index + mark.size;
      }
      // Textareas reserve a row after a trailing line break.
      painted.append(text.slice(start) + (text.endsWith('\n') ? '\u200b' : ''));
      highlight.replaceChildren(painted);
    }
  }
  alignLyricHighlight(view);
}

function showSpellingError() {
  spellingError.textContent = translate('No se pudo cargar el corrector.');
  spellingError.hidden = false;
  spellingWorker?.terminate();
  spellingWorker = undefined;
  spellingRequest = undefined;
  closeSpellingSuggestions();
}

function positionSpellingSuggestions() {
  if (!suggestionRequest) return;
  const { x, y } = suggestionRequest;
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? window.innerWidth;
  const height = viewport?.height ?? window.innerHeight;
  spellingPanel.style.maxHeight = `${Math.min(height * .55, Math.max(0, height - 16))}px`;
  const box = spellingPanel.getBoundingClientRect();
  const right = left + width - 8;
  const bottom = top + height - 8;
  const proposedTop = y + 10 + box.height <= bottom ? y + 10 : y - box.height - 10;
  spellingPanel.style.left = `${Math.max(left + 8, Math.min(x, right - box.width))}px`;
  spellingPanel.style.top = `${Math.max(top + 8, Math.min(proposedTop, bottom - box.height))}px`;
}

function closeSpellingSuggestions(restoreFocus = false) {
  const field = suggestionRequest?.field;
  suggestionRequest = undefined;
  synonymRequest = undefined;
  spellingPanel.hidden = true;
  if (restoreFocus) field?.focus({ preventScroll: true });
}

function wordAtSelection(field) {
  const { selectionStart: offset, selectionEnd: end, value } = field;
  const selected = value.slice(offset, end).trimEnd();
  for (const match of value.matchAll(/\[[^\]\r\n]*\]|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu)) {
    if (match.index > offset) return;
    if (match[0].startsWith('[')) continue;
    if (offset === end ? offset <= match.index + match[0].length : match.index === offset && selected === match[0]) {
      return match;
    }
  }
}

function localWordKey(word) {
  return word.trim().normalize('NFC').toLocaleLowerCase(pageLanguage);
}

function spellingWordStorageKey(personal) {
  return personal ? personalWordsPrefix + pageLanguage : `${ignoredWordsPrefix}${current.id}:${pageLanguage}`;
}

function readWordChoices(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) return new Set(saved.filter(word => typeof word === 'string').map(localWordKey));
  } catch { /* The dictionary can still be used with its default words. */ }
  return new Set();
}

function loadWordChoices() {
  personalWords = readWordChoices(spellingWordStorageKey(true));
  ignoredWords = readWordChoices(spellingWordStorageKey(false));
  spellingRequest = undefined;
}

function renderSpellingWordActions() {
  if (!suggestionRequest) return;
  const word = localWordKey(suggestionRequest.word);
  const personal = personalWords.has(word);
  const ignored = ignoredWords.has(word);
  const misspelled = suggestionRequest.misspelled && !personal && !ignored;
  spellingPanelWord.toggleAttribute('data-misspelled', misspelled);
  spellingAlternatives.hidden = !misspelled;
  spellingWordActions.hidden = !misspelled && !personal && !ignored;
  spellingIgnore.hidden = personal;
  spellingIgnore.textContent = translate(ignored ? 'Volver a revisar' : 'Ignorar en esta letra');
  spellingRemember.textContent = translate(personal ? 'Quitar de mi diccionario' : 'Guardar en mi diccionario');
}

function updateWordChoice(personal) {
  if (!suggestionRequest) return;
  const word = localWordKey(suggestionRequest.word);
  const key = spellingWordStorageKey(personal);
  const choices = readWordChoices(key);
  const added = !choices.delete(word);
  if (added) choices.add(word);
  spellingWordStatus.hidden = false;
  try {
    localStorage.setItem(key, JSON.stringify([...choices]));
  } catch {
    spellingWordStatus.textContent = translate('No se pudo guardar la elección en este dispositivo.');
    positionSpellingSuggestions();
    return;
  }
  if (personal) personalWords = choices;
  else ignoredWords = choices;
  if (added) {
    lyricViews.forEach(view => {
      if (view.spelling?.text !== view.field.value) return;
      const { text, ranges } = view.spelling;
      view.spelling = { text, ranges: ranges.filter(([start, length]) => localWordKey(text.slice(start, start + length)) !== word) };
      updateLyricHighlight(view);
    });
  }
  spellingWordStatus.textContent = translate(added
    ? (personal ? 'Palabra guardada en mi diccionario.' : 'Palabra ignorada en esta letra.')
    : 'Palabra pendiente de revisión.');
  renderSpellingWordActions();
  positionSpellingSuggestions();
  spellingRequest = undefined;
  scheduleSpelling();
}

function openSpellingSuggestions(view, x, y) {
  const { field, spelling } = view;
  const match = wordAtSelection(field);
  if (!match) {
    closeSpellingSuggestions();
    return false;
  }
  const [word] = match;
  const misspelled = spelling?.text === field.value && spelling.ranges.some(([start]) => start === match.index);
  suggestionRequest = { id: ++spellingId, field, text: field.value, word, start: match.index, misspelled, x, y };
  spellingPanelWord.textContent = word;
  spellingWordStatus.hidden = true;
  spellingPanelStatus.textContent = translate('Buscando alternativas…');
  spellingPanelList.replaceChildren();
  spellingPanelList.hidden = true;
  synonymWord.value = word;
  renderSpellingWordActions();
  spellingPanel.hidden = false;
  lookUpSynonyms();
  if (misspelled && suggestionRequest) sendSpellingRequest({ id: suggestionRequest.id, language: pageLanguage, word });
  return true;
}

function lookUpSynonyms() {
  if (!suggestionRequest) return;
  const synonym = synonymWord.value.trim();
  synonymRequest = { id: ++spellingId, word: synonym };
  synonymList.replaceChildren();
  synonymList.hidden = true;
  synonymStatus.textContent = translate(synonym ? 'Buscando sinónimos…' : 'Escribe una palabra para buscar.');
  updateSynonymAcademyLink();
  positionSpellingSuggestions();
  if (synonym) sendSpellingRequest({ id: synonymRequest.id, language: pageLanguage, synonym });
}

function updateSynonymAcademyLink(term = synonymWord.value) {
  const word = localWordKey(term);
  synonymAcademy.hidden = !/[\p{L}\p{M}]/u.test(word);
  if (synonymAcademy.hidden) return;
  const encoded = encodeURIComponent(word);
  const isGalician = pageLanguage === 'gl';
  synonymAcademy.textContent = translate(isGalician ? 'Consultar en la Real Academia Galega ↗' : 'Consultar en la RAE ↗');
  synonymAcademy.href = isGalician
    ? `https://academia.gal/dicionario/-/termo/sinonimos/${encoded}`
    : `https://dle.rae.es/${encoded}`;
}

function displayWords(list, words) {
  list.replaceChildren(...words.map(word => {
    const option = document.createElement('li');
    option.textContent = word;
    return option;
  }));
  list.hidden = words.length === 0;
  positionSpellingSuggestions();
}

function renderSpellingSuggestions({ error, suggestions = [] }) {
  if (suggestionRequest.field.value !== suggestionRequest.text) {
    closeSpellingSuggestions();
    return;
  }
  spellingPanelStatus.textContent = translate(error ? 'No se pudieron consultar las alternativas.'
    : suggestions.length ? '' : 'El diccionario no ofrece alternativas para esta palabra.');
  displayWords(spellingPanelList, suggestions);
}

function receiveSpelling({ data }) {
  if (data.id === synonymRequest?.id && suggestionRequest) {
    const synonyms = data.synonyms ?? [];
    const source = pageLanguage === 'gl' ? 'Galnet' : 'OpenThesaurus';
    synonymStatus.textContent = data.error ? translate('No se pudo cargar el repertorio de sinónimos.')
      : synonyms.length ? (data.lemma ? `${source} · ${data.lemma}` : source)
        : translate('No hay coincidencias en {source}. Si es un verbo, prueba en infinitivo.', { source });
    if (data.lemma && synonymRequest.word === synonymWord.value.trim()) updateSynonymAcademyLink(data.lemma);
    displayWords(synonymList, synonyms);
    return;
  }
  if (data.id === suggestionRequest?.id) {
    renderSpellingSuggestions(data);
    return;
  }
  const request = spellingRequest;
  if (data.id !== request?.id) return;
  if (data.error) {
    showSpellingError();
    return;
  }
  spellingError.hidden = true;
  lyricViews.forEach((view, index) => {
    if (view.field.value === request.texts[index]) {
      view.spelling = { text: request.texts[index], ranges: data.ranges[index] };
      updateLyricHighlight(view);
      if (suggestionRequest?.field === view.field && suggestionRequest.text === view.field.value) {
        const request = suggestionRequest;
        const misspelled = view.spelling.ranges.some(([start]) => start === request.start);
        if (misspelled && !request.misspelled) {
          spellingPanelStatus.textContent = translate('Buscando alternativas…');
          sendSpellingRequest({ id: request.id, language: pageLanguage, word: request.word });
        }
        request.misspelled = misspelled;
        renderSpellingWordActions();
        positionSpellingSuggestions();
      }
    }
  });
}

function sendSpellingRequest(request) {
  try {
    if (!spellingWorker) {
      spellingWorker = new Worker('crear-letras-corrector.js?v=3');
      spellingWorker.addEventListener('message', receiveSpelling);
      spellingWorker.addEventListener('error', event => {
        event.preventDefault();
        showSpellingError();
      });
    }
    spellingWorker.postMessage(request);
  } catch { showSpellingError(); }
}

function scheduleSpelling() {
  const language = pageLanguage;
  const texts = lyricFields.map(field => field.value);
  if (spellingRequest?.language === language && texts.every((text, index) => text === spellingRequest.texts[index])) return;
  const request = { id: ++spellingId, language, texts, accepted: [...personalWords, ...ignoredWords] };
  spellingRequest = request;
  clearTimeout(spellingTimer);
  if (!texts.some(text => text.trim())) return;
  spellingTimer = setTimeout(() => sendSpellingRequest(request), 200);
}

function restartSpelling() {
  closeSpellingSuggestions();
  spellingWorker?.terminate();
  spellingWorker = undefined;
  loadWordChoices();
  spellingError.hidden = true;
  lyricViews.forEach(view => {
    view.field.lang = pageLanguage;
    view.spelling = null;
    updateLyricHighlight(view);
  });
  scheduleSpelling();
}

function setColumns(nextParts, caret) {
  parts = nextParts;
  const count = columnCountVisible();
  lyricViews.forEach((view, index) => {
    const { column, field } = view;
    column.hidden = index >= count;
    const value = nextParts[index]?.text ?? '';
    if (field.value !== value) field.value = value;
    updateLyricHighlight(view);
  });
  if (suggestionRequest && suggestionRequest.field.value !== suggestionRequest.text) closeSpellingSuggestions();
  scheduleSpelling();
  if (!caret) return;
  let start = 0;
  for (const [index, part] of parts.entries()) {
    const end = start + part.text.length;
    if (caret.offset < end || (caret.offset === end && part.separator) || index === parts.length - 1) {
      const field = lyricFields[index];
      field.focus();
      field.setSelectionRange(Math.max(0, caret.offset - start), Math.max(0, caret.end - start), caret.direction);
      return;
    }
    start = end + part.separator.length;
  }
}

function getCaret(field = activeLyricField) {
  const index = lyricFields.indexOf(field);
  const start = parts.slice(0, index).reduce((offset, part) => offset + part.text.length + part.separator.length, 0);
  return { offset: start + field.selectionStart, end: start + field.selectionEnd, direction: field.selectionDirection };
}

function lyricSnapshot(caret = getCaret()) {
  return { text: current.text, parts, count: columnCountVisible(), caret };
}

function rememberLyricEdit(before, caret, inputType) {
  if (before.text === current.text) return;
  const now = performance.now();
  const canGroup = ['insertText', 'deleteContentBackward', 'deleteContentForward'].includes(inputType)
    && before.caret.offset === before.caret.end;
  if (!canGroup || lastLyricEdit?.inputType !== inputType || lastLyricEdit.offset !== before.caret.offset
    || now - lastLyricEdit.time > 600) {
    undoLyrics.push(before);
    if (undoLyrics.length > 80) undoLyrics.shift();
  }
  lastLyricEdit = canGroup ? { inputType, offset: caret.offset, time: now } : null;
  redoLyrics.length = 0;
}

function moveLyricHistory(direction, field) {
  const undoing = direction === 'undo';
  const entry = (undoing ? undoLyrics : redoLyrics).pop();
  if (!entry) {
    setColumns(parts, getCaret(field));
    return;
  }
  (undoing ? redoLyrics : undoLyrics).push(lyricSnapshot(getCaret(field)));
  lastLyricEdit = null;
  current.text = entry.text;
  const text = entry.text.replace(/\r\n?/g, '\n');
  setColumns(entry.count === columnCountVisible() ? entry.parts : [{ text, separator: '' }], entry.caret);
  fitOverflow(text, entry.caret);
  rememberLyricChanges();
}

function hasOverflow() {
  return lyricFields.slice(0, columnCountVisible()).some(field => field.scrollHeight > field.clientHeight + 1);
}

function fitColumns(text) {
  const count = columnCountVisible();
  const fitted = [];
  let remaining = text;
  for (const field of lyricFields.slice(0, count - 1)) {
    if (!remaining) break;
    const bounds = field.getBoundingClientRect();
    meter.style.width = `${bounds.width}px`;
    meter.style.height = `${bounds.height}px`;
    meter.value = remaining;
    if (meter.scrollHeight <= meter.clientHeight + 1) break;
    let low = 0;
    let high = remaining.length;
    while (low < high) {
      const length = Math.ceil((low + high) / 2);
      meter.value = remaining.slice(0, length);
      if (meter.scrollHeight <= meter.clientHeight + 1) low = length;
      else high = length - 1;
    }
    let end = low;
    if (/\S/.test(remaining[end - 1] ?? '') && /\S/.test(remaining[end] ?? '')) {
      const gap = Math.max(...[' ', '\t', '\n'].map(char => remaining.lastIndexOf(char, end - 1)));
      if (gap >= 0) {
        const wordStart = gap + (remaining[gap] === '\n' ? 0 : 1);
        // Keep a wrapped word together if the preceding rows still use the same height.
        meter.style.height = '0px';
        meter.value = remaining.slice(0, end);
        const usedHeight = meter.scrollHeight;
        meter.value = remaining.slice(0, wordStart);
        if (meter.scrollHeight >= usedHeight - 1) end = wordStart;
      }
    }
    // Keep an emoji's surrogate pair together when a wrapped line spans two columns.
    if (/[\uDC00-\uDFFF]/.test(remaining[end] ?? '')) end--;
    if (end < 0 || (end === 0 && !remaining.startsWith('\n'))) break;
    const separator = remaining[end] === '\n' ? '\n' : '';
    fitted.push({ text: remaining.slice(0, end), separator });
    remaining = remaining.slice(end + separator.length);
  }
  return [...fitted, { text: remaining, separator: '' }];
}

function fitOverflow(text, caret) {
  if (columnCountVisible() < 2 || !hasOverflow()) return;
  setColumns(fitColumns(text), caret);
}

function renderLyrics(caret) {
  const count = wideEditor.matches ? Number(columnCount.value) : 1;
  const text = current.text.replace(/\r\n?/g, '\n');
  lyricColumns.dataset.columns = count;
  layoutControl.hidden = !wideEditor.matches;
  setColumns(restoreColumns(text, count) ?? restoreLegacyColumns(text, count) ?? [{ text, separator: '' }], caret);
  fitOverflow(text, caret);
  if (lyricFields.indexOf(activeLyricField) >= count) activeLyricField = lyricFields[0];
}

function selectDraft(draft) {
  if (chorusDialog.open) chorusDialog.close();
  closeSpellingSuggestions();
  if (current?.id !== draft.id) {
    undoLyrics.length = redoLyrics.length = 0;
    lastLyricEdit = null;
    for (const view of lyricViews) view.spelling = null;
  }
  current = { ...draft };
  loadWordChoices();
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
  draftsPicker.selectedOptions[0].text = current.name.trim() || translate('Sin título');
  rememberDrafts();
}

function recordLyrics(field, inputType, before = lyricSnapshot(getCaret(field))) {
  const count = columnCountVisible();
  const index = lyricFields.indexOf(field);
  const previous = parts[index]?.text ?? '';
  const pullsTextForward = index < parts.length - 1 && field.value.length < previous.length;
  const removedWholeColumn = !field.value && (index === 0 || parts[index - 1]?.separator === '\n');
  const leftLineBreak = field.value.endsWith('\n') && !previous.endsWith('\n');
  // A column break is hidden in the editor. Avoid leaving an extra blank line
  // when a deletion already includes the end of the visible column.
  const removeBreak = pullsTextForward && field.selectionStart === field.value.length
    && (removedWholeColumn || leftLineBreak);
  const values = lyricFields.slice(0, count).map(input => input.value);
  const last = Math.max(parts.length - 1, values.findLastIndex(value => value.length > 0));
  parts = values.slice(0, last + 1).map((text, column) => ({
    text,
    separator: column === last || (column === index && removeBreak) ? ''
      : (column < parts.length - 1 ? parts[column].separator : '\n'),
  }));
  current.text = parts.map(part => part.text + part.separator).join('');
  const caret = getCaret(field);
  rememberLyricEdit(before, caret, inputType);
  const reflow = ['insertFromPaste', 'insertFromDrop'].includes(inputType);
  if ((reflow || pullsTextForward) && count > 1) setColumns(fitColumns(current.text), caret);
  else {
    updateLyricHighlight(lyricViews[index]);
    fitOverflow(current.text, caret);
  }
  rememberLyricChanges();
}

function rememberLyricChanges() {
  const count = columnCountVisible();
  delete current.columnCuts;
  if (count > 1) {
    current.columnLayout = { count, cuts: parts.slice(0, -1).map(part => [part.text.length, part.separator]) };
  } else {
    delete current.columnLayout;
  }
  saveButton.disabled = saving || !current.text.trim();
  rememberDrafts();
  scheduleSpelling();
}

async function writeToDevice(name) {
  const format = current.format;
  const base = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().replace(/\.+$/, '');
  const stem = base.toLowerCase().endsWith(`.${format}`) ? base.slice(0, -format.length - 1) : base;
  const filename = `${stem.slice(0, 120) || 'letra'}.${format}`;
  const blob = new Blob([current.text], { type: 'text/plain;charset=utf-8' });
  if (typeof window.showSaveFilePicker === 'function') {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        startIn: 'documents',
        types: [{ description: 'Letra de canción', accept: { 'text/plain': [`.${format}`] } }],
      });
      const writer = await handle.createWritable();
      try { await writer.write(blob); await writer.close(); }
      catch (error) { await writer.abort().catch(() => {}); throw error; }
      return ['Guardado en el dispositivo · {name}', { name: handle.name }];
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
  return ['Descarga solicitada · {name}', { name: filename }];
}

function keepDraft(draft, hasDeviceCopy = false) {
  try {
    if (storageScope) localStorage.setItem(`${draftsPrefix}${draft.id}`, JSON.stringify(draft));
  } catch (error) {
    if (!hasDeviceCopy) throw error;
  }
  const index = drafts.findIndex(item => item.id === draft.id);
  if (index >= 0) drafts[index] = draft;
  else drafts.unshift(draft);
}

function openSaveDialog(action = null) {
  if (saving || saveDialog.open || deleteDialog.open) return;
  nextAction = action;
  document.getElementById('save-heading').textContent = translate(action ? '¿Guardar los cambios?' : 'Guardar en el Dispositivo');
  document.getElementById('save-description').textContent = translate(action && storageScope
    ? 'Usa otro nombre para guardar una copia en Tus borradores.'
    : 'Elige el nombre del archivo.');
  confirmSave.textContent = translate(action ? 'Guardar y continuar' : 'Guardar');
  discardButton.hidden = !action;
  saveName.value = current.name.trim() || translate('Letra sin título');
  saveError.hidden = true;
  saveDialog.showModal();
  saveName.select();
}

function leaveDraft(action) {
  if (saving || saveDialog.open || deleteDialog.open) return;
  if (hasChanges()) openSaveDialog(action);
  else action(current);
}

function openLyricsInStudio(draft) {
  const destination = new URL(backLink.href);
  destination.searchParams.set('desde', 'letra');
  try {
    sessionStorage.setItem('sonceibe-pending-lyrics-v1', JSON.stringify({
      account: storageScope,
      title: draft.name.trim().slice(0, 160),
      text: draft.text,
      format: draft.format,
    }));
  } catch {
    showStatus('No se pudo preparar la letra. Puedes guardarla como archivo e importarla en Studio.');
    return;
  }
  allowUnload = true;
  location.assign(destination.href);
}

openStudioButton.addEventListener('click', () => {
  if (current.text.length > 200000) {
    showStatus('La letra es demasiado larga para abrirla directamente. Guárdala como archivo para importarla.');
    return;
  }
  leaveDraft(openLyricsInStudio);
});

const sunoSections = new Map([
  ['intro', 'Intro'], ['estrofa', 'Verse'], ['verse', 'Verse'],
  ['preestribillo', 'Pre-Chorus'], ['prerretrouso', 'Pre-Chorus'], ['pre-chorus', 'Pre-Chorus'],
  ['estribillo', 'Chorus'], ['retrouso', 'Chorus'], ['chorus', 'Chorus'],
  ['puente', 'Bridge'], ['ponte', 'Bridge'], ['bridge', 'Bridge'],
  ['instrumental', 'Instrumental'], ['final', 'Outro'], ['outro', 'Outro'],
]);

function lyricsForSuno(draft) {
  let lines = draft.text.replace(/\r\n?/g, '\n').split('\n');
  let verse = 0n;
  if (draft.format === 'lrc') {
    lines = lines.filter(line => !/^\s*\[(?:ti|ar|al|by|offset|length|re|ve):[^\]]*\]\s*$/i.test(line))
      .map(line => line.replace(/^[ \t]*(?:\[\d+:\d+(?:[.:]\d+)?\][ \t]*)+/, ''));
  }
  return lines.map(line => {
    const marker = line.match(/^([ \t]*)\[([^\]]+?)([ \t]+\d+)?\]([ \t]*)$/);
    const label = marker && sunoSections.get(marker[2].toLowerCase());
    if (label === 'Verse') {
      const number = marker[3] ? BigInt(marker[3].trim()) : verse + 1n;
      if (number > verse) verse = number;
      return `${marker[1]}[Verse ${number}]${marker[4]}`;
    }
    return label ? `${marker[1]}[${label}${marker[3] ?? ''}]${marker[4]}` : line;
  }).join('\n');
}

copySunoButton.addEventListener('click', async () => {
  const text = lyricsForSuno(current);
  try {
    await navigator.clipboard.writeText(text);
    showStatus('Letra copiada para Suno');
  } catch {
    const dialog = document.getElementById('suno-copy-dialog');
    const field = document.getElementById('suno-text');
    field.value = text;
    if (!dialog.open) dialog.showModal();
    field.select();
  }
});

draftsPicker.addEventListener('change', () => {
  const draft = drafts.find(item => item.id === draftsPicker.value);
  draftsPicker.value = current.id;
  if (draft && draft.id !== current.id) leaveDraft(() => selectDraft(draft));
});

deleteDraftButton.addEventListener('click', () => {
  const name = (savedVersion()?.name ?? current.name).trim() || translate('Sin título');
  const pending = hasChanges() ? translate(' También se eliminarán sus cambios pendientes.') : '';
  document.getElementById('delete-description').textContent = translate('Se eliminará «{name}» de Tus borradores.{pending}', { name, pending });
  deleteError.hidden = true;
  deleteDialog.showModal();
});

document.getElementById('cancel-delete').addEventListener('click', () => deleteDialog.close());
document.getElementById('delete-form').addEventListener('submit', event => {
  event.preventDefault();
  const { id } = current;
  const index = drafts.findIndex(draft => draft.id === id);
  try {
    if (storageScope) {
      localStorage.removeItem(recoveryPrefix + id);
      if (index >= 0) localStorage.removeItem(draftsPrefix + id);
    }
  } catch {
    deleteError.textContent = translate('No se pudo eliminar el borrador. Puedes volver a intentarlo.');
    deleteError.hidden = false;
    return;
  }
  if (index >= 0) drafts.splice(index, 1);
  try {
    for (const language of ['es', 'gl']) localStorage.removeItem(`${ignoredWordsPrefix}${id}:${language}`);
  } catch { /* The draft has already been deleted. */ }
  deleteDialog.close();
  selectDraft(drafts[index] ?? drafts[index - 1] ?? drafts[0] ?? newDraft());
  showStatus('Borrador eliminado');
  if (drafts.length) draftsPicker.focus();
  else title.focus();
});

document.getElementById('new-draft').addEventListener('click', () => leaveDraft(() => {
  selectDraft(newDraft());
  title.focus();
}));

backLink.addEventListener('click', event => {
  if (!backLink.href || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
    || (!hasChanges() && !saving)) return;
  const href = backLink.href;
  event.preventDefault();
  leaveDraft(() => {
    allowUnload = true;
    location.assign(href);
  });
});

document.getElementById('open-file').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  if (!file) return;
  try {
    const extension = file.name.match(/\.(txt|lrc)$/i);
    if (!extension) { showStatus('Selecciona un archivo TXT o LRC.'); return; }
    const source = current;
    const text = (await file.text()).replace(/^\uFEFF/, '');
    if (current !== source) return;
    const draft = newDraft(file.name.slice(0, -extension[0].length), text, extension[1].toLowerCase());
    leaveDraft(() => {
      keepDraft(draft, true);
      selectDraft(draft);
    });
  } catch { showStatus('No se pudo abrir la letra.'); }
});

document.getElementById('cancel-save').addEventListener('click', () => {
  if (!saving) saveDialog.close();
});
saveDialog.addEventListener('cancel', event => {
  if (saving) event.preventDefault();
});
discardButton.addEventListener('click', () => {
  if (saving || !nextAction) return;
  const action = nextAction;
  clearRecovery(current.id);
  saveDialog.close();
  action(current);
});
saveForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (saving) return;
  const name = saveName.value.trim();
  if (!name) {
    saveError.textContent = translate('Escribe un nombre.');
    saveError.hidden = false;
    saveName.focus();
    return;
  }
  const action = nextAction;
  const toDevice = !action || !storageScope;
  const saved = savedVersion();
  const draft = { ...current, id: saved && name !== saved.name.trim() ? crypto.randomUUID() : current.id, name };
  saving = true;
  confirmSave.disabled = true;
  saveError.hidden = true;
  try {
    const deviceStatus = toDevice ? await writeToDevice(name) : undefined;
    if (toDevice && !deviceStatus) return;
    keepDraft(draft, toDevice);
    clearRecovery(current.id);
    saveDialog.close();
    if (action) action(draft);
    else {
      selectDraft(draft);
      showStatus(...deviceStatus);
    }
  } catch {
    saveError.textContent = translate(toDevice ? 'No se pudo guardar el archivo. Prueba otra carpeta.'
      : 'No se pudo guardar el borrador. Puedes cancelar y guardar una copia en el dispositivo.');
    saveError.hidden = false;
  } finally {
    saving = false;
    confirmSave.disabled = false;
    saveButton.disabled = !current.text.trim();
  }
});

function insertSection(text) {
  const lyrics = activeLyricField;
  const snapshot = lyricSnapshot(getCaret(lyrics));
  const start = lyrics.selectionStart;
  const before = start > 0 && !lyrics.value.slice(0, start).endsWith('\n') ? '\n\n' : '';
  lyrics.setRangeText(`${before}${text}\n`, start, lyrics.selectionEnd, 'end');
  lyrics.focus();
  recordLyrics(lyrics, 'insertSection', snapshot);
}

function insertChorus(text) {
  const marker = /^\[(?:Estribillo|Retrouso)\](?=\n|$)/i;
  const label = `[${translate('Estribillo')}]`;
  insertSection(marker.test(text) ? text.replace(marker, label) : `${label}\n${text}`);
}

function insertSongSection(section) {
  if (section !== 'Estrofa') {
    insertSection(`[${translate(section)}]`);
    return;
  }
  let verse = 0n;
  for (const [, index] of current.text.matchAll(/^[ \t]*(?:\[\d+:\d+(?:[.:]\d+)?\][ \t]*)*\[(?:Estrofa|Verse)(?:[ \t]+(\d+))?\][ \t]*\r?$/gim)) {
    const number = index ? BigInt(index) : verse + 1n;
    if (number > verse) verse = number;
  }
  insertSection(`[Estrofa ${verse + 1n}]`);
}

document.querySelectorAll('[data-section]').forEach(button => button.addEventListener('click', () => {
  insertSongSection(button.dataset.section);
}));
extraSection.addEventListener('change', () => {
  if (extraSection.value) insertSongSection(extraSection.value);
  extraSection.value = '';
});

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

const highlightResize = new ResizeObserver(entries => {
  for (const { target } of entries) alignLyricHighlight(lyricViews[lyricFields.indexOf(target)]);
});

lyricViews.forEach(view => {
  const { field } = view;
  let before;
  field.setAttribute('aria-keyshortcuts', 'Alt+ArrowDown');
  highlightResize.observe(field);
  field.addEventListener('scroll', () => {
    alignLyricHighlight(view);
    if (suggestionRequest?.field === field) closeSpellingSuggestions();
  });
  field.addEventListener('focus', () => { activeLyricField = field; });
  field.addEventListener('click', () => closeSpellingSuggestions());
  field.addEventListener('dblclick', event => {
    openSpellingSuggestions(view, event.clientX, event.clientY);
  });
  field.addEventListener('keydown', event => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.isComposing && event.key === 'ArrowDown') {
      const { left, top } = field.getBoundingClientRect();
      if (openSpellingSuggestions(view, left + 12, top + 12)) event.preventDefault();
      return;
    }
    if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    before = undefined;
    moveLyricHistory(key === 'y' || event.shiftKey ? 'redo' : 'undo', field);
  });
  field.addEventListener('beforeinput', event => {
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      if (event.cancelable) {
        event.preventDefault();
        moveLyricHistory(event.inputType === 'historyUndo' ? 'undo' : 'redo', field);
      }
    } else if (!event.isComposing) before = lyricSnapshot(getCaret(field));
  });
  field.addEventListener('input', event => {
    if (suggestionRequest) closeSpellingSuggestions();
    if (event.isComposing) {
      updateLyricHighlight(view);
      return;
    }
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      moveLyricHistory(event.inputType === 'historyUndo' ? 'undo' : 'redo', field);
    } else recordLyrics(field, event.inputType, before);
    before = undefined;
  });
  field.addEventListener('compositionstart', () => { before = lyricSnapshot(getCaret(field)); });
  field.addEventListener('compositionend', () => {
    recordLyrics(field, 'insertCompositionText', before);
    before = undefined;
  });
});
document.getElementById('close-spelling-suggestions').addEventListener('click', () => closeSpellingSuggestions(true));
spellingIgnore.addEventListener('click', () => updateWordChoice(false));
spellingRemember.addEventListener('click', () => updateWordChoice(true));
synonymForm.addEventListener('submit', event => {
  event.preventDefault();
  lookUpSynonyms();
});
synonymWord.addEventListener('input', () => updateSynonymAcademyLink());
document.addEventListener('pointerdown', event => {
  if (suggestionRequest && !spellingPanel.contains(event.target) && !lyricFields.includes(event.target)) {
    closeSpellingSuggestions();
  }
});
window.addEventListener('resize', positionSpellingSuggestions);
window.visualViewport?.addEventListener('resize', positionSpellingSuggestions);
columnCount.addEventListener('change', () => renderLyrics());
wideEditor.addEventListener('change', () => {
  const caret = document.activeElement === activeLyricField ? getCaret() : undefined;
  placeEditorControls();
  renderLyrics(caret);
});
new ResizeObserver(() => {
  if (!wideEditor.matches) return;
  const caret = document.activeElement === activeLyricField ? getCaret() : undefined;
  fitOverflow(current.text.replace(/\r\n?/g, '\n'), caret);
}).observe(lyricColumns);
title.addEventListener('input', recordTitle);
languageSelect.addEventListener('change', () => {
  pageLanguage = languageSelect.value;
  try { localStorage.setItem(languageKey, pageLanguage); } catch { /* Keep the choice on this page. */ }
  renderPageLanguage();
  renderDrafts();
  showStatus(...editorStatus);
  restartSpelling();
});
saveButton.addEventListener('click', () => openSaveDialog());
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && suggestionRequest) {
    event.preventDefault();
    closeSpellingSuggestions(true);
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    if (saveDialog.open) saveForm.requestSubmit();
    else if (chorusDialog.open) chorusForm.requestSubmit();
    else if (current.text.trim()) openSaveDialog();
  }
});
window.addEventListener('beforeunload', event => {
  if (!allowUnload && hasChanges()) {
    event.preventDefault();
    event.returnValue = true;
  }
});

renderPageLanguage();
placeEditorControls();
selectDraft(initialDraft ?? newDraft());
restartSpelling();
