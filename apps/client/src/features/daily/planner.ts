import { topics } from '../guided/topics';
import { foundationPath, needsFoundation, weekPath } from '../guided/path';
import { practisePath } from '../personalized-training/practise-links';
import {
  STUDY_SKILLS,
  STUDY_LEVELS,
  type StudySkill,
  LEARNING_CATEGORIES,
  type CategoryInsight,
  type LearningCategory,
  type Recommendation,
  type StudyLevel,
  type WorkItem,
  languageCodeSchema,
} from '@ldg/shared';
import { z } from 'zod';

export const MAX_MINUTES = 180;

const activity = z.enum([
  'targeted',
  'grammar',
  'words',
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
const evidence = z.object({
  category: z.enum(LEARNING_CATEGORIES),
  errors: z.number().int().positive(),
  sources: z.number().int().positive(),
  focus: z.boolean(),
});
const step = z.object({
  prioritySkill: z.enum(STUDY_SKILLS).optional(),
  evidence: evidence.optional(),
  weeklyCount: z.number().int().nonnegative().optional(),
  kind: activity,
  minutes: z.number().int().min(1).max(MAX_MINUTES),
  path: z
    .string()
    .max(512)
    .regex(
      /^\/(?:practice|vocabulary|speaking|listening|reading|grammar|writing)(?:[/?][a-zA-Z0-9_?&=/-]*)?$/,
    ),
  result: z.enum(['done', 'skip']).optional(),
});
export const planSchema = z.object({
  date: z.string(),
  language: languageCodeSchema,
  steps: z.array(step).min(1).max(100),
  timer: z
    .discriminatedUnion('running', [
      z.object({ running: z.literal(true), end: z.number() }),
      z.object({
        running: z.literal(false),
        left: z.number().nonnegative(),
        ready: z.literal(true).optional(),
      }),
    ])
    .optional(),
});
export type Plan = z.infer<typeof planSchema>;
export type Step = z.infer<typeof step>;
export interface Context {
  firstWeek?: boolean;
  levels?: Partial<Record<StudySkill, StudyLevel>>;
  level?: StudyLevel;
  recall: boolean;
  review: number;
  train: number;
  goals: number;
  work: readonly WorkItem[];
  weekday: number;
  week?: Record<'reading' | 'writing' | 'listening', number>;
  targets?: readonly Target[];
  covered?: readonly Step[];
}

type Target = { path: string; evidence: z.infer<typeof evidence> };

// Preserve the engine's ranking within each group. Never persist examples or source titles.
export function dailyTargets(
  active: readonly Pick<Recommendation, 'action' | 'category' | 'preliminary'>[],
  insights: readonly Pick<CategoryInsight, 'category' | 'status' | 'errors' | 'sources'>[],
  focus: readonly LearningCategory[],
): Target[] {
  const targets: Target[] = [];
  for (const rec of active) {
    const category = rec.category;
    if (!category || rec.preliminary) continue;
    const insight = insights.find((i) => i.category === category && i.status === 'recurring');
    if (!insight) continue;
    const path = rec.action.type === 'train' ? practisePath(category) : rec.action.path;
    if (
      !path ||
      path === '/vocabulary/review' ||
      path === '/vocabulary?train=due' ||
      !step.shape.path.safeParse(path).success
    )
      continue;
    targets.push({
      path,
      evidence: {
        category,
        errors: insight.errors,
        sources: insight.sources,
        focus: focus.includes(category),
      },
    });
  }
  return targets.sort((a, b) => Number(b.evidence.focus) - Number(a.evidence.focus));
}

export function dayKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

export function buildSteps(minutes: number, context: Context): Step[] {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES)
    throw new RangeError(`Choose 1–${MAX_MINUTES} minutes`);
  const steps: Step[] = [];
  let left = minutes;
  const add = (kind: Step['kind'], path: string, amount: number) => {
    if (!left) return;
    // A one-minute remainder belongs to the previous task.
    const size = left <= amount + 1 ? left : amount;
    steps.push({ kind, path, minutes: size });
    left -= size;
  };
  const novice = !context.level || needsFoundation(context.level);
  const resume = context.work.find(
    (w) => w.media !== 'needs-file' && step.shape.path.safeParse(w.path).success,
  );
  if (context.firstWeek && context.level === 'Pre-A1' && !context.covered?.some((s) => s.path === weekPath))
    add('learn', weekPath, 5);
  if (!context.level || context.recall) add(context.recall ? 'recall' : 'learn', '/practice', 5);
  if (context.review) add('review', '/vocabulary/review', Math.min(5, Math.max(2, context.review)));
  if (context.train) add('train', '/vocabulary?train=due', 5);
  const blocked = (path: string) =>
    STUDY_SKILLS.some(
      (skill) => needsFoundation(context.levels?.[skill]) && path.split(/[/?]/)[1] === skill.toLowerCase(),
    );
  const target = context.targets?.find(
    (t) => !blocked(t.path) && !context.covered?.some((s) => s.evidence?.category === t.evidence.category),
  );
  if (!novice && target && left >= 5) {
    add('targeted', target.path, left >= 15 ? 10 : 5);
    steps[steps.length - 1]!.evidence = target.evidence;
  }
  if (context.goals) add('goal', '/speaking/conversation', 10);
  if (resume && !novice && left >= 5 && !steps.some((s) => s.kind === 'targeted'))
    add('resume', resume.path, 10);
  // Preserve due work and active recommendations. Add at most one placement priority.
  const priorities = STUDY_SKILLS.filter((skill) => {
    const value = context.levels?.[skill];
    return (
      value &&
      context.level &&
      STUDY_LEVELS.indexOf(value) < STUDY_LEVELS.indexOf(context.level) &&
      !context.covered?.some((s) => s.prioritySkill === skill)
    );
  }).sort((a, b) => STUDY_LEVELS.indexOf(context.levels![a]!) - STUDY_LEVELS.indexOf(context.levels![b]!));
  const priority = priorities[0];
  const routes: Record<StudySkill, [Step['kind'], string]> = {
    Grammar: ['grammar', '/grammar'],
    Vocabulary: ['words', '/vocabulary'],
    Reading: ['read', '/reading'],
    Speaking: ['chat', '/speaking/conversation'],
    Listening: ['listen', '/listening/watch'],
    Writing: ['write', '/writing'],
  };
  if (!steps.length && priority && left >= 5) {
    const [kind, path] = routes[priority];
    if (needsFoundation(context.levels?.[priority])) {
      const guided = foundationPath(priority);
      add(guided.includes('dictation') ? 'repeat' : 'learn', guided, 5);
    } else add(kind, path, priority === 'Speaking' ? 15 : 5);
    steps[0]!.prioritySkill = priority;
  }
  if (!steps.length || (novice && !steps.some((s) => s.path.startsWith('/practice'))))
    add('learn', '/practice', 5);
  if (novice && left > 12) add('repeat', '/practice?mode=dictation', Math.min(10, left - 10));
  if (!context.goals && steps[0]?.kind !== 'chat')
    add('chat', '/speaking/conversation', novice ? 10 : minutes >= 20 ? 15 : 10);
  if (!novice) {
    const skills = [
      { kind: 'listen', path: '/listening/watch', count: context.week?.listening ?? 0 },
      { kind: 'read', path: '/reading', count: context.week?.reading ?? 0 },
      { kind: 'write', path: '/writing', count: context.week?.writing ?? 0 },
    ] as const;
    const offset = context.weekday % skills.length;
    const rotation = [...skills.slice(offset), ...skills.slice(0, offset)];
    const used = (path: string) =>
      [...(context.covered ?? []), ...steps].some((s) => s.path.split(/[/?]/)[1] === path.split('/')[1]);
    rotation.sort((a, b) => Number(used(a.path)) - Number(used(b.path)) || a.count - b.count);
    for (const skill of rotation) {
      if (!left) break;
      if (blocked(skill.path)) continue;
      add(skill.kind, skill.path, 15);
      if (skills.some((s) => s.count > skill.count)) steps[steps.length - 1]!.weeklyCount = skill.count;
    }
  }
  // Practise one situation three ways before switching to a new one.
  if (minutes > 60 && novice) {
    const situations = Object.keys(topics);
    for (let i = 0; left; i++) {
      const topic = situations[(context.weekday + i) % situations.length];
      add('learn', '/practice?topic=' + topic, 5);
      add('repeat', '/practice?mode=dictation&topic=' + topic, 5);
      add('chat', '/speaking/conversation', 10);
    }
  }
  // Longer plans alternate input, production and retrieval instead of looping two activities.
  if (minutes > 60 && !novice) {
    const cycle = [
      ['repeat', '/practice?mode=dictation', 10],
      ['grammar', '/grammar', 10],
      ['chat', '/speaking/conversation', 15],
      ['words', '/vocabulary', 5],
      ['read', '/reading', 15],
      ['write', '/writing', 15],
      ['listen', '/listening/watch', 15],
    ] as const;
    while (left) {
      for (const [kind, path, duration] of cycle) {
        if (!left) break;
        if (!blocked(path) && steps.at(-1)?.path !== path) add(kind, path, duration);
      }
      // Even if all assessed modules are below B1, keep making progress.
      if (left && steps.at(-1)?.kind === 'repeat') add('learn', '/practice', 5);
    }
  }
  while (left) {
    const chat = steps.at(-1)?.path !== '/speaking/conversation';
    if (chat) add('chat', '/speaking/conversation', 10);
    else add('repeat', '/practice?mode=dictation', 8);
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

export function prepare(plan: Plan): Plan {
  const step = plan.steps.find((s) => !s.result);
  return step ? { ...plan, timer: { running: false, ready: true, left: step.minutes * 60000 } } : plan;
}
export function toggleTimer(plan: Plan, now: number): Plan {
  const left = remaining(plan, now);
  if (!left) return plan;
  return {
    ...plan,
    timer: plan.timer?.running ? { running: false, left } : { running: true, end: now + left },
  };
}
export function matchesBlock(plan: Plan, pathname: string) {
  const path = plan.steps.find((s) => !s.result)?.path;
  return !!path && path.split(/[/?]/)[1] === pathname.split('/')[1];
}

// Changing the total preserves time already spent, including when extending an expired block.
export function changeDuration(plan: Plan, minutes: number, now: number): Plan {
  const step = plan.steps.find((s) => !s.result);
  if (!step || !plan.timer || !Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES) return plan;
  const elapsed = Math.max(0, step.minutes * 60000 - remaining(plan, now));
  const left = minutes * 60000 - elapsed;
  if (left <= 0) return plan;
  return {
    ...plan,
    steps: plan.steps.map((s) => (s === step ? { ...s, minutes } : s)),
    timer: plan.timer.running ? { running: true, end: now + left } : { ...plan.timer, left },
  };
}
