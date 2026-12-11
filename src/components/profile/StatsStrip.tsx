import { Skeleton } from '@/components/ui/skeleton';

interface StatsStripProps {
  stats: { total_recipes: number; total_times_cooked: number; avg_rating: number | null } | null;
  loading: boolean;
}

/** Three-cell strip: recipe count, times cooked and average rating. */
export default function StatsStrip({ stats, loading }: StatsStripProps) {
  return (
    <div
      className="grid grid-cols-3 divide-x border rounded-md mb-8"
      style={{ borderColor: 'var(--g-border)', borderRadius: 6 }}
    >
      {loading ? (
        [0, 1, 2].map(i => (
          <div key={i} className="flex flex-col items-center p-4 gap-1">
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))
      ) : (
        [
          { label: 'Recipes', value: stats?.total_recipes ?? '—' },
          { label: 'Cooked', value: stats?.total_times_cooked ?? '—' },
          { label: 'Avg ★', value: stats?.avg_rating != null ? Number(stats.avg_rating).toFixed(1) : '—' },
        ].map(({ label, value }) => (
          <div key={label} className="flex flex-col items-center p-4">
            <span style={{ fontFamily: 'Cinzel, serif', fontSize: 22, fontWeight: 600, color: 'var(--g-primary)' }}>
              {value}
            </span>
            <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--g-muted)' }}>
              {label}
            </span>
          </div>
        ))
      )}
    </div>
  );
}
