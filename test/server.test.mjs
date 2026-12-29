import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { start } from '../src/server.mjs';

const sheet = { valid: true, total: 40, max: 255, time_s: 16, error: null, missions: [], log: [], moves: [{ x: 1 }], track: {}, lost: [{ id: 'note_green', name: 'Green note', points: 0, max: 20, touched: true, cause: 'sure', line: 61, distance_mm: 57, fix: '57 mm further', what: 'It ended 57 mm away' }] };
const sim = { run: async () => sheet, layout: async () => ({ pieces: [] }), adapt: async (m, c) => c, close: async () => {} };
let app, url;
before(async () => { app = await start({ port: 0, pin: '482913', sim }); url = 'http://127.0.0.1:' + app.port; });
after(() => app.close());
const post = (path, body, headers = {}) => fetch(url + path, { method: 'POST', body: JSON.stringify(body), headers });

test('everything of the coach needs the PIN', async () => {
  for (const p of ['/api/help', '/api/rules', '/api/plan']) assert.equal((await post(p, { problem: 'the microphone falls' })).status, 401, p);
  assert.equal((await post('/api/help', {}, { cookie: 'coach=invented' })).status, 401);
});
test('the team never gets the correction or the distance', async () => {
  const r = await (await post('/api/check', { program: 'x = 1', page: 'a' })).text();
  assert.doesNotMatch(r, /57|fix|moves|track/); assert.match(r, /Green note/);
});
test('other web pages cannot use it, and files outside the page are not served', async () => {
  assert.equal((await post('/api/check', { program: 'x = 1' }, { origin: 'https://evil.example' })).status, 403);
  for (const p of ['/..%2fpackage.json', '/%2e%2e/src/server.mjs', '/.env']) assert.equal((await fetch(url + p)).status, 404, p);
});
test('the PIN opens the coach part, and guessing it is slowed down', async () => {
  const ok = await post('/api/login', { pin: '482913' }), cookie = ok.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly; SameSite=Strict/);
  assert.equal((await (await fetch(url + '/api/me', { headers: { cookie: cookie.split(';')[0] } })).json()).coach, true);
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/login', { pin: '1' })).status, 401);
  assert.equal((await post('/api/login', { pin: '482913' })).status, 429);
});
