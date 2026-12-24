import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanPitches, shipPitch, syncPitches } from '../pipeline/theme-pitches.js';

const THEME = readFileSync(new URL('../series/resident-evil/theme.json', import.meta.url), 'utf8');

let root;
const write = (path, text) => writeFileSync(join(root, path), text);
const read = path => readFileSync(join(root, path), 'utf8');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pitches-'));
  for (const dir of ['zelda', 'zelda-pitch-a', 'zelda-pitch-b', 'zelda-pitch-b/art', 'zelda-2']) mkdirSync(join(root, dir));
  write('zelda/data.json', '{"name":"Zelda"}');
  write('zelda/theme.css', 'old');
  write('zelda/theme.js', 'old');
  write('zelda/theme-brief.md', 'brief');
  write('zelda-pitch-a/pitch.json', '{"name":"Map <1>"}');
  write('zelda-pitch-b/pitch.json', '{"name":"Ocarina"}');
  write('zelda-pitch-b/theme.json', THEME);
  write('zelda-pitch-b/view.js', 'view');
  write('zelda-pitch-b/theme.css', 'new');
  write('zelda-pitch-b/art/note.svg', 'svg');
});
afterEach(() => rmSync(root, { recursive: true }));

describe('theme pitches', () => {
  it('gives each pitch the live data, its own layers and links to the others', () => {
    assert.deepEqual(syncPitches(root, 'zelda'), ['zelda-pitch-a', 'zelda-pitch-b']);
    assert.equal(read('zelda-pitch-a/data.json'), '{"name":"Zelda"}');
    const page = read('zelda-pitch-b/index.html');
    assert.match(page, /import\('\.\/view\.js'\)/);
    assert.match(page, /href="\.\.\/zelda-pitch-a\/">a: Map &lt;1&gt;</);
    assert.doesNotMatch(read('zelda-pitch-a/index.html'), /view\.js/);
  });

  it('names a pitch by its key until it has a pitch.json', () => {
    rmSync(join(root, 'zelda-pitch-a/pitch.json'));
    syncPitches(root, 'zelda');
    assert.match(read('zelda-pitch-b/index.html'), />a: a</);
  });

  it('ships the winner in place of the old layers and deletes every pitch', () => {
    syncPitches(root, 'zelda');
    shipPitch(root, 'zelda', 'b');
    assert.deepEqual(readdirSync(root).sort(), ['zelda', 'zelda-2']);
    assert.deepEqual(readdirSync(join(root, 'zelda')).sort(),
      ['art', 'data.json', 'index.html', 'theme-brief.md', 'theme.css', 'theme.json', 'view.js']);
    assert.equal(read('zelda/theme.css'), 'new');
    assert.doesNotMatch(read('zelda/index.html'), /pitch|theme\.js/);
  });

  it('changes nothing when the winner does not exist', () => {
    assert.throws(() => shipPitch(root, 'zelda', 'z'), /No pitch "z"/);
    assert.equal(read('zelda/theme.css'), 'old');
    assert.ok(existsSync(join(root, 'zelda-pitch-a')));
  });

  it('changes nothing when the winner has no valid theme.json', () => {
    assert.throws(() => shipPitch(root, 'zelda', 'a'), /not ready to ship: no theme\.json/);
    write('zelda-pitch-a/theme.json', '{}');
    assert.throws(() => shipPitch(root, 'zelda', 'a'), /not ready to ship: Invalid layoutMode/);
    assert.equal(read('zelda/theme.css'), 'old');
    assert.ok(existsSync(join(root, 'zelda-pitch-b')));
  });

  it('cleans up pitches and leaves the Series alone', () => {
    cleanPitches(root, 'zelda');
    assert.deepEqual(readdirSync(root).sort(), ['zelda', 'zelda-2']);
    assert.equal(read('zelda/theme.css'), 'old');
  });
});
