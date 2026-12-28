import { loadModule } from 'hunspell-asm';

let checker;
let thesaurus;

const regularVerbEndings = {
  es: [
    [/(?:aba[sn]?|ábamos|abais|ando|aste(?:is)?|aron|áis|ó)$/, ['ar']],
    [/(?:ía[sn]?|íamos|íais|iendo|iste(?:is)?|ieron|ió)$/, ['er', 'ir']],
  ],
  gl: [
    [/(?:aba[sn]?|abamos|abades|ando|aches|astes|aron|ou)$/, ['ar']],
    [/(?:ía[sn]?|iamos|iades)$/, ['er', 'ir']],
    [/(?:endo|eches|estes|eron|eu)$/, ['er']],
    [/(?:indo|iches|istes|iron|iu)$/, ['ir']],
  ],
};

async function loadChecker(language) {
  const [factory, aff, dic] = await Promise.all([
    loadModule(),
    fetchDictionary(language, 'aff'),
    fetchDictionary(language, 'dic'),
  ]);
  return factory.create(factory.mountBuffer(aff, 'words.aff'), factory.mountBuffer(dic, 'words.dic'));
}

async function fetchDictionary(language, part) {
  const response = await fetch(`./crear-letras-corrector-${language}-${part}.txt`, { redirect: 'error' });
  if (!response.ok) throw new Error('No se pudo cargar el diccionario.');
  return new Uint8Array(await response.arrayBuffer());
}

function wordKey(word, language) {
  return word.trim().normalize('NFC').toLocaleLowerCase(language);
}

async function loadThesaurus(language) {
  const bytes = await fetchDictionary(language, 'sinonimos-v2');
  const lines = new TextDecoder('utf-8', { fatal: true }).decode(bytes).split(/\r?\n/);
  if (lines[0] !== 'UTF-8') throw new Error('Formato de sinónimos incorrecto.');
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
  if (!entries.size) throw new Error('El repertorio de sinónimos está vacío.');
  return entries;
}

function findSynonyms(entries, word, language) {
  const key = wordKey(word, language);
  const candidates = new Set([key]);
  // Keep the written word first, then try lemmas for common inflections.
  if (key.endsWith('ces')) candidates.add(key.slice(0, -3) + 'z');
  if (key.endsWith('es')) {
    const singular = key.slice(0, -2);
    candidates.add(singular);
    if (language === 'es' && /[aeiou]n$/.test(singular)) {
      candidates.add(`${singular.slice(0, -2)}${singular.at(-2)}\u0301n`.normalize('NFC'));
    }
  }
  if (/[aeiouáéíóú]s$/.test(key) || (language === 'gl' && key.endsWith('ns'))) {
    candidates.add(key.slice(0, -1));
  }
  for (const candidate of [...candidates]) {
    const participle = candidate.match(/^([\p{L}]+)(ad|id)[oa]$/u);
    if (participle) {
      const [, root, ending] = participle;
      for (const suffix of ending === 'ad' ? ['ar'] : ['er', 'ir']) candidates.add(root + suffix);
    }
  }
  if (/^[\p{L}\p{M}]+$/u.test(key)) {
    for (const [ending, infinitives] of regularVerbEndings[language]) {
      const match = ending.exec(key);
      if (!match || match.index === 0) continue;
      const stem = key.slice(0, match.index);
      for (const infinitive of infinitives) candidates.add(stem + infinitive);
    }
  }
  for (const candidate of candidates) {
    const synonyms = entries.get(candidate);
    if (synonyms?.size) return { synonyms: [...synonyms].slice(0, 10), lemma: candidate === key ? undefined : candidate };
  }
  return { synonyms: [] };
}

self.addEventListener('message', async ({ data: { id, language, texts, word, synonym, accepted = [] } }) => {
  if (!['es', 'gl'].includes(language)) return;
  if (typeof synonym === 'string') {
    try {
      thesaurus ??= loadThesaurus(language);
      const entries = await thesaurus;
      self.postMessage({ id, ...findSynonyms(entries, synonym, language) });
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
