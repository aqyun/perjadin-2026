'use strict';

const express = require('express');
const path = require('path');

const ROOT_DIR = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Block internal, server, test, and hidden paths from being served statically
const BLOCKED_PATH_RE = /^\/(?:\.|(?:server(?:\.test)?\.js|package(?:-lock)?\.json|metadata\.json|node_modules|pb_migrations|scripts|tests|_legacy|docs)(?:\/|$))/i;

function createApp() {
  const app = express();

  app.disable('x-powered-by');

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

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
