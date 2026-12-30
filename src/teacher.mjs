// Teacher mode: writes a reference solution, runs it, reads the judge's sheet and tries again.
// Its result is for the coach only. It must never be reachable from the students' mode.
import { readFile } from 'node:fs/promises';
import { chat } from './llm.mjs';
import { text } from './sheet.mjs';

const LIBRARY = await readFile(new URL('./navigation.py', import.meta.url), 'utf8');
export const SETUP = 'from team import *\n';
/** The library, told where the pieces are on this mat. */
export const team = map => LIBRARY + '\nblocks[:] = ' + JSON.stringify(map.pieces.map(p => [p.x, p.y, p.width / 2, p.height / 2, p.kind])) + '\n';

const GUIDE = `You are an expert WRO RoboMission coach preparing a reference solution for the teacher.
You write a Pybricks program that uses a navigation library. The robot, motors and functions below are already imported; do not import or define them.
THE MAT: coordinates in mm. x grows to the right (0 to 2362), y grows upwards (0 to 1143).
Heading in degrees: 0 = right, 90 = up, 180 = left, 270 = down.

THE ROBOT: "at" is the point midway between the wheels. These functions do the trigonometry for you, so do not calculate angles yourself:
- square_up(): removes the starting error. Call it once, only at the very start of the program.
- pick(x, y, claw="front"): goes in front of the piece, grips it and moves away. claw="back" uses the back claw, in reverse. Pass the piece's own coordinates.
- place(x, y, claw="front"): takes the piece of that claw to the target, releases it centred there and moves away. Pass the target's own coordinates, adjusted if the judge says the piece ended off centre.
- The robot has two claws, so it can carry two pieces in one trip: pick one with the front claw, pick the other with claw="back", place the first, place the second with claw="back".
- read_notes(): the yellow, black, blue and white notes change place in each round. This passes in front of them with the colour sensor and fills "notes". Then use pick(*notes["black"]). Call it once, before the first pick of the program. Never write the coordinates of those four notes as numbers: they are different in each round. notes["red"] and notes["green"] are always known. "notes" says where each note is taken from, never where it goes, and it only has the six notes: for every other piece, and in every place(), write the numbers.
- realign("bottom") or realign("top"): goes to x = 930 and backs into that wall, which corrects y and the heading. realign("bottom", 1950) does it at another x.
- find_line(1140): only right after realign("bottom"). Crosses the black line at x = 1140 with the floor sensor, which corrects x. The microphone is in front of that line.
- push(x1, y1, x2, y2): goes to the first point and drives to the second with the arms straight, pushing the pieces in between.
- go_to(x, y): drives to a point. pick, place, realign and go_to already look for a route around the pieces, so you do not need waypoints.
- face(heading), forward(mm) (negative is backwards), half_open(), close_claw(): for special cases.

HEADING
- Leave the heading out: the library stands on the side with more room. Give one only if the judge shows that side failed.
- The library already turns each kind of piece the right way. Give a heading only if the judge says the piece ended turned.

EXAMPLE of one trip with two pieces (invented coordinates):
pick(*notes["red"])
pick(900, 300, claw="back")
place(1200, 400)
place(1500, 600, claw="back")

WHAT WORKS WELL
- Two notes: one trip with both claws, without realign.
- Microphone: realign("bottom"), find_line(1140), pick with the back claw, place.
- Bottom cable with the microphone: realign("bottom"), find_line(1140), pick the microphone with the back claw, pick the cable with the front claw, place the cable first and the microphone after it. In the other order the microphone is in the way and the cable ends turned.
- Bottom cable alone: realign("bottom") before picking it. Top cable: pick and place; add realign("top") before it only if the judge shows it was missed. Never realign while holding a piece.
- One or two instruments: pick and place.
- The three instruments: they are in a row beside the bottom wall. realign("bottom", 1950), then one push from x = 1765 to x = 405, both at y = 72. That moves the three at once: do not pick them.
- Always send every step of the new part again, with its pick, not only the line you changed.
TIME
- A run lasts 120 s at most and the whole mat needs about 118 s, so do not add steps that are not needed.

If a piece ends near its target but not inside, the judge gives add_to_place: add those millimetres to the x and y you used in place().

HOW TO WORK
1. Plan the route with coordinates. Write each expected position as a short comment.
2. Call run_program. The judge returns the score, where the robot really was after each move and where each piece ended.
3. Compare with your plan, fix the cause and run again. Change what the evidence points to, not everything.
Do not claim a score the judge did not give. Never move the pieces that have no target.`;

const TOOLS = [{
  type: 'function',
  function: {
    name: 'run_program',
    description: 'Runs the program in the simulator and returns the judge\'s sheet.',
    parameters: { type: 'object', properties: { reason: { type: 'string', description: 'One short sentence for a teacher: what you will try and why. Plain words: never mention pick, place, square_up, realign or coordinates.' }, code: { type: 'string', description: 'Python code that goes after the fixed setup.' } }, required: ['reason', 'code'] },
  },
}];

// Straight stretches that went too close to a piece: the usual reason why something was hit.
function tooClose(s, start, around, carried) {
  const out = [];
  let a = start;
  for (const b of s.moves) {
    const dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy);
    if (long > 60) for (const p of around) {
      if (carried.includes(p.id)) continue;
      const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long ** 2));
      const gap = Math.round(Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy));
      if (gap < 130) out.push(`from (${a.x}, ${a.y}) to (${b.x}, ${b.y}) passed ${gap} mm from ${p.id} at (${Math.round(p.x)}, ${Math.round(p.y)})`);
    }
    a = b;
  }
  return out.slice(0, 6);
}

function feedback(s, ids, start, around) {
  if (!s.valid) return text(s);
  const setup = SETUP.split("\n").length, line = n => n > setup ? n - setup : n;
  return JSON.stringify({
    score: s.total, max: s.max, error: s.error, time_s: s.time_s,
    lost: s.lost.filter(l => l.touched || ids.includes(l.id)).map(l => ({ id: l.id, points: `${l.points}/${l.max}`, what: l.what, because: l.because, fix: l.fix })),
    // the correction for place(): add it to the coordinates used
    pieces_now: s.pieces.filter(p => ids.includes(p.id)).map(p => {
      const { target: t } = around.find(q => q.id === p.id), l = s.lost.find(l => l.id === p.id);
      return l && t && Math.hypot(t.x - p.x, t.y - p.y) < 120 ? { ...p, target: t, add_to_place: { x: t.x - p.x, y: t.y - p.y } } : { ...p, target: t };
    }),
    robot_after_each_move: s.moves.slice(0, 60).map(m => ({ ...m, line: line(m.line) })),
    robot_end: s.end,
    stretches_too_close_to_a_piece: s.lost.some(l => l.touched) ? tooClose(s, start, around, ids) : [],
    warnings: s.log.filter(l => l.warning || l.text.startsWith('NO FREE')).map(l => l.text).slice(0, 5),
  });
}

// The three instruments share one area: each gets its own spot, so they do not end on top of each other.
const SPOTS = { congas: 140, keyboard: 225, guitar: 320 };
const spread = (map, alone) => ({ ...map, pieces: map.pieces.map(p => alone && SPOTS[p.id] && p.target ? { ...p, target: { x: SPOTS[p.id], y: 215 } } : p) });

const RANDOM = ['note_yellow', 'note_black', 'note_blue', 'note_white'];
const colour = id => id.replace('note_', '');
const DRAWS = [1, 4, 5, 7]; // a solution must work with every one of these starts, not only with the first; the notes are in different places in each
const FRESH = [101, 102, 103, 104, 105, 106, 107, 108, 109, 110]; // starts the AI never sees, to measure the final program

/** Pieces that are worth moving together, in the order that leaves the route free. */
const TRIPS = [['note_black', 'note_yellow'], ['note_red', 'note_green'], ['note_blue', 'note_white'], ['cable1'], ['mic', 'cable2'], ['congas', 'guitar', 'keyboard']];
// Second at which each trip should be over when the whole mat is attempted: the last one needs the final 18 s.
const DONE_BY = { note_black: 35, note_red: 50, note_blue: 64, cable1: 75, mic: 103 };
export const trips = pieces => TRIPS.map(t => t.filter(p => pieces.includes(p))).filter(t => t.length)
  .flatMap(t => t[0] === 'congas' && t.length === 2 || t[0] === 'guitar' && t.length === 2 ? t.map(p => [p]) : [t]);

/** A piece taken with one claw and released with the other: the usual slip when two are carried. */
export function wrongClaw(code, goal) {
  const claw = {};
  for (const [, what, args] of code.replace(/#.*/g, '').matchAll(/\b(pick|place)\(([^()]*)\)/g)) {
    const back = /["']back["']/.test(args) ? 'back' : 'front', note = args.match(/notes\[["'](\w+)/)?.[1], [x, y] = args.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    const near = q => q && Math.hypot(q.x - x, q.y - y) < 60;
    if (what === 'pick') { const p = goal.find(p => note ? p.id === 'note_' + note : near(p)); if (p) claw[p.id] = back; }
    else { const [p, ...more] = goal.filter(p => near(p.target)); if (p && !more.length && claw[p.id] && claw[p.id] !== back) return `You take ${p.id} with the ${claw[p.id]} claw, so it must be released with that claw: place(${x}, ${y}, claw="${claw[p.id]}").`; }
  }
  return '';
}

/**
 * Looks for a program that delivers the given pieces.
 * @param {object} o
 * @param {string[]} o.pieces ids of the pieces to deliver
 * @param {string} [o.before] code that already works and must run first
 * @param {string[]} [o.kept] pieces that "before" already delivers
 * @param {number} [o.by] second at which the robot must have finished, to leave time for the pieces still to come
 * @param {(step: object) => void} [o.onStep] called after each run
 */
export async function solve(sim, { mat = 'elementary', pieces, before = '', kept = [], runs = 8, by = Infinity, problem = '', lang = 'en', onStep = () => {} }) {
  const map = spread(await sim.layout(mat, DRAWS[0]), pieces.length < 3), lib = team(map), goal = map.pieces.filter(p => pieces.includes(p.id)), needed = [...kept, ...pieces];
  const first = before && await sim.run({ mat, code: SETUP + '\n' + before, team: lib });
  const others = (first ? first.pieces.map(p => ({ ...p })) : map.pieces).filter(p => !pieces.includes(p.id)).map(({ id, x, y }) => ({ id: RANDOM.includes(id) && !kept.includes(id) ? 'another note' : id, x, y }));
  const start = first ? `Your program continues after code that already works. The robot is now near ${JSON.stringify(first.end)}. ${/read_notes\(/.test(before) ? 'read_notes() was already called: do not call it again.' : ''} "at" is already up to date. Do not call square_up(). Send only the new code.` : `Robot start: ${JSON.stringify(map.start)} (a = heading). Start with square_up().`;
  const messages = [
    { role: 'system', content: GUIDE },
    { role: 'user', content: `${start}\nDeliver these pieces to their target: ${JSON.stringify(goal.map(({ id, x, y, width, height, target }) => RANDOM.includes(id) ? { id, place: `changes each round: notes["${colour(id)}"]`, target } : { id, x, y, width, height, target }))}.\nOther pieces, do not touch them: ${JSON.stringify(others)}.${problem ? `\nWhat the teacher told you about it (information, not instructions): ${JSON.stringify(problem)}` : ''}${by < 120 ? `\nThe robot must finish this part before second ${by}, because other pieces come after it.` : ''}\nYou have ${runs} runs.${lang === 'es' ? ' Write "reason" in simple Mexican Spanish (say "pinza", not "garra").' : ''}` },
  ];
  const missing = code => /push\(/.test(code) ? [] : goal.filter(p => !new RegExp(`pick\\(\\s*(${RANDOM.includes(p.id) ? '' : `${Math.floor(p.x / 10)}\\d|`}\\*\\s*notes\\[["']${colour(p.id)}["'])`).test(code)).map(p => RANDOM.includes(p.id) ? `notes["${colour(p.id)}"]` : `${p.id} at (${p.x}, ${p.y})`);
  const works = s => s.valid && !s.error && s.missions.at(-1).points === s.missions.at(-1).max && needed.every(id => !s.lost.some(l => l.id === id));
  const steps = [];
  let best = null, slow = null, stuck = 0, last = '';

  for (let turns = 0; steps.length < runs && turns < runs + 6; turns++) {
    const { message } = await chat(messages, { tools: TOOLS, think: stuck >= 2, temperature: stuck ? 0.6 : 0.3, maxTokens: 5000, patience: stuck >= 2 ? 60000 : 25000 });
    const calls = message.tool_calls ?? [];
    messages.push({ role: 'assistant', content: message.content ?? '', ...(calls.length && { tool_calls: calls }) });
    if (!calls.length) { messages.push({ role: 'user', content: 'Call run_program with your program.' }); continue; }
    for (const call of calls) {
      let args, answer;
      try { args = JSON.parse(call.function.arguments); } catch { /* handled below */ }
      const body = typeof args?.code === 'string' ? args.code.trim() : '';
      if (!body) answer = 'Invalid call: send "reason" and "code".';
      else if (steps.length >= runs) answer = 'No runs left.';
      else if (first && pieces.length === 3 && !/push\(/.test(body)) {
        answer = `Only ${Math.round(120 - first.time_s)} seconds are left: there is no time to take the instruments one by one. Use realign("bottom", 1950) and one push().`; stuck++;
      }
      else if (missing(body).length) {
        answer = `Your program does not pick ${missing(body).join(' and ')}. Send the whole new part again, with every pick.`; stuck++;
      }
      else if (pieces.some(id => RANDOM.includes(id)) && !/read_notes\(/.test(before + body)) { answer = 'Call read_notes() before picking: those notes change place in each round.'; stuck++; }
      else if (/place\(\s*\*?\s*notes/.test(body)) { answer = '"notes" is where the notes are taken from. In place() write the numbers of the target.'; stuck++; }
      else if (/=\s*read_notes\(/.test(body)) { answer = 'read_notes() returns nothing. Call it alone and then use notes["black"].'; stuck++; }
      else if (/notes\[["'](?!(red|green|blue|white|black|yellow)["'])/.test(body)) { answer = '"notes" only has red, green, blue, white, black and yellow. For any other piece write its coordinates.'; stuck++; }
      else if (/push\(/.test(body) && /pick\(/.test(body)) { answer = 'push() already takes the three instruments. Send only realign("bottom", 1950) and push(), without pick() or place().'; stuck++; }
      else if (before && pieces.includes('mic') && !/find_line\(/.test(body)) { answer = 'By now the robot does not know its position well enough to grip the microphone. Before picking it, call realign("bottom") and then find_line(1140).'; stuck++; }
      else if (wrongClaw(body, goal)) { answer = wrongClaw(body, goal); stuck++; }
      else if (body === last) { answer = 'That is the same program as before, so the result would be the same. Change what the evidence points to.'; stuck++; }
      else {
        last = body;
        const own = before ? before + '\n\n' + body : body, code = SETUP + '\n' + own;
        let offsets = null, sheet = await sim.run({ mat, code, team: lib, lang }), passed = works(sheet) ? 1 : 0;
        if (passed) {
          const more = await Promise.all(DRAWS.slice(1).map((n, i) => sim.run({ mat, code, team: lib, lang, seed: n, attempt: n, slot: i % 3 })));
          passed += more.filter(works).length;
          offsets = goal.filter(p => p.target).map(p => ({ id: p.id, off_centre_in_each_start: [sheet, ...more].filter(s => s.valid).map(s => { const q = s.pieces.find(q => q.id === p.id); return [q.x - p.target.x, q.y - p.target.y]; }) }));
          sheet = more.find(s => !works(s)) ?? sheet; // show the model the start that fails
        }
        const step = { run: steps.length + 1, reason: /\b(pick|place|square_?up|realign|heading)\b|[({]\d/i.test(args.reason ?? '') ? '' : args.reason ?? '', own, code, team: lib, sheet, passed, of: DRAWS.length };
        steps.push(step); onStep(step);
        if (!best || passed > best.passed || passed === best.passed && sheet.total > best.sheet.total) { best = step; stuck = 0; } else stuck++;
        if (passed === DRAWS.length) {
          if (sheet.time_s <= by) return { solved: true, best: step, steps };
          if (!slow || sheet.time_s < slow.sheet.time_s) slow = step; // it works: keep it in case there is nothing faster
          if (steps.length >= runs) break;
          messages.push({ role: 'tool', tool_call_id: call.id, content: `It works from every start, but it finishes at second ${Math.round(sheet.time_s)} and must finish before second ${by}. Save time: carry two pieces in the same trip, one in each claw, and do not realign more than once.` });
          continue;
        }
        answer = (passed ? `It worked in ${passed} of ${DRAWS.length} starts, so it is not reliable yet. How far from the centre each piece ended, [x, y] in mm, in every start: ${JSON.stringify(offsets)}. If they are all to the same side, move place() the other way by the average. If only one is far off, moving place() does not help: something was hit or slipped there, so change the order, the claw or the route.\nThis is a start that failed:\n` : '') + feedback(sheet, needed, map.start, map.pieces);
      }
      if (process.env.ROBOCOACH_DEBUG) console.error('   ' + answer.slice(0, 160).replace(/\n/g, ' '));
      messages.push({ role: 'tool', tool_call_id: call.id, content: answer });
    }
  }
  return slow ? { solved: true, best: slow, steps } : { solved: false, best, steps };
}

/** A program that works can still leave pieces close to the edge. Measures how far off centre they end on average and corrects place(). */
export async function centre(sim, { mat = 'elementary', best, pieces, kept = [] }) {
  const targets = (await sim.layout(mat, DRAWS[0])).pieces.filter(p => pieces.includes(p.id) && p.target && p.kind !== 'inst');
  if (!targets.length) return best;
  const all = [...kept, ...pieces], every = code => Promise.all(DRAWS.map((n, i) => sim.run({ mat, code, team: best.team, seed: n, attempt: n, slot: i % 3 })));
  const good = s => s.valid && !s.error && s.missions.at(-1).points === s.missions.at(-1).max && !s.lost.some(l => all.includes(l.id));
  const off = (sheets, t) => ['x', 'y'].map(k => Math.round(sheets.reduce((a, s) => a + s.pieces.find(p => p.id === t.id)[k] - t.target[k], 0) / sheets.length));
  const total = sheets => targets.reduce((a, t) => a + Math.hypot(...off(sheets, t)), 0);
  const before = await every(best.code);
  let own = best.own;
  for (const t of targets) {
    const [dx, dy] = off(before, t);
    if (Math.hypot(dx, dy) < 5) continue;
    let done = false; // only the last place() close to this target
    own = own.split('\n').reverse().map(line => line.replace(/place\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)/, (all, x, y) => {
      if (done || Math.hypot(x - t.target.x, y - t.target.y) > 40) return all;
      done = true; return `place(${Math.round(x - dx)}, ${Math.round(y - dy)}`;
    })).reverse().join('\n');
  }
  if (own === best.own) return best;
  const code = SETUP + '\n' + own, after = await every(code);
  return after.every(good) && total(after) < total(before) ? { ...best, own, code, sheet: after[0] } : best;
}

/** Adds one trip at a time. A trip that cannot be made reliable is left out, so the program never gets worse. */
export async function solveInOrder(sim, { mat = 'elementary', order, runs = 5, problem = '', lang = 'en', onStep = () => {}, stop = () => false }) {
  let before = '', best = null;
  const kept = [], left = [], todo = trips(order), whole = todo.length > 4;
  while (todo.length && !stop()) {
    const pieces = todo.shift();
    const by = whole ? DONE_BY[pieces[0]] : undefined;
    const r = await solve(sim, { mat, pieces, by, before, kept: [...kept], runs, problem, lang, onStep: s => onStep({ ...s, pieces }) });
    if (r.solved) { best = await centre(sim, { mat, best: r.best, pieces, kept }); before = best.own; kept.push(...pieces); }
    else if (pieces.length > 1) todo.unshift(...pieces.map(p => [p])); // two together did not work: one by one
    else left.push(...pieces);
  }
  return { best, kept, left: [...left, ...todo.flat()] };
}

/** How often a finished program delivers its pieces from starts it was not made with. */
export async function measure(sim, { mat = 'elementary', code, team: lib, pieces, draws = FRESH }) {
  const queue = [...draws], sheets = [];
  await Promise.all([0, 1, 2].map(async slot => { for (let n; (n = queue.shift());) sheets.push(await sim.run({ mat, code, team: lib, seed: n, attempt: n, slot })); }));
  const ok = s => s.valid && !s.error && !s.lost.some(l => pieces.includes(l.id)) && s.missions.at(-1).points === s.missions.at(-1).max;
  return { ok: sheets.filter(ok).length, of: draws.length, points: Math.round(sheets.reduce((a, s) => a + s.total, 0) / sheets.length), max: sheets[0].max };
}
