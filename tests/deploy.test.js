// Guards for hosting: the offline cache list must match the files on disk, and
// nothing may use an absolute path, because the app is served from a sub-path
// (https://<user>.github.io/project-vital/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const list = (dir, ext) => readdirSync(join(root, dir)).filter((f) => f.endsWith(ext)).map((f) => `${dir}/${f}`);

const sw = read('sw.js');
const shell = [...sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];')).matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('every file in the offline cache list exists', () => {
  for (const f of shell.filter((f) => f !== './')) assert.ok(existsSync(join(root, f)), `${f} is listed in sw.js but missing`);
});

test('every app file is in the offline cache list', () => {
  const needed = ['index.html', 'manifest.webmanifest', ...list('css', '.css'), ...list('js', '.js'), ...list('js/lib', '.js'), ...list('js/ui', '.js'), ...list('icons', '.png')];
  for (const f of needed) assert.ok(shell.includes(f), `${f} is not cached for offline use`);
  assert.ok(shell.includes('./'));
});

test('every module import resolves to a cached file', () => {
  for (const file of shell.filter((f) => f.endsWith('.js'))) {
    for (const m of read(file).matchAll(/from\s+'(\.[^']+)'/g)) {
      const target = join(dirname(file), m[1]);
      assert.ok(shell.includes(target), `${file} imports ${m[1]}, which is not cached`);
    }
  }
});

test('no absolute paths, so the app works under a sub-path', () => {
  const html = read('index.html');
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) assert.ok(!m[1].startsWith('/'), `index.html uses absolute path ${m[1]}`);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith('/'));
    assert.ok(existsSync(join(root, icon.src)), `manifest icon ${icon.src} is missing`);
  }
  assert.ok(!/register\('\//.test(read('js/app.js')), 'service worker must be registered with a relative path');
  assert.ok(!/url\(\s*['"]?\//.test(read('css/app.css')), 'css uses an absolute url()');
});

test('index.html has what iOS needs to install the app', () => {
  const html = read('index.html');
  assert.match(html, /rel="manifest"/);
  assert.match(html, /rel="apple-touch-icon"/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /apple-mobile-web-app-capable|mobile-web-app-capable/);
});
