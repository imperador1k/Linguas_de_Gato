import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/notice';
import { useHasWorkInProgress } from '@/lib/work-in-progress';
import { cn } from '@/lib/utils';
import { useAuth } from './auth-gate';

/** Sign-out with a confirmation that states what it does (and doesn't) remove. */
export function SignOutButton({ density = 'full' }: { density?: 'full' | 'rail' }) {
  const { signOut } = useAuth();
  const busy = useHasWorkInProgress();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const rail = density === 'rail';

  const confirm = async () => {
    setPending(true);
    setFailed(false);
    try {
      await signOut();
    } catch {
      setFailed(true);
      setPending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFailed(false);
          setOpen(true);
        }}
        aria-label={rail ? 'Terminar sessão' : undefined}
        title={rail ? 'Terminar sessão' : undefined}
        className={cn(
          'flex items-center gap-3 rounded-md text-sm text-muted-foreground transition-colors duration-150 hover:bg-accent/60 hover:text-foreground',
          rail ? 'size-11 justify-center' : 'h-10 w-full px-3',
        )}
      >
        <LogOut aria-hidden="true" className="size-[1.125rem] shrink-0" strokeWidth={1.75} />
        {rail ? null : <span className="flex-1 truncate text-left">Terminar sessão</span>}
      </button>
      <Dialog
        open={open}
        onClose={() => (pending ? undefined : setOpen(false))}
        title="Terminar sessão?"
        description="Os seus dados de estudo ficam guardados neste navegador e voltam a aparecer quando entrar de novo."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button onClick={() => void confirm()} disabled={pending}>
              {pending ? 'A terminar…' : 'Terminar sessão'}
            </Button>
          </>
        }
      >
        {busy || failed ? (
          <div className="flex flex-col gap-3">
            {busy ? <Notice>Há um pedido em curso (por exemplo, uma transcrição ou uma correção). Se terminar a sessão agora, esse resultado perde-se.</Notice> : null}
            {failed ? (
              <Notice tone="error" role="alert">
                Não foi possível contactar o servidor, por isso a sessão continua ativa. Tente novamente.
              </Notice>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
