import './build.mjs';

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = process.env.ATLAS_PREVIEW_DIR
  ? resolve(process.env.ATLAS_PREVIEW_DIR)
  : fileURLToPath(new URL('../dist', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const port = Number(process.env.ATLAS_PORT ?? 4173);
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const relative = decodeURIComponent(url.pathname).replace(/^\/xopc-atlas(?=\/|$)/, '').replace(/^\/+/, '');
    const path = resolve(dist, relative || 'index.html');
    if (!path.startsWith(dist + sep)) throw new Error('Outside dist');
    const contents = await readFile(path);
    response.writeHead(200, { 'Content-Type': `${types[extname(path)] ?? 'application/octet-stream'}; charset=utf-8` });
    response.end(contents);
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Atlas at http://127.0.0.1:${port}/xopc-atlas/`));
