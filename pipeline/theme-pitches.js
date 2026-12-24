// Theme pitches (theme-series skill): each one is a full Series folder,
// `series/<slug>-pitch-<key>/`, so it runs exactly the files it would ship.
//
//   node pipeline/theme-pitches.js sync  <slug>        refresh data, index pages and the switcher
//   node pipeline/theme-pitches.js ship  <slug> <key>  move the winner into series/<slug>/, delete the rest
//   node pipeline/theme-pitches.js clean <slug>        delete every pitch
import { copyFileSync, cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { esc } from '../src/modules/escape.js';
import { OPTIONAL_LAYERS, detectThemeLayers } from './detect-theme-layers.js';
import { renderSeriesIndex } from './render-series-index.js';
import { validateTheme } from './validate-theme.js';

// Written by sync, or only meaningful while pitching.
const SCAFFOLD = ['data.json', 'index.html', 'pitch.json'];

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));

function listPitches(root, slug) {
  const prefix = `${slug}-pitch-`;
  return readdirSync(root)
    .filter(dir => dir.startsWith(prefix))
    .sort()
    .map(dir => ({ key: dir.slice(prefix.length), dir, path: resolve(root, dir) }));
}

// A pitch still being started may not have its name yet.
function pitchName({ key, path }) {
  const file = resolve(path, 'pitch.json');
  return existsSync(file) ? readJson(file).name : key;
}

export function syncPitches(root, slug) {
  const source = resolve(root, slug, 'data.json');
  const { name } = readJson(source);
  const pitches = listPitches(root, slug)
    .map(p => ({ ...p, name: pitchName(p) }));
  for (const pitch of pitches) {
    copyFileSync(source, resolve(pitch.path, 'data.json'));
    const page = renderSeriesIndex(name, detectThemeLayers(pitch.path));
    writeFileSync(resolve(pitch.path, 'index.html'),
      page.replace('</body>', () => `${switcher(slug, pitches, pitch)}</body>`));
  }
  return pitches.map(p => p.dir);
}

export function shipPitch(root, slug, key) {
  const winner = listPitches(root, slug).find(p => p.key === key);
  if (!winner) throw new Error(`No pitch "${key}" for ${slug}`);
  // Checked before anything is deleted: the live theme may not be committed.
  const themePath = resolve(winner.path, 'theme.json');
  const theme = existsSync(themePath) ? validateTheme(readJson(themePath)) : { ok: false, error: 'no theme.json' };
  if (!theme.ok) throw new Error(`Pitch "${key}" is not ready to ship: ${theme.error}`);
  const target = resolve(root, slug);
  for (const file of ['theme.json', ...OPTIONAL_LAYERS]) rmSync(resolve(target, file), { force: true });
  for (const file of readdirSync(winner.path)) {
    if (!SCAFFOLD.includes(file)) cpSync(resolve(winner.path, file), resolve(target, file), { recursive: true });
  }
  const { name } = readJson(resolve(target, 'data.json'));
  writeFileSync(resolve(target, 'index.html'), renderSeriesIndex(name, detectThemeLayers(target)));
  cleanPitches(root, slug);
}

export function cleanPitches(root, slug) {
  for (const { path } of listPitches(root, slug)) rmSync(path, { recursive: true });
}

// Plain links that carry the hash along, so every pitch opens on the same
// entry. The live page has no switcher to come back with, so it opens in a new
// tab. No keys: the Shell and the pitch own those.
function switcher(slug, pitches, current) {
  const links = [{ dir: slug, label: 'Current page' }, ...pitches.map(p => ({ dir: p.dir, label: `${p.key}: ${p.name}` }))]
    .map(({ dir, label }) => `<a href="../${esc(dir)}/"${dir === current.dir ? ' aria-current="page"' : ''}${dir === slug ? ' target="_blank"' : ''}>${esc(label)}</a>`)
    .join('');
  return `  <details id="pitch-switcher">
    <summary>Pitch ${esc(current.key)}</summary>${links}
  </details>
  <style>
    #pitch-switcher { position: fixed; top: 8px; right: 8px; z-index: 2147483647; padding: 6px 12px; border-radius: 8px; background: #111; color: #fff; font: 14px/1.4 system-ui; }
    #pitch-switcher summary { cursor: pointer; }
    #pitch-switcher a { display: block; padding: 6px 0; color: #9cf; }
    #pitch-switcher a[aria-current] { color: #fff; font-weight: bold; }
  </style>
  <script type="module">
    document.getElementById('pitch-switcher').addEventListener('click', (e) => {
      const link = e.target.closest('a');
      if (link) link.hash = location.hash;
    });
  </script>
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, slug, key] = process.argv.slice(2);
  const root = resolve(import.meta.dirname, '../series');
  if (!slug || !existsSync(resolve(root, slug, 'data.json'))) throw new Error(`No published Series "${slug}"`);
  if (command === 'sync') console.log(syncPitches(root, slug).map(dir => `/series/${dir}/`).join('\n'));
  else if (command === 'ship') shipPitch(root, slug, key);
  else if (command === 'clean') cleanPitches(root, slug);
  else throw new Error(`Unknown command "${command}": use sync, ship or clean`);
}
