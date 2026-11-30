// Serves a folder over your LAN so a tablet can download the APK:  node scripts/serve-apk.mjs <dir> [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const dir = path.resolve(process.argv[2] ?? '.');
const port = Number(process.argv[3] ?? 8080);

http
  .createServer((req, res) => {
    const name = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '');
    if (!name || name === 'index.html') {
      const apks = fs.readdirSync(dir).filter((f) => f.endsWith('.apk'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<meta name=viewport content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;text-align:center;padding:40px"><h1>🪺 PlayNest</h1>${apks.map((a) => `<p><a style="font-size:1.6rem" href="/${a}">⬇ Download ${a}</a></p>`).join('')}`);
      return;
    }
    const file = path.join(dir, path.basename(name));
    if (!fs.existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, {
      'Content-Type': file.endsWith('.apk') ? 'application/vnd.android.package-archive' : 'application/octet-stream',
      'Content-Length': fs.statSync(file).size,
      'Content-Disposition': `attachment; filename="${path.basename(file)}"`,
    });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, '0.0.0.0', () => {
    console.log(`Serving ${dir}`);
    for (const list of Object.values(os.networkInterfaces()))
      for (const i of list ?? []) if (i.family === 'IPv4' && !i.internal) console.log(`  http://${i.address}:${port}`);
  });
