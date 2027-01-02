import type { Lesson, Topic } from './topics';
import {
  DEFAULT_TARGET_LANGUAGE,
  STUDY_KEY,
  studySchema,
  type Course,
  type LanguageCode,
  type Study,
  type StudySkill,
} from '@ldg/shared';
import { useMemo, useSyncExternalStore } from 'react';
import { english } from './english';

type Pack = Record<Course['level'], readonly Lesson[]>;
const packs: Record<LanguageCode, Pack> = { en: english };
const event = 'study-changed';
function subscribe(listener: () => void) {
  window.addEventListener(event, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(event, listener);
    window.removeEventListener('storage', listener);
  };
}
function snapshot() {
  try {
    return localStorage.getItem(STUDY_KEY);
  } catch {
    return null;
  }
}
function parse(raw: string | null): Study {
  if (raw) return studySchema.parse(JSON.parse(raw));
  return { target: DEFAULT_TARGET_LANGUAGE, courses: {} };
}
function read(raw: string | null) {
  let study: Study;
  try {
    study = parse(raw);
  } catch {
    study = parse(null);
  }
  return { language: study.target, course: study.courses[study.target] };
}
export function useStudy() {
  const raw = useSyncExternalStore(subscribe, snapshot);
  return useMemo(() => read(raw), [raw]);
}
export function updateCourse(language: LanguageCode, change: (previous?: Course) => Course) {
  try {
    const study = parse(localStorage.getItem(STUDY_KEY));
    study.courses[language] = change(study.courses[language]);
    localStorage.setItem(STUDY_KEY, JSON.stringify(studySchema.parse(study)));
    window.dispatchEvent(new Event(event));
    return true;
  } catch {
    return false;
  }
}
function skillLevel(skill: StudySkill) {
  const course = read(snapshot()).course;
  const level = course?.assessment?.enabled ? course.assessment.levels[skill] : undefined;
  return level ?? course?.level ?? 'B2';
}
export function speakingLevel() {
  const level = skillLevel('Speaking');
  return level === 'Pre-A1' ? 'A1' : level;
}
export function generationLevel(skill: StudySkill) {
  const level = skillLevel(skill);
  return level === 'Pre-A1' || level === 'A1' || level === 'A2' ? 'B1' : level;
}
export function queue(language: LanguageCode, course: Course, now: number, topic?: Topic, extraIndex = 0) {
  const all = packs[language][course.level];
  const tasks = topic ? all.filter((t) => t.topic === topic) : all;
  const due = (id: string) => course.reviews[id]?.due ?? Infinity;
  const seen = tasks.filter((t) => course.reviews[t.id]).sort((a, b) => due(a.id) - due(b.id));
  const ready = seen.filter((t) => due(t.id) <= now);
  const next = ready[0] ?? tasks.find((t) => !course.reviews[t.id]) ?? seen[extraIndex % seen.length]!;
  const recalled = seen.filter((t) => (course.reviews[t.id]?.streak ?? 0) > 0).length;
  return {
    next,
    recalled,
    ready: ready.length,
    seen: seen.length,
    total: tasks.length,
    due: course.reviews[next.id]?.due,
  };
}
export function record(course: Course, id: string, independent: boolean, now: number): Course {
  const old = course.reviews[id];
  if (old && old.due > now) return course;
  const streak = old && independent ? Math.min(4, old.streak + 1) : 0;
  const due = now + [1, 3, 7, 14, 30][streak]! * 86400000;
  return { ...course, reviews: { ...course.reviews, [id]: { due, streak } } };
}
export function matches(answer: string, phrase: string) {
  const clean = (s: string) =>
    s
      .normalize('NFC')
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/[.!?,]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  return clean(answer) === clean(phrase);
}
