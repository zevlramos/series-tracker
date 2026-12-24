import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sortEntries, visibleEntries } from '../src/modules/sort-engine.js';
import { sectionsFor, RECOMMENDED } from '../series/resident-evil/sections.js';
import { planFloors, pointAt } from '../series/resident-evil/floorplan.js';

const data = JSON.parse(readFileSync(new URL('../series/resident-evil/data.json', import.meta.url)));
const entries = visibleEntries(data.entries);
const ORDERS = ['recommended', 'release', 'chronological'];

const plan = (order, w, h) => planFloors(sectionsFor(sortEntries(entries, order), order).map(s => ({
  rooms: s.entries.map(e => ({ id: e.id, weight: e.branch === 'mainline' ? 2 : 1 }))
})), w, h);

describe('Resident Evil map', () => {
  for (const order of ORDERS) {
    it(`keeps every entry once and in order: ${order}`, () => {
      const sorted = sortEntries(entries, order).map(e => e.id);
      assert.deepEqual(sectionsFor(sortEntries(entries, order), order).flatMap(s => s.entries.map(e => e.id)), sorted);
      assert.deepEqual(plan(order, 560, 620).rooms.map(r => r.id), sorted);
    });

    it(`gives each area one unbroken run: ${order}`, () => {
      const names = sectionsFor(sortEntries(entries, order), order).map(s => s.name);
      assert.equal(new Set(names).size, names.length);
      assert.ok(names.length >= 4);
    });

    it(`draws rooms that fit, never overlap, and connect to the next: ${order}`, () => {
      for (const [w, h] of [[560, 620], [350, 560]]) {
        const { rooms, links } = plan(order, w, h);
        for (const r of rooms) {
          assert.ok(r.x >= -0.01 && r.x + r.w <= w + 0.01 && r.w > 8 && r.h > 8, `${r.id} ${JSON.stringify(r)}`);
        }
        for (let i = 0; i < rooms.length; i++) {
          for (let j = i + 1; j < rooms.length; j++) {
            const a = rooms[i], b = rooms[j];
            const overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.01 &&
              Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.01;
            assert.ok(!overlap, `${a.id} overlaps ${b.id}`);
          }
        }
        links.forEach((l, i) => {
          for (const r of [rooms[i], rooms[i + 1]]) {
            assert.ok(l.x >= r.x - 0.01 && l.x <= r.x + r.w + 0.01, `link ${i} misses ${r.id}`);
          }
        });
      }
    });
  }

  it('starts every hand-made area at an entry that exists', () => {
    const ids = new Set(entries.map(e => e.id));
    assert.deepEqual(RECOMMENDED.filter(([id]) => !ids.has(id)), []);
  });

  it('puts whole numbers on the route in the middle of their room', () => {
    const p = plan('recommended', 560, 620);
    for (const i of [0, 20, p.rooms.length - 1]) {
      const at = pointAt(p, i);
      const r = p.rooms[i];
      assert.ok(Math.abs(at.x - (r.x + r.w / 2)) < 0.01 && Math.abs(at.y - (r.y + r.h / 2)) < 0.01);
    }
  });
});
