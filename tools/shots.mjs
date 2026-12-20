// Render screenshots/ from shots.json: serve game/ locally, drive headless
// Chromium over CDP-free --screenshot mode at 1280x720, JPEG <= 256 KiB.
// Usage: node tools/shots.mjs
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const gameDir = join(root, 'game');
const chrome = process.env.CHROME ||
  join(process.env.HOME, '.cache/ms-playwright/chromium-1148/chrome-linux/chrome');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent((req.url || '/').split('?')[0]));
  const file = join(gameDir, path === '/' ? 'index.html' : path);
  if (!file.startsWith(gameDir)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(body); }
  catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const shots = JSON.parse(await readFile(join(root, 'shots.json'), 'utf8'));
await mkdir(join(root, 'screenshots'), { recursive: true });

for (const shot of shots) {
  const png = join(root, 'screenshots', shot.name.replace(/\.jpg$/, '.png'));
  const jpg = join(root, 'screenshots', shot.name);
  await run(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--window-size=1280,720', '--virtual-time-budget=4000', `--screenshot=${png}`,
    `http://127.0.0.1:${port}/${shot.query}`], { timeout: 60000 });
  // PNG -> JPEG via Python PIL if present, else keep PNG bytes under .jpg name is
  // NOT acceptable, so fail loudly.
  await run('python3', ['-c', `
from PIL import Image
import sys
im = Image.open(sys.argv[1]).convert('RGB')
assert im.size == (1280, 720), im.size
for q in (88, 80, 72, 64, 55):
    im.save(sys.argv[2], 'JPEG', quality=q)
    import os
    if os.path.getsize(sys.argv[2]) <= 262144: break
`, png, jpg]);
  const { size } = await stat(jpg);
  console.log(`${shot.name}: ${size} bytes`);
  if (size > 262144) throw new Error(`${shot.name} over 256 KiB`);
  await run('rm', [png]);
}
server.close();
console.log('shots done');
