import { forget, recordResult, remember, savedGoals } from '../speaking/milo-memory';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { BACKUP_LIMITS, BACKUP_STORE_NAMES, type ValidatedBackup } from '@ldg/shared';
import { describe, expect, it } from 'vitest';
import { loadLearningData } from '@/features/progress/storage/learning-repository';
import { APP_DB_NAME, openAppDatabase } from '@/lib/storage/app-database';
import { openDatabase } from '@/lib/storage/indexed-db';
// Schema-valid records shared with the engine's own tests.
import { NOW, SESSION, dictation, grammarSet, speakingAttempt, vocabularyEntry, writingAttempt } from '../../../../../packages/shared/src/learning/fixtures.test-helpers';
import { MediaTooLargeError, applyImport, createBackup, previewImport, readBackupFile, readEverything } from './backup-service';
import { IndexedDbListeningRepository } from '@/features/listening/storage/indexed-db-listening-repository';
import { newFileSession } from '@/features/listening/storage/listening-storage';
import { IndexedDbSpeakingRepository } from '@/features/speaking/storage/indexed-db-speaking-repository';
import { indexedDbVocabularyRepository } from '@/features/vocabulary/storage/vocabulary-repository';
import { finishRound, localQuestions, saveAnswer, startRound } from '@/features/vocabulary/trainer/trainer-service';
import { NO_PACK_FILTERS, vocabularyPackSchema } from '@ldg/shared';

const memoryStorage = () => {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), values };
};

function put(database: IDBDatabase, store: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(store, 'readwrite');
    transaction.objectStore(store).put(value);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

const fileSession = { ...SESSION, id: 'file-1', title: 'Local lecture', source: { kind: 'file' as const, fileName: 'lecture.mp3', fileSize: 5, lastModified: 1, mimeType: 'audio/mpeg', formatExtension: 'mp3', mediaKind: 'audio' as const, mediaStored: true } };
const recordedAttempt = { ...speakingAttempt('a1', NOW, [{ category: 'grammar', subcategory: 'preposition', original: 'depends of' }]), recording: { stored: true, mimeType: 'audio/webm' } };

async function seeded() {
  const database = await openAppDatabase(new IDBFactory());
  await put(database, 'sessions', SESSION);
  await put(database, 'sessions', fileSession);
  await put(database, 'transcripts', { sessionId: 's1', cues: [{ id: '1', startMs: 0, endMs: 1000, text: 'The weather is lovely today' }] });
  await put(database, 'dictation', dictation('1', 'The weather is lovely today', [{ at: NOW, answer: 'The weather is lovly today' }]));
  await put(database, 'speakingAttempts', recordedAttempt);
  await put(database, 'writingAttempts', writingAttempt('w1', NOW, [{ kind: 'error', category: 'grammar', original: 'more better' }]));
  await put(database, 'grammarSets', grammarSet('g1', NOW, 'inversion', ['right', 'wrong']));
  await put(database, 'vocabularyEntries', vocabularyEntry('e1', NOW, [{ at: NOW, rating: 'again' }]));
  await put(database, 'recommendationStates', { id: 'rec:prepositions', version: 1, status: 'dismissed', evidenceAt: NOW, updatedAt: NOW });
  await put(database, 'media', { sessionId: 'file-1', blob: new Blob(['audio'], { type: 'audio/mpeg' }) });
  await put(database, 'speakingRecordings', { attemptId: 'a1', blob: new Blob(['voice'], { type: 'audio/webm' }) });
  return database;
}

async function exported(database: IDBDatabase, includeMedia: boolean): Promise<ValidatedBackup> {
  const storage = memoryStorage();
  storage.setItem('ldg:theme', 'dark');
  const backup = await createBackup(database, { includeMedia, now: NOW, storage });
  const parsed = await readBackupFile(new Blob([backup.json]));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.backup;
}

const counts = async (database: IDBDatabase) => {
  const contents = await readEverything(database);
  return { ...Object.fromEntries(BACKUP_STORE_NAMES.map((name) => [name, contents.stores[name].length])), media: contents.media.length };
};

describe('export', () => {
  it('exports every store, preferences and counts, and lists omitted media explicitly', async () => {
    const database = await seeded();
    const backup = await createBackup(database, { includeMedia: false, now: NOW, storage: { getItem: (key) => (key === 'ldg:theme' ? 'dark' : null) } });
    const envelope = JSON.parse(backup.json);
    expect(envelope).toMatchObject({ format: 'linguas-de-gato-backup', schemaVersion: 1, exportedAt: NOW, app: { version: '0.1.0', databaseVersion: 7 } });
    expect(Object.keys(envelope.stores).sort()).toEqual([...BACKUP_STORE_NAMES].sort());
    expect(envelope.counts).toMatchObject({ sessions: 2, speakingAttempts: 1, recommendationStates: 1 });
    expect(envelope.preferences).toEqual({ 'ldg:theme': 'dark' });
    expect(envelope.media.included).toBe(false);
    expect(envelope.media.items).toEqual([]);
    expect(envelope.media.omitted.map((item: { key: string; label: string }) => [item.key, item.label])).toEqual(
      expect.arrayContaining([
        ['file-1', 'Listening session “Local lecture”'],
        ['a1', expect.stringContaining('Speaking recording')],
      ]),
    );
    expect(backup.fileName).toMatch(/^linguas-de-gato-backup-.*\.json$/);
  });

  it('embeds media as validated base64 when asked', async () => {
    const backup = await exported(await seeded(), true);
    expect(backup.media.map((item) => [item.store, item.key, item.size])).toEqual(expect.arrayContaining([['media', 'file-1', 5], ['speakingRecordings', 'a1', 5]]));
  });

  it('refuses to embed media beyond the limit and explains', async () => {
    const database = await openAppDatabase(new IDBFactory());
    await put(database, 'sessions', fileSession);
    await put(database, 'media', { sessionId: 'file-1', blob: new Blob([new Uint8Array(BACKUP_LIMITS.maxMediaItemBytes + 1)]) });
    await expect(createBackup(database, { includeMedia: true, storage: null })).rejects.toBeInstanceOf(MediaTooLargeError);
    // The alternative still works.
    await expect(createBackup(database, { includeMedia: false, storage: null })).resolves.toBeTruthy();
  });
});

describe('import', () => {
  it('restores everything into a fresh database, with media and preferences', async () => {
    const source = await seeded();
    const backup = await exported(source, true);
    const target = await openAppDatabase(new IDBFactory());
    const storage = memoryStorage();
    const preview = await previewImport(target, backup, 'merge');
    expect(preview.plan.totals.added).toBe(Object.values(backup.stores).reduce((sum, records) => sum + records.length, 0));
    const report = await applyImport(target, backup, 'merge', { storage });
    expect(report).toMatchObject({ mediaWritten: 2, preferencesApplied: 1, skippedInvalid: 0 });
    expect(await counts(target)).toEqual(await counts(source));
    expect(storage.values.get('ldg:theme')).toBe('dark');
    // The analytics read the restored data exactly as before.
    expect((await loadLearningData(target)).snapshot).toEqual((await loadLearningData(source)).snapshot);
  });

  it('clears media flags when the backup had no media and the fresh database has none', async () => {
    const backup = await exported(await seeded(), false);
    const target = await openAppDatabase(new IDBFactory());
    await applyImport(target, backup, 'merge', { storage: null });
    const contents = await readEverything(target);
    expect(contents.stores.sessions.find((record) => record.id === 'file-1')).toMatchObject({ source: { mediaStored: false } });
    expect(contents.stores.speakingAttempts[0]).toMatchObject({ recording: { stored: false } });
  });

  it('merge keeps newer local work and adds what is missing', async () => {
    const source = await seeded();
    const backup = await exported(source, false);
    const target = await openAppDatabase(new IDBFactory());
    const newerLocal = { ...writingAttempt('w1', NOW + 1000, []), updatedAt: NOW + 1000 };
    await put(target, 'writingAttempts', newerLocal);
    const report = await applyImport(target, backup, 'merge', { storage: null });
    expect(report.kept).toBe(1);
    const contents = await readEverything(target);
    expect(contents.stores.writingAttempts).toEqual([newerLocal]);
    expect(contents.stores.grammarSets).toHaveLength(1);
  });

  it('replace swaps the data, keeping media only for records the backup describes', async () => {
    const backup = await exported(await seeded(), false);
    const target = await seeded();
    await put(target, 'grammarSets', grammarSet('local-only', NOW, 'conditionals', ['right']));
    await put(target, 'sessions', { ...fileSession, id: 'file-2' });
    await put(target, 'media', { sessionId: 'file-2', blob: new Blob(['other']) });
    const preview = await previewImport(target, backup, 'replace');
    expect(preview.mediaToRemove).toBe(1);
    const report = await applyImport(target, backup, 'replace', { storage: null });
    expect(report.mediaRemoved).toBe(1);
    const contents = await readEverything(target);
    expect(contents.stores.grammarSets.map((record) => record.id)).toEqual(['g1']);
    expect(contents.media.map((item) => item.key).sort()).toEqual(['a1', 'file-1']);
    // Their records still claim the bytes, which are still there.
    expect(contents.stores.sessions.find((record) => record.id === 'file-1')).toMatchObject({ source: { mediaStored: true } });
  });

  it('rolls back completely when a write fails, leaving existing data untouched', async () => {
    const target = await seeded();
    const before = await readEverything(target);
    const backup = await exported(await seeded(), true);
    // A media item whose bytes do not match its declared size is rejected before anything is written.
    const damaged: ValidatedBackup = { ...backup, media: backup.media.map((item, index) => (index === 0 ? { ...item, size: item.size + 1 } : item)) };
    await expect(applyImport(target, damaged, 'replace', { storage: null })).rejects.toThrow(/damaged/);
    expect(await readEverything(target)).toEqual(before);

    // A failure inside the transaction aborts it as a whole.
    const unwritable: ValidatedBackup = { ...backup, stores: { ...backup.stores, grammarSets: [{ ...backup.stores.grammarSets[0]!, id: undefined as unknown as string }] } };
    await expect(applyImport(target, unwritable, 'replace', { storage: null })).rejects.toThrow();
    expect(await readEverything(target)).toEqual(before);
  });

  it('rejects corrupt, foreign, oversized and future files without touching the database', async () => {
    expect(await readBackupFile(new Blob(['{not json']))).toMatchObject({ ok: false, error: expect.stringContaining('not valid JSON') });
    expect(await readBackupFile(new Blob([JSON.stringify({ hello: 'world' })]))).toMatchObject({ ok: false });
    expect(await readBackupFile(new Blob([]))).toMatchObject({ ok: false, error: expect.stringContaining('empty') });
    const huge = { size: BACKUP_LIMITS.maxFileBytes + 1, text: async () => '{}' } as unknown as Blob;
    expect(await readBackupFile(huge)).toMatchObject({ ok: false, error: expect.stringContaining('larger') });
    const future = JSON.parse((await createBackup(await openAppDatabase(new IDBFactory()), { includeMedia: false, storage: null })).json);
    expect(await readBackupFile(new Blob([JSON.stringify({ ...future, schemaVersion: 99 })]))).toMatchObject({ ok: false, error: expect.stringContaining('newer version') });
  });
});

describe('database migration v5 → v7', () => {
  it('adds the learning stores without touching existing records', async () => {
    const factory = new IDBFactory();
    const v5 = await openDatabase({
      name: APP_DB_NAME,
      version: 5,
      factory,
      upgrade: (database) => {
        for (const name of ['sessions', 'speakingAttempts', 'speakingTopics', 'writingTasks', 'grammarSets', 'readingTexts', 'vocabularyPracticeSets']) database.createObjectStore(name, { keyPath: 'id' });
        database.createObjectStore('transcripts', { keyPath: 'sessionId' });
        database.createObjectStore('media', { keyPath: 'sessionId' });
        database.createObjectStore('dictation', { keyPath: ['sessionId', 'cueId'] });
        database.createObjectStore('speakingRecordings', { keyPath: 'attemptId' });
        database.createObjectStore('listeningExercises', { keyPath: 'id' }).createIndex('bySession', 'sessionId', { unique: false });
        database.createObjectStore('writingDrafts', { keyPath: 'taskId' });
        database.createObjectStore('writingAttempts', { keyPath: 'id' }).createIndex('byTask', 'taskId', { unique: false });
        database.createObjectStore('readingQuestionSets', { keyPath: 'id' }).createIndex('byText', 'textId', { unique: false });
        database.createObjectStore('vocabularyEntries', { keyPath: 'id' }).createIndex('byKey', 'key', { unique: false });
      },
    });
    await put(v5, 'sessions', SESSION);
    await put(v5, 'speakingAttempts', recordedAttempt);
    await put(v5, 'speakingRecordings', { attemptId: 'a1', blob: new Blob(['voice']) });
    await put(v5, 'writingAttempts', writingAttempt('w1', NOW, []));
    await put(v5, 'grammarSets', grammarSet('g1', NOW, 'inversion', ['right']));
    await put(v5, 'vocabularyEntries', vocabularyEntry('e1', NOW, []));
    v5.close();

    const database = await openAppDatabase(factory);
    expect(database.version).toBe(7);
    expect([...database.objectStoreNames]).toEqual(expect.arrayContaining(['recommendationStates', 'trainingSessions', 'miloFacts']));
    const data = await loadLearningData(database);
    expect(data.snapshot.listeningSessions).toEqual([SESSION]);
    expect(data.snapshot.speakingAttempts).toEqual([recordedAttempt]);
    expect(data.snapshot.writingAttempts).toHaveLength(1);
    expect(data.snapshot.grammarSets).toHaveLength(1);
    expect(data.snapshot.vocabularyEntries).toHaveLength(1);
    expect(data).toMatchObject({ recommendationStates: [], trainingSessions: [], unreadable: 0 });
    expect((await readEverything(database)).media).toHaveLength(1);
    database.close();
  });
});

describe('media kept by M8 flows', () => {
  const accepted = { format: { extension: 'mp3', label: 'MP3', kind: 'audio', mimeTypes: ['audio/mpeg'], playable: true, transcribable: true }, kind: 'audio' } as const;

  async function keptMedia(factory: IDBFactory) {
    const listening = await IndexedDbListeningRepository.open(factory);
    const speaking = await IndexedDbSpeakingRepository.open(factory);
    const session = newFileSession(new File(['lecture-audio'], 'lecture.mp3', { type: 'audio/mpeg' }), accepted, NOW);
    await listening.createSession(session, undefined, new Blob(['lecture-audio'], { type: 'audio/mpeg' }));
    await speaking.putAttempt(speakingAttempt('kept', NOW, []), new Blob(['my-voice'], { type: 'audio/webm' }));
    return { session, close: () => (listening.close(), speaking.close()) };
  }

  it('round-trips kept audio and recordings: restored sessions play and say so', async () => {
    const sourceFactory = new IDBFactory();
    const { session, close } = await keptMedia(sourceFactory);
    const backup = await exported(await openAppDatabase(sourceFactory), true);
    close();
    expect(backup.media.map((item) => item.store).sort()).toEqual(['media', 'speakingRecordings']);

    const targetFactory = new IDBFactory();
    await applyImport(await openAppDatabase(targetFactory), backup, 'merge', { storage: null });
    const listening = await IndexedDbListeningRepository.open(targetFactory);
    const speaking = await IndexedDbSpeakingRepository.open(targetFactory);
    expect(await listening.reconcileMedia(session.id)).toMatchObject({ present: true, repaired: null, session: { source: { mediaStored: true } } });
    expect(await (await listening.getMedia(session.id))?.text()).toBe('lecture-audio');
    expect(await speaking.reconcileRecording('kept')).toMatchObject({ present: true, repaired: null });
    expect(await (await speaking.getRecording('kept'))?.text()).toBe('my-voice');
    listening.close();
    speaking.close();
  });

  it('lists the left-out media and restores the records as needing the file, never as saved', async () => {
    const sourceFactory = new IDBFactory();
    const { session, close } = await keptMedia(sourceFactory);
    const backup = await exported(await openAppDatabase(sourceFactory), false);
    close();
    expect(backup.media).toEqual([]);

    const targetFactory = new IDBFactory();
    await applyImport(await openAppDatabase(targetFactory), backup, 'merge', { storage: null });
    const listening = await IndexedDbListeningRepository.open(targetFactory);
    const speaking = await IndexedDbSpeakingRepository.open(targetFactory);
    // The import already cleared the flags, so nothing needs repairing and nothing claims to be saved.
    expect(await listening.reconcileMedia(session.id)).toMatchObject({ present: false, repaired: null, session: { source: { mediaStored: false } } });
    expect(await speaking.reconcileRecording('kept')).toMatchObject({ present: false, repaired: null, attempt: { recording: { stored: false } } });
    listening.close();
    speaking.close();
  });

  it('reports the omitted media in the export envelope', async () => {
    const factory = new IDBFactory();
    const { close } = await keptMedia(factory);
    const result = await createBackup(await openAppDatabase(factory), { includeMedia: false, now: NOW, storage: null });
    close();
    expect(result.envelope.media.omitted.map((item) => item.store).sort()).toEqual(['media', 'speakingRecordings']);
    expect(result.envelope.media.omitted.find((item) => item.store === 'media')?.label).toContain('lecture.mp3');
  });
});

describe('Vocabulary Trainer records', () => {
  it('round-trip through a backup: local rounds and library words restore intact, AI sets untouched', async () => {
    const packFiles = import.meta.glob<unknown>('../../../public/content/vocabulary/en/demo-everyday.json', { eager: true, import: 'default' });
    const pack = vocabularyPackSchema.parse(Object.values(packFiles)[0]);
    const source = await seeded();
    const repository = indexedDbVocabularyRepository(source);
    const round = (await startRound(repository, { pack, filters: NO_PACK_FILTERS, mode: 'context', count: 3, collection: [], now: NOW, seed: 'backup' }))!;
    for (const question of localQuestions(round)) await saveAnswer(repository, round.id, { kind: 'typed', questionId: question.id, text: question.answer, hints: ['length'], answeredAt: NOW }, NOW);
    await finishRound(repository, round.id, pack, NOW);

    const backup = await exported(source, false);
    expect(backup.stores.vocabularyPracticeSets.some((set) => (set as { model?: string }).model === 'local')).toBe(true);
    const target = await openAppDatabase(new IDBFactory());
    const report = await applyImport(target, backup, 'merge', { storage: null });
    expect(report.skippedInvalid).toBe(0);
    const restored = indexedDbVocabularyRepository(target);
    expect(await restored.practiceSets.get(round.id)).toEqual(await repository.practiceSets.get(round.id));
    const libraryEntries = (await restored.entries.list()).filter((entry) => entry.senses.some((sense) => sense.source.kind === 'library'));
    expect(libraryEntries).toHaveLength(3);
    expect(await counts(target)).toEqual(await counts(source).then((value) => ({ ...value, media: 0 })));
  });
});

describe('personal dictionary meanings', () => {
  it('keeps senses separate, ignores repeat saves after an update and restores the original context', async () => {
    const { fixtureDictionary } = await import('../dictionary/dictionary-entries.test-helpers');
    const { saveMeaning } = await import('../dictionary/save-meaning');
    const { entries, manifest } = await fixtureDictionary();
    const entry = entries.get('en:book:noun')!;
    const sense = entry.senses[0]!;
    const db = await openAppDatabase(new IDBFactory());
    const repository = indexedDbVocabularyRepository(db);
    const reading = { textId: 'original', sentence: 'I opened the book.' };
    const first = await saveMeaning(repository, { manifest, entry, sense, reading });
    expect(first.duplicate).toBe(false);
    const duplicate = await saveMeaning(repository, { manifest: { ...manifest, version: '2.0.0' }, entry, sense: { ...sense, definition: 'Updated definition' } });
    expect(duplicate).toEqual({ id: first.id, duplicate: true });
    const another = await saveMeaning(repository, { manifest, entry, sense: { ...sense, id: 's99', definition: 'Another meaning' } });
    expect(another).toEqual({ id: first.id, duplicate: false });
    await expect(saveMeaning(repository, { manifest, entry, sense: { ...sense, id: 's98' } }, 'unrelated')).rejects.toThrow('translation');
    const target = await openAppDatabase(new IDBFactory());
    await applyImport(target, await exported(db, false), 'merge', { storage: null });
    const restored = await indexedDbVocabularyRepository(target).entries.get(first.id);
    expect(restored?.senses).toHaveLength(2);
    expect(restored?.senses[0]).toMatchObject({
      dictionaryMeaning: sense.definition, context: reading.sentence, translations: [],
      source: { kind: 'dictionary', entryId: entry.id, senseId: sense.id, dictionaryVersion: manifest.version, readingTextId: reading.textId },
    });
    db.close();
    target.close();
  });
});

it('restores opted-in Milo goals and ratings without chat, double counting or changing meaning recall', async () => {
  const db = await openAppDatabase(new IDBFactory());
  const repo = indexedDbVocabularyRepository(db);
  const review = {
    phrase: 'last night', meaning: 'ontem à noite', example: 'It rained last night.',
    notes: [{ kind: 'correction' as const, quote: 'private line', revision: 'private revision', reason: 'private reason' }],
  };
  const target = { kind: 'grammar' as const, focus: 'simple past' };
  const entry = await remember(repo, review, target, NOW);
  await remember(repo, review, target, NOW);
  const goals = savedGoals(await repo.entries.list());
  expect(goals).toHaveLength(1);
  const goal = goals[0]!;
  const day = 86_400_000;
  expect(goal.schedule.dueAt).toBe(NOW + 3 * day);
  expect(await recordResult(repo, goal, 'retry', NOW + 3 * day)).toBe(NOW + 4 * day);
  await expect(recordResult(repo, goal, 'used', NOW + 3 * day)).rejects.toThrow();
  const backup = await exported(db, false);
  expect(JSON.stringify(backup.stores)).not.toContain('private');
  const fresh = await openAppDatabase(new IDBFactory());
  await applyImport(fresh, backup, 'merge', { storage: null });
  const restored = indexedDbVocabularyRepository(fresh);
  const [next] = savedGoals((await loadLearningData(fresh)).snapshot.vocabularyEntries);
  expect(next!.schedule.history).toHaveLength(1);
  expect(await recordResult(restored, next!, 'used', NOW + 4 * day)).toBe(NOW + 7 * day);
  await forget(restored, next!);
  expect(savedGoals(await restored.entries.list())).toHaveLength(0);
  expect((await restored.entries.get(entry.id))?.review).toEqual(entry.review);
});

it('upgrades a v6 profile, keeps vocabulary and restores only validated personal memories', async () => {
  const factory = new IDBFactory();
  const { upgradeAppDatabase } = await import('@/lib/storage/app-database');
  const previous = await openDatabase({
    name: APP_DB_NAME, version: 6, factory,
    upgrade(db) {
      upgradeAppDatabase(db, 0);
      db.deleteObjectStore('miloFacts');
    },
  });
  await put(previous, 'vocabularyEntries', vocabularyEntry('before', NOW, []));
  previous.close();
  const db = await openAppDatabase(factory);
  expect((await readEverything(db)).stores.vocabularyEntries).toHaveLength(1);
  const old = await createBackup(db, { includeMedia: false, storage: null });
  const legacy = JSON.parse(old.json);
  delete legacy.stores.miloFacts;
  delete legacy.counts.miloFacts;
  legacy.app.databaseVersion = 6;
  expect(await readBackupFile(new Blob([JSON.stringify(legacy)]))).toMatchObject({ ok: true, backup: { stores: { miloFacts: [] } } });
  const fact = { id: 'name', value: 'Miguel', updatedAt: NOW };
  await put(db, 'miloFacts', fact);
  await put(db, 'miloFacts', { id: 'age', value: 'invalid', updatedAt: NOW });
  const backup = await exported(db, false);
  expect(backup.stores.miloFacts).toEqual([fact]);
  const fresh = await openAppDatabase(new IDBFactory());
  await applyImport(fresh, backup, 'merge', { storage: null });
  expect((await readEverything(fresh)).stores.miloFacts).toEqual([fact]);
});
