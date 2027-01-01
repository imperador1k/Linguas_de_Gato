import { tmpdir } from 'node:os';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import Fastify, { type FastifyInstance } from 'fastify';
import { isLoopbackHost, type AppConfig } from './config/env.js';
import { createAiProviders, type AiProviderDependencies } from './modules/ai/providers.js';
import type { LoginThrottleOptions } from './modules/auth/login-throttle.js';
import { SessionAuth } from './modules/auth/session-auth.js';
import { sweepStaleUploads } from './modules/transcription/temp-uploads.js';
import { registerErrorHandling } from './plugins/error-handler.js';
import { registerRequestGuards } from './plugins/request-guards.js';
import { exerciseRoutes } from './routes/exercises.js';
import { grammarRoutes } from './routes/grammar.js';
import { writingRoutes } from './routes/writing.js';
import { speakingRoutes } from './routes/speaking.js';
import { vocabularyRoutes } from './routes/vocabulary.js';
import { authRoutes } from './routes/auth.js';
import { capabilitiesRoutes, healthRoutes } from './routes/system.js';
import { transcriptionRoutes } from './routes/transcriptions.js';

const JSON_BODY_LIMIT_BYTES = 1024 * 1024;

const YOUTUBE_FRAME_ORIGINS = ['https://www.youtube-nocookie.com', 'https://www.youtube.com'];
// The official IFrame Player API: https://www.youtube.com/iframe_api loads its
// widget script from the same origin. Needed to sync transcripts with playback.
const YOUTUBE_SCRIPT_ORIGINS = ['https://www.youtube.com'];

export interface AppDependencies extends AiProviderDependencies {
  /** Where per-request upload directories are created. Defaults to the OS temp dir. */
  readonly tempRoot?: string;
  /** Clock for session expiry and login throttling. Defaults to Date.now (tests inject one). */
  readonly now?: () => number;
  /** Overrides the login throttle limits (tests). */
  readonly loginThrottle?: LoginThrottleOptions;
}

export async function buildApp(config: AppConfig, dependencies: AppDependencies = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      config.env === 'test'
        ? false
        : {
            level: config.logLevel,
            redact: ['req.headers.authorization', 'req.headers.cookie'],
          },
    bodyLimit: JSON_BODY_LIMIT_BYTES,
    trustProxy: false,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", ...YOUTUBE_SCRIPT_ORIGINS],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https://i.ytimg.com'],
        fontSrc: ["'self'", 'data:'],
        mediaSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'"],
        frameSrc: YOUTUBE_FRAME_ORIGINS,
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    // The YouTube embed rejects requests without a Referer (player error 153).
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false,
  });

  registerErrorHandling(app, { spaFallback: config.clientDistDir !== null });
  // CSRF and DNS-rebinding protection for state-changing API calls (see the plugin for details).
  registerRequestGuards(app, { enforceLoopbackHost: config.enforceLoopbackHost ?? isLoopbackHost(config.host) });

  // Multipart parsing is only used by the transcription route; limits are enforced per request there too.
  await app.register(multipart, {
    limits: { fileSize: config.transcription.maxUploadBytes, files: 1, fields: 2, parts: 4, fieldSize: 64, headerPairs: 50 },
    throwFileSizeLimit: true,
  });

  const tempRoot = dependencies.tempRoot ?? tmpdir();
  // Uploads orphaned by a crash or forced kill; normal requests clean up after themselves.
  const swept = await sweepStaleUploads(tempRoot);
  if (swept > 0) app.log.info({ swept }, 'removed stale upload directories');

  const ai = createAiProviders(config, dependencies);
  const sessions = new SessionAuth({ auth: config.auth, secureCookies: config.secureCookies ?? false, now: dependencies.now ?? Date.now });
  if (!sessions.configured) {
    app.log.warn('OWNER_PASSWORD_HASH and SESSION_SECRET are not set: sign-in is disabled and every private API route answers 503. Run "npm run auth:setup".');
  }

  // Public: a health probe and the sign-in routes themselves.
  await app.register(healthRoutes, { prefix: '/api', version: config.version });
  await app.register(authRoutes, {
    prefix: '/api',
    sessions,
    trustPlatformClientIp: config.trustPlatformClientIp ?? false,
    ...(dependencies.loginThrottle ? { throttle: dependencies.loginThrottle } : {}),
  });

  // Private: every other API route. The session check is a hook of this encapsulated scope, so it is
  // attached to the routes themselves and can't be skipped by spelling a URL differently. It runs
  // onRequest, before any body (or upload) is read. New private routes belong inside this function.
  await app.register(async (privateApi) => {
    privateApi.addHook('onRequest', sessions.requireSession);
    privateApi.addHook('onSend', async (_request, reply) => {
      reply.header('cache-control', 'no-store');
    });
    await privateApi.register(capabilitiesRoutes, { ai, maxUploadBytes: config.transcription.maxUploadBytes });
    await privateApi.register(transcriptionRoutes, {
      ai,
      maxUploadBytes: config.transcription.maxUploadBytes,
      timeoutMs: config.transcription.timeoutMs,
      tempRoot,
    });
    await privateApi.register(speakingRoutes, { ai, timeoutMs: config.assessment.timeoutMs });
    // Same chat model and timeout as feedback: both are one structured chat call.
    await privateApi.register(exerciseRoutes, { ai, timeoutMs: config.assessment.timeoutMs });
    await privateApi.register(writingRoutes, { ai, timeoutMs: config.assessment.timeoutMs });
    await privateApi.register(grammarRoutes, { ai, timeoutMs: config.assessment.timeoutMs });
    await privateApi.register(vocabularyRoutes, { ai, timeoutMs: config.assessment.timeoutMs });
  }, { prefix: '/api' });

  if (config.clientDistDir) {
    const { default: fastifyStatic } = await import('@fastify/static');
    await app.register(fastifyStatic, {
      root: config.clientDistDir,
      wildcard: false,
      index: ['index.html'],
      cacheControl: false,
      // Hashed bundles never change, so they can be cached for good; index.html and version.json
      // must be revalidated every time, or a running tab would never notice a new build.
      setHeaders: (reply, filePath) => {
        reply.header('cache-control', /[\\/]assets[\\/]/.test(filePath) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  }

  return app;
}
