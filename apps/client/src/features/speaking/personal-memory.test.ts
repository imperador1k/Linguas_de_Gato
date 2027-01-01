import { expect, it } from 'vitest';
import { sharedFacts } from './personal-memory';

it('omits storage metadata and stops sending an age after one year', () => {
  const age = { id: 'age', value: '21' } as const;
  const name = { id: 'name', value: 'Miguel' } as const;
  const saved = [{ ...age, updatedAt: 0 }, { ...name, updatedAt: 0 }];
  expect(sharedFacts(saved, 0)).toEqual([age, name]);
  expect(sharedFacts(saved, 365 * 86_400_000)).toEqual([name]);
});
