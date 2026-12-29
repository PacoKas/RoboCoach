// Builds a training plan. The dates, the number of weeks and the category are fixed here; the AI fills in the work.
import { askJson } from './json.mjs';

/** Age groups of the 2026 season; some ages fit in two. */
export const categories = age => [['elementary', 8, 12], ['junior', 11, 15], ['senior', 14, 19]].filter(([, a, b]) => age >= a && age <= b).map(([c]) => c);

const clamp = (v, a, b, name) => { v = Math.round(+v); if (!(v >= a && v <= b)) throw Object.assign(Error(`${name} must be between ${a} and ${b}`), { status: 400 }); return v; };
const FACTS = {
  elementary: 'Missions: 6 notes to their colour squares (120 points; red and green never change place, the other four are drawn each round, so they need the colour sensor), 3 instruments to the backstage (45), 2 cables next to the speakers (30), microphone (20), not moving the clef, speakers and amplifier (40). Total 255.',
  junior: 'Missions: visitors, red towers, yellow tower tops, artefacts, dirt, and pieces that must not be moved. Total 230.',
  senior: 'Missions: tools, a 12 tile mosaic that changes each round, 40 pieces of cement, and pieces that must not be moved. Total 233.',
};

export async function makePlan({ age, weeks, sessions = 2, minutes = 90, level = 'new', category, lang = 'en' }) {
  age = clamp(age, 8, 19, 'Age'); weeks = clamp(weeks, 1, 16, 'Weeks'); sessions = clamp(sessions, 1, 6, 'Sessions'); minutes = clamp(minutes, 30, 240, 'Minutes');
  const fits = categories(age);
  if (!fits.includes(category)) category = fits[0];
  if (!['new', 'some', 'expert'].includes(level)) level = 'new';
  const weeksOut = await askJson(
    `You are an experienced WRO RoboMission coach who plans training for children. You are realistic about how much a team of that age can learn. Children write all the code themselves; the coach asks questions. The team trains with PistaLibre, a simulator with the 2026 mats, blocks, Python (Pybricks), short challenges, "Test 5 times" and a Compete mode.`,
    `Plan ${weeks} weeks for a team aged ${age}, category ${category}, experience: ${{ new: 'never programmed a robot', some: 'can drive and turn a robot', expert: 'has competed before' }[level]}, ${sessions} sessions a week of ${minutes} minutes.
${FACTS[category]}
Rules: start with what they can do; add one mission at a time, easiest points first; from the middle on, repeat what already works; the last week is only mock competitions and rest, with nothing new. Each activity is something children do in PistaLibre or on paper. Carry one piece at a time. Do not ask for a number of points that needs missions the plan has not reached; a team that never programmed can hope for two or three missions in total. "done_when" must be something the coach can see or count.
Write in ${lang === 'es' ? 'simple Mexican Spanish with every accent (pinza, bocina, tapete, "modo competir")' : 'simple English'}, short and concrete. Shape: {"weeks":[{"week":1,"focus":"3 to 6 words","activities":["what the children do", "...", "..."],"done_when":"...","ask":"one good question for the coach to ask"}]} with exactly ${weeks} weeks and 2 to 4 activities in each.`,
    d => {
      if (!Array.isArray(d?.weeks) || d.weeks.length !== weeks) throw Error(`there must be exactly ${weeks} weeks`);
      return d.weeks.map((w, i) => {
        if (!w.focus || !w.done_when || !Array.isArray(w.activities) || !w.activities.length) throw Error(`week ${i + 1} is incomplete`);
        return { week: i + 1, focus: String(w.focus), activities: w.activities.slice(0, 4).map(String), done_when: String(w.done_when), ask: String(w.ask ?? '') };
      });
    }, { maxTokens: 6000 });
  return { age, category, fits, sessions, minutes, level, hours: Math.round(weeks * sessions * minutes / 60), weeks: weeksOut };
}
