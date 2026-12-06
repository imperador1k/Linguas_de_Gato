import type { SessionResponse } from '@ldg/shared';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Notice } from '@/components/ui/notice';
import { AuthRequestError, describeAuthFailure, signIn, type AuthFailure } from './auth-api';

/**
 * The owner's password form, used by the sign-in screen and by the dialog that
 * appears when a session ends mid-use. There is no username: the app has
 * exactly one account.
 */
export function LoginForm({ onSignedIn, onNotConfigured, submitLabel = 'Entrar' }: { onSignedIn: (session: SessionResponse) => void; onNotConfigured?: () => void; submitLabel?: string }) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || password === '') return;
    setPending(true);
    setFailure(null);
    try {
      const session = await signIn(password);
      setPassword('');
      onSignedIn(session);
    } catch (error) {
      const next: AuthFailure = error instanceof AuthRequestError ? error.failure : { kind: 'unexpected' };
      if (next.kind === 'not-configured' && onNotConfigured) {
        onNotConfigured();
        return;
      }
      setFailure(next);
      if (next.kind === 'wrong-password') setPassword('');
      inputRef.current?.focus();
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor={inputId}>Palavra-passe</Label>
        <div className="relative">
          <Input
            ref={inputRef}
            id={inputId}
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={failure?.kind === 'wrong-password' ? true : undefined}
            aria-describedby={failure ? errorId : undefined}
            disabled={pending}
            className="pr-12"
          />
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-1/2 right-1 -translate-y-1/2"
            aria-label={visible ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
            aria-pressed={visible}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {failure ? (
        <Notice tone="error" id={errorId} role="alert">
          {describeAuthFailure(failure)}
        </Notice>
      ) : null}

      <Button type="submit" disabled={pending || password === ''} className="w-full">
        {pending ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
            A verificar…
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </form>
  );
}
