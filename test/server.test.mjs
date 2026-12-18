// Integration tests for the built Angular SSR Express server (run `npm run build` first).
// Requests imitate App Service Builder: an internal Host header plus the public X-Forwarded-Host.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const serverEntry = fileURLToPath(new URL('../dist/angular-ssr/server/server.mjs', import.meta.url));
const INTERNAL_HOST = 'adc-internal.builder.invalid:8080';
const PUBLIC_HOST = 'sample.builderapps.dev';

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function startServer(env = {}) {
  assert.ok(existsSync(serverEntry), `Missing ${serverEntry}; run npm run build first.`);
  const port = await freePort();
  const child = spawn(process.execPath, [serverEntry], {
    env: { ...process.env, NG_ALLOWED_HOSTS: '', NG_TRUST_PROXY_HEADERS: '', ...env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Server did not start:\n${output}`)), 15000);
    child.stdout.on('data', () => {
      if (output.includes('listening on')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once('exit', (code) => reject(new Error(`Server exited with ${code}:\n${output}`)));
  });
  return { port, stop: () => child.kill() };
}

function request(port, path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
      const chunks = [];
      const times = [];
      res.on('data', (chunk) => {
        chunks.push(chunk);
        times.push(performance.now());
      });
      res.on('end', () =>
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString(), times, end: performance.now() }),
      );
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

const proxied = (extra = {}) => ({
  host: INTERNAL_HOST,
  'x-forwarded-host': PUBLIC_HOST,
  'x-forwarded-proto': 'https',
  ...extra,
});

describe('behind the Builder proxy (default configuration)', () => {
  let server;
  before(async () => (server = await startServer()));
  after(() => server?.stop());

  test('health and version endpoints', async () => {
    const health = await request(server.port, '/api/health', { headers: proxied() });
    assert.equal(health.status, 200);
    assert.equal(JSON.parse(health.body).status, 'ok');
    const version = JSON.parse((await request(server.port, '/api/version', { headers: proxied() })).body);
    assert.equal(version.app, 'angular-ssr');
    assert.equal(version.framework, 'Angular');
    assert.match(version.frameworkVersion, /^\d+\.\d+\.\d+/);
  });

  test('SSR sees the public https URL and adds the proxy header', async () => {
    const response = await request(server.port, '/dynamic', { headers: proxied() });
    assert.equal(response.status, 200);
    assert.equal(response.headers['x-builder-apps-proxy'], 'active');
    assert.match(response.body, /Dynamic server-rendered page/);
    assert.match(response.body, new RegExp(`https://${PUBLIC_HOST}/dynamic`));
  });

  test('a public host outside the allowlist is rejected', async () => {
    const response = await request(server.port, '/dynamic', { headers: proxied({ 'x-forwarded-host': 'evil.example' }) });
    assert.equal(response.status, 400);
    assert.match(response.body, /"evil\.example" is not allowed/);
  });

  test('render modes and status codes', async () => {
    assert.equal((await request(server.port, '/products/widget-1', { headers: proxied() })).status, 200);
    const unknown = await request(server.port, '/products/unknown', { headers: proxied() });
    assert.equal(unknown.status, 404);
    assert.match(unknown.body, /Product not found/);
    const missing = await request(server.port, '/missing-page', { headers: proxied() });
    assert.equal(missing.status, 404);
    assert.match(missing.body, /Angular page not found/);
    const clientOnly = await request(server.port, '/client-only', { headers: proxied() });
    assert.equal(clientOnly.status, 200);
    assert.doesNotMatch(clientOnly.body, /Client-rendered page/);
    const prerendered = await request(server.port, '/prerendered', { headers: proxied() });
    assert.equal(prerendered.status, 200);
    assert.match(prerendered.body, /Prerendered at/);
  });

  test('legacy redirect', async () => {
    const response = await request(server.port, '/legacy', { headers: proxied() });
    assert.equal(response.status, 301);
    assert.equal(response.headers.location, '/');
  });

  test('form POST requires a same-origin Origin header', async () => {
    const body = 'name=Ada';
    const form = { 'content-type': 'application/x-www-form-urlencoded' };
    const accepted = await request(server.port, '/form', {
      method: 'POST',
      body,
      headers: proxied({ ...form, origin: `https://${PUBLIC_HOST}` }),
    });
    assert.equal(accepted.status, 303);
    assert.equal(accepted.headers.location, '/form?submitted=Ada');
    for (const origin of ['https://evil.example', undefined]) {
      const rejected = await request(server.port, '/form', {
        method: 'POST',
        body,
        headers: proxied(origin ? { ...form, origin } : form),
      });
      assert.equal(rejected.status, 403);
    }
  });

  test('stream API delivers chunks incrementally', async () => {
    const response = await request(server.port, '/api/stream', { headers: proxied() });
    assert.equal(response.status, 200);
    assert.equal(response.body.trim().split('\n').length, 5);
    assert.ok(response.end - response.times[0] >= 1000, 'first chunk should arrive at least 1 s before completion');
  });
});

describe('without the forwarded-host rewrite', () => {
  let server;
  before(async () => (server = await startServer({ BUILDER_USE_FORWARDED_HOST: 'false' })));
  after(() => server?.stop());

  test('Angular rejects the internal Host header', async () => {
    const response = await request(server.port, '/dynamic', { headers: proxied() });
    assert.equal(response.status, 400);
    assert.match(response.body, /Header "host" with value "adc-internal\.builder\.invalid:8080" is not allowed/);
  });
});
