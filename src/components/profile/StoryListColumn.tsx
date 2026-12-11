import { type Story } from '../../api/stories';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, SectionLabel } from './ColumnParts';

interface StoryListColumnProps {
  stories: Story[];
  loading: boolean;
}

export default function StoryListColumn({ stories, loading }: StoryListColumnProps) {
  return (
    <div className="min-w-0">
      <SectionLabel>Stories</SectionLabel>
      {loading ? (
        <div className="space-y-3">
          {[0, 1].map(i => <Skeleton key={i} className="h-20 w-full rounded-md" />)}
        </div>
      ) : stories.length === 0 ? (
        <EmptyState>No stories yet</EmptyState>
      ) : (
        <div className="space-y-2">
          {stories.map(s => (
            <Card key={s.sid} className="p-3" style={{ borderLeft: '3px solid var(--g-accent)', borderRadius: 6 }}>
              <p className="break-words" style={{ fontFamily: 'Cinzel, serif', fontSize: 14, fontWeight: 500, marginBottom: 4 }}>{s.name}</p>
              <p
                style={{
                  fontFamily: 'Lora, Georgia, serif',
                  fontStyle: 'italic',
                  fontSize: 12,
                  color: 'var(--g-muted)',
                  margin: 0,
                  overflow: 'hidden',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {s.body}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
