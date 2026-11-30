// Share PlayNest on your Wi-Fi:  node scripts/serve-lan.mjs [port] [apkDir]
// Serves the built web app (dist/) at / and any .apk from apkDir at /<name>.apk
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const port = Number(process.argv[2] ?? 8080);
const dist = path.resolve('dist');
const apkDir = path.resolve(process.argv[3] ?? '../apk-share');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.apk': 'application/vnd.android.package-archive' };

http
  .createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
    let file = path.join(dist, path.normalize(url));
    if (url.endsWith('.apk')) file = path.join(apkDir, path.basename(url));
    else if (!file.startsWith(dist)) { res.writeHead(403); return res.end(); }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
    const ext = path.extname(file);
    const headers = { 'Content-Type': types[ext] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' };
    if (ext === '.apk') headers['Content-Disposition'] = `attachment; filename="${path.basename(file)}"`;
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, '0.0.0.0', () => {
    console.log('PlayNest is shared on your network. Open on any device on this Wi-Fi:');
    for (const list of Object.values(os.networkInterfaces()))
      for (const i of list ?? []) if (i.family === 'IPv4' && !i.internal) console.log(`  http://${i.address}:${port}`);
    console.log('Android app download: /PlayNest-debug.apk');
  });
