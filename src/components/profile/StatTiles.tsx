import { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

interface StatTileRowProps {
  /** Number of equal-width cells in the row. */
  columns: number;
  className?: string;
  children: ReactNode;
}

/** Bordered row of stat cells with dividers between them. */
export function StatTileRow({ columns, className = '', children }: StatTileRowProps) {
  return (
    <div
      className={`grid divide-x border rounded-md ${className}`}
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        borderColor: 'var(--g-border)',
        borderRadius: 6,
      }}
    >
      {children}
    </div>
  );
}

interface StatTileProps {
  label: string;
  value: ReactNode;
  loading?: boolean;
}

/** One cell: a large Cinzel number over a small uppercase label. */
export function StatTile({ label, value, loading = false }: StatTileProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center p-4 gap-1">
        <Skeleton className="h-7 w-12" />
        <Skeleton className="h-3 w-16" />
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center p-4 min-w-0">
      <span style={{ fontFamily: 'Cinzel, serif', fontSize: 22, fontWeight: 600, color: 'var(--g-primary)' }}>
        {value}
      </span>
      <span className="text-center" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--g-muted)' }}>
        {label}
      </span>
    </div>
  );
}
