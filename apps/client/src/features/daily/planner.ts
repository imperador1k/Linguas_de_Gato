import { type StudyLevel, type WorkItem, languageCodeSchema } from '@ldg/shared';
import { z } from 'zod';

const activity = z.enum([
  'learn',
  'recall',
  'review',
  'train',
  'goal',
  'resume',
  'chat',
  'listen',
  'read',
  'write',
  'repeat',
]);
const step = z.object({
  kind: activity,
  minutes: z.number().int().min(1).max(60),
  path: z
    .string()
    .max(512)
    .regex(/^\/(?:practice|vocabulary|speaking|listening|reading|grammar|writing)(?:[/?][a-zA-Z0-9_?&=/-]*)?$/),
  result: z.enum(['done', 'skip']).optional(),
});
export const planSchema = z.object({
  date: z.string(),
  language: languageCodeSchema,
  steps: z.array(step).min(1).max(100),
  timer: z
    .discriminatedUnion('running', [
      z.object({ running: z.literal(true), end: z.number() }),
      z.object({ running: z.literal(false), left: z.number().nonnegative() }),
    ])
    .optional(),
});
export type Plan = z.infer<typeof planSchema>;
export type Step = z.infer<typeof step>;
export interface Context {
  level?: StudyLevel;
  recall: boolean;
  review: number;
  train: number;
  goals: number;
  work: readonly WorkItem[];
  weekday: number;
}

export function dayKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

export function buildSteps(minutes: number, context: Context): Step[] {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) throw new RangeError('Choose 1–60 minutes');
  const steps: Step[] = [];
  let left = minutes;
  const add = (kind: Step['kind'], path: string, amount: number) => {
    if (!left) return;
    // A one-minute remainder belongs to the previous task.
    const size = left <= amount + 1 ? left : amount;
    steps.push({ kind, path, minutes: size });
    left -= size;
  };
  const novice = !context.level || ['Pre-A1', 'A1', 'A2'].includes(context.level);
  const resume = context.work.find((w) => w.media !== 'needs-file' && step.shape.path.safeParse(w.path).success);
  if (!context.level || context.recall) add(context.recall ? 'recall' : 'learn', '/practice', 5);
  if (context.review) add('review', '/vocabulary/review', Math.min(5, Math.max(2, context.review)));
  if (context.train) add('train', '/vocabulary?train=due', 5);
  if (context.goals) add('goal', '/speaking/conversation', 10);
  if (resume && !novice && left >= 5) add('resume', resume.path, 10);
  if (!steps.length || (novice && !steps.some((s) => s.path === '/practice'))) add('learn', '/practice', 5);
  if (novice && left > 12) add('repeat', '/practice', Math.min(10, left - 10));
  if (!context.goals) add('chat', '/speaking/conversation', novice ? 10 : minutes >= 20 ? 15 : 10);
  if (!novice) {
    const rotation = ['listen', 'read', 'write'] as const;
    for (let i = 0; i < rotation.length; i++) {
      const kind = rotation[(context.weekday + i) % rotation.length]!;
      add(kind, { listen: '/listening/watch', read: '/reading', write: '/writing' }[kind], 15);
    }
  }
  while (left) {
    const chat = steps.at(-1)?.path !== '/speaking/conversation';
    if (chat) add('chat', '/speaking/conversation', 10);
    else add('repeat', '/practice', 8);
  }
  return steps;
}

export function remaining(plan: Plan, now: number) {
  if (!plan.timer) return 0;
  return plan.timer.running ? Math.max(0, plan.timer.end - now) : plan.timer.left;
}
export function finish(plan: Plan, result: 'done' | 'skip'): Plan {
  const index = plan.steps.findIndex((s) => !s.result);
  return { ...plan, timer: undefined, steps: plan.steps.map((s, i) => (i === index ? { ...s, result } : s)) };
}
