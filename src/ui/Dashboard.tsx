// #ai-dlc-gov
import type { ComponentProps, ReactNode } from 'react';
import { WorkspaceIcon } from './WorkspaceIcon';

export function MetricCard({
  label,
  icon,
  value,
  detail,
  valueTitle,
  valueTestId,
}: {
  label: ReactNode;
  icon?: ComponentProps<typeof WorkspaceIcon>['name'];
  value: ReactNode;
  detail: ReactNode;
  valueTitle?: string;
  valueTestId?: string;
}): ReactNode {
  return (
    <article className="card stat-card">
      <div className="stat-top">
        {label}
        <span className="stat-icon" aria-hidden="true">
          {icon ? <WorkspaceIcon name={icon} size={17} /> : null}
        </span>
      </div>
      <div className="stat-value" title={valueTitle} data-testid={valueTestId}>
        {value}
      </div>
      <div className="stat-foot">{detail}</div>
    </article>
  );
}

export function DashboardPanel({
  title,
  description,
  href,
  action,
  testId,
  children,
}: {
  title: string;
  description: string;
  href: string;
  action: string;
  testId: string;
  children: ReactNode;
}): ReactNode {
  return (
    <section className="card card-pad dashboard-panel" data-testid={testId}>
      <header className="card-title-row">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-subtitle">{description}</p>
        </div>
        <a className="btn tiny" href={href}>
          {action} <WorkspaceIcon name="arrow" size={13} />
        </a>
      </header>
      {children}
    </section>
  );
}
