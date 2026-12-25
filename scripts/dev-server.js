'use strict';
/** Local dev server: serves public/ and routes /api/* to the Vercel handlers. */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PUBLIC = path.join(__dirname, '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml',
  '.json': 'application/json', '.ico': 'image/x-icon',
};

function shim(res) {
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(obj));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  shim(res);

  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.slice(5).replace(/[^a-z-]/g, '');
    const file = path.join(__dirname, '..', 'api', name + '.js');
    if (!fs.existsSync(file)) return res.status(404).json({ error: 'Not found' });
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8');
    if (raw) { try { req.body = JSON.parse(raw); } catch { req.body = raw; } }
    return require(file)(req, res);
  }

  let rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (!path.extname(rel)) rel += '.html'; // cleanUrls
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) {
    res.statusCode = 404;
    return res.end('Not found');
  }
  res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`SuitSafari dev server: http://localhost:${port}`));
