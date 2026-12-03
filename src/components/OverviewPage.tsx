// #ai-dlc-gov
import { type ReactNode, useEffect, useState } from 'react';
import type { Agente, LiveFlowEvent, TotalesGasto } from '../api/tipos';
import { useConsola, type Consola } from '../app/contexto';
import { activityChannelLabel, activityEventSummary, agentModeLabel } from '../format/english';
import { DecisionPill, DecisionStatusIcon } from '../decision/DecisionPill';
import { estadoConocido } from '../decision/DecisionStatus';
import { formatUsd } from '../format/formato';
import { FILTROS_VACIOS } from '../live/filtros';
import { DashboardPanel, ListSkeleton, MetricCard, SkeletonLine, Timestamp, WorkspaceIcon } from '../ui';
import { AgentAvatar, AgentConnectionTags } from './AgentVisuals';

const PREVIEW_SIZE = 4;
const number = new Intl.NumberFormat('en-US');

type LoadState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

function useOverviewSource<T>(
  api: Consola['api'],
  load: (api: Consola['api'], isCurrent: () => boolean) => Promise<T>,
  revision: number,
): LoadState<T> {
  const [result, setResult] = useState<{
    api: Consola['api'];
    revision: number;
    state: LoadState<T>;
  }>();

  useEffect(() => {
    let active = true;
    void load(api, () => active).then(
      (data) => {
        if (active) setResult({ api, revision, state: { status: 'ready', data } });
      },
      () => {
        if (active) setResult({ api, revision, state: { status: 'error' } });
      },
    );
    return () => {
      active = false;
    };
  }, [api, load, revision]);

  return result?.api === api && result.revision === revision ? result.state : { status: 'loading' };
}

async function loadAgents(api: Consola['api'], isCurrent: () => boolean) {
  const first = await api.listarAgentes(50, null);
  const items = [...first.items];
  let cursor = first.next_cursor;
  // The older listing endpoint omits total. Bound the work and show a lower bound if needed.
  for (let page = 1; cursor && page < 5 && isCurrent(); page += 1) {
    if (first.total != null && items.length >= PREVIEW_SIZE) break;
    const next = await api.listarAgentes(50, cursor);
    items.push(...next.items);
    cursor = next.next_cursor;
  }
  return { items, total: first.total ?? (cursor ? null : items.length) };
}

async function loadSpending(api: Consola['api']): Promise<Pick<TotalesGasto, 'costo' | 'solicitudes'>> {
  const page = await api.paginaGasto(null, 'costo', '');
  if (page.totales) return page.totales;
  if (page.next_cursor) throw new Error('Workspace spending totals unavailable');

  return page.items.reduce(
    (totals, { consumo }) => ({
      costo: totals.costo + consumo.costo,
      solicitudes: totals.solicitudes + consumo.solicitudes,
    }),
    { costo: 0, solicitudes: 0 },
  );
}

async function loadDecisions(api: Consola['api']) {
  const page = await api.leerFlujoEnVivo({ limite: PREVIEW_SIZE, filtros: FILTROS_VACIOS });
  return page.items.slice(0, PREVIEW_SIZE);
}

function metricValue<T>(state: LoadState<T>, format: (data: T) => ReactNode): ReactNode {
  if (state.status === 'ready') return format(state.data);
  if (state.status === 'error') return 'Unavailable';
  return <SkeletonLine size="sm" height="xl" />;
}

function OverviewHero(): ReactNode {
  return (
    <div className="dashboard-hero">
      <div className="dashboard-hero-content">
        <div className="dashboard-hero-label">Overview</div>
        <h1>
          Agent activity,
          <br /> at a glance.
        </h1>
        <p>Monitor model requests, tool access and spending.</p>
        <a className="btn primary" href="#/catalog">
          <WorkspaceIcon name="arrow" size={15} /> Open catalog
        </a>
      </div>
      <div className="dashboard-hero-art" aria-hidden="true">
        <div className="dashboard-orbit">
          <span className="dashboard-orbit-core">
            <WorkspaceIcon name="rules" size={51} />
          </span>
          <span className="dashboard-orbit-node one">
            <WorkspaceIcon name="activity" size={19} />
          </span>
          <span className="dashboard-orbit-node two">
            <WorkspaceIcon name="users" size={19} />
          </span>
          <span className="dashboard-orbit-node three">
            <WorkspaceIcon name="check" size={19} />
          </span>
        </div>
      </div>
    </div>
  );
}

function AgentPreview({ agent, index }: { agent: Agente; index: number }): ReactNode {
  return (
    <li>
      <a className="dashboard-agent" href={`#/agent/${encodeURIComponent(agent.agent_id)}`}>
        <AgentAvatar name={agent.nombre} index={index} />
        <div className="dashboard-row-copy">
          <strong>{agent.nombre}</strong>
          {agent.responsable ? <div className="micro muted">{agent.responsable}</div> : null}
        </div>
        <div className="dashboard-agent-signals">
          <AgentConnectionTags connections={agent.conexiones} />
          <span className="pill pill-outlined mini">{agentModeLabel(agent.modo)}</span>
        </div>
        <WorkspaceIcon name="chevron" size={15} />
      </a>
    </li>
  );
}

function DecisionPreview({ event, name }: { event: LiveFlowEvent; name?: string }): ReactNode {
  const agentName = event.agente.nombre ?? name ?? event.agente.agent_id;
  return (
    <li className="dashboard-decision">
      <span className="dashboard-decision-icon">
        <DecisionStatusIcon estado={estadoConocido(event.estado)} />
      </span>
      <div className="dashboard-row-copy">
        <div className="dashboard-decision-heading">
          <strong>{activityEventSummary(event)}</strong>
          <DecisionPill estado={event.estado} />
        </div>
        <div className="micro muted">
          {agentName} · {activityChannelLabel(event.canal)} · <Timestamp iso={event.hora} /> ·{' '}
          <a
            className="text-link dashboard-evidence-link"
            href={
              event.trace_id
                ? `#/audit?trace=${encodeURIComponent(event.trace_id)}`
                : `#/activity?agent=${encodeURIComponent(event.agente.agent_id)}`
            }
          >
            {event.trace_id ? 'See why' : 'View activity'}
          </a>
        </div>
      </div>
    </li>
  );
}

export function OverviewPage(): ReactNode {
  const { api } = useConsola();
  const [revision, setRevision] = useState(0);
  const agents = useOverviewSource(api, loadAgents, revision);
  const spending = useOverviewSource(api, loadSpending, revision);
  const decisions = useOverviewSource(api, loadDecisions, revision);
  const metricsLoading = agents.status === 'loading' || spending.status === 'loading';
  const anyError = [agents, spending, decisions].some(({ status }) => status === 'error');
  const preview = agents.status === 'ready' ? agents.data.items.slice(0, PREVIEW_SIZE) : [];
  const total = agents.status === 'ready' ? agents.data.total : null;
  const agentNoun = (total ?? preview.length) === 1 ? 'agent' : 'agents';
  const agentNames = new Map(
    agents.status === 'ready' ? agents.data.items.map(({ agent_id, nombre }) => [agent_id, nombre]) : [],
  );
  const usd = spending.status === 'ready' ? formatUsd(spending.data.costo) : undefined;

  return (
    <section
      className="reference-react-view workspace-dashboard"
      data-testid="overview-page"
      aria-label="Workspace overview"
    >
      <OverviewHero />
      {anyError ? (
        <div className="banner dashboard-notice" role="alert" data-testid="overview-partial-error">
          <div className="banner-content">Some workspace data could not be loaded.</div>
          <button
            type="button"
            className="btn tiny"
            data-testid="overview-retry-button"
            onClick={() => setRevision((current) => current + 1)}
          >
            Retry
          </button>
        </div>
      ) : null}
      <div
        className="stat-grid overview-stats-grid"
        data-testid={metricsLoading ? 'overview-loading' : 'overview-stats'}
        aria-busy={metricsLoading || undefined}
      >
        <MetricCard
          label="Agents"
          icon="catalog"
          value={metricValue(agents, ({ items, total }) =>
            total === null ? `≥${number.format(items.length)}` : number.format(total),
          )}
          detail="In your catalog"
          valueTestId="overview-agents-count"
        />
        <MetricCard
          label="Requests observed"
          icon="activity"
          value={metricValue(spending, ({ solicitudes }) => number.format(solicitudes))}
          detail="This month (UTC)"
          valueTestId="overview-requests-count"
        />
        <MetricCard
          label="AI spending"
          icon="wallet"
          value={usd?.text ?? metricValue(spending, () => null)}
          valueTitle={usd?.title}
          detail="This month (UTC) · USD"
          valueTestId="overview-spending-value"
        />
      </div>
      <div className="dashboard-panels">
        <DashboardPanel
          title="Your agents"
          description={
            preview.length
              ? `Showing ${preview.length}${total === null ? '' : ` of ${number.format(total)}`} ${agentNoun}`
              : 'Agents in your catalog'
          }
          href="#/catalog"
          action="View catalog"
          testId="overview-agents-panel"
        >
          {agents.status === 'loading' ? (
            <ListSkeleton rows={PREVIEW_SIZE} withAvatar withTrailing label="Loading agents..." />
          ) : agents.status === 'error' ? (
            <p className="small muted">Unable to load agents.</p>
          ) : preview.length ? (
            <ul className="dashboard-list">
              {preview.map((agent, index) => (
                <AgentPreview key={agent.agent_id} agent={agent} index={index} />
              ))}
            </ul>
          ) : (
            <p className="small muted">No governed agents yet.</p>
          )}
        </DashboardPanel>
        <DashboardPanel
          title="Recent decisions"
          description="Latest model and tool activity"
          href="#/activity"
          action="All activity"
          testId="overview-activity-panel"
        >
          {decisions.status === 'loading' ? (
            <ListSkeleton rows={PREVIEW_SIZE} withAvatar withTrailing label="Loading recent activity..." />
          ) : decisions.status === 'error' ? (
            <p className="small muted">Unable to load recent decisions.</p>
          ) : decisions.data.length ? (
            <ul className="dashboard-list">
              {decisions.data.map((event) => (
                <DecisionPreview
                  key={event.registro_id}
                  event={event}
                  name={agentNames.get(event.agente.agent_id)}
                />
              ))}
            </ul>
          ) : (
            <p className="small muted">No recent gateway activity.</p>
          )}
        </DashboardPanel>
      </div>
    </section>
  );
}
