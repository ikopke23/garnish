import { ReactNode } from 'react';
import { Avatar } from '../Avatar';
import { Skeleton } from '@/components/ui/skeleton';

interface ProfileHeaderProps {
  name: string | undefined;
  createdAt: string | undefined;
  eyebrow: string;
  loading: boolean;
  /** Optional label under the "Member since" line. */
  badge?: ReactNode;
  /** Optional controls on the right of the header. */
  actions?: ReactNode;
}

export default function ProfileHeader({ name, createdAt, eyebrow, loading, badge, actions }: ProfileHeaderProps) {
  return (
    <header className="flex items-center gap-5 mb-8">
      {loading ? (
        <>
          <Skeleton className="h-[74px] w-[74px] rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
        </>
      ) : (
        <>
          <Avatar name={name || '?'} size={74} ring />
          {/* min-w-0 lets the text column shrink so long names wrap instead of
              pushing the actions off screen. */}
          <div className="flex-1 min-w-0">
            {/* Page-level eyebrow */}
            <p style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 10.5, letterSpacing: '1.6px', textTransform: 'uppercase', color: 'var(--g-muted)', marginBottom: 4 }}>
              {eyebrow}
            </p>
            <h1 className="break-words" style={{ fontFamily: 'Cinzel, serif', fontSize: 26, fontWeight: 600, margin: 0, textWrap: 'balance' }}>
              {name}
            </h1>
            <p style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 12, color: 'var(--g-muted)', marginTop: 2 }}>
              Member since {createdAt ? new Date(createdAt).getFullYear() : '—'}
            </p>
            {badge && <div style={{ marginTop: 6 }}>{badge}</div>}
          </div>
          {actions}
        </>
      )}
    </header>
  );
}
