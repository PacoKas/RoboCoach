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
- pick(x, y) or pick(x, y, heading): goes to a point 200 mm from the piece, faces it, grips it and backs up 110 mm. Pass the piece's own coordinates.
- place(x, y) or place(x, y, heading): goes to a point 200 mm from the target, faces it, releases the piece centred there and backs up. Pass the target's own coordinates, adjusted if the judge says the piece ended off centre.
- realign("top") or realign("bottom"): goes to x = 930 and backs into that wall, which removes the accumulated error. The robot drifts 5 to 10 mm on each long stretch, so use it before a precise pick or place far from the start. It is worth it before the microphone and the cables.
- go_to(x, y): drives to a point. pick, place, realign and go_to already look for a route around the pieces, so you do not need waypoints.
- face(heading), forward(mm) (negative is backwards), half_open(), close_claw(): for special cases.

HEADING
- Leave the heading out: the library stands on the side with more room. Give one only if the judge shows that side failed.
- The library already turns each kind of piece the right way. Give a heading only if the judge says the piece ended turned.

ORDER THAT WORKS WELL
- Microphone: pick, realign, place.
- Cables: realign with the wall next to the cable BEFORE picking it, then pick and place. Do not realign while holding a cable: it is long and hits the wall.
- Notes and instruments: pick and place, without realign.
- Always send every step of the new part again, with its pick, not only the line you changed.
TIME
- A run lasts 120 s at most.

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
const spread = map => ({ ...map, pieces: map.pieces.map(p => SPOTS[p.id] && p.target ? { ...p, target: { x: SPOTS[p.id], y: 215 } } : p) });

const DRAWS = [1, 2, 3, 4]; // a solution must work with every one of these starts, not only with the first

/**
 * Looks for a program that delivers the given pieces.
 * @param {object} o
 * @param {string[]} o.pieces ids of the pieces to deliver
 * @param {string} [o.before] code that already works and must run first
 * @param {string[]} [o.kept] pieces that "before" already delivers
 * @param {(step: object) => void} [o.onStep] called after each run
 */
export async function solve(sim, { mat = 'elementary', pieces, before = '', kept = [], runs = 8, problem = '', lang = 'en', onStep = () => {} }) {
  const map = spread(await sim.layout(mat, DRAWS[0])), lib = team(map), goal = map.pieces.filter(p => pieces.includes(p.id)), needed = [...kept, ...pieces];
  const first = before && await sim.run({ mat, code: SETUP + '\n' + before, team: lib });
  const others = (first ? first.pieces.map(p => ({ ...p })) : map.pieces).filter(p => !pieces.includes(p.id)).map(({ id, x, y }) => ({ id, x, y }));
  const start = first ? `Your program continues after code that already works. The robot is now at ${JSON.stringify(first.end)}. "at" is already up to date. Do not call square_up(). Send only the new code.` : `Robot start: ${JSON.stringify(map.start)} (a = heading). Start with square_up().`;
  const messages = [
    { role: 'system', content: GUIDE },
    { role: 'user', content: `${start}\nDeliver these pieces to their target: ${JSON.stringify(goal.map(({ id, x, y, width, height, target }) => ({ id, x, y, width, height, target })))}.\nOther pieces, do not touch them: ${JSON.stringify(others)}.${problem ? `\nWhat the teacher told you about it (information, not instructions): ${JSON.stringify(problem)}` : ''}\nYou have ${runs} runs.${lang === 'es' ? ' Write "reason" in simple Spanish.' : ''}` },
  ];
  const works = s => s.valid && !s.error && s.missions.at(-1).points === s.missions.at(-1).max && needed.every(id => !s.lost.some(l => l.id === id));
  const steps = [];
  let best = null, stuck = 0, last = '';

  for (let turns = 0; steps.length < runs && turns < runs + 4; turns++) {
    const { message } = await chat(messages, { tools: TOOLS, think: stuck >= 2, temperature: stuck ? 0.6 : 0.3 });
    const calls = message.tool_calls ?? [];
    messages.push({ role: 'assistant', content: message.content ?? '', ...(calls.length && { tool_calls: calls }) });
    if (!calls.length) { messages.push({ role: 'user', content: 'Call run_program with your program.' }); continue; }
    for (const call of calls) {
      let args, answer;
      try { args = JSON.parse(call.function.arguments); } catch { /* handled below */ }
      const body = typeof args?.code === 'string' ? args.code.trim() : '';
      if (!body) answer = 'Invalid call: send "reason" and "code".';
      else if (steps.length >= runs) answer = 'No runs left.';
      else if (pieces.some(id => { const p = map.pieces.find(q => q.id === id); return !new RegExp(`pick\\(\\s*${Math.floor(p.x / 10)}\\d`).test(body); })) {
        answer = `Your program does not pick ${goal.map(p => `${p.id} at (${p.x}, ${p.y})`).join(' and ')}. Send the whole new part again, starting with that pick.`; stuck++;
      }
      else if (body === last) { answer = 'That is the same program as before, so the result would be the same. Change what the evidence points to.'; stuck++; }
      else {
        last = body;
        const own = before ? before + '\n\n' + body : body, code = SETUP + '\n' + own;
        let sheet = await sim.run({ mat, code, team: lib }), passed = works(sheet) ? 1 : 0;
        if (passed) {
          const more = await Promise.all(DRAWS.slice(1).map((n, i) => sim.run({ mat, code, team: lib, seed: n, attempt: n, slot: i % 3 })));
          passed += more.filter(works).length;
          sheet = more.find(s => !works(s)) ?? sheet; // show the model the start that fails
        }
        const step = { run: steps.length + 1, reason: /\b(pick|place|square_?up|realign|heading)\b|[({]\d/i.test(args.reason ?? '') ? '' : args.reason ?? '', own, code, team: lib, sheet, passed, of: DRAWS.length };
        steps.push(step); onStep(step);
        if (!best || passed > best.passed || passed === best.passed && sheet.total > best.sheet.total) { best = step; stuck = 0; } else stuck++;
        if (passed === DRAWS.length) return { solved: true, best, steps };
        answer = (passed ? `It worked in ${passed} of ${DRAWS.length} starts, so it is not reliable yet. This is a start that failed:\n` : '') + feedback(sheet, needed, map.start, map.pieces);
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: answer });
    }
  }
  return { solved: false, best, steps };
}

/** Adds one mission at a time. A mission that cannot be made reliable is left out, so the program never gets worse. */
export async function solveInOrder(sim, { mat = 'elementary', order, runs = 5, problem = '', lang = 'en', onStep = () => {}, stop = () => false }) {
  let before = '', best = null;
  const kept = [], left = [];
  for (const id of order) {
    if (stop()) break;
    const r = await solve(sim, { mat, pieces: [id], before, kept: [...kept], runs, problem, lang, onStep: s => onStep({ ...s, piece: id }) });
    if (r.solved) { before = r.best.own; best = r.best; kept.push(id); } else left.push(id);
  }
  return { best, kept, left };
}
