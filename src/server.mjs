// The RoboCoach page. Students can run and get hints; everything of the coach needs the PIN.
import { createServer } from 'node:http';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Simulator } from './simulator.mjs';
import { solveInOrder } from './teacher.mjs';
import { answer, hint } from './student.mjs';
import { readRules } from './rules.mjs';
import { makePlan } from './plan.mjs';

const dir = p => fileURLToPath(new URL(p, import.meta.url));
const PUBLIC = dir('../public/'), MAT = dir('../vendor/pistalibre/pistas/elementary.jpg'), FONT = dir('../node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2');
const EXAMPLES = dir('../vendor/pistalibre/ejemplos/'), PRIVATE = dir('../private/');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const HOUR = 3600e3;
// Pieces that always start in the same place. The other four notes change each round.
export const MISSIONS = ['note_green', 'note_red', 'mic', 'cable2', 'cable1', 'keyboard', 'guitar', 'congas'];

const fail = (status, message) => Object.assign(Error(message), { status });
const lang = b => (b.lang === 'es' ? 'es' : 'en');

export async function start({ port = 8200, host = '127.0.0.1', pin = String(randomInt(100000, 1000000)), sim } = {}) {
  sim ??= await Simulator.start();
  const coaches = new Map(), tries = [], sheets = new Map(); // sheets: last run of each student page, kept in memory only
  let solving = null, turn = 0;

  const cookie = req => /(?:^|;\s*)coach=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
  const isCoach = req => (coaches.get(cookie(req)) ?? 0) > Date.now();
  const same = (a, b) => { const x = Buffer.from(String(a).padEnd(32).slice(0, 32)), y = Buffer.from(String(b).padEnd(32).slice(0, 32)); return x.length === y.length && timingSafeEqual(x, y); };

  async function body(req, limit = 200e3) {
    const parts = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > limit) throw fail(413, 'That file is too big.'); parts.push(c); }
    return Buffer.concat(parts);
  }
  const json = async req => { try { return JSON.parse((await body(req)).toString() || '{}'); } catch (e) { throw e.status ? e : fail(400, 'Bad request.'); } };
  const program = b => {
    if (typeof b.code !== 'string' || !b.code.trim()) throw fail(400, 'The program is empty.');
    if (b.code.length > 60000) throw fail(413, 'The program is too long.');
    return { mat: 'elementary', code: b.code, lang: lang(b) };
  };
  /** The page gets the sheet without the correction, so the answer is not in the browser either. */
  const forStudent = s => ({ ...s, moves: undefined, pieces: undefined, end: undefined, events: undefined, log: s.log.filter(l => !l.warning).slice(0, 40), lost: s.lost?.map(({ id, name, points, max, touched, line, time_s }) => ({ id, name, points, max, touched, line, time_s })) });

  const open = { // for everyone
    'GET /api/mat': () => sim.layout('elementary', 1),
    'POST /api/login': async (req, res) => {
      const now = Date.now();
      while (tries[0] < now - 60e3) tries.shift();
      if (tries.length >= 5) throw fail(429, 'Too many tries. Wait one minute.');
      if (!same((await json(req)).pin, pin)) { tries.push(now); throw fail(401, 'That PIN is not correct.'); }
      const id = randomBytes(24).toString('base64url');
      coaches.set(id, now + 8 * HOUR);
      res.setHeader('set-cookie', `coach=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${8 * 3600}`);
      return { ok: true };
    },
    'GET /api/me': req => ({ coach: isCoach(req) }),
    'POST /api/logout': (req, res) => { coaches.delete(cookie(req)); res.setHeader('set-cookie', 'coach=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return { ok: true }; },
    'GET /api/starter': async (req, res, url) => {
      const es = url.searchParams.get('lang') === 'es', demo = url.searchParams.has('demo');
      const code = await readFile(EXAMPLES + (es ? '3_llevar_una_nota.py' : 'en/3_deliver_a_note.py'), 'utf8');
      // the practice program has one distance changed on purpose, for the students to find
      return { code: demo ? code.replace(/^# (?:WHAT YOU LEARN|LO QUE|QUÉ|APREND)[\s\S]*?\n\n/m, '\n').replace('straight(219)', 'straight(150)') : code.slice(0, code.search(/^# (?!Claws|Pinzas|0 =|Robot meas|Medidas)/m)).trimEnd() + (es ? '\n\n# Escribe tu programa aquí\n' : '\n\n# Write your program here\n') };
    },
    'POST /api/run': async req => {
      const b = await json(req), p = program(b), page = String(b.page ?? '').slice(0, 40);
      const sheet = await sim.run({ ...p, slot: 3 + turn++ % 2 });
      if (page) { sheets.set(page, { sheet, code: p.code, hints: [] }); if (sheets.size > 200) sheets.delete(sheets.keys().next().value); }
      return forStudent(sheet);
    },
    'POST /api/five': async req => {
      const r = await sim.runMany(program(await json(req)), 5, { parallel: 2, first: 3 });
      return { totals: r.totals, max: r.sheets.find(s => s.max)?.max ?? 255, average: r.average, worst: r.worst, best: r.best };
    },
    'POST /api/hint': async req => {
      const b = await json(req), last = sheets.get(String(b.page ?? ''));
      if (!last) throw fail(409, 'Run the program first.');
      const h = await hint({ sheet: last.sheet, code: last.code, level: last.hints.length + 1, lang: lang(b), before: last.hints });
      if (last.hints.length < 3) last.hints.push(h.text);
      return { ...h, more: last.hints.length < 3 };
    },
    'POST /api/ask': async req => {
      const b = await json(req);
      if (!String(b.question ?? '').trim()) throw fail(400, 'Write a question first.');
      return answer({ question: b.question, sheet: sheets.get(String(b.page ?? ''))?.sheet, lang: lang(b) });
    },
  };

  const coach = { // only with the PIN
    'POST /api/judge': async req => { const b = await json(req); return sim.run({ ...program(b), slot: 0 }); },
    'POST /api/rules': async (req, res, url) => {
      const pdf = await body(req, 25e6);
      if (pdf.subarray(0, 5).toString() !== '%PDF-') throw fail(400, 'That file is not a PDF.');
      return readRules(pdf, { lang: url.searchParams.get('lang') === 'es' ? 'es' : 'en' });
    },
    'POST /api/plan': async req => { const b = await json(req); return makePlan({ ...b, lang: lang(b) }); },
    'POST /api/solve': async (req, res) => {
      const b = await json(req), order = MISSIONS.filter(m => (b.pieces ?? []).includes(m));
      if (!order.length) throw fail(400, 'Choose at least one mission.');
      if (solving) throw fail(409, 'RoboCoach is already working on a solution.');
      let gone = false;
      res.on('close', () => { gone = true; });
      res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' });
      const send = o => { if (!gone) res.write(JSON.stringify(o) + '\n'); };
      solving = solveInOrder(sim, { order, runs: 6, stop: () => gone, onStep: ({ team, code, ...s }) => send({ step: s }) });
      try {
        const { best, kept, left } = await solving;
        if (best) { await mkdir(PRIVATE, { recursive: true }); await writeFile(join(PRIVATE, 'solution.json'), JSON.stringify({ code: best.code, team: best.team, total: best.sheet.total, kept })); }
        send({ done: { kept, left, total: best?.sheet.total ?? null, max: best?.sheet.max ?? null, code: best?.code ?? null, library: best?.team ?? null } });
      } catch (e) { console.error(e); send({ error: 'The AI service is not answering. Try again in a moment.' }); } finally { solving = null; res.end(); }
    },
  };

  const server = createServer(async (req, res) => {
    res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer');
    try {
      const url = new URL(req.url, 'http://local'), key = `${req.method} ${url.pathname}`;
      if (url.pathname.startsWith('/api/')) {
        // another web page open in the same browser must not be able to use this one
        if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw fail(403, 'Not allowed.');
        const run = open[key] ?? coach[key];
        if (!run) throw fail(404, 'Not found.');
        if (!Object.hasOwn(open, key) && !isCoach(req)) throw fail(401, 'Only for coaches.');
        const out = await run(req, res, url);
        if (!res.headersSent) { res.setHeader('cache-control', 'no-store'); res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(out)); }
        return;
      }
      if (req.method !== 'GET') throw fail(405, 'Not allowed.');
      if (url.pathname === '/mat.jpg') return res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'max-age=86400' }).end(await readFile(MAT));
      if (url.pathname === '/lexend.woff2') return res.writeHead(200, { 'content-type': 'font/woff2', 'cache-control': 'max-age=86400' }).end(await readFile(FONT));
      const file = normalize(join(PUBLIC, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
      if (!file.startsWith(PUBLIC) || !TYPES[extname(file)]) throw fail(404, 'Not found.');
      const data = await readFile(file).catch(() => { throw fail(404, 'Not found.'); });
      res.writeHead(200, { 'content-type': TYPES[extname(file)] }).end(data);
    } catch (e) {
      if (!e.status) console.error(e);
      if (!res.headersSent) res.writeHead(e.status ?? 500, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: e.status ? e.message : /AI|fetch|timeout/i.test(e.message) ? 'The AI service is not answering. Try again in a moment.' : 'Something went wrong. Try again.' }));
    }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, host, ok));
  return { pin, sim, port: server.address().port, async close() { server.closeAllConnections(); server.close(); await sim.close(); } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = await start({ port: +(process.env.PORT ?? 8200), host: process.env.HOST, pin: process.env.ROBOCOACH_PIN });
  console.log(`\n  RoboCoach is ready:  http://localhost:${app.port}\n  Coach PIN:           ${app.pin}\n`);
  if (!process.env.ROBOCOACH_LLM_KEY) console.log('  ROBOCOACH_LLM_KEY is not set: the judge works, but the AI does not.\n');
}
