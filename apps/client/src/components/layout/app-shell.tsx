import { AccountMenu } from './account-menu';
import { SessionBar } from '@/features/daily/daily-plan';
import { BookA, Mic, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, Outlet, useLocation, useNavigation } from 'react-router';
import { titleForPath } from '@/app/modules';
import { Button } from '@/components/ui/button';
import { useSidebarCollapsed } from '@/lib/sidebar';
import { cn } from '@/lib/utils';
import { BrandMark } from './brand-mark';
import { SidebarNav } from './sidebar-nav';
import { UpdateBanner } from './update-banner';

const APP_NAME = 'Linguas de Gato';
/**
 * Layout by width:
 * - ≥ 1024 px: full sidebar with group labels, collapsible to the icon rail;
 * - 768–1023 px (tablets): slim icon rail with tooltips, so the content keeps its width;
 * - < 768 px: top bar and a navigation drawer (native <dialog>: focus is contained,
 *   Escape closes it, and focus returns to the menu button).
 */
export function AppShell() {
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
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

  // Never leave an invisible modal blocking the page after rotating a tablet.
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)');
    const closeOnResize = () => {
      const drawer = drawerRef.current;
      if (!desktop.matches || !drawer?.open) return;
      drawer.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(dialog => dialog.close());
      drawer.close();
    };
    desktop.addEventListener('change', closeOnResize);
    return () => desktop.removeEventListener('change', closeOnResize);
  }, []);

  const openDrawer = () => drawerRef.current?.showModal();
  const closeDrawer = () => drawerRef.current?.close();

  return (
    <div
      className={cn(
        'min-h-dvh md:grid md:grid-cols-[4.5rem_minmax(0,1fr)]',
        collapsed ? 'lg:grid-cols-[4.5rem_minmax(0,1fr)]' : 'lg:grid-cols-[17rem_minmax(0,1fr)]',
      )}
    >
      {navigation.state === 'loading' && <div role="status" className="route-wait milo-track fixed inset-x-0 top-0 z-50 h-1"><span className="sr-only">Loading page</span></div>}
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
          <AccountMenu />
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
        <AccountMenu rail />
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
        className="m-0 h-dvh max-h-none w-[min(20rem,85vw)] max-w-none bg-background p-0 text-foreground md:hidden"
      >
        <div className="flex h-full flex-col px-4 py-4">
          <div className="mb-4 flex items-center justify-between pl-3">
            <BrandMark />
            <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={closeDrawer}>
              <X aria-hidden="true" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <SidebarNav onNavigate={closeDrawer} idPrefix="drawer" />
          </div>
          <AccountMenu onNavigate={closeDrawer} />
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
