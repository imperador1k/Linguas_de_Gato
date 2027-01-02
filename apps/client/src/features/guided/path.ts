import { STUDY_SKILLS, type Course, type StudySkill, type StudyLevel } from '@ldg/shared';

export function needsFoundation(level?: StudyLevel) {
  return level === 'Pre-A1' || level === 'A1' || level === 'A2';
}

export function foundationPath(skill: StudySkill) {
  const listen = skill === 'Listening' || skill === 'Writing';
  return '/practice?skill=' + skill + (listen ? '&mode=dictation' : '');
}

// A link never sets a level. Resolve it from the current profile on every visit.
export function practiceCourse(course: Course | undefined, requested: string | null) {
  const skill = STUDY_SKILLS.find((s) => s === requested);
  const level = skill && course?.assessment?.enabled && course.assessment.levels[skill];
  if (!course || !level || !needsFoundation(level) || course.level === level) return course;
  return { ...course, level };
}

export const weekPath = '/practice?mode=week';
export function nextWeekDay(course?: Course) {
  const count = course?.firstWeek?.results.length ?? 0;
  return course?.level === 'Pre-A1' && count < 21 ? Math.floor(count / 3) + 1 : undefined;
}
