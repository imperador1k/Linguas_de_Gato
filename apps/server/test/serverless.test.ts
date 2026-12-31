import { createRequire } from 'node:module';
import { request as httpRequest, createServer, Server as HttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLIENT_HEADER, CLIENT_HEADER_VALUE, apiErrorResponseSchema, sessionResponseSchema } from '@ldg/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { SERVERLESS_MAX_UPLOAD_BYTES, createServerlessHandler, loadServerlessConfig, type ServerlessHandler } from '../src/serverless.js';
import { TEST_PASSWORD, TEST_PASSWORD_HASH, TEST_SESSION_SECRET, sessionCookie } from './helpers/auth.js';

/**
 * Drives the serverless bootstrap the way the platform does: a Node.js HTTP
 * server hands each (req, res) pair to the exported handler. Requests carry
 * the public domain as Host, as they do behind Vercel's rewrites.
 */

const PUBLIC_HOST = 'linguas-de-gato.example.vercel.app';
const PUBLIC_ORIGIN = `https://${PUBLIC_HOST}`;
const SENTENCE = 'Some owners admit they are only breaking even.';
const validLookup = { expression: 'breaking even', sentence: SENTENCE, paragraph: SENTENCE, explanationLanguage: 'en' };

/** No real key and a non-routable base URL: nothing here can reach Groq. The owner credential is the test one. */
const TEST_ENV = {
  NODE_ENV: 'test',
  GROQ_API_KEY: 'gsk_serverless_test',
  GROQ_API_BASE_URL: 'https://api.groq.test/openai/v1',
  OWNER_PASSWORD_HASH: TEST_PASSWORD_HASH,
  SESSION_SECRET: TEST_SESSION_SECRET,
};

/** Behind Vercel the session cookie is the Secure `__Host-` one. */
const SERVERLESS_SESSION = { cookie: sessionCookie({ secure: true }) };

/** What the browser sends for the app's own fetch() calls on the deployed site (signed in). */
const browserApp = {
  host: PUBLIC_HOST,
  origin: PUBLIC_ORIGIN,
  'content-type': 'application/json',
  'sec-fetch-site': 'same-origin',
  [CLIENT_HEADER]: CLIENT_HEADER_VALUE,
  ...SERVERLESS_SESSION,
};

interface SimpleResponse {
  readonly status: number;
  readonly headers: IncomingMessage['headers'];
  readonly body: unknown;
}

let server: Server | undefined;
let handler: ServerlessHandler | undefined;
let localApp: FastifyInstance | undefined;
let tempRoot: string;
const fetchMock = vi.fn<typeof fetch>();

beforeEach(async () => {
  tempRoot = await mkdtemp(join(tmpdir(), 'ldg-serverless-'));
  fetchMock.mockReset();
});

afterEach(async () => {
  await new Promise<void>((done) => (server ? server.close(() => done()) : done()));
  server = undefined;
  await handler?.close();
  handler = undefined;
  await localApp?.close();
  localApp = undefined;
  vi.unstubAllEnvs();
  await rm(tempRoot, { recursive: true, force: true });
});

async function listen(fn: (req: IncomingMessage, res: ServerResponse) => unknown): Promise<number> {
  server = createServer((req, res) => void fn(req, res));
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
  return (server.address() as AddressInfo).port;
}

async function startServerless(env: NodeJS.ProcessEnv = TEST_ENV): Promise<number> {
  handler = createServerlessHandler(env, { fetch: fetchMock, tempRoot });
  return listen(handler);
}

/** node:http rather than fetch(), so the Host, Origin and Sec-Fetch-* headers are exactly what the test sets. */
function send(port: number, method: string, path: string, headers: Record<string, string>, body?: string): Promise<SimpleResponse> {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: text ? (JSON.parse(text) as unknown) : null }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

const errorCode = (response: SimpleResponse) => apiErrorResponseSchema.parse(response.body).error.code;

function withoutSession(headers: Record<string, string>): Record<string, string> {
  const { cookie: _cookie, ...rest } = headers;
  return rest;
}

describe('serverless configuration', () => {
  it('turns off only the loopback Host check, and uses Secure cookies and the platform client address', () => {
    const config = loadServerlessConfig(TEST_ENV, '0.0.0-test');
    expect(config.host).toBe('127.0.0.1');
    expect(config.enforceLoopbackHost).toBe(false);
    expect(config.secureCookies).toBe(true);
    expect(config.trustPlatformClientIp).toBe(true);
    expect(config.clientDistDir).toBeNull();
    expect(config.auth).not.toBeNull();
  });

  it('caps uploads below the Vercel request body limit, but keeps a smaller configured limit', () => {
    expect(loadServerlessConfig(TEST_ENV, '0.0.0-test').transcription.maxUploadBytes).toBe(SERVERLESS_MAX_UPLOAD_BYTES);
    expect(loadServerlessConfig({ ...TEST_ENV, TRANSCRIPTION_MAX_UPLOAD_MB: '2' }, '0.0.0-test').transcription.maxUploadBytes).toBe(2 * 1024 ** 2);
    expect(loadConfig({}, { version: '0.0.0-test', clientDistDir: null }).transcription.maxUploadBytes).toBe(25 * 1024 ** 2);
  });

  it('leaves the local server configuration to the safe defaults', () => {
    const config = loadConfig({}, { version: '0.0.0-test', clientDistDir: null });
    expect(config.enforceLoopbackHost).toBeUndefined();
    expect(config.secureCookies).toBeUndefined();
    expect(config.trustPlatformClientIp).toBeUndefined();
  });
});

describe('serverless handler request guards', () => {
  it('accepts a signed-in same-origin POST from the app on the public domain and runs route validation', async () => {
    const port = await startServerless();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', browserApp, '{}');
    expect(response.status).toBe(400);
    expect(errorCode(response)).toBe('VALIDATION_ERROR');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('passes a valid request on to the provider (mocked, so nothing reaches Groq)', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { message: 'stubbed failure' } }), { status: 500 }));
    const port = await startServerless();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', browserApp, JSON.stringify(validLookup));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/^https:\/\/api\.groq\.test\//);
    expect(response.status).not.toBe(403);
    expect(errorCode(response)).not.toBe('FORBIDDEN');
  });

  it('refuses the same request without a session, before reaching the route', async () => {
    const port = await startServerless();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', withoutSession(browserApp), JSON.stringify(validLookup));
    expect(response.status).toBe(401);
    expect(errorCode(response)).toBe('UNAUTHORIZED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses the local (non-Secure) cookie name behind the platform', async () => {
    const port = await startServerless();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { ...browserApp, cookie: sessionCookie() }, '{}');
    expect(response.status).toBe(401);
  });

  it.each(['cross-site', 'same-site'])('rejects a %s request even with the client header and a session', async (fetchSite) => {
    const port = await startServerless();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { ...browserApp, 'sec-fetch-site': fetchSite, origin: 'https://evil.example' }, JSON.stringify(validLookup));
    expect(response.status).toBe(403);
    expect(errorCode(response)).toBe('FORBIDDEN');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a foreign Origin even when Sec-Fetch-Site is missing (older browsers)', async () => {
    const port = await startServerless();
    const { 'sec-fetch-site': _site, ...headers } = browserApp;
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { ...headers, origin: 'https://evil.example' }, JSON.stringify(validLookup));
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a cross-site form upload before reading it', async () => {
    const port = await startServerless();
    const payload = '--b\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\nRIFF\r\n--b--\r\n';
    const response = await send(
      port,
      'POST',
      '/api/transcriptions',
      { host: PUBLIC_HOST, 'content-type': 'multipart/form-data; boundary=b', 'sec-fetch-site': 'cross-site', ...SERVERLESS_SESSION },
      payload,
    );
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await readdir(tempRoot)).toEqual([]);
  });

  it('rejects an upload without a session before reading it', async () => {
    const port = await startServerless();
    const payload = '--b\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\nRIFF\r\n--b--\r\n';
    const response = await send(
      port,
      'POST',
      '/api/transcriptions',
      { host: PUBLIC_HOST, origin: PUBLIC_ORIGIN, 'content-type': 'multipart/form-data; boundary=b', 'sec-fetch-site': 'same-origin', [CLIENT_HEADER]: CLIENT_HEADER_VALUE },
      payload,
    );
    expect(response.status).toBe(401);
    expect(await readdir(tempRoot)).toEqual([]);
  });

  it.each([
    ['a same-origin request', { 'sec-fetch-site': 'same-origin' }],
    ['a request without Sec-Fetch-Site', {}],
  ])('rejects %s without the client header, even with a session', async (_label, fetchSite) => {
    const port = await startServerless();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { host: PUBLIC_HOST, 'content-type': 'application/json', ...SERVERLESS_SESSION, ...fetchSite }, JSON.stringify(validLookup));
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('serves the health probe without a session, but not capabilities', async () => {
    const port = await startServerless();
    expect((await send(port, 'GET', '/api/health', { host: PUBLIC_HOST })).status).toBe(200);
    expect((await send(port, 'GET', '/api/capabilities', { host: PUBLIC_HOST })).status).toBe(401);
    expect((await send(port, 'GET', '/api/capabilities', { host: PUBLIC_HOST, ...SERVERLESS_SESSION })).status).toBe(200);
  });

  it('fails closed when the owner credential is not configured', async () => {
    const { OWNER_PASSWORD_HASH: _hash, SESSION_SECRET: _secret, ...env } = TEST_ENV;
    const port = await startServerless(env);
    const lookup = await send(port, 'POST', '/api/vocabulary/lookups', browserApp, JSON.stringify(validLookup));
    expect(lookup.status).toBe(503);
    expect(errorCode(lookup)).toBe('AUTH_NOT_CONFIGURED');
    const login = await send(port, 'POST', '/api/auth/login', withoutSession(browserApp), JSON.stringify({ password: TEST_PASSWORD }));
    expect(errorCode(login)).toBe('AUTH_NOT_CONFIGURED');
    expect(login.headers['set-cookie']).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a configuration error by variable name, without its value', async () => {
    const port = await startServerless({ ...TEST_ENV, OWNER_PASSWORD_HASH: 'plain-text-password-by-mistake' });
    const response = await send(port, 'GET', '/api/health', { host: PUBLIC_HOST });
    expect(response.status).toBe(500);
    const message = apiErrorResponseSchema.parse(response.body).error.message;
    expect(message).toContain('OWNER_PASSWORD_HASH');
    expect(message).not.toContain('plain-text-password-by-mistake');
  });
});

describe('local server request guards are unchanged', () => {
  async function startLocal(): Promise<number> {
    // Built exactly as main.ts builds it, with the default HOST of 127.0.0.1.
    localApp = await buildApp(loadConfig(TEST_ENV, { version: '0.0.0-test', clientDistDir: null }), { fetch: fetchMock, tempRoot });
    await localApp.ready();
    const app = localApp;
    return listen((req, res) => app.server.emit('request', req, res));
  }

  it('rejects the same request the serverless handler accepts, because its Host is not loopback', async () => {
    const port = await startLocal();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { ...browserApp, cookie: sessionCookie() }, '{}');
    expect(response.status).toBe(403);
    expect(errorCode(response)).toBe('FORBIDDEN');
  });

  it('accepts it on a loopback Host with the local session cookie', async () => {
    const port = await startLocal();
    const host = `127.0.0.1:${port}`;
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { ...browserApp, host, origin: `http://${host}`, cookie: sessionCookie() }, '{}');
    expect(response.status).toBe(400);
    expect(errorCode(response)).toBe('VALIDATION_ERROR');
  });
});

describe('Vercel configuration', () => {
  it('bundles the Fastify entrypoint instead of treating dist/ as prebuilt output, and falls back to index.html for client routes', () => {
    const config = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8')) as {
      services: {
        client: { rewrites?: { source: string; destination: string }[] };
        server: { outputDirectory?: string };
      };
    };
    expect(config.services.server.outputDirectory).toBe('.');
    expect(config.services.client.rewrites).toContainEqual({ source: '/(.*)', destination: '/index.html' });
  });
});

describe('Vercel entrypoint (index.js)', () => {
  it('boots the Fastify server with the serverless configuration and signs the owner in with a Secure __Host- cookie', async () => {
    // Exercise the same listener and bundled module that run on Vercel.
    vi.stubEnv('OWNER_PASSWORD_HASH', TEST_PASSWORD_HASH);
    vi.stubEnv('SESSION_SECRET', TEST_SESSION_SECRET);
    vi.stubEnv('GROQ_API_KEY', '');
    const originalListen = HttpServer.prototype.listen;
    let captured: HttpServer | undefined;
    // Vercel's runtime stubs the first listen() call to capture the HTTP server instead of binding a port.
    HttpServer.prototype.listen = function (this: HttpServer) {
      captured = this;
      HttpServer.prototype.listen = originalListen;
      return this;
    } as unknown as typeof HttpServer.prototype.listen;
    try {
      // Use Node's loader so the test runs the untransformed deployment artefact.
      createRequire(import.meta.url)('../index.js');
    } finally {
      HttpServer.prototype.listen = originalListen;
    }
    expect(captured).toBeDefined();
    // Bind the captured listener locally in place of the platform.
    server = captured!;
    await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
    const port = (server.address() as AddressInfo).port;
    const anonymous = withoutSession(browserApp);
    const health = await send(port, 'GET', '/api/health', anonymous);
    expect(health.status).toBe(200);
    expect(health.body).toMatchObject({ status: 'ok' });
    const session = await send(port, 'GET', '/api/auth/session', anonymous);
    expect(session.body).toMatchObject({ configured: true, authenticated: false });

    const login = await send(port, 'POST', '/api/auth/login', anonymous, JSON.stringify({ password: TEST_PASSWORD }));
    expect(login.status).toBe(200);
    expect(sessionResponseSchema.parse(login.body).authenticated).toBe(true);
    const setCookie = String(login.headers['set-cookie']);
    expect(setCookie).toMatch(/^__Host-ldg_session=/);
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');

    const cookie = setCookie.split(';')[0]!;
    // Body {} never reaches Groq: without a key the route answers 503 before validation.
    const lookup = await send(port, 'POST', '/api/vocabulary/lookups', { ...anonymous, cookie }, '{}');
    expect(lookup.status).not.toBe(401);
    expect(lookup.status).not.toBe(403);
    expect(['PROVIDER_UNAVAILABLE', 'VALIDATION_ERROR']).toContain(errorCode(lookup));
  });
});
