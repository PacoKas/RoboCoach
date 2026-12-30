// The RoboCoach page. Students can run and get hints; everything of the coach needs the PIN.
import { createServer } from 'node:http';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Simulator } from './simulator.mjs';
import { help } from './lesson.mjs';
import { readProgram } from './share.mjs';
import { answer, hint } from './student.mjs';
import { readRules } from './rules.mjs';
import { makePlan } from './plan.mjs';

const dir = p => fileURLToPath(new URL(p, import.meta.url));
const PUBLIC = dir('../public/'), MAT = dir('../vendor/pistalibre/pistas/elementary.jpg'), FONT = dir('../node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2');
const EXAMPLES = dir('../vendor/pistalibre/ejemplos/');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const HOUR = 3600e3;

const fail = (status, message, key) => Object.assign(Error(message), { status, key });
const lang = b => (b.lang === 'es' ? 'es' : 'en');

export async function start({ port = 8200, host = '127.0.0.1', pin = String(randomInt(100000, 1000000)), sim } = {}) {
  sim ??= await Simulator.start();
  const coaches = new Map(), tries = [], sheets = new Map(); // sheets: last run of each student page, kept in memory only
  let solving = false;

  const cookie = req => /(?:^|;\s*)coach=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
  const isCoach = req => (coaches.get(cookie(req)) ?? 0) > Date.now();
  const same = (a, b) => { const x = Buffer.from(String(a).padEnd(32).slice(0, 32)), y = Buffer.from(String(b).padEnd(32).slice(0, 32)); return x.length === y.length && timingSafeEqual(x, y); };

  async function body(req, limit = 200e3) {
    const parts = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > limit) throw fail(413, 'That file is too big.', 'big_file'); parts.push(c); }
    return Buffer.concat(parts);
  }
  const json = async req => { try { return JSON.parse((await body(req)).toString() || '{}'); } catch (e) { throw e.status ? e : fail(400, 'Bad request.'); } };
  /** The program of a request, with PistaLibre's own shared file when the program uses it and the link does not bring it. */
  async function program(b) {
    const p = readProgram(b.program), file = /^\s*(?:from|import)\s+(team|equipo)\b/m.exec(p.code)?.[1];
    if (file && !p.team) p.team = await sim.adapt(p.mat, await readFile(EXAMPLES + (file === 'team' ? 'en/team.py' : 'equipo.py'), 'utf8'));
    return { ...p, lang: lang(b) };
  }
  /** The page of the team gets what happened and where, but not the correction. */
  const forTeam = (s, mat) => ({
    mat, valid: s.valid, reason: s.reason, blocked: s.blocked?.slice(0, 3), total: s.total, max: s.max, time_s: s.time_s, error: s.error ?? null, missions: s.missions,
    lost: s.lost?.filter(l => l.touched).map(({ name, points, max, line, time_s }) => ({ name, points, max, line, time_s })),
  });

  const open = { // for everyone
    'GET /api/mat': () => sim.layout('elementary', 1),
    'POST /api/login': async (req, res) => {
      const now = Date.now();
      while (tries[0] < now - 60e3) tries.shift();
      if (tries.length >= 5) throw fail(429, 'Too many tries. Wait one minute.', 'wait');
      if (!same((await json(req)).pin, pin)) { tries.push(now); throw fail(401, 'That PIN is not correct.', 'bad_pin'); }
      const id = randomBytes(24).toString('base64url');
      coaches.set(id, now + 8 * HOUR);
      res.setHeader('set-cookie', `coach=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${8 * 3600}`);
      return { ok: true };
    },
    'GET /api/me': req => ({ coach: isCoach(req) }),
    'POST /api/logout': (req, res) => { coaches.delete(cookie(req)); res.setHeader('set-cookie', 'coach=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return { ok: true }; },
    'POST /api/check': async req => {
      const b = await json(req), p = await program(b), page = String(b.page ?? '').slice(0, 40);
      const sheet = await sim.run({ ...p, slot: 3 });
      if (page) { sheets.set(page, { sheet, code: p.code, hints: [] }); if (sheets.size > 200) sheets.delete(sheets.keys().next().value); }
      return forTeam(sheet, p.mat);
    },
    'POST /api/hint': async req => {
      const b = await json(req), last = sheets.get(String(b.page ?? ''));
      if (!last) throw fail(409, 'Run the program first.', 'run_first');
      const h = await hint({ sheet: last.sheet, code: last.code, level: last.hints.length + 1, lang: lang(b), before: last.hints });
      if (last.hints.length < 3) last.hints.push(h.text);
      return { ...h, more: last.hints.length < 3 };
    },
    'POST /api/ask': async req => {
      const b = await json(req);
      if (!String(b.question ?? '').trim()) throw fail(400, 'Write a question first.', 'no_question');
      return answer({ question: b.question, sheet: sheets.get(String(b.page ?? ''))?.sheet, lang: lang(b) });
    },
  };

  const coach = { // only with the PIN
    'POST /api/rules': async (req, res, url) => {
      const pdf = await body(req, 25e6);
      if (pdf.subarray(0, 5).toString() !== '%PDF-') throw fail(400, 'That file is not a PDF.', 'not_pdf');
      return readRules(pdf, { lang: url.searchParams.get('lang') === 'es' ? 'es' : 'en' });
    },
    'POST /api/plan': async req => { const b = await json(req); return makePlan({ ...b, lang: lang(b) }); },
    'POST /api/help': async (req, res) => {
      const b = await json(req), problem = String(b.problem ?? '').trim();
      if (problem.length < 8) throw fail(400, 'Tell me the problem in one or two sentences.', 'no_problem');
      if (problem.length > 600) throw fail(400, 'That is too long. Tell me only the main problem.', 'long_problem');
      const p = b.program ? await program(b) : null;
      if (p && p.mat !== 'elementary') throw fail(400, 'For now I can only solve problems of the Elementary mat.', 'only_elementary');
      if (solving) throw fail(409, 'I am already working on another problem.', 'busy');
      solving = true;
      let gone = false;
      res.on('close', () => { gone = true; });
      res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' });
      const send = o => { if (!gone) res.write(JSON.stringify(o) + '\n'); };
      const brief = s => ({ run: s.run, pieces: s.pieces, reason: s.reason, passed: s.passed, of: s.of, total: s.sheet.total, max: s.sheet.max, failed: (s.sheet.lost ?? []).filter(l => l.touched).slice(0, 2).map(l => `${l.name}: ${l.what}`) });
      try {
        const r = await help(sim, { problem, program: p, lang: lang(b), stop: () => gone, onEvent: e => send(e.step ? { step: brief(e.step) } : e) });
        if (r?.pieces.length) send({ done: { solved: r.solved, kept: r.kept, left: r.left, lesson: r.lesson, total: r.best?.sheet.total, time_s: r.best?.sheet.time_s, fresh: r.best?.fresh, max: r.best?.sheet.max, track: r.best?.sheet.track, code: r.best?.code, library: r.best?.team } });
      } catch (e) { console.error(e); send({ error: 'The AI service is not answering. Try again in a moment.', key: 'ai_down' }); } finally { solving = false; res.end(); }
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
        if (!Object.hasOwn(open, key) && !isCoach(req)) throw fail(401, 'Only for coaches.', 'coach_only');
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
      const ai = !e.status && /AI|fetch|timeout|abort/i.test(e.message);
      res.end(JSON.stringify(e.status ? { error: e.message, key: e.key } : ai ? { error: 'The AI service is not answering. Try again in a moment.', key: 'ai_down' } : { error: 'Something went wrong. Try again.', key: 'broken' }));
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
