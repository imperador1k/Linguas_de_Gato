import { SessionBar } from '@/features/daily/daily-plan';
import { useStudy } from '@/features/guided/study';
import { LANGUAGES } from '@ldg/shared';
import { BookA, Mic, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { titleForPath } from '@/app/modules';
import { Button } from '@/components/ui/button';
import { SignOutButton } from '@/features/auth/sign-out-button';
import { ProfileAvatar } from '@/features/profile/profile-avatar';
import { displayName, useProfile, type LocalProfile } from '@/features/profile/profile';
import { useSidebarCollapsed } from '@/lib/sidebar';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { BrandMark } from './brand-mark';
import { SettingsNavItem, SidebarNav } from './sidebar-nav';
import { ThemeSwitcher } from './theme-switcher';
import { UpdateBanner } from './update-banner';

const APP_NAME = 'Linguas de Gato';
const RAIL_TOOLTIP =
  'pointer-events-none absolute top-1/2 left-full z-40 ml-3 -translate-y-1/2 rounded-md bg-foreground px-2.5 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 shadow-sm transition-opacity duration-100 group-hover/rail:opacity-100 group-focus-visible/rail:opacity-100';

/** Local profile link and Settings & data pinned at the bottom, with the quick theme switch. */
function SidebarFooter({ onNavigate }: { onNavigate?: () => void }) {
  const { course, language } = useStudy();
  const theme = useTheme();
  const { profile } = useProfile();
  const name = displayName(profile);
  return (
    <div className="mt-3 flex flex-col gap-2 border-t pt-3">
      <div className="flex flex-col gap-0.5">
        <SettingsNavItem onNavigate={onNavigate} />
        <SignOutButton />
      </div>
      <Link
        to="/settings/profile"
        onClick={onNavigate}
        className="flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors duration-150 hover:bg-accent/60"
      >
        <ProfileAvatar profile={profile} size="md" />
        <span className="flex min-w-0 flex-col text-xs leading-snug text-muted-foreground">
          <span className="truncate text-sm font-medium text-foreground">{name || 'Your profile'}</span>
          <span className="truncate">{LANGUAGES[language].name} · {course ? [course.level, course.goal].join(' → ') : 'Set your level'}</span>
        </span>
      </Link>
      <div className="flex items-center justify-between gap-3 px-3">
        <span className="text-xs text-muted-foreground">Theme</span>
        <ThemeSwitcher {...theme} />
      </div>
    </div>
  );
}

/** Compact avatar link for the icon rail, with a tooltip on hover and keyboard focus. */
function RailProfileLink({ profile }: { profile: LocalProfile }) {
  const name = displayName(profile);
  return (
    <Link
      to="/settings/profile"
      aria-label={name ? `Profile: ${name}` : 'Profile'}
      className="group/rail relative inline-flex size-11 items-center justify-center rounded-md transition-colors duration-150 hover:bg-accent/60"
    >
      <ProfileAvatar profile={profile} size="md" />
      <span aria-hidden="true" className={RAIL_TOOLTIP}>
        {name || 'Profile'}
      </span>
    </Link>
  );
}

/**
 * Layout by width:
 * - ≥ 1024 px: full sidebar with group labels, collapsible to the icon rail;
 * - 768–1023 px (tablets): slim icon rail with tooltips, so the content keeps its width;
 * - < 768 px: top bar and a navigation drawer (native <dialog>: focus is contained,
 *   Escape closes it, and focus returns to the menu button).
 */
export function AppShell() {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const { profile } = useProfile();
  const mainRef = useRef<HTMLElement>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const collapseButtonRef = useRef<HTMLButtonElement>(null);
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const focusAfterToggle = useRef(false);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const title = titleForPath(pathname);
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;

    // Move focus to the new page for keyboard and screen-reader users, but not on first load.
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [pathname]);

  // Keep keyboard focus on the same control after the sidebar swaps between full and rail.
  useEffect(() => {
    if (!focusAfterToggle.current) return;
    focusAfterToggle.current = false;
    if (collapsed) expandButtonRef.current?.focus();
    else collapseButtonRef.current?.focus();
  }, [collapsed]);

  const toggleSidebar = (next: boolean) => {
    focusAfterToggle.current = true;
    setCollapsed(next);
  };

  const openDrawer = () => drawerRef.current?.showModal();
  const closeDrawer = () => drawerRef.current?.close();

  return (
    <div
      className={cn(
        'min-h-dvh md:grid md:grid-cols-[4.5rem_minmax(0,1fr)]',
        collapsed ? 'lg:grid-cols-[4.5rem_minmax(0,1fr)]' : 'lg:grid-cols-[17rem_minmax(0,1fr)]',
      )}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      {collapsed ? null : (
        <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-background px-4 py-4 lg:flex">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Link to="/" className="rounded-md px-3 py-1" aria-label={`${APP_NAME} — today`}>
              <BrandMark />
            </Link>
            <Button
              ref={collapseButtonRef}
              variant="ghost"
              size="icon"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              onClick={() => toggleSidebar(true)}
            >
              <PanelLeftClose aria-hidden="true" />
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            <SidebarNav idPrefix="sidebar" />
          </div>
          <SidebarFooter />
        </aside>
      )}

      {/* Icon rail: always on tablets, and on desktop when the sidebar is collapsed */}
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh flex-col items-center border-r bg-background py-5 md:flex',
          !collapsed && 'lg:hidden',
        )}
      >
        <Link to="/" className={cn('rounded-md p-1', collapsed ? 'mb-4' : 'mb-6')} aria-label={`${APP_NAME} — today`}>
          <BrandMark compact />
        </Link>
        {collapsed ? (
          <Button
            ref={expandButtonRef}
            variant="ghost"
            size="icon"
            className="mb-4 hidden lg:inline-flex"
            aria-label="Expand sidebar"
            title="Expand sidebar"
            onClick={() => toggleSidebar(false)}
          >
            <PanelLeftOpen aria-hidden="true" />
          </Button>
        ) : null}
        <div className="min-h-0 flex-1 [@media(max-height:840px)]:overflow-y-auto">
          <SidebarNav density="rail" idPrefix="rail" />
        </div>
        <div className="mt-4 flex flex-col items-center gap-1 border-t pt-4">
          <RailProfileLink profile={profile} />
          <SettingsNavItem density="rail" />
          <SignOutButton density="rail" />
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur-sm md:hidden">
        <Link to="/" className="rounded-md" aria-label={`${APP_NAME} — today`}>
          <BrandMark />
        </Link>
        <div className="flex items-center gap-1">
          <Link to="/dictionary" title="Dictionary" aria-label="Dictionary" className="grid size-10 place-items-center rounded-full border bg-card"><BookA className="size-4" aria-hidden /></Link>
          <Link to="/speaking/conversation" title="Conversation practice" aria-label="Conversation practice" className="grid size-10 place-items-center rounded-full bg-brand-subtle text-brand"><Mic className="size-4" aria-hidden /></Link>
          <Button ref={menuButtonRef} variant="ghost" size="icon" aria-label="Open navigation" aria-haspopup="dialog" onClick={openDrawer}>
            <Menu aria-hidden="true" />
          </Button>
        </div>
      </header>

      <dialog
        ref={drawerRef}
        aria-label="Navigation"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
        onClose={() => menuButtonRef.current?.focus()}
        className="m-0 h-dvh max-h-none w-[min(20rem,85vw)] max-w-none bg-background p-0 text-foreground backdrop:bg-black/50 md:hidden"
      >
        <div className="flex h-full flex-col px-4 py-4">
          <div className="mb-6 flex items-center justify-between pl-3">
            <BrandMark />
            <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={closeDrawer}>
              <X aria-hidden="true" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <SidebarNav onNavigate={closeDrawer} idPrefix="drawer" />
          </div>
          <SidebarFooter onNavigate={closeDrawer} />
        </div>
      </dialog>

      <main id="main" ref={mainRef} tabIndex={-1} className="min-w-0 outline-none">
        <div className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16 sm:px-8 sm:pt-12 lg:px-12">
          <UpdateBanner />
          <SessionBar />
          <Outlet />
        </div>
      </main>
    </div>
  );
}
