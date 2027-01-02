import { ChatCat } from '../../features/speaking/chat-cat.tsx';

// Also rendered into index.html at build time, before the client bundle arrives.
export function MiloSplash({ label = 'A preparar o teu espaço…' }: { label?: string }) {
  return (
    <div lang="pt-PT" className="grid min-h-dvh place-items-center bg-background px-6 text-foreground">
      <div className="flex flex-col items-center text-center">
        <div className="milo-float relative mb-5">
          <ChatCat className="size-32 sm:size-40" />
          <svg
            aria-hidden="true"
            viewBox="0 0 180 130"
            className="absolute -inset-x-5 top-0 w-[calc(100%+2.5rem)] fill-brand"
          >
            <path d="M17 33q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11M154 8q1 12 10 13-9 1-10 13-1-12-10-13 9-1 10-13" />
            <circle cx="33" cy="21" r="2.5" />
            <circle cx="169" cy="45" r="3" />
          </svg>
        </div>
        <div className="font-serif text-4xl tracking-tight">
          <i>Línguas</i> de Gato
        </div>
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {label}
        </p>
        <div className="milo-track mt-6 h-1 w-44 rounded-full" aria-hidden="true" />
      </div>
    </div>
  );
}
