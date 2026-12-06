import { request as httpRequest, createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLIENT_HEADER, CLIENT_HEADER_VALUE, apiErrorResponseSchema } from '@ldg/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createServerlessHandler, loadServerlessConfig, type ServerlessHandler } from '../src/serverless.js';

/**
 * Drives the serverless bootstrap the way the platform does: a Node.js HTTP
 * server hands each (req, res) pair to the exported handler. Requests carry
 * the public domain as Host, as they do behind Vercel's rewrites.
 */

const PUBLIC_HOST = 'linguas-de-gato.example.vercel.app';
const SENTENCE = 'Some owners admit they are only breaking even.';
const validLookup = { expression: 'breaking even', sentence: SENTENCE, paragraph: SENTENCE, explanationLanguage: 'en' };

/** No real key and a non-routable base URL: nothing here can reach Groq. */
const TEST_ENV = { NODE_ENV: 'test', GROQ_API_KEY: 'gsk_serverless_test', GROQ_API_BASE_URL: 'https://api.groq.test/openai/v1' };

/** What the browser sends for the app's own fetch() calls on the deployed site. */
const browserApp = { host: PUBLIC_HOST, 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', [CLIENT_HEADER]: CLIENT_HEADER_VALUE };

interface SimpleResponse {
  readonly status: number;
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
  await rm(tempRoot, { recursive: true, force: true });
});

async function listen(fn: (req: IncomingMessage, res: ServerResponse) => unknown): Promise<number> {
  server = createServer((req, res) => void fn(req, res));
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
  return (server.address() as AddressInfo).port;
}

async function startServerless(): Promise<number> {
  handler = createServerlessHandler(TEST_ENV, { fetch: fetchMock, tempRoot });
  return listen(handler);
}

/** node:http rather than fetch(), so the Host and Sec-Fetch-* headers are exactly what the test sets. */
function send(port: number, method: string, path: string, headers: Record<string, string>, body?: string): Promise<SimpleResponse> {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: text ? (JSON.parse(text) as unknown) : null }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

const errorCode = (response: SimpleResponse) => apiErrorResponseSchema.parse(response.body).error.code;

describe('serverless configuration', () => {
  it('turns off only the loopback Host check, even though HOST defaults to loopback', () => {
    const config = loadServerlessConfig({}, '0.0.0-test');
    expect(config.host).toBe('127.0.0.1');
    expect(config.enforceLoopbackHost).toBe(false);
    expect(config.clientDistDir).toBeNull();
  });

  it('leaves the local server configuration to the loopback default', () => {
    expect(loadConfig({}, { version: '0.0.0-test', clientDistDir: null }).enforceLoopbackHost).toBeUndefined();
  });
});

describe('serverless handler request guards', () => {
  it('accepts a same-origin POST from the app on the public domain and runs route validation', async () => {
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

  it.each(['cross-site', 'same-site'])('rejects a %s request even with the client header', async (fetchSite) => {
    const port = await startServerless();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { ...browserApp, 'sec-fetch-site': fetchSite, origin: 'https://evil.example' }, JSON.stringify(validLookup));
    expect(response.status).toBe(403);
    expect(errorCode(response)).toBe('FORBIDDEN');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a cross-site form upload before reading it', async () => {
    const port = await startServerless();
    const payload = '--b\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\nRIFF\r\n--b--\r\n';
    const response = await send(
      port,
      'POST',
      '/api/transcriptions',
      { host: PUBLIC_HOST, 'content-type': 'multipart/form-data; boundary=b', 'sec-fetch-site': 'cross-site' },
      payload,
    );
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await readdir(tempRoot)).toEqual([]);
  });

  it.each([
    ['a same-origin request', { 'sec-fetch-site': 'same-origin' }],
    ['a request without Sec-Fetch-Site', {}],
  ])('rejects %s without the client header', async (_label, fetchSite) => {
    const port = await startServerless();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { host: PUBLIC_HOST, 'content-type': 'application/json', ...fetchSite }, JSON.stringify(validLookup));
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('still serves read-only requests', async () => {
    const port = await startServerless();
    expect((await send(port, 'GET', '/api/health', { host: PUBLIC_HOST })).status).toBe(200);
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
    const response = await send(port, 'POST', '/api/vocabulary/lookups', browserApp, '{}');
    expect(response.status).toBe(403);
    expect(errorCode(response)).toBe('FORBIDDEN');
  });

  it('accepts it on a loopback Host', async () => {
    const port = await startLocal();
    const response = await send(port, 'POST', '/api/vocabulary/lookups', { ...browserApp, host: `127.0.0.1:${port}` }, '{}');
    expect(response.status).toBe(400);
    expect(errorCode(response)).toBe('VALIDATION_ERROR');
  });
});

describe('Vercel entrypoint (src/index.ts)', () => {
  it('exports the serverless handler, which lets the app through on a public Host', async () => {
    const entry = (await import('../src/index.js')).default;
    handler = entry;
    const port = await listen(entry);
    // Body {} never reaches Groq: without a key the route answers 503, with one it fails validation.
    const response = await send(port, 'POST', '/api/vocabulary/lookups', browserApp, '{}');
    expect(response.status).not.toBe(403);
    expect(['PROVIDER_UNAVAILABLE', 'VALIDATION_ERROR']).toContain(errorCode(response));
  });
});
