// npm run judge -- program.py [--mat elementary|junior|senior] [--tries 5] [--lang en|es] [--json]
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { Simulator } from './simulator.mjs';
import { text } from './sheet.mjs';

const { values: o, positionals: [file] } = parseArgs({
  allowPositionals: true,
  options: { mat: { type: 'string', default: 'elementary' }, tries: { type: 'string', default: '1' }, lang: { type: 'string', default: 'en' }, json: { type: 'boolean' } },
});
if (!file) { console.error('Usage: npm run judge -- program.py [--mat elementary] [--tries 5] [--lang en] [--json]'); process.exit(2); }

const code = await readFile(file, 'utf8');
const sim = await Simulator.start();
try {
  const program = { mat: o.mat, code, lang: o.lang }, tries = Math.max(1, Math.floor(+o.tries) || 1);
  if (tries > 1) {
    const r = await sim.runMany(program, tries);
    console.log(o.json ? JSON.stringify(r) : `${r.sheets.map((s, i) => `--- Run ${i + 1}\n${text(s)}`).join('\n')}\n\nAverage ${r.average.toFixed(1)}, worst ${r.worst}, best ${r.best}`);
  } else {
    const s = await sim.run(program);
    console.log(o.json ? JSON.stringify(s) : text(s));
  }
} finally { await sim.close(); }
