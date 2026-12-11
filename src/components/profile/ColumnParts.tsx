import { ReactNode } from 'react';

/** Small uppercase Cinzel label that heads a profile section. */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p style={{ fontFamily: 'Cinzel, serif', fontSize: 11, fontWeight: 500, letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--g-muted)', marginBottom: 10 }}>
      {children}
    </p>
  );
}

/** Dashed placeholder shown when a profile section has no items. */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div
      className="border border-dashed rounded-md p-4 text-center"
      style={{ borderColor: 'var(--g-border)', color: 'var(--g-muted)', fontFamily: 'Lora, Georgia, serif', fontSize: 13 }}
    >
      {children}
    </div>
  );
}
