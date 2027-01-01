import type { SubtitleCue } from '@ldg/shared';

/** Finish on a subtitle boundary, keeping long gaps out of a short practice scene. */
export function sceneLines(cues: readonly SubtitleCue[], start: number, durationMs?: number) {
  const first = cues[start];
  if (!first) return [];
  const limit = Math.min(first.startMs + 45_000, durationMs ?? Infinity);
  const lines: SubtitleCue[] = [];
  for (let i = start; i < cues.length; i++) {
    const cue = cues[i]!;
    if (cue.startMs >= limit || (i > start && cue.endMs > limit)) break;
    lines.push({ ...cue, endMs: Math.min(limit, cue.endMs) });
  }
  return lines;
}
