'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('./server');

function requestJson(port, method, pathname, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const headers = {};
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const req = http.request({ hostname: '127.0.0.1', port, path: pathname, method, headers }, (res) => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(raw); } catch (_) {}
        resolve({ status: res.statusCode, headers: res.headers, body: raw, json });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('static server serves index, partials, JS, and blocks internal files', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();

  t.after(() => new Promise((resolve) => server.close(resolve)));

  const health = await requestJson(port, 'GET', '/healthz');
  assert.equal(health.status, 200);
  assert.deepEqual(health.json, { ok: true });

  const apiHealth = await requestJson(port, 'GET', '/api/health');
  assert.equal(apiHealth.status, 200);
  assert.equal(apiHealth.json.code, 200);

  const home = await requestJson(port, 'GET', '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /<title>PerdinKu<\/title>/);

  const partial = await requestJson(port, 'GET', '/partials/pages/dashboard.html');
  assert.equal(partial.status, 200);
  assert.ok(partial.body.length > 0);

  const loaderJs = await requestJson(port, 'GET', '/js/00-load-pages.js');
  assert.equal(loaderJs.status, 200);
  assert.match(loaderJs.body, /perdinku:modules-ready/);

  const blockedPaths = [
    '/server.js',
    '/server.test.js',
    '/multi-prov-uh.test.js',
    '/package.json',
    '/metadata.json',
    '/.gitignore',
    '/pb_migrations/1700000000_perjadin_schema.js',
    '/tests/run-test.js',
  ];

  for (const blocked of blockedPaths) {
    const res = await requestJson(port, 'GET', blocked);
    assert.equal(res.status, 404, `Expected 404 for ${blocked}, got ${res.status}`);
  }
});

test('local auth, token verification, and RBAC for riwayat_perjadin', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();

  t.after(() => new Promise((resolve) => server.close(resolve)));

  // Login when no users exist returns 404 guidance
  const emptyLogin = await requestJson(port, 'POST', '/api/collections/users/auth-with-password', {
    identity: 'admin@example.com',
    password: 'Password123!'
  });
  assert.equal(emptyLogin.status, 404);

  // Register first user -> gets admin role, no password hash leaked
  const regAdmin = await requestJson(port, 'POST', '/api/collections/users/records', {
    email: 'admin@example.com',
    password: 'Password123!',
    passwordConfirm: 'Password123!',
    name: 'Admin Pertama'
  });
  assert.equal(regAdmin.status, 200);
  assert.equal(regAdmin.json.role, 'admin');
  assert.equal(regAdmin.json.passwordHash, undefined);
  assert.equal(regAdmin.json.passwordSalt, undefined);

  // Register second user -> defaults to viewer role
  const regViewer = await requestJson(port, 'POST', '/api/collections/users/records', {
    email: 'viewer@example.com',
    password: 'Password123!',
    passwordConfirm: 'Password123!',
    name: 'Viewer Kedua'
  });
  assert.equal(regViewer.status, 200);
  assert.equal(regViewer.json.role, 'viewer');

  // Wrong password rejected with 400
  const badLogin = await requestJson(port, 'POST', '/api/collections/users/auth-with-password', {
    identity: 'admin@example.com',
    password: 'WrongPassword!'
  });
  assert.equal(badLogin.status, 400);

  // Valid admin login & refresh
  const adminLogin = await requestJson(port, 'POST', '/api/collections/users/auth-with-password', {
    identity: 'admin@example.com',
    password: 'Password123!'
  });
  assert.equal(adminLogin.status, 200);
  assert.ok(adminLogin.json.token);
  assert.equal(adminLogin.json.record.role, 'admin');

  const refreshed = await requestJson(port, 'POST', '/api/collections/users/auth-refresh', null, adminLogin.json.token);
  assert.equal(refreshed.status, 200);
  assert.equal(refreshed.json.record.email, 'admin@example.com');

  // Viewer login
  const viewerLogin = await requestJson(port, 'POST', '/api/collections/users/auth-with-password', {
    identity: 'viewer@example.com',
    password: 'Password123!'
  });
  assert.equal(viewerLogin.status, 200);

  // Unauthenticated access blocked
  const unauthList = await requestJson(port, 'GET', '/api/collections/riwayat_perjadin/records');
  assert.equal(unauthList.status, 403);

  // Viewer cannot create riwayat_perjadin
  const viewerCreate = await requestJson(port, 'POST', '/api/collections/riwayat_perjadin/records', {
    no_st: '001/ST/2026',
    agenda: 'Rapat Uji'
  }, viewerLogin.json.token);
  assert.equal(viewerCreate.status, 403);

  // Admin can create, read, and delete riwayat_perjadin
  const adminCreate = await requestJson(port, 'POST', '/api/collections/riwayat_perjadin/records', {
    no_st: '001/ST/2026',
    agenda: 'Rapat Uji Multi Provinsi'
  }, adminLogin.json.token);
  assert.equal(adminCreate.status, 200);
  assert.ok(adminCreate.json.id);

  const viewerRead = await requestJson(port, 'GET', '/api/collections/riwayat_perjadin/records', null, viewerLogin.json.token);
  assert.equal(viewerRead.status, 200);
  assert.equal(viewerRead.json.items.length, 1);

  const viewerDel = await requestJson(port, 'DELETE', `/api/collections/riwayat_perjadin/records/${adminCreate.json.id}`, null, viewerLogin.json.token);
  assert.equal(viewerDel.status, 403);

  const adminDel = await requestJson(port, 'DELETE', `/api/collections/riwayat_perjadin/records/${adminCreate.json.id}`, null, adminLogin.json.token);
  assert.equal(adminDel.status, 204);
});
