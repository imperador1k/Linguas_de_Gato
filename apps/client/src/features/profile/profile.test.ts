import { describe, expect, it } from 'vitest';
import { EMPTY_PROFILE, PROFILE_NAME_MAX, PROFILE_PHOTO_MAX_CHARS, displayName, initialsFor, parseProfile, sanitiseProfileName } from './profile';

const PHOTO = 'data:image/webp;base64,AAAA';

describe('local profile', () => {
  it('parses a valid stored profile', () => {
    expect(parseProfile(JSON.stringify({ name: 'Ana Silva', photo: PHOTO }))).toEqual({ name: 'Ana Silva', photo: PHOTO });
  });

  it('falls back to empty fields for damaged or foreign values', () => {
    expect(parseProfile(null)).toEqual(EMPTY_PROFILE);
    expect(parseProfile('not json')).toEqual(EMPTY_PROFILE);
    expect(parseProfile('[]')).toEqual(EMPTY_PROFILE);
    expect(parseProfile(JSON.stringify({ name: 42, photo: 'https://example.com/a.png' }))).toEqual(EMPTY_PROFILE);
    expect(parseProfile(JSON.stringify({ name: 'Ana', photo: 'data:image/svg+xml;base64,AAAA' }))).toEqual({ name: 'Ana', photo: null });
    expect(parseProfile(JSON.stringify({ name: 'Ana', photo: 'data:image/png;base64,' + 'A'.repeat(PROFILE_PHOTO_MAX_CHARS) }))).toEqual({ name: 'Ana', photo: null });
  });

  it('caps the display name and collapses whitespace', () => {
    expect(sanitiseProfileName('  Ana   Maria  ')).toBe(' Ana Maria ');
    expect(sanitiseProfileName('x'.repeat(PROFILE_NAME_MAX + 10))).toHaveLength(PROFILE_NAME_MAX);
    expect(displayName({ ...EMPTY_PROFILE, name: ' Ana ' })).toBe('Ana');
  });

  it('builds avatar initials from the first and last words', () => {
    expect(initialsFor('Ana Silva')).toBe('AS');
    expect(initialsFor('  ana  ')).toBe('A');
    expect(initialsFor('Ana Maria Silva')).toBe('AS');
    expect(initialsFor('   ')).toBe('');
    expect(initialsFor('Élia Óscar')).toBe('ÉÓ');
  });
});
