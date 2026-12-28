import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const publicAsset = name => new URL(`../public/crear-letras-corrector${name}`, import.meta.url);
const license = (packageName, path = 'license') => readFile(new URL(path, import.meta.resolve(packageName)), 'utf8');
const thesaurusSource = name => new URL(`../assets/lyrics-thesaurus/${name}`, import.meta.url);

function utf8Thesaurus(source) {
  const endOfHeader = source.indexOf(10);
  if (endOfHeader < 1) throw new Error('El repertorio de sinónimos no tiene cabecera.');
  const encoding = source.subarray(0, endOfHeader).toString('ascii').trim();
  const entries = new TextDecoder(encoding, { fatal: true }).decode(source.subarray(endOfHeader + 1));
  return `UTF-8\n${entries}`;
}

const dictionaries = [
  ['es', 'dictionary-es', 'RLA-ES · https://github.com/sbosio/rla-es'],
  ['gl', 'dictionary-gl', 'Proxecto Trasno · https://gitlab.com/proxecto-trasno/hunspell-gl'],
];

const notices = await Promise.all(dictionaries.map(async ([language, packageName, source]) => {
  const [{ default: { aff, dic } }, thesaurus] = await Promise.all([
    import(packageName),
    readFile(thesaurusSource(`${language}.dat.gz`)),
  ]);
  await Promise.all([
    writeFile(publicAsset(`-${language}-aff.txt`), aff),
    writeFile(publicAsset(`-${language}-dic.txt`), dic),
    writeFile(publicAsset(`-${language}-sinonimos-v2.txt`), utf8Thesaurus(gunzipSync(thesaurus))),
  ]);
  return `${packageName} · ${source}\n\n${await license(packageName)}`;
}));

await Promise.all([
  build({
    entryPoints: [fileURLToPath(new URL('./lyrics-spelling-worker.mjs', import.meta.url))],
    outfile: fileURLToPath(publicAsset('.js')),
    bundle: true,
    minify: true,
    platform: 'browser',
    mainFields: ['browser', 'main'],
    banner: { js: '/*! Licencias: crear-letras-corrector-licencias.txt */' },
  }),
  writeFile(publicAsset('-licencias.txt'), [
    `hunspell-asm · https://github.com/kwonoj/hunspell-asm\nHunspell · https://github.com/hunspell/hunspell/tree/fc6a952\n\n${await license('hunspell-asm', '../../LICENSE')}`,
    ...notices,
    await readFile(thesaurusSource('LICENCIAS.txt'), 'utf8'),
  ].join('\n\n')),
]);
