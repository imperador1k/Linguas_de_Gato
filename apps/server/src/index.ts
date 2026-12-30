import { buildApp } from './app.js';
import { loadServerlessConfig } from './serverless.js';

/**
 * Vercel entrypoint (reached through apps/server/index.js). Vercel's Fastify
 * runtime captures the `listen()` call instead of binding a port, then sends
 * every invocation to that HTTP server. Its listen() promise resolves only
 * after the platform binds the server, so it must not be awaited here.
 * The local server starts from main.ts instead.
 */
const app = await buildApp(loadServerlessConfig(process.env));
await app.ready();
void app.listen({ host: '127.0.0.1', port: 3000 }).catch((error: unknown) => {
  app.log.error({ err: error }, 'failed to start');
});
