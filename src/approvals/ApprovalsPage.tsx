// #ai-dlc-gov
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import type { AprobacionEstado, AprobacionSolicitud } from '../api/tipos';
import { useConsola } from '../app/contexto';
import { approvalModalityLabel, approvalStatusLabel, toolClassLabel } from '../format/english';
import { Alert, Button, Modal } from '../ui/legacy-primitives';
import { CardGridSkeleton, PageHeader, Timestamp, WorkspaceIcon } from '../ui';

const REQUEST_LIMIT = 50;
const QUEUES = { pending: 'Pending', reviewed: 'Reviewed', all: 'All' } as const;
type Queue = keyof typeof QUEUES;
type Decision = 'aprobar' | 'rechazar';
const STATUS_STYLE = {
  PENDIENTE: { tone: 'pending', icon: 'clock', label: 'Needs approval' },
  APROBADA: { tone: 'allowed', icon: 'check', label: approvalStatusLabel('APROBADA') },
  RECHAZADA: { tone: 'blocked', icon: 'disconnected', label: approvalStatusLabel('RECHAZADA') },
  VENCIDA: { tone: 'outside', icon: 'clock', label: approvalStatusLabel('VENCIDA') },
} as const;

function formatPerson(fallback: string, nombre?: string | null, rawId?: string | null): string {
  if (nombre) return nombre;
  if (!rawId) return fallback;
  if (rawId.includes('cognito-idp.') && rawId.includes('#')) {
    const sub = rawId.split('#').pop() ?? '';
    return sub ? `${fallback} (${sub.slice(0, 8)}…)` : fallback;
  }
  return rawId;
}

function formatCountdown(venceEn: string, ahoraMs: number): string | null {
  const diffS = Math.ceil((Date.parse(venceEn) - ahoraMs) / 1000);
  if (!Number.isFinite(diffS) || diffS <= 0) return null;
  const mins = Math.floor(diffS / 60);
  const secs = diffS % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function requester(item: AprobacionSolicitud): string {
  return item.user_id && item.user_id !== 'solo_workload'
    ? formatPerson('requester', null, item.user_id)
    : 'Workload only';
}

function ApprovalStatus({ estado }: { estado: AprobacionEstado }): ReactNode {
  const status = STATUS_STYLE[estado];
  return (
    <span className="pill mini" data-status={status.tone}>
      <WorkspaceIcon name={status.icon} size={12} />
      {status.label}
    </span>
  );
}

export function ApprovalsPage(): ReactNode {
  const { api, principal } = useConsola();
  const [queue, setQueue] = useState<Queue>('pending');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<AprobacionSolicitud[]>([]);
  const [limited, setLimited] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [selected, setSelected] = useState<AprobacionSolicitud | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [comment, setComment] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [ahoraMs, setAhoraMs] = useState(() => Date.now());
  const [refreshKey, setRefreshKey] = useState(0);
  const commentInput = useRef<HTMLInputElement>(null);

  const esAprobador = principal.roles.includes('aprobador');
  const esOriginador = (item: AprobacionSolicitud) => item.originador_id === principal.nombre;
  const puedeDecidir = (item: AprobacionSolicitud, ahora: number) =>
    esAprobador &&
    !esOriginador(item) &&
    item.estado === 'PENDIENTE' &&
    formatCountdown(item.vence_en, ahora) !== null;

  function refresh() {
    setCargando(true);
    setError('');
    setRefreshKey((key) => key + 1);
  }

  useEffect(() => {
    let activo = true;
    // A page of recent requests can omit older pending items. Keep the pending queue independently bounded.
    void Promise.all([
      api.listarAprobaciones('PENDIENTE', REQUEST_LIMIT),
      api.listarAprobaciones(undefined, REQUEST_LIMIT),
    ])
      .then(([pending, recent]) => {
        if (!activo) return;
        const unique = new Map([...pending.items, ...recent.items].map((item) => [item.approval_id, item]));
        const loaded = [...unique.values()].sort((a, b) => b.creada_en.localeCompare(a.creada_en));
        setItems(loaded);
        setLimited(pending.items.length >= REQUEST_LIMIT || recent.items.length >= REQUEST_LIMIT);
        window.dispatchEvent(
          new CustomEvent('gov:approvals-updated', {
            detail: { pendingCount: loaded.filter((item) => item.estado === 'PENDIENTE').length },
          }),
        );
      })
      .catch((causa: unknown) => {
        if (activo) setError(causa instanceof ApiError ? causa.message : 'Unable to load approvals.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [api, refreshKey]);

  useEffect(() => {
    const id = window.setInterval(() => setAhoraMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (selected && decision) commentInput.current?.focus();
  }, [selected, decision]);

  function openRequest(item: AprobacionSolicitud, intent: Decision | null = null) {
    setSelected(item);
    setDecision(intent);
    setComment('');
    setDecisionError('');
  }

  const resolver = async (item: AprobacionSolicitud, accion: Decision) => {
    if (procesando || !puedeDecidir(item, ahoraMs)) return;
    setProcesando(true);
    setDecisionError('');
    setFeedback('');
    try {
      if (accion === 'aprobar') {
        await api.aprobarSolicitud(item.approval_id, comment);
      } else {
        await api.rechazarSolicitud(item.approval_id, comment);
      }
      setFeedback(
        `${accion === 'aprobar' ? 'Approved' : 'Rejected'} ${item.tool_nombre} for ${item.agent_nombre || item.agent_id}.`,
      );
      setSelected(null);
      refresh();
    } catch (causa) {
      setDecisionError(causa instanceof ApiError ? causa.message : 'Unable to update approval request.');
    } finally {
      setProcesando(false);
    }
  };

  const search = query.trim().toLowerCase();
  const matches = items.filter((item) =>
    [
      item.approval_id,
      item.agent_nombre ?? '',
      item.agent_id,
      item.tool_nombre,
      item.user_id,
      requester(item),
    ]
      .join(' ')
      .toLowerCase()
      .includes(search),
  );
  const queues = {
    pending: matches
      .filter((item) => item.estado === 'PENDIENTE')
      .sort((a, b) => Date.parse(a.vence_en) - Date.parse(b.vence_en)),
    reviewed: matches.filter((item) => item.estado !== 'PENDIENTE'),
    all: matches,
  };

  const closeRequest = () => {
    if (!procesando) setSelected(null);
  };

  return (
    <section className="reference-react-view page-section" data-testid="approvals-page">
      <PageHeader
        eyebrow="EXECUTION REVIEW"
        title="Approvals"
        subtitle="Review tool execution requests and their decisions."
        actions={
          <button className="btn" type="button" aria-haspopup="dialog" onClick={() => setHelpOpen(true)}>
            <WorkspaceIcon name="help" size={15} />
            How approvals work
          </button>
        }
      />
      <div className="approvals-toolbar">
        <label className="input-wrap directory-search">
          <WorkspaceIcon name="audit" size={17} />
          <input
            type="search"
            aria-label="Search approvals"
            placeholder="Agent, request, requester or ID"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button className="btn tiny" type="button" disabled={cargando} onClick={refresh}>
          Refresh
        </button>
      </div>
      <div className="catalog-filters" role="group" aria-label="Filter approvals">
        {(Object.keys(QUEUES) as Queue[]).map((id) => (
          <button
            key={id}
            className={`filter-chip${queue === id ? ' selected' : ''}`}
            type="button"
            aria-pressed={queue === id}
            data-testid={id === 'reviewed' ? 'approvals-tab-history' : `approvals-tab-${id}`}
            onClick={() => setQueue(id)}
          >
            {QUEUES[id]}
            {!cargando && !error ? (
              <>
                {' '}
                <span>{queues[id].length}</span>
              </>
            ) : null}
          </button>
        ))}
      </div>

      {error ? (
        <Alert type="error" header="Approvals error">
          {error}
        </Alert>
      ) : null}
      {feedback ? (
        <Alert type="success" data-testid="approvals-feedback">
          {feedback}
        </Alert>
      ) : null}

      {cargando ? (
        <CardGridSkeleton
          variant="approvals"
          count={3}
          testId="approvals-loading"
          label="Loading approvals..."
        />
      ) : error ? null : queues[queue].length === 0 ? (
        <div className="empty-state" data-testid="approvals-empty">
          {search
            ? 'No matching requests.'
            : {
                pending: 'No pending approval requests.',
                reviewed: 'No reviewed approval requests.',
                all: 'No approval requests.',
              }[queue]}
        </div>
      ) : (
        <div className="approvals-list" data-testid="approvals-list">
          {queues[queue].map((item) => {
            const countdown = item.estado === 'PENDIENTE' ? formatCountdown(item.vence_en, ahoraMs) : null;
            const expiredInQueue = item.estado === 'PENDIENTE' && countdown === null;
            const status = expiredInQueue ? 'VENCIDA' : item.estado;
            return (
              <article
                key={item.approval_id}
                className="card card-pad approval-card"
                data-testid={`approval-card-${item.approval_id}`}
              >
                <div className="approval-card__summary">
                  <div className="approval-card__badges">
                    <ApprovalStatus estado={status} />
                    <span className="micro muted" title={item.approval_id}>
                      {item.approval_id.length > 16 ? `${item.approval_id.slice(0, 12)}…` : item.approval_id}
                    </span>
                  </div>
                  <h2>{item.tool_nombre}</h2>
                  <p className="small muted">
                    {approvalModalityLabel(item.modalidad)} · {toolClassLabel(item.tool_clase)}
                  </p>
                  <div className="approval-card__metadata micro muted">
                    <a className="text-link" href={`#/agent/${encodeURIComponent(item.agent_id)}`}>
                      {item.agent_nombre || item.agent_id}
                    </a>
                    <span title={item.user_id}>
                      {item.user_id && item.user_id !== 'solo_workload' ? 'Requested by ' : ''}
                      {requester(item)}
                    </span>
                    {countdown ? (
                      <span data-testid={`countdown-${item.approval_id}`}>Expires in {countdown}</span>
                    ) : item.resuelta_en ? (
                      <Timestamp iso={item.resuelta_en} />
                    ) : null}
                  </div>
                  {item.estado === 'PENDIENTE' && esAprobador && esOriginador(item) && !expiredInQueue ? (
                    <p className="small muted">Originators cannot approve their own request.</p>
                  ) : null}
                </div>
                <div className="approval-card__actions">
                  <button
                    className="btn tiny"
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => openRequest(item)}
                  >
                    Details
                  </button>
                  {puedeDecidir(item, ahoraMs) ? (
                    <>
                      <button
                        className="btn tiny"
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => openRequest(item, 'rechazar')}
                      >
                        Reject
                      </button>
                      <button
                        className="btn tiny primary"
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => openRequest(item, 'aprobar')}
                      >
                        Approve
                      </button>
                    </>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {!cargando && !error && limited ? (
        <p className="directory-footer">
          Showing the loaded requests. Older requests may be outside this list.
        </p>
      ) : null}
      {!cargando && !error && !esAprobador && queue !== 'reviewed' && queues.pending.length > 0 ? (
        <div className="tip approvals-access" role="note">
          <WorkspaceIcon name="users" size={17} />
          <span>
            Approval decisions require the Approver role. You can inspect requests and their decisions.
          </span>
        </div>
      ) : null}

      <Modal visible={helpOpen} header="How approvals work" onDismiss={() => setHelpOpen(false)}>
        <p>Some tool requests need a decision from an Approver before they can proceed.</p>
        <p>
          For a single-use grant, the agent retries the matching request after approval. One matching retry
          can use the grant before it expires.
        </p>
        <p>Open Details to inspect the masked arguments and view the related transaction in Audit.</p>
      </Modal>
      {selected ? (
        <Modal
          visible
          header={selected.tool_nombre}
          onDismiss={closeRequest}
          data-testid="approval-details"
          footer={
            puedeDecidir(selected, ahoraMs) ? (
              <div className="button-row">
                {decision ? (
                  <>
                    <Button disabled={procesando} onClick={closeRequest}>
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      loading={procesando}
                      data-testid={`confirm-${decision}-${selected.approval_id}`}
                      onClick={() => void resolver(selected, decision)}
                    >
                      {decision === 'aprobar' ? 'Confirm approve' : 'Confirm reject'}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button onClick={() => setDecision('rechazar')}>Reject</Button>
                    <Button variant="primary" onClick={() => setDecision('aprobar')}>
                      Approve
                    </Button>
                  </>
                )}
              </div>
            ) : undefined
          }
        >
          <dl className="approval-details">
            <div>
              <dt>Request ID</dt>
              <dd>{selected.approval_id}</dd>
            </div>
            <div>
              <dt>Agent</dt>
              <dd>{selected.agent_nombre || selected.agent_id}</dd>
            </div>
            <div>
              <dt>Requester</dt>
              <dd>{requester(selected)}</dd>
            </div>
            <div>
              <dt>Review deadline</dt>
              <dd>
                <Timestamp iso={selected.vence_en} />
              </dd>
            </div>
            <div className="approval-details__wide">
              <dt>Arguments (masked)</dt>
              <dd>
                <pre className="approval-arguments mono">{selected.argumentos_enmascarados}</pre>
              </dd>
            </div>
          </dl>
          {selected.trace_id ? (
            <p>
              <a className="text-link" href={`#/audit?trace=${encodeURIComponent(selected.trace_id)}`}>
                View in Audit
              </a>
            </p>
          ) : null}
          {selected.comentario ? (
            <p className="small muted">
              Decision comment (
              {formatPerson('reviewer', selected.resuelta_por_nombre, selected.resuelta_por)}):{' '}
              {selected.comentario}
            </p>
          ) : null}
          {selected.estado === 'PENDIENTE' && !formatCountdown(selected.vence_en, ahoraMs) ? (
            <p className="small muted">This request expired and can no longer be decided.</p>
          ) : null}
          {decision && puedeDecidir(selected, ahoraMs) ? (
            <div className="approval-card__confirm">
              <p>
                {decision === 'aprobar'
                  ? 'Grant single-use execution for this request?'
                  : 'Reject this execution request?'}
              </p>
              <label className="field">
                <span>Optional comment</span>
                <input
                  ref={commentInput}
                  type="text"
                  className="field-input"
                  aria-label={`Comment for ${selected.approval_id}`}
                  value={comment}
                  maxLength={500}
                  disabled={procesando}
                  onChange={(event) => setComment(event.target.value)}
                />
              </label>
            </div>
          ) : null}
          {decisionError ? (
            <Alert type="error" header="Approval decision failed">
              {decisionError}
            </Alert>
          ) : null}
        </Modal>
      ) : null}
    </section>
  );
}
