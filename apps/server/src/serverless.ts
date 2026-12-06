import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp, type AppDependencies } from './app.js';
import { loadConfig, type AppConfig } from './config/env.js';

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
 * Configuration for the serverless deployment. The client is served by the
 * platform's CDN, and the loopback Host check is off because requests arrive
 * with the public domain as Host. The Sec-Fetch-Site and client-header checks
 * still apply to every state-changing request.
 */
export function loadServerlessConfig(env: NodeJS.ProcessEnv, version = readVersion()): AppConfig {
  return { ...loadConfig(env, { version, clientDistDir: null }), enforceLoopbackHost: false };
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
      // Startup failures (such as invalid configuration) would otherwise fail silently; ConfigError
      // messages name the offending variables but never their values.
      console.error('[Serverless startup error]:', error);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: {
            code: 'INTERNAL_ERROR',
            message: error instanceof Error ? error.message : 'Internal Server Error',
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
