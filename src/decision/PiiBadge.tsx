// #ai-dlc-gov
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';

export function PiiBadge({ cantidad }: { cantidad: number }): ReactNode {
  if (!Number.isFinite(cantidad) || cantidad <= 0) return null;
  const texto = interfaceCopy.decision.maskedResponse(cantidad);
  return (
    <span className="gov-insignia gov-insignia--pii" data-testid="pii-badge" aria-label={texto}>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <rect x="3" y="7" width="10" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>{' '}
      {cantidad}
    </span>
  );
}
