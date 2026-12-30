import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
await import('../scripts/prepare-lyrics-spelling.mjs');
await mkdir('tests/.generated', { recursive: true });
await build({ entryPoints: ['tests/browser-entry.tsx'], bundle: true, outfile: 'tests/.generated/bundle.js', platform: 'browser', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', 'process.env.__NEXT_IMAGE_OPTS': 'undefined' } });
const css = await postcss([tailwind('./tailwind.config.ts')]).process(await readFile('app/globals.css', 'utf8'), { from: 'app/globals.css' });
await writeFile('tests/.generated/styles.css', css.css);
createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname === '/bundle.js' || pathname === '/styles.css') {
    response.setHeader('Content-Type', pathname.endsWith('.js') ? 'text/javascript' : 'text/css');
    response.end(await readFile(`tests/.generated${pathname}`));
  } else if (['/studio/studio-costa.webp', '/studio/uncial-antiqua.woff2'].includes(pathname) || /^\/studio\/crear-letras(?:\.(?:html|css|js|webp)|-corrector(?:\.js|-(?:es|gl)-(?:aff|dic|sinonimos-v2)\.txt))$/.test(pathname)) {
    const file = pathname.slice('/studio/'.length);
    const type = {
      html: 'text/html; charset=utf-8',
      css: 'text/css; charset=utf-8',
      js: 'text/javascript; charset=utf-8',
      webp: 'image/webp',
      woff2: 'font/woff2',
      txt: 'text/plain; charset=utf-8',
    }[file.split('.').pop()];
    response.setHeader('Content-Type', type);
    response.end(await readFile(`public/${file}`));
  } else if (pathname.startsWith('/api/')) { response.setHeader('Content-Type', 'application/json'); response.end('{}'); }
  else { response.setHeader('Content-Type', 'text/html'); response.end('<!doctype html><html class="dark"><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>'); }
}).listen(4174, '127.0.0.1');
