import { useState } from 'react';
import type { PublicUser } from '../types';

interface AvatarProps {
  user?: Pick<PublicUser, 'name' | 'avatar' | 'avatarColor' | 'isOnline'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnline?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs rounded-lg',
  sm: 'w-9 h-9 text-sm rounded-xl',
  md: 'w-10 h-10 text-sm rounded-xl',
  lg: 'w-14 h-14 text-lg rounded-2xl',
  xl: 'w-28 h-28 md:w-32 md:h-32 text-3xl rounded-3xl',
};

export function Avatar({ user, size = 'md', showOnline = false, className = '' }: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const name = user?.name || 'مستخدم';
  const initial = name.trim().charAt(0) || 'د';
  const bg = user?.avatarColor || '#15803D';
  const hasImage = Boolean(user?.avatar) && !imgError;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {hasImage ? (
        <img
          src={user!.avatar}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${SIZE_CLASSES[size]} object-cover border border-black/10 dark:border-white/10`}
        />
      ) : (
        <div
          style={{ backgroundColor: bg }}
          className={`${SIZE_CLASSES[size]} flex items-center justify-center font-bold text-white select-none border border-black/10 dark:border-white/10`}
          aria-label={name}
        >
          {initial}
        </div>
      )}
      {showOnline && user?.isOnline && (
        <span
          className="absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full bg-[#16A34A] ring-2 ring-white dark:ring-[#141618]"
          title="متصل الآن"
        />
      )}
    </div>
  );
}
