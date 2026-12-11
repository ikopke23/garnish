import { StatTile, StatTileRow } from './StatTiles';

interface StatsStripProps {
  stats: { total_recipes: number; total_times_cooked: number; avg_rating: number | null } | null;
  loading: boolean;
}

/** Three-cell strip: recipe count, times cooked and average rating. */
export default function StatsStrip({ stats, loading }: StatsStripProps) {
  const cells = [
    { label: 'Recipes', value: stats?.total_recipes ?? '—' },
    { label: 'Cooked', value: stats?.total_times_cooked ?? '—' },
    { label: 'Avg ★', value: stats?.avg_rating != null ? Number(stats.avg_rating).toFixed(1) : '—' },
  ];
  return (
    <StatTileRow columns={3} className="mb-8">
      {cells.map(({ label, value }) => (
        <StatTile key={label} label={label} value={value} loading={loading} />
      ))}
    </StatTileRow>
  );
}
