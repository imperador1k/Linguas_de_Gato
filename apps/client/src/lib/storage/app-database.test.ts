import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { APP_DB_NAME, APP_DB_VERSION, STORES, upgradeAppDatabase } from './app-database';
import { openDatabase } from './indexed-db';

describe('app database migrations', () => {
  it('adds Milo facts to a v6 database without removing existing data', async () => {
    const factory = new IDBFactory();
    const name = `${APP_DB_NAME}-milo-migration`;
    const previous = await openDatabase({
      name,
      version: 6,
      factory,
      upgrade: database => {
        database.createObjectStore(STORES.trainingSessions, { keyPath: 'id' });
      },
    });
    await new Promise<void>((resolve, reject) => {
      const request = previous.transaction(STORES.trainingSessions, 'readwrite')
        .objectStore(STORES.trainingSessions).put({ id: 'existing-session' });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
    previous.close();

    const upgraded = await openDatabase({
      name,
      version: APP_DB_VERSION,
      upgrade: upgradeAppDatabase,
      factory,
    });
    expect(upgraded.objectStoreNames.contains(STORES.miloFacts)).toBe(true);
    const existing = await new Promise<unknown>((resolve, reject) => {
      const request = upgraded.transaction(STORES.trainingSessions)
        .objectStore(STORES.trainingSessions).get('existing-session');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    expect(existing).toEqual({ id: 'existing-session' });
    upgraded.close();
  });
});
