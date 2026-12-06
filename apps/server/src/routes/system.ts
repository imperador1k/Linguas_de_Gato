import { LANGUAGE_CODES, type CapabilitiesResponse, type HealthResponse } from '@ldg/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { AiProviders } from '../modules/ai/providers.js';

export interface HealthRoutesOptions {
  readonly version: string;
}

/** Public: tells a deployment check the server is up. Holds no configuration or secrets. */
export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, options) => {
  app.get('/health', async (): Promise<HealthResponse> => ({
    status: 'ok',
    version: options.version,
    uptimeSeconds: Math.round(process.uptime()),
  }));
};

export interface CapabilitiesRoutesOptions {
  readonly ai: AiProviders;
  readonly maxUploadBytes: number;
}

/** Private: reveals which AI features are configured, so it sits behind the session check. */
export const capabilitiesRoutes: FastifyPluginAsync<CapabilitiesRoutesOptions> = async (app, options) => {
  app.get('/capabilities', async (): Promise<CapabilitiesResponse> => {
    const { ai } = options;
    const configured = ai.configuredProvider !== null;

    return {
      targetLanguages: [...LANGUAGE_CODES],
      transcription: {
        available: ai.transcription !== null,
        configured,
        provider: ai.transcription?.id ?? ai.configuredProvider,
        maxUploadBytes: options.maxUploadBytes,
      },
      // AI feedback: speaking (M3), writing and grammar answer review (M4) share the chat provider.
      feedback: {
        available: ai.assessment !== null && ai.writing !== null && ai.grammar !== null && ai.vocabulary !== null,
        configured,
        provider: ai.assessment?.id ?? ai.configuredProvider,
      },
      exerciseGeneration: {
        available: ai.generation !== null,
        configured,
        provider: ai.generation?.id ?? ai.configuredProvider,
      },
    };
  });
};
