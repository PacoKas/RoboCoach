import test from 'node:test';
import assert from 'node:assert/strict';
import { readProgram } from '../src/share.mjs';
const link = (code, team, mat) => 'https://pacokas.github.io/PistaLibre/' + (mat ? '?pista=' + mat : '') + '#p=' + Buffer.from(code).toString('base64url') + (team ? '&e=' + Buffer.from(team).toString('base64url') : '');

test('reads the link of PistaLibre, with its mat and its shared file', () => {
  assert.deepEqual(readProgram(link('print("ñ")', 'x = 1', 'junior')), { mat: 'junior', code: 'print("ñ")', team: 'x = 1' });
  assert.equal(readProgram(link('a')).mat, 'elementary');
});
test('accepts pasted Python and rejects what is not a program', () => {
  assert.equal(readProgram('robot.straight(10)\n').code, 'robot.straight(10)');
  for (const s of ['', 'https://example.com/', link('a').slice(0, -5) + '%%', 'https://x.y/?pista=../etc#p=YQ']) assert.throws(() => readProgram(s), { status: 400 });
});
