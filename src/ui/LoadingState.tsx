// #ai-dlc-gov
import type { ReactNode } from 'react';

export function LoadingState({ children, testId }: { children: ReactNode; testId?: string }): ReactNode {
  return (
    <div className="gov-ui-loading" role="status" aria-live="polite" data-testid={testId}>
      <span className="gov-ui-loading__mark" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
