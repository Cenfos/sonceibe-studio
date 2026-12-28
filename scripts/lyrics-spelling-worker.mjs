import { loadModule } from 'hunspell-asm';

let checker;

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

self.addEventListener('message', async ({ data: { id, language, texts, word } }) => {
  if (!['es', 'gl'].includes(language)) return;
  try {
    checker ??= loadChecker(language);
    const spelling = await checker;
    if (typeof word === 'string') {
      const suggestions = [...new Set(spelling.suggest(word.normalize('NFC')))].slice(0, 5);
      self.postMessage({ id, suggestions });
      return;
    }
    const checked = new Map();
    const ranges = texts.map(text => {
      const misspellings = [];
      for (const match of text.matchAll(/\[[^\]\r\n]*\]|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu)) {
        const [word] = match;
        if (word.startsWith('[')) continue;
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
