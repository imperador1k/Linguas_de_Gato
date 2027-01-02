import { dictationRequestSchema } from '@ldg/shared';
import { callHintRequestSchema, callReviewRequestSchema, callRequestSchema, followUpRequestSchema, assessmentRequestSchema, transcriptFromSegments, type AssessmentResponse } from '@ldg/shared';
import type { FastifyPluginAsync } from 'fastify';
import { AppError, parseInput } from '../errors.js';
import type { AiProviders } from '../modules/ai/providers.js';
import { createAiJobLimiter } from './ai-job.js';

export interface SpeakingRoutesOptions {
  readonly ai: AiProviders;
  readonly timeoutMs: number;
  readonly maxConcurrent?: number;
}

/**
 * Speaking feedback. JSON body under the global 1 MB limit, validated with
 * the shared schema (transcript length and word-count limits included).
 * Request guards (CSRF, DNS rebinding) apply as to every state-changing route.
 */
export const speakingRoutes: FastifyPluginAsync<SpeakingRoutesOptions> = async (app, options) => {
  const limiter = createAiJobLimiter(options.maxConcurrent ?? 2);

  app.post('/practice/dictation', async (request, reply) => {
    const provider = options.ai.assessment;
    if (!provider) throw AppError.providerUnavailable('A geração de ditados está indisponível.');
    const body = parseInput(dictationRequestSchema, request.body, 'Guided dictation');
    return limiter.run(request, reply, signal => provider.generateDictation(body, signal), {
      timeoutMs: options.timeoutMs,
      busyMessage: 'Já existe um pedido em curso. Tenta novamente daqui a pouco.',
      label: 'guided dictation',
    });
  });

  app.post('/speaking/conversation', async (request, reply) => {
    const provider = options.ai.assessment;
    if (!provider) throw AppError.providerUnavailable('Speaking conversations are unavailable.');
    const body = parseInput(callRequestSchema, request.body, 'Speaking conversation');
    return limiter.run(request, reply, signal => provider.converse(body, signal), {
      timeoutMs: options.timeoutMs,
      busyMessage: 'Another speaking request is still running. Try again shortly.',
      label: 'speaking conversation',
    });
  });

  app.post('/speaking/conversation/hint', async (request, reply) => {
    const provider = options.ai.assessment;
    if (!provider) throw AppError.providerUnavailable('Speaking conversations are unavailable.');
    const body = parseInput(callHintRequestSchema, request.body, 'Speaking conversation/hint');
    return limiter.run(request, reply, signal => provider.hint(body, signal), {
      timeoutMs: options.timeoutMs,
      busyMessage: 'Another speaking request is still running. Try again shortly.',
      label: 'speaking conversation/hint',
    });
  });

  app.post('/speaking/conversation/review', async (request, reply) => {
    const provider = options.ai.assessment;
    if (!provider) throw AppError.providerUnavailable('Speaking conversations are unavailable.');
    const body = parseInput(callReviewRequestSchema, request.body, 'Speaking conversation/review');
    return limiter.run(request, reply, signal => provider.reviewChat(body, signal), {
      timeoutMs: options.timeoutMs,
      busyMessage: 'Another speaking request is still running. Try again shortly.',
      label: 'speaking conversation/review',
    });
  });

  app.post('/speaking/follow-ups', async (request, reply) => {
    const provider = options.ai.assessment;
    if (!provider) throw AppError.providerUnavailable('Speaking follow-ups are unavailable.');
    const body = parseInput(followUpRequestSchema, request.body, 'Speaking follow-up');
    return limiter.run(request, reply, signal => provider.followUp(body, signal), {
      timeoutMs: options.timeoutMs,
      busyMessage: 'Another speaking request is still running. Try again shortly.',
      label: 'speaking follow-up',
    });
  });

  app.post('/speaking/assessments', async (request, reply): Promise<AssessmentResponse | void> => {
    const provider = options.ai.assessment;
    if (!provider) {
      throw AppError.providerUnavailable('Speaking feedback is not configured. Add GROQ_API_KEY to apps/server/.env.');
    }
    const body = parseInput(assessmentRequestSchema, request.body, 'Assessment request');
    const startedAt = Date.now();

    return limiter.run(
      request,
      reply,
      async (signal) => {
        const result = await provider.assess(body, signal);
        // Metadata only: never the transcript or the feedback text.
        request.log.info(
          {
            model: result.model,
            words: transcriptFromSegments(body.segments).split(/\s+/).length,
            segments: body.segments.length,
            issues: result.assessment.issues.length,
            discardedIssues: result.assessment.discarded.issues,
            discardedExercises: result.assessment.discarded.exercises,
            elapsedMs: Date.now() - startedAt,
          },
          'speaking assessment completed',
        );
        return result;
      },
      { timeoutMs: options.timeoutMs, busyMessage: 'Another assessment is still running. Wait for it to finish.', label: 'speaking assessment' },
    );
  });
};
