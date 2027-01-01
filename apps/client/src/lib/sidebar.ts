import { useSyncExternalStore } from 'react';

/** Keep in sync with `PREFERENCE_KEYS` in `@ldg/shared`. */
export const SIDEBAR_COLLAPSED_KEY = 'ldg.sidebar.collapsed';

export function parseSidebarCollapsed(raw: string | null): boolean {
  return raw === 'true';
}

function readPreference(): boolean {
  try {
    return parseSidebarCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY));
  } catch {
    // Storage may be blocked; the sidebar stays expanded.
    return false;
  }
}

/*
 * One shared store, so the sidebar button and Settings → Appearance show the
 * same state. Other tabs are followed through the storage event.
 */
let current: boolean | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): boolean {
  current ??= readPreference();
  return current;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SIDEBAR_COLLAPSED_KEY) return;
    current = readPreference();
    emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function setSidebarCollapsed(collapsed: boolean): void {
  current = collapsed;
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? 'true' : 'false');
  } catch {
    // Non-critical: the choice still applies for this session.
  }
  emit();
}

export function useSidebarCollapsed(): readonly [boolean, (next: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, getSnapshot, () => false);
  return [collapsed, setSidebarCollapsed] as const;
}
