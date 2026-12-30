// Opens RoboCoach on the coach's computer: prepares what is missing, asks for the AI key once and opens the page.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), file = root + '.env';
const run = (...args) => { if (spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' }).status) { console.error('\n  No se pudo terminar la instalación. / Setup did not finish.\n'); process.exit(1); } };

if (!existsSync(root + 'vendor/pistalibre/index.html')) run('scripts/get-pistalibre.mjs');
run('node_modules/playwright/cli.js', 'install', 'chromium'); // does nothing if it is already there

if (existsSync(file)) process.loadEnvFile(file);
if (!process.env.ROBOCOACH_LLM_KEY) {
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  const key = (await ask.question('\n  Pega tu clave de NVIDIA (empieza con nvapi-) y presiona Enter.\n  Se guarda solo en esta computadora, en el archivo .env\n  > ')).trim();
  ask.close();
  if (/^[\w.-]{10,}$/.test(key)) { appendFileSync(file, `ROBOCOACH_LLM_KEY=${key}\n`, { mode: 0o600 }); process.env.ROBOCOACH_LLM_KEY = key; }
  else console.log('\n  Sin clave: puedes revisar programas, pero no habrá IA.');
}

const { start } = await import('./server.mjs'); // after the key is ready
for (const s of ['SIGTERM', 'SIGHUP']) process.on(s, () => process.exit()); // the window was closed
const app = await start({ port: +(process.env.PORT ?? 8200), pin: process.env.ROBOCOACH_PIN }), url = `http://localhost:${app.port}`;
console.log(`\n  RoboCoach está listo: ${url}\n  PIN del maestro:      ${app.pin}\n\n  No cierres esta ventana mientras lo uses.\n`);
if (!process.env.ROBOCOACH_NO_BROWSER) {
  const [cmd, args] = { win32: ['cmd', ['/c', 'start', '', url]], darwin: ['open', [url]] }[process.platform] ?? ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}
