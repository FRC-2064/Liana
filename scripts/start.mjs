import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const buildEntry = path.join(rootDir, 'build', 'index.js');

if (!existsSync(buildEntry)) {
  console.error('Missing build/index.js. Run "npm run build" first.');
  process.exit(1);
}

const host = process.env.HOST || '127.0.0.1';
const port = process.env.PORT || '5811';
const url = `http://${host}:${port}`;

process.env.HOST = host;
process.env.PORT = port;

const shouldOpen = process.argv.includes('--open') || process.env.LIANA_OPEN === '1';

await import(buildEntry);

console.log(`Liana Control Board listening at ${url}`);

if (shouldOpen) {
  const opener =
    process.platform === 'darwin'
      ? { cmd: 'open', args: [url] }
      : process.platform === 'win32'
        ? { cmd: 'cmd', args: ['/c', 'start', '', url] }
        : { cmd: 'xdg-open', args: [url] };
  spawn(opener.cmd, opener.args, { detached: true, stdio: 'ignore' }).unref();
}
