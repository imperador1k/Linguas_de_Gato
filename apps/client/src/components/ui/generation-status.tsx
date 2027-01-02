import { ChatCat } from '@/features/speaking/chat-cat';
import { Button } from './button';

export function GenerationStatus({ label, elapsed, cancel }: { label: string; elapsed?: number; cancel?: () => void }) {
  return (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-3 rounded-xl border bg-brand-subtle p-3">
      <ChatCat className="milo-float size-12 shrink-0" />
      <div className="min-w-0 flex-1 basis-32">
        <div className="flex items-center justify-between gap-2">
          <span role="status" className="text-sm font-medium">
            {label}
          </span>
          {elapsed !== undefined && <span className="text-xs tabular-nums text-muted-foreground">{elapsed}s</span>}
        </div>
        <div role="progressbar" aria-label={label} className="milo-track mt-2 h-1 rounded-full" />
      </div>
      {cancel && (
        <Button variant="secondary" size="sm" onClick={cancel}>
          Cancel
        </Button>
      )}
    </div>
  );
}
