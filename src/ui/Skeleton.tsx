// #ai-dlc-gov
import type { ReactNode } from 'react';
import { MetricCard } from './Dashboard';
import { canonicalWorkspaceHash, WORKSPACE_LINKS, workspaceRoute } from '../app/workspaceRoute';

export type SkeletonSize = 'xs' | 'sm' | 'md' | 'lg' | 'full';
export type SkeletonHeight = 'sm' | 'md' | 'lg' | 'xl';

export interface SkeletonRegionProps {
  label: string;
  testId?: string;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
}

export function SkeletonRegion({
  label,
  testId,
  className,
  innerClassName,
  children,
}: SkeletonRegionProps): ReactNode {
  return (
    <div
      className={className}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      data-testid={testId}
    >
      <span className="gov-solo-lectores">{label}</span>
      <div className={innerClassName} aria-hidden="true">
        {children}
      </div>
    </div>
  );
}

export interface SkeletonLineProps {
  size?: SkeletonSize;
  height?: SkeletonHeight;
  className?: string;
}

export function SkeletonLine({ size = 'md', height = 'md', className }: SkeletonLineProps): ReactNode {
  const classes = [
    'skeleton-line',
    `skeleton-line--${size}`,
    height !== 'md' ? `skeleton-line--h-${height}` : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return <span className={classes} aria-hidden="true" />;
}

export function SkeletonCircle({ size = 36, className }: { size?: number; className?: string }): ReactNode {
  return (
    <span
      className={['skeleton-circle', className ?? ''].filter(Boolean).join(' ')}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

export function SkeletonPill({
  size = 'sm',
  className,
}: {
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}): ReactNode {
  return (
    <span
      className={['skeleton-pill', `skeleton-pill--${size}`, className ?? ''].filter(Boolean).join(' ')}
      aria-hidden="true"
    />
  );
}

export type TableSkeletonColumn =
  | string
  | {
      label: string;
      width?: SkeletonSize;
      className?: string;
      pill?: boolean;
    };

export interface TableSkeletonProps {
  columns: ReadonlyArray<TableSkeletonColumn>;
  rows?: number;
  label: string;
  testId?: string;
  className?: string;
  framed?: boolean;
}

function TableSkeletonVisual({
  columns,
  rows = 5,
}: {
  columns: ReadonlyArray<TableSkeletonColumn>;
  rows?: number;
}): ReactNode {
  const normalized = columns.map((col, idx) =>
    typeof col === 'string'
      ? { label: col, width: (idx === 0 ? 'md' : 'sm') as SkeletonSize, className: undefined, pill: false }
      : {
          label: col.label,
          width: col.width ?? (idx === 0 ? 'md' : 'sm'),
          className: col.className,
          pill: col.pill ?? false,
        },
  );

  return (
    <table className="table">
      <thead>
        <tr>
          {normalized.map((col, idx) => (
            <th key={`${col.label}-${idx}`} scope="col" className={col.className}>
              {col.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }, (_, rowIndex) => (
          <tr key={rowIndex}>
            {normalized.map((col, colIndex) => (
              <td key={colIndex} className={col.className}>
                {col.pill ? (
                  <SkeletonPill size={col.width === 'xs' ? 'xs' : 'sm'} />
                ) : (
                  <SkeletonLine size={col.width} />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TableSkeleton({
  columns,
  rows = 5,
  label,
  testId,
  className,
  framed = true,
}: TableSkeletonProps): ReactNode {
  const wrapperClass = [framed ? 'card table-scroll' : 'table-scroll', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <SkeletonRegion label={label} testId={testId} className={wrapperClass}>
      <TableSkeletonVisual columns={columns} rows={rows} />
    </SkeletonRegion>
  );
}

export interface CardGridSkeletonProps {
  variant: 'agents' | 'stats' | 'approvals';
  count?: number;
  label: string;
  testId?: string;
  className?: string;
}

function CardGridSkeletonVisual({
  variant,
  count,
  gridClassName,
}: {
  variant: 'agents' | 'stats' | 'approvals';
  count?: number;
  gridClassName?: string;
}): ReactNode {
  const itemCount = count ?? (variant === 'stats' ? 4 : variant === 'approvals' ? 3 : 6);
  const resolvedGridClass =
    gridClassName ??
    (variant === 'agents' ? 'agent-grid' : variant === 'stats' ? 'stat-grid' : 'approvals-list');

  return (
    <div className={resolvedGridClass}>
      {Array.from({ length: itemCount }, (_, idx) => {
        if (variant === 'stats') {
          return (
            <MetricCard
              key={idx}
              label={<SkeletonLine size="sm" height="sm" />}
              value={<SkeletonLine size="sm" height="xl" />}
              detail={<SkeletonLine size="md" height="sm" />}
            />
          );
        }
        if (variant === 'approvals') {
          return (
            <article key={idx} className="card card-pad approval-card">
              <div className="approval-card__summary skeleton-stack">
                <div className="skeleton-row">
                  <SkeletonPill size="sm" />
                  <SkeletonLine size="xs" height="sm" />
                </div>
                <SkeletonLine size="md" />
                <SkeletonLine size="sm" height="sm" />
              </div>
              <SkeletonPill size="md" />
            </article>
          );
        }
        return (
          <article key={idx} className="card agent-card">
            <div className="skeleton-row">
              <SkeletonCircle size={38} />
              <div className="skeleton-stack" style={{ flex: 1 }}>
                <SkeletonLine size="md" />
                <SkeletonLine size="sm" height="sm" />
              </div>
            </div>
            <div className="skeleton-row">
              <SkeletonPill size="sm" />
              <SkeletonPill size="xs" />
            </div>
            <SkeletonLine size="full" height="sm" />
          </article>
        );
      })}
    </div>
  );
}

export function CardGridSkeleton({
  variant,
  count,
  label,
  testId,
  className,
}: CardGridSkeletonProps): ReactNode {
  return (
    <SkeletonRegion label={label} testId={testId} className={className}>
      <CardGridSkeletonVisual variant={variant} count={count} />
    </SkeletonRegion>
  );
}

export interface ListSkeletonProps {
  rows?: number;
  withAvatar?: boolean;
  withTrailing?: boolean;
  label: string;
  testId?: string;
  className?: string;
}

function ListSkeletonVisual({
  rows = 3,
  withAvatar = false,
  withTrailing = false,
}: {
  rows?: number;
  withAvatar?: boolean;
  withTrailing?: boolean;
}): ReactNode {
  return (
    <div className="list-clean skeleton-stack">
      {Array.from({ length: rows }, (_, idx) => (
        <div key={idx} className="skeleton-row skeleton-list-item">
          {withAvatar ? <SkeletonCircle size={34} /> : null}
          <div className="skeleton-stack" style={{ flex: 1 }}>
            <SkeletonLine size={idx % 2 === 0 ? 'md' : 'lg'} />
            <SkeletonLine size="sm" height="sm" />
          </div>
          {withTrailing ? <SkeletonPill size="sm" /> : null}
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({
  rows = 3,
  withAvatar = false,
  withTrailing = false,
  label,
  testId,
  className,
}: ListSkeletonProps): ReactNode {
  return (
    <SkeletonRegion
      label={label}
      testId={testId}
      className={className}
      innerClassName="list-clean skeleton-stack"
    >
      {Array.from({ length: rows }, (_, idx) => (
        <div key={idx} className="skeleton-row skeleton-list-item">
          {withAvatar ? <SkeletonCircle size={34} /> : null}
          <div className="skeleton-stack" style={{ flex: 1 }}>
            <SkeletonLine size={idx % 2 === 0 ? 'md' : 'lg'} />
            <SkeletonLine size="sm" height="sm" />
          </div>
          {withTrailing ? <SkeletonPill size="sm" /> : null}
        </div>
      ))}
    </SkeletonRegion>
  );
}

export interface DetailSkeletonProps {
  variant?: 'default' | 'agent' | 'consumption' | 'forensic';
  label: string;
  testId?: string;
  className?: string;
}

function DetailSkeletonVisual({
  variant = 'default',
}: {
  variant?: 'default' | 'agent' | 'consumption' | 'forensic';
}): ReactNode {
  if (variant === 'agent') {
    return (
      <div className="skeleton-stack">
        <div className="card card-pad skeleton-stack">
          <SkeletonLine size="xs" height="sm" />
          <SkeletonLine size="lg" height="lg" />
          <div className="skeleton-row">
            <SkeletonPill size="md" />
            <SkeletonPill size="sm" />
            <SkeletonPill size="sm" />
          </div>
        </div>
        <div className="skeleton-meta-grid">
          <div className="card card-pad skeleton-stack">
            <SkeletonLine size="sm" />
            <SkeletonLine size="full" />
            <SkeletonLine size="md" />
          </div>
          <div className="card card-pad skeleton-stack">
            <SkeletonLine size="sm" />
            <SkeletonLine size="full" />
            <SkeletonLine size="md" />
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'consumption') {
    return (
      <div className="skeleton-stack">
        <div className="stat-grid">
          {Array.from({ length: 3 }, (_, idx) => (
            <div key={idx} className="card stat-card">
              <SkeletonLine size="sm" height="sm" />
              <SkeletonLine size="sm" height="xl" />
            </div>
          ))}
        </div>
        <div className="card card-pad skeleton-stack">
          <SkeletonLine size="md" />
          <SkeletonLine size="full" />
          <SkeletonLine size="lg" />
          <SkeletonLine size="sm" height="sm" />
        </div>
      </div>
    );
  }

  if (variant === 'forensic') {
    return (
      <div className="gov-forensic-grid">
        <div className="card card-pad skeleton-stack">
          <SkeletonLine size="sm" height="lg" />
          <SkeletonLine size="full" />
          <SkeletonLine size="lg" />
          <SkeletonLine size="full" />
          <SkeletonLine size="md" />
        </div>
        <div className="card card-pad skeleton-stack">
          <SkeletonLine size="sm" height="lg" />
          <SkeletonLine size="full" />
          <SkeletonLine size="md" />
          <SkeletonLine size="lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="card card-pad skeleton-stack">
      <SkeletonLine size="sm" height="sm" />
      <SkeletonLine size="lg" height="lg" />
      <div className="skeleton-meta-grid">
        <SkeletonLine size="md" />
        <SkeletonLine size="sm" />
        <SkeletonLine size="lg" />
        <SkeletonLine size="md" />
      </div>
      <SkeletonLine size="full" />
      <SkeletonLine size="lg" />
    </div>
  );
}

export function DetailSkeleton({
  variant = 'default',
  label,
  testId,
  className,
}: DetailSkeletonProps): ReactNode {
  return (
    <SkeletonRegion label={label} testId={testId} className={className}>
      <DetailSkeletonVisual variant={variant} />
    </SkeletonRegion>
  );
}

function PageHeaderSkeletonVisual({ withAction = false }: { withAction?: boolean }): ReactNode {
  return (
    <div className="page-heading">
      <div className="skeleton-stack" style={{ flex: 1 }}>
        <SkeletonLine size="xs" height="sm" />
        <SkeletonLine size="md" height="xl" />
        <SkeletonLine size="lg" height="sm" />
      </div>
      {withAction ? <SkeletonPill size="md" /> : null}
    </div>
  );
}

function TabBarSkeletonVisual({
  tabs = 4,
  withSearch = true,
}: {
  tabs?: number;
  withSearch?: boolean;
}): ReactNode {
  return (
    <div className="skeleton-boot__tabs">
      <div className="skeleton-row">
        {Array.from({ length: tabs }, (_, idx) => (
          <SkeletonPill key={idx} size="sm" />
        ))}
      </div>
      {withSearch ? <SkeletonLine size="lg" height="lg" /> : null}
    </div>
  );
}

function BootViewSkeleton({ view }: { view: ReturnType<typeof workspaceRoute>['view'] }): ReactNode {
  switch (view) {
    case 'overview':
      return (
        <div className="workspace-dashboard">
          <div className="dashboard-hero">
            <div className="dashboard-hero-content skeleton-stack">
              <SkeletonLine size="xs" height="sm" />
              <SkeletonLine size="lg" height="xl" />
              <SkeletonLine size="md" height="xl" />
              <SkeletonLine size="full" height="sm" />
              <SkeletonPill size="md" />
            </div>
            <div className="dashboard-hero-art">
              <SkeletonCircle size={120} />
            </div>
          </div>
          <CardGridSkeletonVisual variant="stats" count={3} gridClassName="stat-grid overview-stats-grid" />
          <div className="dashboard-panels">
            <section className="card card-pad skeleton-stack">
              <SkeletonLine size="sm" height="lg" />
              <ListSkeletonVisual rows={4} withAvatar withTrailing />
            </section>
            <section className="card card-pad skeleton-stack">
              <SkeletonLine size="sm" height="lg" />
              <ListSkeletonVisual rows={4} withAvatar withTrailing />
            </section>
          </div>
        </div>
      );
    case 'catalog':
      return (
        <>
          <PageHeaderSkeletonVisual withAction />
          <TabBarSkeletonVisual tabs={4} withSearch />
          <div className="skeleton-row">
            <SkeletonPill size="xs" />
            <SkeletonPill size="xs" />
            <SkeletonPill size="xs" />
            <SkeletonPill size="xs" />
          </div>
          <CardGridSkeletonVisual variant="agents" count={6} />
        </>
      );
    case 'tools':
      return (
        <>
          <PageHeaderSkeletonVisual withAction />
          <TabBarSkeletonVisual tabs={4} withSearch />
          <div className="card table-scroll">
            <TableSkeletonVisual
              rows={6}
              columns={[
                { label: 'Tool', width: 'md' },
                { label: 'Agent', width: 'sm' },
                { label: 'Class', width: 'xs' },
                { label: 'Approval', pill: true, width: 'sm' },
                { label: 'Execution', pill: true, width: 'sm' },
                { label: '', width: 'xs' },
              ]}
            />
          </div>
        </>
      );
    case 'models':
      return (
        <>
          <PageHeaderSkeletonVisual />
          <TabBarSkeletonVisual tabs={4} withSearch />
          <div className="card table-scroll">
            <TableSkeletonVisual
              rows={5}
              columns={[
                { label: 'Model', width: 'lg' },
                { label: 'Provider', width: 'sm' },
                { label: 'Default policy', pill: true, width: 'sm' },
                { label: 'Requests today', width: 'xs', className: 'num' },
                { label: 'Cost today (USD)', width: 'xs', className: 'num' },
                { label: '', width: 'xs' },
              ]}
            />
          </div>
        </>
      );
    case 'rules':
      return (
        <>
          <PageHeaderSkeletonVisual />
          <TabBarSkeletonVisual tabs={4} withSearch />
          <div className="card table-scroll">
            <TableSkeletonVisual
              rows={5}
              columns={[
                'Agent',
                'Owner',
                { label: 'Mode', pill: true },
                'Policy',
                'Tools',
                { label: 'Controls', width: 'xs' },
              ]}
            />
          </div>
        </>
      );
    case 'spending':
      return (
        <>
          <PageHeaderSkeletonVisual />
          <TabBarSkeletonVisual tabs={2} withSearch={false} />
          <CardGridSkeletonVisual
            variant="stats"
            count={4}
            gridClassName="stat-grid reference-spending-stats"
          />
          <div className="card table-scroll">
            <TableSkeletonVisual
              rows={4}
              columns={[
                'Agent',
                'Owner',
                { label: 'Spending', className: 'num' },
                { label: 'Daily limit', className: 'num' },
                { label: 'Requests', className: 'num' },
                { label: '', width: 'xs' },
              ]}
            />
          </div>
        </>
      );
    case 'activity':
      return (
        <>
          <PageHeaderSkeletonVisual />
          <div className="card card-pad skeleton-stack">
            <div className="skeleton-row">
              <SkeletonLine size="lg" height="lg" />
              <SkeletonPill size="sm" />
              <SkeletonPill size="sm" />
              <SkeletonPill size="sm" />
            </div>
          </div>
          <div className="card table-scroll">
            <TableSkeletonVisual
              rows={6}
              columns={[
                { label: 'Decision', pill: true, width: 'sm' },
                { label: 'What happened', width: 'lg' },
                { label: 'Agent', width: 'sm' },
                { label: 'Channel', width: 'xs' },
                { label: 'Time', width: 'sm' },
                { label: '', width: 'xs' },
              ]}
            />
          </div>
        </>
      );
    case 'approvals':
      return (
        <>
          <PageHeaderSkeletonVisual />
          <TabBarSkeletonVisual tabs={2} withSearch={false} />
          <CardGridSkeletonVisual variant="approvals" count={3} />
        </>
      );
    case 'audit':
      return (
        <>
          <PageHeaderSkeletonVisual />
          <TabBarSkeletonVisual tabs={2} withSearch={false} />
          <div className="card card-pad skeleton-stack">
            <div className="skeleton-meta-grid">
              <SkeletonLine size="full" height="lg" />
              <SkeletonLine size="full" height="lg" />
              <SkeletonLine size="full" height="lg" />
            </div>
            <div className="skeleton-row">
              <SkeletonPill size="md" />
              <SkeletonPill size="sm" />
            </div>
          </div>
          <div className="card table-scroll">
            <TableSkeletonVisual
              rows={6}
              columns={[
                { label: 'Trace ID', width: 'md' },
                { label: 'Agent', width: 'sm' },
                { label: 'Model', width: 'sm' },
                { label: 'Decision', pill: true, width: 'sm' },
                { label: 'Evidence seal', width: 'md' },
                { label: '', width: 'xs' },
              ]}
            />
          </div>
        </>
      );
    case 'agent':
      return <DetailSkeletonVisual variant="agent" />;
    default:
      return (
        <>
          <PageHeaderSkeletonVisual />
          <div className="card card-pad skeleton-stack">
            <SkeletonLine size="md" height="lg" />
            <SkeletonLine size="full" />
            <SkeletonLine size="lg" />
          </div>
        </>
      );
  }
}

export function AppBootSkeleton({
  label,
  testId,
  hash,
}: {
  label: string;
  testId?: string;
  hash?: string;
}): ReactNode {
  const rawHash = hash ?? (typeof window !== 'undefined' ? window.location.hash : '');
  const route = workspaceRoute(canonicalWorkspaceHash(rawHash));
  const activeNav = 'nav' in route ? route.nav : undefined;

  return (
    <SkeletonRegion label={label} testId={testId} className="skeleton-boot">
      <div className="app-shell">
        <aside className="sidebar">
          <div className="sidebar-brand skeleton-stack">
            <SkeletonLine size="md" height="lg" />
            <SkeletonLine size="sm" height="sm" />
          </div>
          <nav className="nav-section">
            <div className="nav-group-label">WORKSPACE</div>
            {WORKSPACE_LINKS.map((item) => (
              <div key={item.id} className={`skeleton-boot__nav ${activeNav === item.id ? 'is-active' : ''}`}>
                <SkeletonCircle size={18} />
                <SkeletonLine size={item.id === 'approvals' ? 'sm' : 'md'} height="sm" />
              </div>
            ))}
          </nav>
        </aside>
        <div className="main-area">
          <header className="topbar">
            <SkeletonLine size="md" />
            <div className="topbar-right">
              <SkeletonPill size="xs" />
              <SkeletonPill size="sm" />
            </div>
          </header>
          <div className="page-content">
            <section className="reference-react-view skeleton-stack" data-boot-view={route.view}>
              <BootViewSkeleton view={route.view} />
            </section>
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}
