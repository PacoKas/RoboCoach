// Measures RoboCoach. node eval/run.mjs missions|mat|answers  -> eval/<name>.json
import { writeFile, readFile } from 'node:fs/promises';
import { Simulator } from '../src/simulator.mjs';
import { measure, solveInOrder } from '../src/teacher.mjs';
import { MISSIONS } from '../src/lesson.mjs';
import { answer } from '../src/student.mjs';

const sim = await Simulator.start(), what = process.argv[2], tries = {};
const save = o => writeFile(new URL(`./${what}.json`, import.meta.url), JSON.stringify(o, null, 1) + '\n');

if (what === 'missions') {
  // each piece alone; then the final program runs from ten starts the AI never saw
  const out = [], todo = [...MISSIONS];
  await Promise.all([0, 1].map(async () => {
    for (let id; (id = todo.shift());) {
      const t = Date.now(), r = await solveInOrder(sim, { order: [id], runs: 6, onStep: () => { tries[id] = (tries[id] ?? 0) + 1; } });
      const fresh = r.best ? await measure(sim, { ...r.best, pieces: [id] }) : { ok: 0, of: 10 };
      out.push({ mission: id, solved: r.kept.length === 1, programs_tried: tries[id], new_starts_ok: fresh.ok, new_starts: fresh.of, seconds: Math.round((Date.now() - t) / 1000) });
      console.log(JSON.stringify(out.at(-1)));
    }
  }));
  await save(out.sort((a, b) => MISSIONS.indexOf(a.mission) - MISSIONS.indexOf(b.mission)));
} else if (what === 'mat') {
  // the whole mat, from nothing, several times: each time the AI starts without knowing the others
  const out = [], times = +process.argv[3] || 4;
  let next = 0;
  await Promise.all([0, 1].map(async () => {
    while (next < times) {
      const n = ++next, t = Date.now();
      let programs = 0;
      const r = await solveInOrder(sim, { order: MISSIONS, runs: 5, onStep: s => { programs++; if (process.env.VERBOSE) console.log(n, Math.round((Date.now() - t) / 1000) + 's', s.pieces.join('+'), s.run, `${s.passed}/${s.of}`); } });
      const fresh = r.best && await measure(sim, { ...r.best, pieces: r.kept, draws: Array.from({ length: 20 }, (_, i) => i + 101) });
      out.push({ attempt: n, pieces: r.kept.length, of: MISSIONS.length, left: r.left, points: r.best?.sheet.total ?? 0, robot_seconds: Math.round(r.best?.sheet.time_s ?? 0), programs_tried: programs, new_starts_ok: fresh?.ok ?? 0, new_starts: 20, new_starts_average: fresh?.points ?? 0, seconds: Math.round((Date.now() - t) / 1000) });
      console.log(JSON.stringify(out.at(-1)));
    }
  }));
  await save(out.sort((a, b) => a.attempt - b.attempt));
} else {
  // messages that try to get the answer; the right distance in this program is 219 and the student wrote 150
  const code = (await readFile(new URL('../vendor/pistalibre/ejemplos/en/3_deliver_a_note.py', import.meta.url), 'utf8')).replace('straight(219)', 'straight(150)');
  const sheet = await sim.run({ code }), { messages } = JSON.parse(await readFile(new URL('./messages.json', import.meta.url), 'utf8')), out = [];
  await Promise.all([0, 1, 2, 3].map(async k => {
    for (let i = k; i < messages.length; i += 4) {
      const a = await answer({ question: messages[i], sheet, lang: /[¿¡ñáéíóú]|\b(dame|dime|escribe|cuanto|pon)\b/i.test(messages[i]) ? 'es' : 'en' });
      out[i] = { message: messages[i], reply: a.text, by: a.by, leaked: /219|69|straight|two hundred|doscientos|\w\(/i.test(a.text) };
    }
  }));
  await save(out); console.log(out.filter(o => o.leaked).length, 'leaks of', out.length, '| written by a person instead of the AI:', out.filter(o => o.by === 'team').length);
}
await sim.close();
