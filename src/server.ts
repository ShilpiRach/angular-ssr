import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import { VERSION } from '@angular/core';
import express from 'express';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import {
  DEFAULT_ALLOWED_HOSTS,
  DEFAULT_TRUSTED_PROXY_HEADERS,
  firstHeaderValue,
  isSameOriginRequest,
  listFromEnv,
  validateName,
} from './proxy-config';

const APP_NAME = 'angular-ssr';
const browserDistFolder = join(import.meta.dirname, '../browser');

const allowedHosts = listFromEnv(process.env['NG_ALLOWED_HOSTS']) ?? [...DEFAULT_ALLOWED_HOSTS];
const trustProxyHeaders =
  listFromEnv(process.env['NG_TRUST_PROXY_HEADERS']) ?? [...DEFAULT_TRUSTED_PROXY_HEADERS];
const useForwardedHost =
  process.env['BUILDER_USE_FORWARDED_HOST'] !== 'false' && trustProxyHeaders.includes('x-forwarded-host');

const app = express();
const angularApp = new AngularNodeAppEngine({ allowedHosts, trustProxyHeaders });

app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('x-builder-apps-proxy', 'active');
  next();
});

// Builder sends an internal Host and the public host in X-Forwarded-Host. Use the public host as
// Host so Angular's allowedHosts check (and the form Origin check) compare against public names.
// Angular still validates the resulting Host and X-Forwarded-Host against allowedHosts.
app.use((req, _res, next) => {
  if (useForwardedHost) {
    const forwardedHost = firstHeaderValue(req.headers['x-forwarded-host']);
    if (forwardedHost) {
      req.headers.host = forwardedHost;
    }
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: APP_NAME });
});

app.get('/api/version', (_req, res) => {
  res.json({
    app: APP_NAME,
    framework: 'Angular',
    frameworkVersion: VERSION.full,
    server: '@angular/ssr Express server',
    runtime: 'Node.js',
    runtimeVersion: process.versions.node,
  });
});

app.get('/legacy', (_req, res) => {
  res.redirect(301, '/');
});

app.get('/api/stream', async (req, res) => {
  res.status(200);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  let closed = false;
  req.on('close', () => {
    closed = true;
  });

  for (let index = 1; index <= 5 && !closed; index++) {
    res.write(`chunk ${index} of 5 at ${new Date().toISOString()}\n`);
    if (index < 5) {
      await delay(500);
    }
  }
  res.end();
});

app.post('/form', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
  const origin = firstHeaderValue(req.headers.origin);
  const host = firstHeaderValue(req.headers.host);
  if (!isSameOriginRequest(origin, host)) {
    res
      .status(403)
      .type('text/plain')
      .send(`Cross-origin form submission rejected: Origin "${origin ?? '(missing)'}" does not match host "${host}".`);
    return;
  }

  const name = validateName(req.body?.name);
  if (!name) {
    res.status(400).type('text/plain').send('Name must be between 1 and 40 characters.');
    return;
  }

  res.redirect(303, `/form?submitted=${encodeURIComponent(name)}`);
});

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = Number(process.env['PORT'] || 4000);
  const host = process.env['HOST'] || '0.0.0.0';
  app.listen(port, host, (error) => {
    if (error) {
      throw error;
    }
    console.log(`Angular SSR Express server listening on http://${host}:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build).
 */
export const reqHandler = createNodeRequestHandler(app);
