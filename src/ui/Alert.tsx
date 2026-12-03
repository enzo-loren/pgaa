// #ai-dlc-gov
import type { ReactNode } from 'react';

export function Alert({
  children,
  title,
  kind = 'info',
  testId,
}: {
  children: ReactNode;
  title?: string;
  kind?: 'info' | 'warning' | 'error';
  testId?: string;
}): ReactNode {
  return (
    <section
      className={`gov-ui-alert gov-ui-alert--${kind}`}
      role={kind === 'error' ? 'alert' : 'status'}
      data-testid={testId}
    >
      {title ? <h2>{title}</h2> : null}
      <div>{children}</div>
    </section>
  );
}
