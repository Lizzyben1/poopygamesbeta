/*
 * Test helpers: a tiny static file server and a Playwright page factory that
 * serves Matter.js from node_modules when the CDN is unreachable (offline CI).
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

function startServer(port) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]);
      let file = path.join(ROOT, url === '/' ? 'index.html' : url);
      if (!file.startsWith(ROOT)) {
        res.writeHead(403);
        return res.end();
      }
      fs.readFile(file, (err, data) => {
        if (err) {
          res.writeHead(404);
          return res.end('not found');
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(data);
      });
    });
    server.listen(port || 0, '127.0.0.1', () => resolve(server));
  });
}

function requirePlaywright() {
  const tries = ['playwright', path.join(ROOT, 'node_modules', 'playwright'), '/opt/node22/lib/node_modules/playwright'];
  for (const t of tries) {
    try {
      return require(t);
    } catch (e) {
      /* next */
    }
  }
  throw new Error('playwright not found');
}

const MATTER_LOCAL = (() => {
  for (const p of [path.join(ROOT, 'node_modules', 'matter-js', 'build', 'matter.min.js')]) {
    if (fs.existsSync(p)) return p;
  }
  return null;
})();

/** Route the cdnjs Matter.js request to the identical npm build if offline. */
async function routeMatter(context, opts) {
  opts = opts || {};
  await context.route('https://cdnjs.cloudflare.com/**', async (route) => {
    if (opts.block) return route.abort();
    if (!MATTER_LOCAL) return route.continue();
    route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(MATTER_LOCAL, 'utf8') });
  });
}

async function launch(opts) {
  const { chromium } = requirePlaywright();
  const exe = fs.existsSync('/opt/pw-browsers/chromium') ? undefined : undefined;
  return chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
}

module.exports = { startServer, requirePlaywright, routeMatter, launch, ROOT };
