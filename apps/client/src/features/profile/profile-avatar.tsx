import { UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { initialsFor, type LocalProfile } from './profile';

const FRAME_SIZES = {
  sm: 'size-8 text-[0.6875rem]',
  md: 'size-9 text-xs',
  lg: 'size-16 text-lg',
} as const;

const ICON_SIZES = {
  sm: 'size-4',
  md: 'size-[1.125rem]',
  lg: 'size-7',
} as const;

/** Decorative round avatar: the photo if set, otherwise initials, otherwise a neutral person icon. */
export function ProfileAvatar({ profile, size = 'md', className }: { profile: LocalProfile; size?: keyof typeof FRAME_SIZES; className?: string }) {
  const initials = initialsFor(profile.name);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-brand-subtle font-medium text-brand',
        FRAME_SIZES[size],
        className,
      )}
    >
      {profile.photo ? (
        <img src={profile.photo} alt="" className="size-full object-cover" />
      ) : initials ? (
        <span>{initials}</span>
      ) : (
        <UserRound className={ICON_SIZES[size]} strokeWidth={1.75} />
      )}
    </span>
  );
}
