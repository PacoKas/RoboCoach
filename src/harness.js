// Runs inside the hidden browser. Starts PistaLibre's own worker and turns each run into a judge's sheet.
import { D, MAX } from '/js/pista.js';
import { I, N, OBJ, DEG, yawOf } from '/js/cuadro.js';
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

// Scores the run again from the pieces' last recorded positions and compares it, piece by piece, with the report.
// The positions alone cannot tell if a piece is still in the claw, so a report may give fewer points than this count,
// but never more: that would be a forged score.
function matches(why, frame, seed) {
  const count = raisedIsHeld => {
    const objs = D.makeObjects(seed);
    objs.forEach((o, i) => {
      const [x, y, z, a, b, c, d] = frame.slice(OBJ + i * 7, OBJ + i * 7 + 7);
      o.x = x; o.y = y; o.z = z;
      o.a = Math.atan2(2 * (d * b - a * c), 1 - 2 * (b * b + c * c));
      o.recto = 1 - 2 * (a * a + c * c) > .94;
      o.up = o.recto && z < 6;
      o.held = raisedIsHeld && z > (o.chica ? 25 : 6) && !D.arriba?.(o);
    });
    return Object.fromEntries(D.reasons(objs, D.makeObjects(seed)).map(w => [w.id, w.pts]));
  };
  const held = count(true), free = count(false);
  return why.length === Object.keys(held).length && why.every(w => w.id in held && w.pts <= Math.max(held[w.id], free[w.id]));
}

window.adapt = code => propio(code, robot);

window.run = async ({ code, team = '', seed = 1, attempt = 1, level = 1, lang = 'en', limit = 90000 }) => {
  await ready;
  const log = [];
  let last = null, stop, timer;
  const poses = [], track = { robot: [], moved: [] }, seen = [];
  // ten pictures per second to replay the run: the robot always, a piece only when it moved
  const record = f => {
    const t = +f[I.t].toFixed(1);
    track.robot.push([t, Math.round(f[I.x]), Math.round(f[I.y]), Math.round(yawOf(f) * DEG)]);
    for (let i = 0; i < D.NP; i++) {
      const [x, y, , a, b, c, d] = f.subarray(OBJ + i * 7, OBJ + i * 7 + 7);
      const now = [Math.round(x), Math.round(y), Math.round(Math.atan2(2 * (d * b - a * c), 1 - 2 * (b * b + c * c)) * DEG)];
      if (seen[i]?.join() !== now.join()) { seen[i] = now; track.moved.push([t, i, ...now]); }
    }
  };
  const result = await new Promise(done => {
    const end = r => { clearTimeout(timer); clearTimeout(stop); current = null; done(r); };
    const kill = why => { boot(); end({ killed: why }); };
    const beat = () => { clearTimeout(timer); timer = setTimeout(kill, SILENCE, 'endless_loop'); };
    stop = setTimeout(kill, limit, 'too_slow');
    current = (type, data) => {
      if (type === 'start') beat();
      else if (type === 'frames') {
        beat(); last = data.slice(-N);
        for (let i = 0; i < data.length; i += N) { const f = data.subarray(i, i + N); poses.push([f[I.t], f[I.x], f[I.y], yawOf(f) * DEG]); if (poses.length % 5 === 1) record(f); }
      }
      else if ((type === 'log' || type === 'warn') && log.length < 200) log.push({ t: data.t, warning: type === 'warn', text: String(data.s).slice(0, 500) });
      else if (type === 'end') end(data);
    };
    worker.postMessage({ code, equipo: team, team, seed, intento: attempt, nivel: level, perfil: robot, lang });
  });

  const max = MAX.total;
  if (result.killed) return { valid: false, reason: result.killed, total: 0, max, log };

  const why = result.rep.why, total = why.reduce((s, w) => s + w.pts, 0);
  if (!last || result.score?.total !== total || !matches(why, last, seed))
    return { valid: false, reason: 'score_mismatch', total: 0, max, log };

  const cause = Object.fromEntries(losses(result.rep, lang, robot, true).map(l => [l.id, l]));
  const en = Object.fromEntries(losses(result.rep, 'en', robot, true).map(l => [l.id, l])); // which way it was missing, for the hints
  const explain = w => {
    const l = cause[w.id];
    return {
      id: w.id, name: nameOf(w.id, lang), points: w.pts, max: w.max, touched: w.why !== 'untouched',
      cause: l?.cause ?? w.why, distance_mm: w.mm, direction: ['forward', 'back', 'left', 'right'].filter(d => new RegExp('further ' + d).test(en[w.id]?.need ?? '')), line: l?.at?.top || l?.at?.ln || null, time_s: l?.at?.t ?? null,
      what: l?.what ?? '', because: [l?.because, l?.from].filter(Boolean).join(' '), fix: l?.fix ?? '',
    };
  };
  // where the robot really was at the end of each move, in mat coordinates
  const at = t => poses.findLast(p => p[0] <= t + .001) ?? poses[0];
  const place = ([t, x, y, a]) => ({ time_s: +t.toFixed(1), x: Math.round(x), y: Math.round(y), heading: Math.round((a + 360) % 360) });
  const moves = result.rep.moves.map((m, i, all) => ({ line: m.top || m.ln, asked_mm: Math.round(m.d), asked_deg: Math.round(m.a), ...place(at(Math.min(all[i + 1]?.t ?? 1e9, (m.end ?? result.t) + .2))) }));
  const pieces = D.makeObjects(seed).map((o, i) => ({ id: o.id, x: Math.round(last[OBJ + i * 7]), y: Math.round(last[OBJ + i * 7 + 1]) }));
  return {
    moves, pieces, track, end: place(poses.at(-1)),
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
// What a team can read on the mat before writing code: pieces, targets and the starting point.
const middle = z => Array.isArray(z?.[0]) ? { x: Math.round(z.reduce((s, p) => s + p[0], 0) / z.length), y: Math.round(z.reduce((s, p) => s + p[1], 0) / z.length) } : null;
window.layout = seed => ({ size: [2362, 1143], start: D.ROBOT0, pieces: D.makeObjects(seed).map(o => ({ id: o.id, kind: o.kind, x: o.x, y: o.y, name: { en: nameOf(o.id, 'en'), es: nameOf(o.id, 'es') }, color: o.color, a: Math.round(o.a * DEG), width: o.w, height: o.h, target: middle(D.meta(o)) })) });
window.booted = ready.then(() => true);
