// Runs robot programs in PistaLibre without a visible browser and returns the judge's sheet.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { inspect } from './guard.mjs';

export const MATS = ['elementary', 'junior', 'senior'];
const dir = p => fileURLToPath(new URL(p, import.meta.url));
const ROOTS = { '/robocoach/': dir('./'), '/lib/': dir('../node_modules/'), '/': dir('../vendor/pistalibre/') };
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.wasm': 'application/wasm', '.jpg': 'image/jpeg' };
// PistaLibre loads these from a CDN. They are the same versions, served from this computer.
const LOCAL = [
  ['https://cdn.jsdelivr.net/pyodide/v314.0.8/full/', '/lib/pyodide/'],
  ['https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14.0/', '/lib/@dimforge/rapier3d-compat/'],
];

async function serve(req, res) {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const prefix = Object.keys(ROOTS).find(p => path.startsWith(p));
    const file = normalize(join(ROOTS[prefix], path.slice(prefix.length)));
    if (!file.startsWith(ROOTS[prefix]) || file.split(sep).includes('.git')) throw Error('outside');
    let body = await readFile(file);
    if (prefix === '/' && extname(file) === '.js') {
      let text = body.toString();
      for (const [cdn, local] of LOCAL) text = text.replaceAll(cdn, local);
      body = text;
    }
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      // the program's sandbox may only talk to this server
      'content-security-policy': "default-src 'self' blob: data:; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self' data:",
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}

export class Simulator {
  #server; #browser; #origin; #pages = new Map(); #closed = false;

  #inspect = inspect;

  /** @param {{inspect?: typeof inspect}} [o] tests replace the program check to prove that the score count holds without it */
  static async start(o = {}) {
    const sim = new Simulator();
    if (o.inspect) sim.#inspect = o.inspect;
    sim.#server = createServer(serve);
    await new Promise(ok => sim.#server.listen(0, '127.0.0.1', ok));
    sim.#origin = `http://127.0.0.1:${sim.#server.address().port}`;
    sim.#browser = await chromium.launch();
    return sim;
  }

  async #page(mat, slot) {
    const key = mat + slot;
    if (!this.#pages.has(key)) this.#pages.set(key, (async () => {
      const context = await this.#browser.newContext();
      await context.route(url => url.origin !== this.#origin, r => r.abort());
      const page = await context.newPage();
      await page.goto(`${this.#origin}/robocoach/harness.html?pista=${mat}`);
      await page.waitForFunction(() => window.booted, null, { timeout: 60000 });
      return { page, busy: Promise.resolve() };
    })().catch(e => { this.#pages.delete(key); throw e; }));
    return this.#pages.get(key);
  }

  async #recover(key) {
    const old = await this.#pages.get(key)?.catch(() => null);
    this.#pages.delete(key);
    if (this.#browser.isConnected()) await old?.page.context().close().catch(() => {});
    else { this.#pages.clear(); this.#browser = await chromium.launch(); }
  }

  /** Rewrites ports and wheel sizes for the mat's robot, as PistaLibre does when it opens an example. */
  async adapt(mat, code) {
    return (await this.#page(mat, 0)).page.evaluate(c => window.adapt(c), code);
  }

  /** Where the pieces, their targets and the robot are at the start. */
  async layout(mat, seed = 1) {
    return (await this.#page(mat, 0)).page.evaluate(s => window.layout(s), seed);
  }

  /** One official-style run. The same input always gives the same sheet. */
  async run({ mat = 'elementary', slot = 0, ...program }) {
    if (!MATS.includes(mat)) throw Error('Unknown mat: ' + mat);
    const blocked = await this.#inspect(program.code, program.team);
    if (blocked.length) return { valid: false, reason: 'not_allowed', total: 0, blocked, log: [] };
    for (let again = 1; ; again--) {
      const s = await this.#page(mat, slot);
      const mine = s.busy.then(() => s.page.evaluate(p => window.run(p), program));
      s.busy = mine.catch(() => {}); // one run at a time in each page
      try { return await mine; } catch (e) {
        if (!again || this.#closed) throw e;
        await this.#recover(mat + slot); // the browser or the page died: open it again and repeat the run
      }
    }
  }

  /** Several runs with different draws and starting errors, to tell a reliable program from a lucky one. */
  async runMany(program, tries = 5, { parallel = 3, first = 0 } = {}) {
    const sheets = [];
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(parallel, tries) }, async (_, slot) => {
      while (next < tries) {
        const i = next++;
        sheets[i] = await this.run({ ...program, slot: first + slot, seed: i + 1, attempt: i + 1 });
      }
    }));
    const totals = sheets.map(s => s.total);
    return { sheets, totals, average: totals.reduce((a, b) => a + b, 0) / tries, worst: Math.min(...totals), best: Math.max(...totals) };
  }

  async close() {
    this.#closed = true;
    await this.#browser?.close();
    this.#server?.closeAllConnections();
    this.#server?.close();
  }
}
