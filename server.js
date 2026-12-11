'use strict';

const express = require('express');
const crypto = require('crypto');
const path = require('path');

const ROOT_DIR = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Block internal, server, test, and hidden paths from being served statically
const BLOCKED_PATH_RE = /^\/(?:\.|(?:server(?:\.test)?\.js|multi-prov-uh\.test\.js|package(?:-lock)?\.json|metadata\.json|node_modules|pb_migrations|scripts|tests|_legacy|docs)(?:\/|$))/i;

const ALLOWED_COLLECTIONS = new Set(['users', 'riwayat_perjadin', 'riwayat_bbm']);
const VALID_ROLES = new Set(['viewer', 'operator', 'admin']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  const derived = crypto.scryptSync(String(password), String(salt), 64);
  const target = Buffer.from(String(expectedHash), 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function createToken(payload, secret) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const sig = base64UrlEncode(crypto.createHmac('sha256', secret).update(data).digest());
  return `${data}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest()
  );
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(base64UrlDecode(body));
    if (!payload || typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function pbNow() {
  return new Date().toISOString().replace('T', ' ');
}

function genId() {
  return crypto.randomBytes(8).toString('hex').slice(0, 15);
}

function getNestedValue(obj, fieldPath) {
  const parts = String(fieldPath).split('.');
  let cur = obj;
  for (const part of parts) {
    if (FORBIDDEN_KEYS.has(part) || cur === null || cur === undefined || typeof cur !== 'object') {
      return undefined;
    }
    cur = cur[part];
  }
  return cur;
}

function parseFilterLiteral(raw) {
  const trimmed = String(raw || '').trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1).replace(/\\(["'\\])/g, '$1');
  }
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  const num = Number(trimmed);
  if (!Number.isNaN(num) && trimmed !== '') return num;
  return trimmed;
}

function matchesPbFilter(record, filterExpr) {
  if (!filterExpr || !String(filterExpr).trim()) return true;
  const clauses = String(filterExpr)
    .split('&&')
    .map((c) => c.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    const clean = clause.replace(/^\(+|\)+$/g, '').trim();
    const m = clean.match(/^([a-zA-Z0-9_.]+)(:lower)?\s*(=|!=|~)\s*(.+)$/);
    if (!m) continue;
    const [, field, mod, op, rawVal] = m;
    let actual = getNestedValue(record, field);
    let expected = parseFilterLiteral(rawVal);

    if (mod === ':lower') {
      actual = actual === undefined || actual === null ? '' : String(actual).toLowerCase();
      expected = expected === undefined || expected === null ? '' : String(expected).toLowerCase();
    }

    if (op === '=') {
      if (String(actual ?? '') !== String(expected ?? '')) return false;
    } else if (op === '!=') {
      if (String(actual ?? '') === String(expected ?? '')) return false;
    } else if (op === '~') {
      if (!String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase())) return false;
    }
  }
  return true;
}

function sortRecords(items, sortParam) {
  if (!sortParam) return items;
  const fields = String(sortParam).split(',').map((s) => s.trim()).filter(Boolean);
  if (!fields.length) return items;
  return items.slice().sort((a, b) => {
    for (const f of fields) {
      const desc = f.startsWith('-');
      const key = desc ? f.slice(1) : (f.startsWith('+') ? f.slice(1) : f);
      const va = getNestedValue(a, key) ?? '';
      const vb = getNestedValue(b, key) ?? '';
      if (va < vb) return desc ? 1 : -1;
      if (va > vb) return desc ? -1 : 1;
    }
    return 0;
  });
}

function createApp() {
  const app = express();
  const tokenSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

  // In-memory PocketBase-compatible store for local/preview sessions
  const db = {
    users: new Map(),
    riwayat_perjadin: new Map(),
    riwayat_bbm: new Map(),
  };

  function sanitizeUser(u) {
    return {
      id: u.id,
      collectionId: '_pb_users_auth_',
      collectionName: 'users',
      email: u.email,
      emailVisibility: true,
      verified: true,
      name: u.name || '',
      role: u.role || 'viewer',
      created: u.created,
      updated: u.updated,
    };
  }

  function extractAuthUser(req) {
    const rawHeader = req.headers.authorization || '';
    const token = rawHeader.startsWith('Bearer ') ? rawHeader.slice(7).trim() : rawHeader.trim();
    if (!token) return null;
    const payload = verifyToken(token, tokenSecret);
    if (!payload || !payload.id) return null;
    return db.users.get(payload.id) || null;
  }

  function issueAuthResponse(user) {
    const token = createToken(
      {
        id: user.id,
        email: user.email,
        collectionId: '_pb_users_auth_',
        type: 'auth',
        exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
      },
      tokenSecret
    );
    return { token, record: sanitizeUser(user) };
  }

  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ code: 200, message: 'API is healthy.' });
  });

  // --- PocketBase-compatible Auth Endpoints ---
  app.post('/api/collections/users/auth-with-password', (req, res) => {
    const identity = String(req.body?.identity || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!identity || !password) {
      return res.status(400).json({ code: 400, message: 'Failed to authenticate.' });
    }

    if (db.users.size === 0) {
      return res.status(404).json({
        code: 404,
        message: 'Belum ada akun terdaftar di server lokal. Silakan daftar terlebih dahulu melalui tab "Daftar Akun Baru".',
      });
    }

    let found = null;
    for (const u of db.users.values()) {
      if (u.email.toLowerCase() === identity) {
        found = u;
        break;
      }
    }

    if (!found || !verifyPassword(password, found.passwordSalt, found.passwordHash)) {
      return res.status(400).json({ code: 400, message: 'Failed to authenticate.' });
    }

    return res.status(200).json(issueAuthResponse(found));
  });

  app.post('/api/collections/users/auth-refresh', (req, res) => {
    const user = extractAuthUser(req);
    if (!user) {
      return res.status(401).json({ code: 401, message: 'The request requires valid record authorization token.' });
    }
    return res.status(200).json(issueAuthResponse(user));
  });

  app.post('/api/collections/users/request-password-reset', (_req, res) => {
    return res.status(204).end();
  });

  app.post('/api/collections/users/request-verification', (_req, res) => {
    return res.status(204).end();
  });

  // --- PocketBase-compatible Collection CRUD ---
  app.get('/api/collections/:collection/records', (req, res) => {
    const { collection } = req.params;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(404).json({ code: 404, message: 'The requested resource wasn\'t found.' });
    }
    const authUser = extractAuthUser(req);
    if (!authUser) {
      return res.status(403).json({ code: 403, message: 'Only authenticated users can access this collection.' });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = Math.min(500, Math.max(1, parseInt(req.query.perPage, 10) || 30));
    const filter = req.query.filter ? String(req.query.filter) : '';
    const sort = req.query.sort ? String(req.query.sort) : '';

    let records = Array.from(db[collection].values()).map((r) =>
      collection === 'users' ? sanitizeUser(r) : { ...r }
    );
    records = records.filter((r) => matchesPbFilter(r, filter));
    records = sortRecords(records, sort);

    const totalItems = records.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
    const start = (page - 1) * perPage;
    const items = records.slice(start, start + perPage);

    return res.status(200).json({ page, perPage, totalItems, totalPages, items });
  });

  app.get('/api/collections/:collection/records/:id', (req, res) => {
    const { collection, id } = req.params;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(404).json({ code: 404, message: 'Not found.' });
    }
    const authUser = extractAuthUser(req);
    if (!authUser) {
      return res.status(403).json({ code: 403, message: 'Authentication required.' });
    }
    const record = db[collection].get(id);
    if (!record) {
      return res.status(404).json({ code: 404, message: 'The requested resource wasn\'t found.' });
    }
    return res.status(200).json(collection === 'users' ? sanitizeUser(record) : { ...record });
  });

  app.post('/api/collections/:collection/records', (req, res) => {
    const { collection } = req.params;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(404).json({ code: 404, message: 'Not found.' });
    }

    if (collection === 'users') {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const passwordConfirm = String(req.body?.passwordConfirm || '');
      const name = String(req.body?.name || '').trim();

      if (!email || !email.includes('@')) {
        return res.status(400).json({ code: 400, message: 'Invalid email.', data: { email: { message: 'Alamat email tidak valid.' } } });
      }
      if (password.length < 6) {
        return res.status(400).json({ code: 400, message: 'Password too short.', data: { password: { message: 'Kata sandi minimal 6 karakter.' } } });
      }
      if (passwordConfirm && password !== passwordConfirm) {
        return res.status(400).json({ code: 400, message: 'Passwords do not match.' });
      }
      for (const existing of db.users.values()) {
        if (existing.email.toLowerCase() === email) {
          return res.status(400).json({ code: 400, message: 'Failed to create record.', data: { email: { message: 'The email is invalid or already in use.' } } });
        }
      }

      const { salt, hash } = hashPassword(password);
      const now = pbNow();
      // First registered user claims admin role in local preview; subsequent users default to viewer
      const assignedRole = db.users.size === 0 ? 'admin' : 'viewer';
      const user = {
        id: genId(),
        email,
        name: name || email.split('@')[0],
        role: assignedRole,
        verified: true,
        passwordSalt: salt,
        passwordHash: hash,
        created: now,
        updated: now,
      };
      db.users.set(user.id, user);
      return res.status(200).json(sanitizeUser(user));
    }

    const authUser = extractAuthUser(req);
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'operator')) {
      return res.status(403).json({ code: 403, message: 'Only admin or operator can create records.' });
    }

    const now = pbNow();
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const record = {
      id: genId(),
      collectionId: collection,
      collectionName: collection,
      ...body,
      created_by: authUser.id,
      created_at: now,
      updated_at: now,
      created: now,
      updated: now,
    };
    delete record.__proto__;
    db[collection].set(record.id, record);
    return res.status(200).json({ ...record });
  });

  app.patch('/api/collections/:collection/records/:id', (req, res) => {
    const { collection, id } = req.params;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(404).json({ code: 404, message: 'Not found.' });
    }
    const authUser = extractAuthUser(req);
    if (!authUser) {
      return res.status(403).json({ code: 403, message: 'Authentication required.' });
    }
    const existing = db[collection].get(id);
    if (!existing) {
      return res.status(404).json({ code: 404, message: 'The requested resource wasn\'t found.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (collection === 'users') {
      const isAdmin = authUser.role === 'admin';
      const isSelf = authUser.id === id;
      if (!isAdmin && (!isSelf || body.role !== undefined)) {
        return res.status(403).json({ code: 403, message: 'Insufficient permissions to update user.' });
      }
      if (body.name !== undefined) existing.name = String(body.name).trim();
      if (isAdmin && body.role !== undefined) {
        const nextRole = String(body.role).trim().toLowerCase();
        if (!VALID_ROLES.has(nextRole)) {
          return res.status(400).json({ code: 400, message: 'Invalid role value.' });
        }
        existing.role = nextRole;
      }
      existing.updated = pbNow();
      return res.status(200).json(sanitizeUser(existing));
    }

    if (authUser.role !== 'admin' && authUser.role !== 'operator') {
      return res.status(403).json({ code: 403, message: 'Only admin or operator can update records.' });
    }

    const now = pbNow();
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      collectionId: collection,
      collectionName: collection,
      created_at: existing.created_at,
      created: existing.created,
      updated_at: now,
      updated: now,
    };
    delete updated.__proto__;
    db[collection].set(id, updated);
    return res.status(200).json({ ...updated });
  });

  app.delete('/api/collections/:collection/records/:id', (req, res) => {
    const { collection, id } = req.params;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(404).json({ code: 404, message: 'Not found.' });
    }
    const authUser = extractAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return res.status(403).json({ code: 403, message: 'Only admin can delete records.' });
    }
    if (!db[collection].has(id)) {
      return res.status(404).json({ code: 404, message: 'The requested resource wasn\'t found.' });
    }
    db[collection].delete(id);
    return res.status(204).end();
  });

  // --- Static Asset Protection & Serving ---
  app.use((req, res, next) => {
    let decodedPath = req.path;
    try {
      decodedPath = decodeURIComponent(req.path);
    } catch {
      return res.status(400).send('Bad Request');
    }

    if (decodedPath.includes('\0') || BLOCKED_PATH_RE.test(decodedPath)) {
      return res.status(404).send('Not Found');
    }
    return next();
  });

  app.use(
    express.static(ROOT_DIR, {
      dotfiles: 'ignore',
      index: 'index.html',
      etag: true,
    })
  );

  app.get('/', (_req, res) => {
    res.sendFile(path.join(ROOT_DIR, 'index.html'));
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`PerdinKu server running at http://${HOST}:${PORT}`);
  });
}

module.exports = { createApp, BLOCKED_PATH_RE };
