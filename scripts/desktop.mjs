import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const mode = process.argv[2] || 'build';
if (!['dev', 'build', 'prepare'].includes(mode)) throw new Error('Use dev, build or prepare');
let config;
if (mode !== 'dev') {
  const url = new URL(process.env.STUDIO_DESKTOP_URL || '');
  if (url.protocol !== 'https:' || url.username || url.password || url.hostname.endsWith('.invalid')) throw new Error('STUDIO_DESKTOP_URL debe ser la URL HTTPS de Studio');
  await import('./prepare-lyrics-spelling.mjs');
  config = 'src-tauri/desktop.generated.json';
  const { app: { windows } } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  writeFileSync(config, JSON.stringify({ app: { windows: [{ ...windows[0], url: url.href }] } }));
}
if (mode === 'prepare') process.exit(0);
const result = spawnSync('cargo', ['tauri', mode, ...(config ? ['--config', config] : [])], { stdio: 'inherit', shell: false });
if (result.error) console.error('Instala Rust, las herramientas C++ de Visual Studio y cargo install tauri-cli --version "^2"', result.error.message);
process.exit(result.status ?? 1);
