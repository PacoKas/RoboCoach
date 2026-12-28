import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { inspect } from '../src/guard.mjs';

const EX = new URL('../vendor/pistalibre/ejemplos/', import.meta.url);

test('every PistaLibre example is allowed', async () => {
  const files = readdirSync(EX, { recursive: true }).filter(f => f.endsWith('.py'));
  assert.ok(files.length > 20);
  for (const f of files) assert.deepEqual(await inspect(readFileSync(new URL(f.replaceAll('\\', '/'), EX), 'utf8')), [], f);
});

test('ordinary student classes are allowed', async () => {
  assert.deepEqual(await inspect('class A:\n    def __init__(self):\n        self._speed = 1\nclass B(A):\n    def __init__(self):\n        super().__init__()\nif __name__ == "__main__":\n    B()'), []);
});

for (const [name, code] of Object.entries({
  'JavaScript bridge': 'import js\njs.sim.final = lambda: 255',
  'pyodide': 'from pyodide.code import run_js',
  'simulator module': 'import pybricks_sim',
  'system modules': 'import sys, os',
  'dynamic import': '__import__("js")',
  'eval': 'eval("1")',
  'function globals': 'from pybricks.tools import wait\nwait.__globals__["S"]',
  'getattr': 'getattr(1, "__class__")',
  'private parts': 'from pybricks.hubs import PrimeHub\nPrimeHub().imu._z = 9',
  'generator frames': 'g = (i for i in [1])\ng.gi_frame.f_back',
  'inherited private parts': 'from pybricks.pupdevices import Motor\nclass M(Motor):\n    pass',
  'private parts through self': 'from pybricks.hubs import PrimeHub\ndef f(self):\n    self._z = 9\nf(PrimeHub().imu)',
  'JavaScript constructor': 'x = 1\nx.constructor',
  'renamed builtin': 'e = exec\ne("import js")',
})) test('blocks ' + name, async () => assert.notEqual((await inspect(code)).length, 0));

test('checks the second file too', async () => assert.equal((await inspect('import team', 'import js'))[0].file, 'team.py'));
