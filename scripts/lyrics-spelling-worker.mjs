import { loadModule } from 'hunspell-asm';

let checker;
let thesaurus;

async function loadChecker(language) {
  const [factory, aff, dic] = await Promise.all([
    loadModule(),
    fetchDictionary(language, 'aff'),
    fetchDictionary(language, 'dic'),
  ]);
  return factory.create(factory.mountBuffer(aff, 'words.aff'), factory.mountBuffer(dic, 'words.dic'));
}

async function fetchDictionary(language, part) {
  const response = await fetch(`./crear-letras-corrector-${language}-${part}.txt`);
  if (!response.ok) throw new Error('No se pudo cargar el diccionario.');
  return new Uint8Array(await response.arrayBuffer());
}

function wordKey(word, language) {
  return word.trim().normalize('NFC').toLocaleLowerCase(language);
}

async function loadThesaurus(language) {
  const bytes = await fetchDictionary(language, 'sinonimos');
  const encoding = new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(10))).trim();
  const lines = new TextDecoder(encoding).decode(bytes).split(/\r?\n/);
  const entries = new Map();
  let index = 1;
  while (index < lines.length) {
    const header = lines[index++].match(/^(.+)\|(\d+)$/);
    if (!header) continue;
    const key = wordKey(header[1], language);
    const synonyms = entries.get(key) ?? new Set();
    const end = Math.min(index + Number(header[2]), lines.length);
    while (index < end) {
      for (const term of lines[index++].split('|').slice(1)) {
        const synonym = term.replace(/\s+\([^()]*\)$/, '').trim();
        if (synonym && wordKey(synonym, language) !== key) synonyms.add(synonym);
      }
    }
    entries.set(key, synonyms);
  }
  return entries;
}

self.addEventListener('message', async ({ data: { id, language, texts, word, synonym, accepted = [] } }) => {
  if (!['es', 'gl'].includes(language)) return;
  if (typeof synonym === 'string') {
    try {
      thesaurus ??= loadThesaurus(language);
      const entries = await thesaurus;
      self.postMessage({ id, synonyms: [...(entries.get(wordKey(synonym, language)) ?? [])].slice(0, 10) });
    } catch {
      thesaurus = undefined;
      self.postMessage({ id, error: true });
    }
    return;
  }
  try {
    checker ??= loadChecker(language);
    const spelling = await checker;
    if (typeof word === 'string') {
      const suggestions = [...new Set(spelling.suggest(word.normalize('NFC')))].slice(0, 5);
      self.postMessage({ id, suggestions });
      return;
    }
    const checked = new Map();
    const acceptedWords = new Set(accepted);
    const ranges = texts.map(text => {
      const misspellings = [];
      for (const match of text.matchAll(/\[[^\]\r\n]*\]|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu)) {
        const [word] = match;
        if (word.startsWith('[')) continue;
        if (acceptedWords.has(wordKey(word, language))) continue;
        const normalized = word.normalize('NFC');
        if (!checked.has(normalized)) checked.set(normalized, spelling.spell(normalized));
        if (!checked.get(normalized)) misspellings.push([match.index, word.length]);
      }
      return misspellings;
    });
    self.postMessage({ id, ranges });
  } catch {
    checker = undefined;
    self.postMessage({ id, error: true });
  }
});
