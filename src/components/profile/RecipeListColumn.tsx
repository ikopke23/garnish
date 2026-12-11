import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { type Recipe } from '../../api/recipes';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, SectionLabel } from './ColumnParts';

interface RecipeListColumnProps {
  recipes: Recipe[];
  loading: boolean;
  /** Rendered under the list, e.g. a pager. */
  footer?: ReactNode;
}

export default function RecipeListColumn({ recipes, loading, footer }: RecipeListColumnProps) {
  return (
    <div className="min-w-0">
      <SectionLabel>Recipes</SectionLabel>
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map(i => <Skeleton key={i} className="h-14 w-full rounded-md" />)}
        </div>
      ) : recipes.length === 0 ? (
        <EmptyState>No recipes yet</EmptyState>
      ) : (
        <div className="space-y-2">
          {recipes.map(r => (
            <Link key={r.rid} to={`/recipes/${r.rid}`} className="block no-underline">
              <Card className="p-3" style={{ borderRadius: 6 }}>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 break-words" style={{ fontFamily: 'Cinzel, serif', fontSize: 14, fontWeight: 500, textWrap: 'balance' }}>{r.name}</span>
                  {(r.times_cooked ?? 0) > 0 && (
                    <span
                      style={{
                        fontFamily: 'Cinzel, serif',
                        fontSize: 11,
                        fontWeight: 500,
                        background: 'color-mix(in oklab, var(--g-primary) 15%, var(--g-bg))',
                        color: 'var(--g-primary)',
                        borderRadius: 20,
                        padding: '2px 8px',
                      }}
                    >
                      {r.times_cooked}×
                    </span>
                  )}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
      {footer}
    </div>
  );
}
