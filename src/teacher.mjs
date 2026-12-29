// Teacher mode: writes a reference solution, runs it, reads the judge's sheet and tries again.
// Its result is for the coach only. It must never be reachable from the students' mode.
import { chat } from './llm.mjs';
import { text } from './sheet.mjs';

export const SETUP = `from pybricks.hubs import PrimeHub
from pybricks.pupdevices import Motor, ColorSensor
from pybricks.parameters import Port, Direction, Stop, Color
from pybricks.robotics import DriveBase
from pybricks.tools import wait, StopWatch

hub = PrimeHub()
left_motor = Motor(Port.A, Direction.COUNTERCLOCKWISE)
right_motor = Motor(Port.B)
front_claw = Motor(Port.C, Direction.COUNTERCLOCKWISE, gears=[24, 40])
back_claw = Motor(Port.D, Direction.COUNTERCLOCKWISE, gears=[24, 40])
side_sensor = ColorSensor(Port.E)
floor_sensor = ColorSensor(Port.F)
robot = DriveBase(left_motor, right_motor, wheel_diameter=55.8, axle_track=88.6)
hub.imu.settings(heading_correction=361.4)
robot.use_gyro(True)
robot.settings(400, 900, 180, 800)

# Navigation: keeps track of where the robot should be on the mat
from umath import atan2, degrees, sqrt, sin, cos, radians
at = [2182, 571.5, 180]  # x, y, heading

def face(heading):
    robot.turn((at[2] - heading + 180) % 360 - 180)
    at[2] = heading % 360

def forward(mm):
    robot.straight(mm)
    at[0] += mm * cos(radians(at[2]))
    at[1] += mm * sin(radians(at[2]))

def go_to(x, y):  # turns towards the point and drives until the robot is on it
    dx, dy = x - at[0], y - at[1]
    if sqrt(dx * dx + dy * dy) > 1:
        face(degrees(atan2(dy, dx)))
        forward(sqrt(dx * dx + dy * dy))

def close_claw():
    front_claw.run_until_stalled(550, then=Stop.HOLD, duty_limit=50)

def half_open():
    front_claw.run_target(550, 50)

def square_up():  # backs into the right wall, only from the start
    back_claw.run_target(550, -24)
    robot.drive(-120, 0)
    wait(1500)
    robot.stop()
    wait(150)
    robot.reset(0, 0)
    robot.straight(120)
    back_claw.run_until_stalled(550, then=Stop.HOLD, duty_limit=50)
    close_claw()
`;

const GUIDE = `You are an expert WRO RoboMission coach preparing a reference solution for the teacher.
You write the part of a Pybricks program that goes after this fixed setup, which is added for you:
${SETUP}
THE MAT: coordinates in mm. x grows to the right (0 to 2362), y grows upwards (0 to 1143).
Heading in degrees: 0 = right, 90 = up, 180 = left, 270 = down.

THE ROBOT: "at" is the point midway between the wheels. Use ONLY these functions; they do the trigonometry for you:
- square_up(): call it once, first. It removes the starting error and closes both claws.
- go_to(x, y): turns to face the point and drives there. face(heading): turns on the spot. forward(mm): drives straight; negative goes backwards.
- half_open(): opens the front claw enough to take or release a piece. close_claw(): grips.
A gripped piece sits 90 mm ahead of the robot, in the direction it faces.

TO DELIVER ONE PIECE
1. go_to a point about 200 mm away from the piece, on its free side and exactly aligned with it: for a piece near the top wall, same x and below it; for a piece near the bottom wall, same x and above it.
2. face the piece, half_open(), forward(110) so the robot stops 90 mm before the piece, close_claw(), forward(-110).
3. go_to a point about 200 mm away from the target, aligned with it, on a route that does not cross other pieces. Then face the target.
4. forward until the robot is 90 mm before the target centre, half_open(), forward(-110), close_claw().
The robot is about 90 mm to each side of "at" and the claw reaches about 110 mm ahead: keep that distance from walls and other pieces, also while turning. The aisle at y = 870 and the area around y = 300 are mostly free.
A run lasts 120 s at most.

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
    parameters: { type: 'object', properties: { reason: { type: 'string', description: 'One short sentence: what you changed and why.' }, code: { type: 'string', description: 'Python code that goes after the fixed setup.' } }, required: ['reason', 'code'] },
  },
}];

function feedback(s, ids) {
  if (!s.valid) return text(s);
  const setup = SETUP.split("\n").length, line = n => n > setup ? n - setup : n;
  return JSON.stringify({
    score: s.total, max: s.max, error: s.error, time_s: s.time_s,
    lost: s.lost.filter(l => l.touched || ids.includes(l.id)).map(l => ({ id: l.id, points: `${l.points}/${l.max}`, what: l.what, because: l.because, fix: l.fix })),
    pieces_now: s.pieces.filter(p => ids.includes(p.id)),
    robot_after_each_move: s.moves.slice(0, 60).map(m => ({ ...m, line: line(m.line) })),
    robot_end: s.end,
    warnings: s.log.filter(l => l.warning).map(l => l.text).slice(0, 5),
  });
}

/**
 * @param {object} o
 * @param {string[]} o.pieces ids of the pieces to deliver
 * @param {(step: object) => void} [o.onStep] called after each run
 */
export async function solve(sim, { mat = 'elementary', pieces, runs = 6, seed = 1, onStep = () => {} }) {
  const map = await sim.layout(mat, seed), goal = map.pieces.filter(p => pieces.includes(p.id));
  const messages = [
    { role: 'system', content: GUIDE },
    { role: 'user', content: `Robot start: ${JSON.stringify(map.start)} (a = heading).\nDeliver these pieces to their target: ${JSON.stringify(goal)}.\nOther pieces, do not touch: ${JSON.stringify(map.pieces.filter(p => !goal.includes(p)).map(({ id, x, y }) => ({ id, x, y })))}.\nYou have ${runs} runs.` },
  ];
  const steps = [];
  let best = null, stuck = 0;
  const done = s => s.valid && !s.error && goal.every(g => !s.lost.some(l => l.id === g.id)) && !s.lost.some(l => l.touched);

  for (let turns = 0; steps.length < runs && turns < runs + 3; turns++) {
    const { message } = await chat(messages, { tools: TOOLS, think: stuck >= 2 });
    const calls = message.tool_calls ?? [];
    messages.push({ role: 'assistant', content: message.content ?? '', ...(calls.length && { tool_calls: calls }) });
    if (!calls.length) { messages.push({ role: 'user', content: 'Call run_program with your program.' }); continue; }
    for (const call of calls) {
      let args, answer;
      try { args = JSON.parse(call.function.arguments); } catch { /* handled below */ }
      if (typeof args?.code !== 'string') answer = 'Invalid call: send "reason" and "code".';
      else if (steps.length >= runs) answer = 'No runs left.';
      else {
        const code = SETUP + '\n' + args.code, sheet = await sim.run({ mat, code, seed });
        const step = { run: steps.length + 1, reason: args.reason ?? '', code, sheet };
        steps.push(step); onStep(step);
        if (sheet.valid && (!best || sheet.total > best.sheet.total)) { best = step; stuck = 0; } else stuck++;
        if (done(sheet)) return { solved: true, best, steps };
        answer = feedback(sheet, pieces);
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: answer });
    }
  }
  return { solved: false, best, steps };
}
