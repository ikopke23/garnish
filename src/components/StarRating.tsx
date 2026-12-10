import { useState, memo } from 'react';

interface StarRatingProps {
  value: number | null;
  onChange: (rating: number) => void;
}

// Each star is a real <button> so the rating can be set from the keyboard and
// screen readers announce it. The wrapper uses Tailwind's `flex`: the old
// Bootstrap `d-flex` class did nothing after the move away from reactstrap.
const StarRating = memo(function StarRating({ value, onChange }: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? value ?? 0;

  return (
    <div
      role="group"
      aria-label={value ? `Your rating: ${value} of 5` : 'Rate this recipe'}
      className="flex gap-1"
      style={{ fontSize: '1.8rem', userSelect: 'none' }}
      onMouseLeave={() => setHovered(null)}
    >
      {[1, 2, 3, 4, 5].map(star => (
        <button
          key={star}
          type="button"
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          aria-pressed={value === star}
          onMouseEnter={() => setHovered(star)}
          onFocus={() => setHovered(star)}
          onBlur={() => setHovered(null)}
          onClick={() => onChange(star)}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            lineHeight: 1,
            cursor: 'pointer',
            color: star <= active ? 'var(--star-filled, #FFD700)' : 'var(--star-empty, #ccc)',
            opacity: star <= active ? 1 : 0.35,
            transition: 'color 0.1s, opacity 0.1s',
          }}
        >
          ★
        </button>
      ))}
    </div>
  );
});

export default StarRating;
