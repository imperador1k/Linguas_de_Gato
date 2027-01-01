import { expect, it } from 'vitest';
import { sceneLines } from './scene-range';

const cues = [0, 2000, 4000, 48000].map(startMs => ({ startMs, endMs: startMs + 2000, id: String(startMs), text: 'Example' }));

it('starts at the selected line and keeps complete lines within 45 seconds', () => {
  expect(sceneLines(cues, 1)).toEqual(cues.slice(1, 3));
  expect(sceneLines(cues, 3)).toEqual(cues.slice(3));
});

it('bounds a single long cue and excludes subtitles beyond the recording', () => {
  expect(sceneLines(cues, 2, 4500)[0]?.endMs).toBe(4500);
  expect(sceneLines(cues, 3, 4500)).toEqual([]);
  expect(sceneLines([{ ...cues[0]!, endMs: 90000 }], 0)[0]?.endMs).toBe(45000);
  expect(sceneLines([], 0)).toEqual([]);
});
