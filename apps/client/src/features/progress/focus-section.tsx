import {
  CATEGORY_INFO,
  LEARNING_CATEGORIES,
  LEARNING_FOCUS_MAX_CATEGORIES,
  SKILL_AREAS,
  trainingOptionsFor,
  type LearningCategory,
  type SkillArea,
} from '@ldg/shared';
import { ArrowRight, X } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { SectionHeading } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import { Notice } from '@/components/ui/notice';
import type { DerivedLearning } from '@/features/progress/use-learning-engine';
import { STATUS_LABELS } from '@/features/progress/format';
import { FILTER_CONTROL } from '@/components/ui/search-field';
import { cn } from '@/lib/utils';
import { practisePath } from '@/features/personalized-training/practise-links';
import { useLearningFocus } from './learning-focus';

const AREA_LABELS: Record<SkillArea, string> = {
  grammar: 'Grammar',
  vocabulary: 'Vocabulary',
  discourse: 'Organisation and task',
  accuracy: 'Spelling and punctuation',
  listening: 'Listening',
  reading: 'Reading',
};

function modulePath(category: LearningCategory): { path: string; label: string } {
  switch (CATEGORY_INFO[category].area) {
    case 'grammar':
      return { path: '/grammar', label: 'Open Grammar' };
    case 'vocabulary':
      return { path: '/vocabulary', label: 'Open Vocabulary' };
    case 'discourse':
    case 'accuracy':
      return { path: '/writing', label: 'Open Writing' };
    case 'listening':
      return { path: '/listening', label: 'Open Listening' };
    case 'reading':
      return { path: '/reading', label: 'Open Reading' };
  }
}

function actionFor(category: LearningCategory, derived: DerivedLearning): { path: string; label: string } {
  const targetedPath = practisePath(category);
  if (targetedPath && trainingOptionsFor(category).length > 0) return { path: targetedPath, label: 'Practise this' };

  const recommendation =
    derived.recommendations.active.find((item) => item.category === category) ??
    derived.recommendations.hidden.find((item) => item.recommendation.category === category)?.recommendation;
  if (recommendation?.action.type === 'open') return { path: recommendation.action.path, label: recommendation.action.label };
  return modulePath(category);
}

export function FocusSection({ derived }: { derived: DerivedLearning }) {
  const { focus, setCategories } = useLearningFocus();
  const selectId = useId();
  const [candidate, setCandidate] = useState<LearningCategory | ''>('');
  const [storageError, setStorageError] = useState(false);

  function addCategory() {
    if (!candidate) return;
    const saved = setCategories([...focus.categories, candidate]);
    setStorageError(!saved);
    if (saved) setCandidate('');
  }

  function removeCategory(category: LearningCategory) {
    setStorageError(!setCategories(focus.categories.filter((item) => item !== category)));
  }

  const availableAreas = SKILL_AREAS.map((area) => ({
    area,
    categories: LEARNING_CATEGORIES.filter((category) => CATEGORY_INFO[category].area === area && !focus.categories.includes(category)),
  })).filter((group) => group.categories.length > 0);

  return (
    <div className="flex flex-col gap-8">
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
        Choose up to {LEARNING_FOCUS_MAX_CATEGORIES} areas to keep in view. Signals below come from your saved practice and feedback; choosing a focus does not change your results or send anything to the server.
      </p>

      <section aria-labelledby="focus-manage">
        <SectionHeading id="focus-manage">Choose your focus</SectionHeading>
        <div className="flex flex-col gap-3 rounded-lg border bg-card px-4 py-4 sm:flex-row sm:items-end">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor={selectId}>Learning area</Label>
            <select
              id={selectId}
              value={candidate}
              disabled={focus.categories.length >= LEARNING_FOCUS_MAX_CATEGORIES || availableAreas.length === 0}
              onChange={(event) => {
                const value = LEARNING_CATEGORIES.find((category) => category === event.target.value);
                setCandidate(value ?? '');
              }}
              className={cn(FILTER_CONTROL, 'w-full')}
            >
              <option value="">Choose an area…</option>
              {availableAreas.map(({ area, categories }) => (
                <optgroup key={area} label={AREA_LABELS[area]}>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {CATEGORY_INFO[category].label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <Button type="button" disabled={!candidate || focus.categories.length >= LEARNING_FOCUS_MAX_CATEGORIES} onClick={addCategory} className="w-full sm:w-auto">
            Add focus
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {focus.categories.length} of {LEARNING_FOCUS_MAX_CATEGORIES} focus areas selected. Change them whenever your priorities change.
        </p>
        {storageError ? (
          <Notice tone="error" role="alert" className="mt-3">
            This browser could not save your focus. Check that storage is allowed for this site and try again.
          </Notice>
        ) : null}
      </section>

      <section aria-labelledby="focus-active">
        <SectionHeading id="focus-active">Your active focus</SectionHeading>
        {focus.categories.length === 0 ? (
          <EmptyState title="No focus areas chosen yet.">
            Choose an area above and its real practice signals and next steps will appear here.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {focus.categories.map((category) => {
              const info = CATEGORY_INFO[category];
              const insight = derived.insights.find((item) => item.category === category);
              const action = actionFor(category, derived);
              return (
                <li key={category} className="flex flex-col gap-3 rounded-lg border bg-card px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{info.label}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{info.description}.</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${info.label} from your focus`} title="Remove focus" onClick={() => removeCategory(category)}>
                      <X aria-hidden="true" />
                    </Button>
                  </div>

                  {insight ? (
                    <div className="flex flex-col gap-1.5 border-t pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{STATUS_LABELS[insight.status]}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {insight.errors} {insight.errors === 1 ? 'mistake' : 'mistakes'} · {insight.successes} {insight.successes === 1 ? 'correct answer' : 'correct answers'}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">{insight.explanation}</p>
                    </div>
                  ) : (
                    <p className="border-t pt-3 text-sm leading-relaxed text-muted-foreground">
                      No evidence recorded for this area yet. As you practise, real signals will appear here.
                    </p>
                  )}

                  <div className="flex">
                    <Link to={action.path} className={cn(buttonVariants({ size: 'sm', variant: 'secondary' }), 'max-w-full whitespace-normal')}>
                      {action.label}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
