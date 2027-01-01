import { ArrowRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './button';

/** First-use guidance stays beside the one action that begins the exercise. */
export function PracticeStart({ icon: Icon, title, action, steps, onStart, secondary }: {
  icon: LucideIcon;
  title: string;
  steps: [string, string, string];
  action: string;
  onStart: () => void;
  secondary?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-subtle text-brand"><Icon aria-hidden className="size-5" /></span>
        <h2 className="font-serif text-2xl tracking-tight">{title}</h2>
      </div>
      <ol className="my-5 grid gap-3 text-sm leading-relaxed sm:my-6 lg:grid-cols-3 lg:gap-6">
        {steps.map((step, index) => <li key={step} className="flex items-start gap-2">
          <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold text-brand">{index + 1}</span>
          <span>{step}</span>
        </li>)}
      </ol>
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button onClick={onStart}>{action}<ArrowRight aria-hidden /></Button>
        {secondary}
      </div>
    </section>
  );
}
