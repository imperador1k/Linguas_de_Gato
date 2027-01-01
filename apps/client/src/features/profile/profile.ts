import { useSyncExternalStore } from 'react';

/**
 * A local profile: a display name and a small photo. It is not an account —
 * it lives only in this browser's local storage and is never sent to the server.
 */
export const PROFILE_STORAGE_KEY = 'ldg.profile';
export const PROFILE_NAME_MAX = 40;
export const PROFILE_PHOTO_SIZE = 256;
export const PROFILE_PHOTO_MAX_FILE_BYTES = 5 * 1024 * 1024;
/** Kept under BACKUP_LIMITS.maxPreferenceChars so backups include it. */
export const PROFILE_PHOTO_MAX_CHARS = 60_000;

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const PHOTO_DATA_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export interface LocalProfile {
  readonly name: string;
  readonly photo: string | null;
}

export const EMPTY_PROFILE: LocalProfile = { name: '', photo: null };

export class ProfilePhotoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProfilePhotoError';
  }
}

export function sanitiseProfileName(value: string): string {
  return value.replace(/\s+/g, ' ').slice(0, PROFILE_NAME_MAX);
}

export function displayName(profile: LocalProfile): string {
  return profile.name.trim();
}

export function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const firstWord = words[0];
  if (!firstWord) return '';
  const first = Array.from(firstWord)[0] ?? '';
  const lastWord = words.length > 1 ? words[words.length - 1] : null;
  const last = lastWord ? (Array.from(lastWord)[0] ?? '') : '';
  return (first + last).toLocaleUpperCase();
}

/** Validates whatever is in storage or a backup; damaged values fall back to empty fields. */
export function parseProfile(raw: string | null): LocalProfile {
  if (!raw) return EMPTY_PROFILE;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY_PROFILE;
  }
  if (typeof parsed !== 'object' || parsed === null) return EMPTY_PROFILE;
  const record = parsed as Record<string, unknown>;
  const name = typeof record.name === 'string' ? sanitiseProfileName(record.name) : '';
  const photo =
    typeof record.photo === 'string' && record.photo.length <= PROFILE_PHOTO_MAX_CHARS && PHOTO_DATA_URL.test(record.photo) ? record.photo : null;
  return { name, photo };
}

function readProfile(): LocalProfile {
  try {
    return parseProfile(window.localStorage.getItem(PROFILE_STORAGE_KEY));
  } catch {
    return EMPTY_PROFILE;
  }
}

let current: LocalProfile | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): LocalProfile {
  current ??= readProfile();
  return current;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== PROFILE_STORAGE_KEY) return;
    current = readProfile();
    emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Writes only when storage accepts the value; returns false when it couldn't be saved. */
function persist(next: LocalProfile): boolean {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  current = next;
  emit();
  return true;
}

export function setProfileName(name: string): boolean {
  return persist({ ...getSnapshot(), name: sanitiseProfileName(name) });
}

export function setProfilePhoto(photo: string | null): boolean {
  if (photo !== null && (photo.length > PROFILE_PHOTO_MAX_CHARS || !PHOTO_DATA_URL.test(photo))) return false;
  return persist({ ...getSnapshot(), photo });
}

export function useProfile() {
  const profile = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_PROFILE);
  return { profile, setName: setProfileName, setPhoto: setProfilePhoto };
}

function fillColour(): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue('--card').trim();
}

async function decodeImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall through to the <img> decoder.
    }
  }
  // A data URL rather than a blob URL: the page CSP allows data: images but not blob:.
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.decoding = 'async';
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('decode'));
    image.src = dataUrl;
  });
  return image;
}

/**
 * Turns a chosen image into a small square data URL: centre-cropped, resized
 * and re-encoded so it fits comfortably in local storage and backups.
 */
export async function profilePhotoFileToDataUrl(file: File): Promise<string> {
  if (!(ACCEPTED_TYPES as readonly string[]).includes(file.type)) throw new ProfilePhotoError('Choose a JPEG, PNG or WebP image.');
  if (file.size > PROFILE_PHOTO_MAX_FILE_BYTES) throw new ProfilePhotoError('That image is over 5 MB. Choose a smaller one.');

  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decodeImage(file);
  } catch {
    throw new ProfilePhotoError('This image could not be read. Choose another file.');
  }

  try {
    const width = source.width;
    const height = source.height;
    if (width === 0 || height === 0) throw new ProfilePhotoError('This image could not be read. Choose another file.');
    const side = Math.min(width, height);
    const sx = Math.round((width - side) / 2);
    const sy = Math.round((height - side) / 2);

    const canvas = document.createElement('canvas');
    canvas.width = PROFILE_PHOTO_SIZE;
    canvas.height = PROFILE_PHOTO_SIZE;
    const context = canvas.getContext('2d');
    if (!context) throw new ProfilePhotoError('This image could not be saved. Try another file.');
    context.imageSmoothingQuality = 'high';
    const background = fillColour();
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, PROFILE_PHOTO_SIZE, PROFILE_PHOTO_SIZE);
    }
    context.drawImage(source, sx, sy, side, side, 0, 0, PROFILE_PHOTO_SIZE, PROFILE_PHOTO_SIZE);

    for (const quality of [0.85, 0.65, 0.5]) {
      const webp = canvas.toDataURL('image/webp', quality);
      const candidate = webp.startsWith('data:image/webp;') ? webp : canvas.toDataURL('image/jpeg', quality);
      if (candidate.length <= PROFILE_PHOTO_MAX_CHARS && PHOTO_DATA_URL.test(candidate)) return candidate;
    }
    throw new ProfilePhotoError('This image could not be saved. Try a simpler image.');
  } finally {
    if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) source.close();
  }
}
