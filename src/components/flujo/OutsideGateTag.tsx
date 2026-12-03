// #ai-dlc-gov
import { interfaceCopy } from '../../format/interfaceCopy';
import type { ReactNode } from 'react';

export function OutsideGateTag({ nombre }: { nombre?: string | null }): ReactNode {
  return (
    <span className="gov-insignia gov-insignia--aviso" data-testid="outside-gate-tag">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path
          d="M6.5 4.5 5 3a2.8 2.8 0 0 0-4 4l1.6 1.6M9.5 11.5 11 13a2.8 2.8 0 0 0 4-4l-1.6-1.6M5.5 10.5l5-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>{' '}
      {interfaceCopy.activityTable.outsideGateway(nombre)}
    </span>
  );
}
