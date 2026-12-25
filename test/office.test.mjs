import test from 'node:test';
import assert from 'node:assert/strict';

// The simulation needs somewhere to draw. Nothing here looks at the pixels.
const context = () => new Proxy({}, {
  get: (o, k) => o[k] ?? (k === 'measureText' ? (s) => ({ width: s.length * 5 }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}),
  set: (o, k, v) => ((o[k] = v), true),
});
globalThis.document = { createElement: () => { const c = context(); return { width: 0, height: 0, getContext: () => c }; } };

const { Office } = await import('../src/renderer/office.js');
const { climate, seasonOf } = await import('../src/renderer/climate.js');

const agent = (id, status = 'working') => ({ id, parentId: null, source: 'claude', name: id, status, activity: { kind: 'typing', text: 'Editing' }, since: 0 });
const stateOf = (projects) => {
  const counts = { working: 0, waiting: 0, done: 0 };
  const list = Object.entries(projects).map(([id, agents]) => ({ id, name: id, agents }));
  for (const p of list) for (const a of p.agents) counts[a.status]++;
  return { projects: list, counts };
};
const run = (office, seconds) => { for (let i = 0; i < seconds * 10; i++) office.tick(0.1); };
const modes = (office) => [...office.workers.values()].map((w) => w.mode);
const make = (opts = {}) => new Office({ w: 720, h: 450, bottom: 24, ...opts });
const crowd = (n, prefix) => Array.from({ length: n }, (_, i) => agent(`${prefix}${i}`));

test('agents walk in, sit down, and go home when they are done', () => {
  const office = make();
  office.setState(stateOf({ app: [agent('a'), agent('b')] }));
  assert.deepEqual(modes(office), ['queue', 'queue']);
  run(office, 40);
  assert.deepEqual(modes(office), ['sit', 'sit']);
  office.setState(stateOf({ app: [agent('a', 'done'), agent('b')] }));
  assert.equal(office.workers.get('a').mode, 'cheer');
  run(office, 40);
  assert.deepEqual([...office.workers.keys()], ['b']);
});

test('an agent called back on the way out turns around', () => {
  const office = make();
  office.setState(stateOf({ app: [agent('a')] }));
  run(office, 40);
  office.setState(stateOf({ app: [agent('a', 'done')] }));
  run(office, 3);
  assert.equal(office.workers.get('a').mode, 'out');
  office.setState(stateOf({ app: [agent('a')] }));
  run(office, 40);
  assert.equal(office.workers.get('a').mode, 'sit');
});

test('every desk can be reached on every screen shape and in every season', () => {
  for (const [w, h] of [[640, 360], [720, 450], [860, 360], [400, 640]]) {
    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      for (let n = 0; n <= 7; n++) {
        const office = make({ w, h, season });
        const projects = Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, crowd(3, `p${i}-`)]));
        office.setState(stateOf(projects));
        for (const area of office.plan.areas) {
          for (const d of area.desks) {
            assert.ok(d.x >= area.zone.x - 2 && d.x + 44 <= area.zone.x + area.zone.w + 2, `${w}x${h} n=${n}: desk outside its area`);
            const path = office.plan.floor.path(office.door, d.seat);
            assert.ok(path.length > 1, `${w}x${h} ${season} n=${n}: no way to a desk`);
          }
        }
        office.draw(document.createElement('canvas').getContext('2d'));
      }
    }
  }
});

test('a full project keeps the rest waiting outside until a desk is free', () => {
  const office = make({ w: 640, h: 360 });
  const many = crowd(60, 'x');
  office.setState(stateOf({ app: many }));
  run(office, 90);
  const desks = office.plan.areas[0].desks.length;
  assert.equal(modes(office).filter((m) => m === 'sit').length, desks);
  office.setState(stateOf({ app: many.map((a, i) => (i < 5 ? { ...a, status: 'done' } : a)) }));
  run(office, 60);
  office.setState(stateOf({ app: many.slice(5) }));
  run(office, 60);
  assert.equal(modes(office).filter((m) => m === 'sit').length, desks);
});

test('losing floor space to new projects never strands anyone at a missing desk', () => {
  const office = make();
  office.setState(stateOf({ a: crowd(20, 'a') }));
  run(office, 60);
  office.setState(stateOf({ a: crowd(20, 'a'), b: crowd(2, 'b'), c: crowd(2, 'c'), d: crowd(2, 'd'), e: crowd(2, 'e'), f: crowd(2, 'f') }));
  run(office, 60);
  for (const w of office.workers.values()) if (w.mode === 'sit') assert.ok(office.seatOf(w));
});

test('more projects than corners: busy ones get in, the rest are counted', () => {
  const office = make();
  const projects = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`p${i}`, [agent(`a${i}`)]]));
  office.setState(stateOf(projects));
  assert.equal(office.order.length, 7);
  assert.equal(office.hidden, 3);
});

test('seasons follow the calendar and flip south of the equator', () => {
  const july = new Date(2026, 6, 10), december = new Date(2026, 11, 25);
  assert.equal(seasonOf(july, 'Europe/Berlin'), 'summer');
  assert.equal(seasonOf(july, 'Australia/Sydney'), 'winter');
  assert.equal(seasonOf(december, 'America/New_York'), 'winter');
  assert.equal(seasonOf(december, 'America/Sao_Paulo'), 'summer');
});

test('it is dark at midnight and bright at noon', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    assert.equal(climate(new Date(2026, 5, 1, 12), season).daylight, 1);
    assert.ok(climate(new Date(2026, 5, 1, 0, 30), season).dark > 0.9);
  }
});
