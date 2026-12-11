import { Button } from '@/components/ui/button';

interface PagerProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

/**
 * Previous / "page / total" / Next. Renders nothing when there is one page or
 * fewer, unless `page` is past the end (e.g. a stale `?page=` URL, or the last
 * item on the last page was deleted): then it still renders, and Previous jumps
 * back to the last real page. Page 1 is never "past the end", so an empty list
 * (totalPages 0) still renders nothing.
 */
export default function Pager({ page, totalPages, onChange }: PagerProps) {
  const pastEnd = page > 1 && page > totalPages;
  if (totalPages <= 1 && !pastEnd) return null;
  const previous = Math.max(1, Math.min(page - 1, totalPages));
  return (
    <div className="flex gap-2 mt-2 mb-3">
      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(previous)}>
        Previous
      </Button>
      <span className="self-center text-muted-foreground text-sm">{page} / {Math.max(totalPages, 1)}</span>
      <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}
