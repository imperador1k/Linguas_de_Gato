import { ChevronsUpDown, UserRound, X } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router';
import { LANGUAGES } from '@ldg/shared';
import { Button } from '@/components/ui/button';
import { SignOutButton } from '@/features/auth/sign-out-button';
import { useStudy } from '@/features/guided/study';
import { ProfileAvatar } from '@/features/profile/profile-avatar';
import { displayName, useProfile } from '@/features/profile/profile';
import { useTheme } from '@/lib/theme';
import { SettingsNavItem } from './sidebar-nav';
import { ThemeSwitcher } from './theme-switcher';

export function AccountMenu({ rail = false, onNavigate }: { rail?: boolean; onNavigate?: () => void }) {
  const panel = useRef<HTMLDialogElement>(null);
  const theme = useTheme();
  const { course, language } = useStudy();
  const { profile } = useProfile();
  const name = displayName(profile) || 'Your profile';
  const details = (
    <>
      <ProfileAvatar profile={profile} size="md" />
      <span className="grid min-w-0 flex-1 text-left">
        <span className="truncate text-sm font-semibold">{name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {LANGUAGES[language].name} · {course ? [course.level, course.goal].join(' → ') : 'Set your level'}
        </span>
      </span>
    </>
  );
  function navigate() {
    panel.current?.close();
    onNavigate?.();
  }
  return (
    <div className="mt-3 border-t pt-3">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="Profile and settings"
        title="Profile and settings"
        onClick={() => panel.current?.showModal()}
        className={
          rail
            ? 'grid size-11 place-items-center rounded-full hover:bg-accent'
            : 'flex w-full items-center gap-3 rounded-xl border bg-card p-2.5 shadow-sm transition-colors hover:bg-accent'
        }
      >
        {rail ? (
          <ProfileAvatar profile={profile} size="md" />
        ) : (
          <>
            {details}
            <ChevronsUpDown aria-hidden className="size-4 text-muted-foreground" />
          </>
        )}
      </button>
      <dialog
        ref={panel}
        aria-label="Profile and settings"
        onClick={(e) => {
          if (e.target === e.currentTarget) panel.current?.close();
        }}
        onKeyDown={(e) => e.stopPropagation()}
        className="account-panel fixed inset-auto bottom-4 left-4 m-0 max-h-[calc(100dvh-2rem)] w-72 max-w-[calc(100vw-2rem)] rounded-2xl border bg-card p-0 text-foreground shadow-2xl"
      >
        <div className="p-3">
          <div className="mb-2 flex items-center gap-3 border-b px-2 pb-3 pt-1">
            {details}
            <Button size="icon-sm" variant="ghost" aria-label="Close account menu" onClick={() => panel.current?.close()}>
              <X aria-hidden />
            </Button>
          </div>
          <Link
            to="/settings/profile"
            onClick={navigate}
            className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm hover:bg-accent"
          >
            <UserRound aria-hidden className="size-[1.125rem]" /> Edit profile
          </Link>
          <SettingsNavItem onNavigate={navigate} />
          <div className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
            Theme <ThemeSwitcher {...theme} />
          </div>
          <div className="mt-2 grid border-t pt-2">
            <SignOutButton />
          </div>
        </div>
      </dialog>
    </div>
  );
}
