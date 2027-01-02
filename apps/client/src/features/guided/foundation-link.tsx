import type { StudySkill } from '@ldg/shared';
import { Link } from 'react-router';
import { foundationPath, needsFoundation } from './path';
import { useStudy } from './study';

export function FoundationLink({ skill }: { skill: StudySkill }) {
  const { course } = useStudy();
  const assessed = course?.assessment?.enabled ? course.assessment.levels[skill] : undefined;
  const level = assessed ?? course?.level;
  if (!needsFoundation(level)) return null;
  return (
    <p lang="pt-PT" className="rounded-lg border bg-brand-subtle p-3 text-sm">
      Este gerador começa em B1.{' '}
      <Link to={foundationPath(skill)} target="_blank" rel="noopener" className="font-medium underline">
        Praticar frases de nível {level} noutro separador
      </Link>
    </p>
  );
}
