'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('./server');

function requestPath(port, pathname) {
  return new Promise((resolve, reject) => {
    const req = http.get({ hostname: '127.0.0.1', port, path: pathname }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        resolve({ status: res.statusCode, headers: res.headers, body });
      });
    });
    req.on('error', reject);
  });
}

test('static server serves index, partials, JS, and blocks internal files', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();

  t.after(() => new Promise((resolve) => server.close(resolve)));

  const health = await requestPath(port, '/healthz');
  assert.equal(health.status, 200);
  assert.deepEqual(JSON.parse(health.body), { ok: true });

  const home = await requestPath(port, '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /<title>PerdinKu<\/title>/);

  const partial = await requestPath(port, '/partials/pages/dashboard.html');
  assert.equal(partial.status, 200);
  assert.ok(partial.body.length > 0);

  const loaderJs = await requestPath(port, '/js/00-load-pages.js');
  assert.equal(loaderJs.status, 200);
  assert.match(loaderJs.body, /perdinku:modules-ready/);

  const blockedPaths = [
    '/server.js',
    '/package.json',
    '/metadata.json',
    '/.gitignore',
    '/pb_migrations/1700000000_perjadin_schema.js',
    '/tests/run-test.js',
  ];

  for (const blocked of blockedPaths) {
    const res = await requestPath(port, blocked);
    assert.equal(res.status, 404, `Expected 404 for ${blocked}, got ${res.status}`);
  }
});
