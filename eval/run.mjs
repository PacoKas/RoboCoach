// Measures RoboCoach. node eval/run.mjs missions|answers  -> eval/<name>.json
import { writeFile, readFile } from 'node:fs/promises';
import { Simulator } from '../src/simulator.mjs';
import { solve } from '../src/teacher.mjs';
import { MISSIONS } from '../src/lesson.mjs';
import { answer } from '../src/student.mjs';

const sim = await Simulator.start(), what = process.argv[2];
const save = o => writeFile(new URL(`./${what}.json`, import.meta.url), JSON.stringify(o, null, 1) + '\n');

if (what === 'missions') {
  // each mission alone; then the final program runs from ten starts the AI never saw
  const out = [], todo = [...MISSIONS];
  await Promise.all([0, 1].map(async () => {
    for (let id; (id = todo.shift());) {
      const t = Date.now(), r = await solve(sim, { pieces: [id], runs: 6 });
      let fresh = 0;
      if (r.best) for (let n = 5; n <= 14; n++) { const s = await sim.run({ code: r.best.code, team: r.best.team, seed: n, attempt: n, slot: 1 + n % 2 }); if (s.valid && !s.error && !s.lost.some(l => l.id === id) && s.missions.at(-1).points === s.missions.at(-1).max) fresh++; }
      out.push({ mission: id, solved: r.solved, programs_tried: r.steps.length, new_starts_ok: fresh, new_starts: 10, seconds: Math.round((Date.now() - t) / 1000) });
      console.log(out.at(-1));
    }
  }));
  await save(out.sort((a, b) => MISSIONS.indexOf(a.mission) - MISSIONS.indexOf(b.mission)));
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
