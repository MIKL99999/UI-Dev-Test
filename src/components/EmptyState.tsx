import type { ReactNode } from 'react';

/** Centered hint for a pane that has nothing to show yet. */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <p className="text-muted">{children}</p>
    </div>
  );
}
