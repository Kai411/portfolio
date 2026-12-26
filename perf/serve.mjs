// Serves a built folder the way Netlify does: gzip for text, nothing cached, no other help.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join, extname, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
};
const TEXT = new Set(['.html', '.js', '.css', '.svg']);

export function serve(dir) {
  const server = createServer(async (req, res) => {
    let path = join(dir, normalize(decodeURIComponent(req.url.split('?')[0])));
    try {
      if ((await stat(path)).isDirectory()) path = join(path, 'index.html');
      let body = await readFile(path);
      const type = extname(path),
        head = { 'content-type': TYPES[type] || 'application/octet-stream', 'cache-control': 'public,max-age=0,must-revalidate' };
      if (TEXT.has(type)) {
        body = gzipSync(body);
        head['content-encoding'] = 'gzip';
      }
      res.writeHead(200, { ...head, 'content-length': body.length }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}
