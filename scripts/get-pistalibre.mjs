// Downloads a fixed version of PistaLibre into vendor/. RoboCoach only reads it and never changes it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const REPO = 'https://github.com/PacoKas/PistaLibre';
const COMMIT = '8ae870380ea360ecacce80c0599021a9e4fae3dc';
const dir = fileURLToPath(new URL('../vendor/pistalibre/', import.meta.url));
const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();

mkdirSync(dir, { recursive: true });
if (!existsSync(dir + '.git')) git('init', '-q');
let current = '';
try { current = git('rev-parse', '--verify', '-q', 'HEAD'); } catch { /* nothing downloaded yet */ }
if (current !== COMMIT) {
  git('fetch', '-q', '--depth', '1', REPO, COMMIT);
  git('checkout', '-q', '--detach', 'FETCH_HEAD');
}
console.log('PistaLibre ready at', COMMIT.slice(0, 7));
