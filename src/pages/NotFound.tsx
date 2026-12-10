import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container mx-auto px-4 py-16 max-w-xl text-center">
      <p
        className="text-[11px] uppercase tracking-[1.5px] mb-2"
        style={{ color: 'var(--g-muted)' }}
      >
        404
      </p>
      <h1 className="text-3xl mb-3">Page not found</h1>
      <p className="mb-6" style={{ color: 'var(--g-muted)' }}>
        That page doesn&apos;t exist, or it has moved.
      </p>
      <Link to="/" style={{ color: 'var(--g-primary)' }}>← Back to the feed</Link>
    </div>
  );
}
