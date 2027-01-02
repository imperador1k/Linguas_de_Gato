import { describe, expect, it } from 'vitest';
import { studySchema, type Course, type DictationBatch } from '@ldg/shared';
import { batchKey, dictationHint, hasDuplicate, queue, record, withoutBatch } from './study';

const batch: DictationBatch = {
  id: 'de44c20e-7821-4f20-a243-481e82023fb0',
  situation: 'No aeroporto',
  level: 'C1',
  items: ['I missed my flight.', 'Can I rebook?', 'Which gate?'].map((phrase) => ({
    phrase,
    cue: 'Exemplo',
    transfer: 'Aplica o exemplo.',
  })),
};
const course: Course = { level: 'C1', goal: 'C2', reviews: {}, batches: [batch] };

describe('AI dictations', () => {
  it('isolates levels, includes stored sentences in the review queue and removes only their reviews', () => {
    const selection = batchKey(batch);
    const item = queue('en', course, 0, selection).next;
    expect(item.phrase).toBe(batch.items[0]?.phrase);
    const saved = record(record(course, 'fence', true, 1), item.id, true, 0);
    const plan = studySchema.parse(JSON.parse(JSON.stringify({ target: 'en', courses: { en: saved } })));
    const restored = plan.courses.en!;
    expect(queue('en', restored, 1).total).toBe(21);
    expect(queue('en', restored, 86400000).next.id).toBe(item.id);
    expect(queue('en', { ...restored, level: 'A1' }, 86400000).total).toBe(18);
    const cleaned = withoutBatch(restored, batch.id);
    expect(Object.keys(cleaned.reviews)).toEqual(['fence']);
    expect(queue('en', cleaned, 86400000).total).toBe(18);
  });
  it('avoids repeated items and gives a hint without showing the answer', () => {
    expect(hasDuplicate('en', course, batch)).toBe(true);
    expect(hasDuplicate('en', { ...course, batches: [] }, batch)).toBe(false);
    const hint = dictationHint('I miss my flight', 'I missed my flight.');
    expect(hint).toContain('2ª');
    expect(hint).not.toContain('missed');
    expect(dictationHint('How much more', 'How much?')).toContain('fim');
  });
});
