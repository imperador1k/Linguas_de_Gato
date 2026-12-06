import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp, type AppDependencies } from './app.js';
import { ConfigError, loadConfig, type AppConfig } from './config/env.js';

function readVersion(): string {
  // The function's working directory differs between the platform and local runs.
  for (const candidate of ['apps/server/package.json', 'package.json']) {
    try {
      return (JSON.parse(readFileSync(resolve(process.cwd(), candidate), 'utf8')) as { version: string }).version;
    } catch {
      // Try the next candidate.
    }
  }
  return '0.1.0';
}

/**
 * Configuration for the serverless deployment:
 * - the client is served by the platform's CDN;
 * - the loopback Host check is off because requests arrive with the public
 *   domain as Host (Origin, Sec-Fetch-Site and client-header checks still apply
 *   to every state-changing request, and private routes need a session);
 * - the session cookie is Secure (`__Host-`), since the deployment is HTTPS;
 * - login throttling reads the client address from Vercel's headers, which the
 *   platform overwrites.
 */
/**
 * Vercel Functions reject request bodies over 4.5 MB before our code runs,
 * with a platform error the app cannot explain. Capping the upload limit at
 * 4 MB (leaving room for multipart framing) means /api/capabilities reports
 * the real limit, so the client refuses a larger recording with a clear message.
 */
export const SERVERLESS_MAX_UPLOAD_BYTES = 4 * 1024 ** 2;

export function loadServerlessConfig(env: NodeJS.ProcessEnv, version = readVersion()): AppConfig {
  const config = loadConfig(env, { version, clientDistDir: null });
  return {
    ...config,
    transcription: { ...config.transcription, maxUploadBytes: Math.min(config.transcription.maxUploadBytes, SERVERLESS_MAX_UPLOAD_BYTES) },
    enforceLoopbackHost: false,
    secureCookies: true,
    trustPlatformClientIp: true,
  };
}

export interface ServerlessHandler {
  (req: IncomingMessage, res: ServerResponse): Promise<void>;
  /** Closes the Fastify instance if one was built (used by tests). */
  close(): Promise<void>;
}

/**
 * Bridges the platform's Node.js (req, res) invocation to Fastify. The app is
 * built once per function instance and reused across invocations.
 */
export function createServerlessHandler(env: NodeJS.ProcessEnv = process.env, dependencies: AppDependencies = {}): ServerlessHandler {
  let appPromise: Promise<FastifyInstance> | null = null;

  const getApp = (): Promise<FastifyInstance> => {
    appPromise ??= (async () => {
      const instance = await buildApp(loadServerlessConfig(env), dependencies);
      await instance.ready();
      return instance;
    })();
    return appPromise;
  };

  const handler = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      const app = await getApp();
      app.server.emit('request', req, res);
    } catch (error) {
      // Startup failures would otherwise fail silently. Only ConfigError messages reach the client:
      // they name the offending variables but never their values. Anything else (a file path, a
      // stack) stays in the platform log.
      console.error('[Serverless startup error]:', error);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: {
            code: 'INTERNAL_ERROR',
            message: error instanceof ConfigError ? error.message : 'The server could not start.',
          },
        }),
      );
    }
  };

  return Object.assign(handler, {
    close: async () => {
      const app = await appPromise?.catch(() => null);
      await app?.close();
    },
  });
}
