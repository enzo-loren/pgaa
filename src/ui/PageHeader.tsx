// #ai-dlc-gov
import type { ReactNode } from 'react';

export interface PageHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

/** Standard workspace page header with eyebrow rule, title, optional subtitle, and right-aligned actions. */
export function PageHeader({ eyebrow, title, subtitle, actions }: PageHeaderProps): ReactNode {
  return (
    <header className="page-heading">
      <div>
        <div className="page-eyebrow">
          <span className="mini-line" aria-hidden="true" />
          {eyebrow}
        </div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}
