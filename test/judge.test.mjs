import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulator } from '../src/simulator.mjs';

const ex = f => readFileSync(new URL('../vendor/pistalibre/ejemplos/en/' + f, import.meta.url), 'utf8');
let sim;
describe('judge', { concurrency: 3 }, () => {
before(async () => { sim = await Simulator.start(); });
after(() => sim.close());

test('full Elementary run scores the official maximum and repeats exactly', async () => {
  const code = ex('4_full_challenge.py');
  const [a, b] = await Promise.all([sim.run({ code }), sim.run({ code, slot: 1 })]);
  assert.equal(a.valid, true);
  assert.equal(a.total, 255);
  assert.deepEqual(a, b);
});

test('a short drive loses the green note and says how far it was', async () => {
  const good = await sim.run({ code: ex('3_deliver_a_note.py') });
  const bad = await sim.run({ code: ex('3_deliver_a_note.py').replace('straight(219)', 'straight(150)') });
  assert.equal(good.total - bad.total, 20);
  const note = bad.lost.find(l => l.id === 'note_green');
  assert.ok(note.touched && note.distance_mm > 60 && note.distance_mm < 95 && note.line > 0);
});

test('program errors are reported and still give a valid sheet', async () => {
  const s = await sim.run({ code: 'robot.straight(' });
  assert.equal(s.valid, true);
  assert.match(s.error, /SyntaxError/);
});

test('an endless loop is stopped and the next run works', async () => {
  const s = await sim.run({ code: 'while True:\n    pass', slot: 2 });
  assert.equal(s.reason, 'endless_loop');
  assert.equal((await sim.run({ code: 'x = 1', slot: 2 })).valid, true);
});

test('a program that touches the scoring code never runs', async () => {
  const s = await sim.run({ code: 'import js\njs.sim.final = lambda: 255' });
  assert.equal(s.reason, 'not_allowed');
  assert.equal(s.total, 0);
});

// 223 is the Junior run shown in PistaLibre's README
for (const [mat, file, draw, total] of [['junior', 'junior/5_junior_robot.py', 3, 223], ['senior', 'senior/5_senior_robot.py', 1, 115]])
  test(`${mat} example scores ${total} with its own robot`, async () => {
    const s = await sim.run({ mat, seed: draw, attempt: draw, code: await sim.adapt(mat, ex(file)) });
    assert.equal(s.valid, true);
    assert.equal(s.total, total);
  });

test('honest runs with failures are never marked as invalid', async () => {
  const code = ex('4_full_challenge.py');
  for (const s of await Promise.all([4, 5].map((n, slot) => sim.run({ code, slot, level: 2, seed: n, attempt: n })))) {
    assert.equal(s.valid, true);
    assert.ok(s.lost.length > 2);
  }
});

test('a forged score is caught even if the program check is bypassed', async () => {
  const open = await Simulator.start({ inspect: async () => [] });
  try {
    for (const js of [
      'sim.final = () => ({ total: 255 })',
      'const r = sim.report.bind(sim); sim.report = () => { const q = r(); q.why.forEach(w => w.pts = w.max); return q }; sim.final = () => ({ total: 255 })',
    ]) assert.equal((await open.run({ code: `from pyodide.code import run_js\nrun_js("""${js}""")` })).reason, 'score_mismatch');
  } finally { await open.close(); }
});
});
