import type { SessionResponse } from '@ldg/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BrandMark } from '@/components/layout/brand-mark';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/notice';
import { onSessionExpired } from '@/lib/session-events';
import { AuthRequestError, describeAuthFailure, fetchSession, signOut as requestSignOut } from './auth-api';
import { LoginForm } from './login-form';

/*
 * Nothing of the app renders until the server confirms a session. This is a
 * convenience for the owner, not the protection: every private API route
 * checks the session cookie on the server, whatever the browser shows.
 *
 * Learning data lives in this browser's IndexedDB, not on the server, so
 * signing in or out neither loads nor deletes it.
 */

type GateState =
  | { readonly status: 'checking' }
  | { readonly status: 'signed-in' }
  | { readonly status: 'signed-out'; readonly notice: string | null }
  | { readonly status: 'not-configured' }
  | { readonly status: 'unreachable'; readonly message: string };

interface AuthContextValue {
  /** Ends the session on the server and returns to the sign-in screen. Rejects if the server can't be reached. */
  readonly signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthGate>.');
  return value;
}

function stateFor(session: SessionResponse): GateState {
  if (!session.configured) return { status: 'not-configured' };
  return session.authenticated ? { status: 'signed-in' } : { status: 'signed-out', notice: null };
}

function CenteredScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <BrandMark />
        </div>
        <section aria-labelledby="auth-title" className="rounded-xl border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
          <h1 id="auth-title" className="font-serif text-2xl leading-tight">
            {title}
          </h1>
          <div className="mt-5">{children}</div>
        </section>
      </div>
    </main>
  );
}

function NotConfiguredScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <CenteredScreen title="Início de sessão por configurar">
      <div className="flex flex-col gap-4 text-sm leading-relaxed">
        <p className="text-muted-foreground">O servidor não tem a credencial do proprietário, por isso ninguém pode entrar.</p>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-muted-foreground">
          <li>
            Localmente: execute <code className="font-mono text-foreground">npm run auth:setup</code> e reinicie o servidor.
          </li>
          <li>
            Na Vercel: defina <code className="font-mono text-foreground">OWNER_PASSWORD_HASH</code> e <code className="font-mono text-foreground">SESSION_SECRET</code> e
            volte a fazer o deploy (ver <code className="font-mono text-foreground">docs/DEPLOYMENT.md</code>).
          </li>
        </ul>
        <Button variant="secondary" onClick={onRetry}>
          Verificar novamente
        </Button>
      </div>
    </CenteredScreen>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>({ status: 'checking' });
  const [expired, setExpired] = useState(false);

  const check = useCallback(() => {
    setState({ status: 'checking' });
    fetchSession().then(
      (session) => setState(stateFor(session)),
      (error: unknown) =>
        setState({ status: 'unreachable', message: describeAuthFailure(error instanceof AuthRequestError ? error.failure : { kind: 'unexpected' }) }),
    );
  }, []);

  useEffect(check, [check]);
  useEffect(() => onSessionExpired(() => setExpired(true)), []);

  const signOut = useCallback(async () => {
    await requestSignOut();
    setExpired(false);
    setState({ status: 'signed-out', notice: 'Sessão terminada. Os seus dados de estudo continuam guardados neste navegador.' });
  }, []);
  const context = useMemo<AuthContextValue>(() => ({ signOut }), [signOut]);

  switch (state.status) {
    case 'checking':
      return (
        <p role="status" className="grid min-h-dvh place-items-center text-sm text-muted-foreground">
          A verificar a sessão…
        </p>
      );
    case 'not-configured':
      return <NotConfiguredScreen onRetry={check} />;
    case 'unreachable':
      return (
        <CenteredScreen title="Servidor indisponível">
          <div className="flex flex-col gap-4">
            <Notice tone="error">{state.message}</Notice>
            <Button onClick={check}>Tentar novamente</Button>
          </div>
        </CenteredScreen>
      );
    case 'signed-out':
      return (
        <CenteredScreen title="Iniciar sessão">
          <div className="flex flex-col gap-5">
            {state.notice ? <Notice tone="success">{state.notice}</Notice> : null}
            <p className="text-sm leading-relaxed text-muted-foreground">A Línguas de Gato é uma aplicação pessoal. Introduza a palavra-passe do proprietário.</p>
            <LoginForm onSignedIn={(session) => setState(stateFor(session))} onNotConfigured={() => setState({ status: 'not-configured' })} />
          </div>
        </CenteredScreen>
      );
    case 'signed-in':
      return (
        <AuthContext.Provider value={context}>
          {children}
          <Dialog
            open={expired}
            // The session is gone: closing without signing in would only lead to more failed requests.
            onClose={() => undefined}
            title="A sessão terminou"
            description="Volte a introduzir a palavra-passe para continuar. A página e o trabalho que tem aberto mantêm-se."
            footer={
              <Button variant="ghost" onClick={() => void signOut().catch(() => setState({ status: 'signed-out', notice: null }))}>
                Terminar sessão
              </Button>
            }
          >
            {expired ? <LoginForm submitLabel="Continuar" onSignedIn={() => setExpired(false)} onNotConfigured={() => setState({ status: 'not-configured' })} /> : null}
          </Dialog>
        </AuthContext.Provider>
      );
  }
}
