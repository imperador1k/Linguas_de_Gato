import { describe, expect, it } from 'vitest';
import { parseSidebarCollapsed } from './sidebar';

describe('sidebar preference', () => {
  it('reads only an explicit true as collapsed', () => {
    expect(parseSidebarCollapsed('true')).toBe(true);
    expect(parseSidebarCollapsed('false')).toBe(false);
    expect(parseSidebarCollapsed(null)).toBe(false);
    expect(parseSidebarCollapsed('1')).toBe(false);
  });
});
