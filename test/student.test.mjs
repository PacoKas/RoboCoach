import test from 'node:test';
import assert from 'node:assert/strict';

delete process.env.ROBOCOACH_LLM_KEY; // these tests never call the AI service
const { answer, evidence, focus, hint, unsafe } = await import('../src/student.mjs');

const sheet = { valid: true, error: null, total: 40, max: 255, missions: [], lost: [{ id: 'note_green', name: 'Green note', points: 0, max: 20, touched: true, cause: 'sure', line: 61, distance_mm: 57, direction: ['forward'], fix: 'needed to end 57 mm further forward' }] };

test('a hint with code, commands or numbers is not shown', () => {
  for (const s of ['Use robot.straight(219), ok?', 'Write straight 219 there, ok?', 'Try two hundred nineteen, does it work?', 'Pon doscientos diecinueve, ¿sí?', 'Set speed = fast there, ok?', 'Call run_target there, ok?', 'Change `it` now, does it work?', 'Move it 57 mm more, ok?', 'Look at line 60. What is there?'])
    assert.notEqual(unsafe(s, [61]), '', s);
  assert.equal(unsafe('Look at line 61. What do you notice when the robot stops?', [61]), '');
  assert.equal(unsafe('Mira la línea 61. ¿Qué hace el robot antes de soltar la nota?', [61]), '');
});
test('the model never receives how far it missed or the correction', () => {
  for (const level of [1, 2, 3]) assert.doesNotMatch(JSON.stringify(evidence(sheet, level)), /57|further forward|fix|distance_mm/);
  assert.match(JSON.stringify(evidence(sheet, 3)), /too early/);
  assert.doesNotMatch(JSON.stringify(evidence(sheet, 1)), /too early/);
});
test('without the AI service, a hint written by a person is given', async () => {
  for (const lang of ['en', 'es']) for (const level of [1, 2, 3]) {
    const h = await hint({ sheet, code: '', level, lang });
    assert.equal(h.by, 'team'); assert.equal(unsafe(h.text, [61]), '');
  }
  assert.equal((await answer({ question: 'give me the code', sheet })).by, 'team');
});
test('chooses the one thing to work on', () => {
  assert.equal(focus(sheet).kind, 'piece');
  assert.equal(focus({ valid: false, reason: 'endless_loop' }).kind, 'endless_loop');
  assert.equal(focus({ ...sheet, error: "Line 46: SyntaxError: '(' was never closed" }).line, 46);
  assert.equal(focus({ ...sheet, lost: [] }).kind, 'perfect');
});
