// Runs inside the hidden browser. Starts PistaLibre's own worker and turns each run into a judge's sheet.
import { D, MAX } from '/js/pista.js';
import { N, OBJ } from '/js/cuadro.js';
import { losses, moments, nameOf } from '/js/diag.js';
import { dePista, leer, propio } from '/js/perfil.js';

const mat = new URLSearchParams(location.search).get('pista');
dePista(mat);
const robot = leer();
const SILENCE = 8000; // the same limit PistaLibre uses to detect an endless loop

let worker, ready, current;
function boot() {
  worker?.terminate();
  worker = new Worker('/js/worker.js' + location.search, { type: 'module' });
  ready = new Promise((ok, fail) => {
    worker.onerror = e => fail(Error(e.message));
    worker.onmessage = ({ data: { type, data } }) => {
      if (type === 'ready') ok();
      else if (type === 'fatal') fail(Error(data));
      else current?.(type, data);
    };
  });
  ready.catch(() => {});
}
boot();

// Scores the run again from the pieces' last recorded positions, without trusting the total the worker reports.
function recount(frame, seed) {
  const start = D.makeObjects(seed), objs = D.makeObjects(seed);
  objs.forEach((o, i) => {
    const [x, y, z, a, b, c, d] = frame.slice(OBJ + i * 7, OBJ + i * 7 + 7);
    o.x = x; o.y = y; o.z = z;
    o.a = Math.atan2(2 * (d * b - a * c), 1 - 2 * (b * b + c * c));
    o.recto = 1 - 2 * (a * a + c * c) > .94;
    o.up = o.recto && z < 6;
    o.held = z > (o.chica ? 25 : 6) && !D.arriba?.(o);
  });
  return D.reasons(objs, start).reduce((s, w) => s + w.pts, 0);
}

window.adapt = code => propio(code, robot);

window.run = async ({ code, team = '', seed = 1, attempt = 1, level = 1, lang = 'en', limit = 90000 }) => {
  await ready;
  const log = [];
  let last = null, stop, timer;
  const result = await new Promise(done => {
    const end = r => { clearTimeout(timer); clearTimeout(stop); current = null; done(r); };
    const kill = why => { boot(); end({ killed: why }); };
    const beat = () => { clearTimeout(timer); timer = setTimeout(kill, SILENCE, 'endless_loop'); };
    stop = setTimeout(kill, limit, 'too_slow');
    current = (type, data) => {
      if (type === 'start') beat();
      else if (type === 'frames') { beat(); last = data.slice(-N); }
      else if ((type === 'log' || type === 'warn') && log.length < 200) log.push({ t: data.t, warning: type === 'warn', text: String(data.s).slice(0, 500) });
      else if (type === 'end') end(data);
    };
    worker.postMessage({ code, equipo: team, team, seed, intento: attempt, nivel: level, perfil: robot, lang });
  });

  const max = MAX.total;
  if (result.killed) return { valid: false, reason: result.killed, total: 0, max, log };

  const why = result.rep.why, total = why.reduce((s, w) => s + w.pts, 0);
  if (!last || result.score?.total !== total || recount(last, seed) !== total)
    return { valid: false, reason: 'score_mismatch', total: 0, max, log };

  const cause = Object.fromEntries(losses(result.rep, lang, robot, true).map(l => [l.id, l]));
  const explain = w => {
    const l = cause[w.id];
    return {
      id: w.id, name: nameOf(w.id, lang), points: w.pts, max: w.max, touched: w.why !== 'untouched',
      cause: l?.cause ?? w.why, distance_mm: w.mm, line: l?.at?.top || l?.at?.ln || null, time_s: l?.at?.t ?? null,
      what: l?.what ?? '', because: [l?.because, l?.from].filter(Boolean).join(' '), fix: l?.fix ?? '',
    };
  };
  return {
    valid: true, total, max, time_s: result.t, error: result.err,
    missions: D.G.map(g => ({
      id: g.k, name: D.titulos[lang][g.k], max: g.max,
      points: why.filter(w => w.k === g.k).reduce((s, w) => s + w.pts, 0),
    })),
    lost: why.filter(w => w.pts < w.max).map(explain).sort((a, b) => b.touched - a.touched || (b.max - b.points) - (a.max - a.points)),
    events: moments(result.rep, lang).map(e => ({ time_s: e.t, line: e.top || e.ln, text: e.s })),
    log,
  };
};
window.booted = ready.then(() => true);
