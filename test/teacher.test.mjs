import test from 'node:test';
import assert from 'node:assert/strict';
import { trips, wrongClaw } from '../src/teacher.mjs';

test('pieces are grouped in trips, in the order that leaves the route free', () => {
  assert.deepEqual(trips(['keyboard', 'mic', 'cable2', 'congas', 'guitar', 'note_red']), [['note_red'], ['mic', 'cable2'], ['congas', 'guitar', 'keyboard']]);
  assert.deepEqual(trips(['guitar', 'congas']), [['congas'], ['guitar']]);
});
test('notices a piece released with the wrong claw', () => {
  const goal = [{ id: 'mic', x: 1140, y: 94, target: { x: 261, y: 743 } }, { id: 'cable2', x: 634, y: 90, target: { x: 77, y: 550 } }];
  const take = 'pick(1140, 94, claw="back")\npick(634, 90)\n';
  assert.match(wrongClaw(take + 'place(77, 550)\nplace(261, 743)', goal), /mic.*back/);
  assert.equal(wrongClaw(take + 'place(77, 550)\nplace(261, 743, claw="back")', goal), '');
  assert.match(wrongClaw('pick(*notes["red"], claw="back")\nplace(1382, 527)', [{ id: 'note_red', x: 1, y: 1, target: { x: 1382, y: 527 } }]), /note_red/);
  const row = ['congas', 'guitar'].map((id, i) => ({ id, x: 1288 + i * 147, y: 95, target: { x: 197, y: 159 } }));
  assert.equal(wrongClaw('pick(1288, 95)\npick(1435, 95, claw="back")\nplace(197, 159)\nplace(197, 159, claw="back")', row), '');
});
