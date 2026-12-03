// #ai-dlc-gov
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import type {
  CambioAdministrativo,
  FiltrosAuditoria,
  OpcionAgente,
  TransaccionAuditoriaItem,
} from '../api/tipos';
import { useConsola } from '../app/contexto';
import { HistoryPanel } from '../control/HistoryPanel';
import { activityChannelLabel } from '../format/english';
import { DecisionPill } from '../decision/DecisionPill';
import { interfaceCopy } from '../format/interfaceCopy';
import { Alert, Button } from '../ui/legacy-primitives';
import { FilterDisclosure, PageHeader, TabBar, TableSkeleton, Timestamp } from '../ui';
import { ForensicRoutePanel } from './ForensicRoutePanel';

const copy = interfaceCopy.audit;

export interface AuditPageProps {
  initialAgentId?: string;
  initialTraceId?: string;
}

export function AuditPage({ initialAgentId = '', initialTraceId = '' }: AuditPageProps): ReactNode {
  const { api } = useConsola();
  const [tab, setTab] = useState<'decisions' | 'history'>('decisions');
  const [presentationMode, setPresentationMode] = useState(false);
  const [agentes, setAgentes] = useState<OpcionAgente[]>([]);
  const [traceId, setTraceId] = useState(initialTraceId);
  const [agentId, setAgentId] = useState(initialAgentId);
  const [modelo, setModelo] = useState('');
  const [tool, setTool] = useState('');
  const [decision, setDecision] = useState('');
  const [canal, setCanal] = useState('');
  const [conexion, setConexion] = useState('');
  const [usuario, setUsuario] = useState('');
  const [fromUtc, setFromUtc] = useState('');
  const [toUtc, setToUtc] = useState('');

  const [items, setItems] = useState<TransaccionAuditoriaItem[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [totalMatches, setTotalMatches] = useState<number>(0);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [historyFiltersOpen, setHistoryFiltersOpen] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState<FiltrosAuditoria>({});
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [duracionMs, setDuracionMs] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [seleccionada, setSeleccionada] = useState<{ traceId: string; registroId: string } | null>(
    initialTraceId ? { traceId: initialTraceId, registroId: '' } : null,
  );
  const forensicContainerRef = useRef<HTMLDivElement>(null);
  const originButtonRef = useRef<HTMLButtonElement | null>(null);

  const [historial, setHistorial] = useState<CambioAdministrativo[] | null>(null);
  const [historialCursor, setHistorialCursor] = useState<string | null>(null);

  useEffect(() => {
    if (!seleccionada) return;
    forensicContainerRef.current?.focus();
    forensicContainerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [seleccionada]);

  useEffect(() => {
    let activo = true;
    api
      .listarOpcionesAgentes(50)
      .then((page) => {
        if (activo) setAgentes(page.items);
      })
      .catch(() => {
        if (activo) setAgentes([]);
      });
    return () => {
      activo = false;
    };
  }, [api]);

  const buscar = useCallback(
    async (overrides?: FiltrosAuditoria) => {
      setCargando(true);
      setError('');
      try {
        const filtros: FiltrosAuditoria = overrides ?? {
          traceId: traceId.trim() || undefined,
          agentId: agentId || undefined,
          modelo: modelo.trim() || undefined,
          tool: tool.trim() || undefined,
          decision: decision || undefined,
          canal: canal || undefined,
          conexiones: conexion ? [conexion] : undefined,
          usuario: usuario.trim() || undefined,
          from: fromUtc.trim() || undefined,
          to: toUtc.trim() || undefined,
        };
        const res = await api.buscarTransacciones(filtros);
        setAppliedFilters(filtros);
        setItems(res.items);
        setNextCursor(res.next_cursor ?? null);
        setTotalMatches(res.total ?? res.items.length);
        setDuracionMs(res.duracion_ms);
      } catch (cause: unknown) {
        setError(cause instanceof ApiError ? cause.message : copy.loadError);
        setItems([]);
        setNextCursor(null);
        setTotalMatches(0);
      } finally {
        setCargando(false);
      }
    },
    [agentId, api, canal, conexion, decision, fromUtc, modelo, toUtc, tool, traceId, usuario],
  );

  const cargarMas = useCallback(async () => {
    if (!nextCursor || cargandoMas) return;
    setCargandoMas(true);
    try {
      const res = await api.buscarTransacciones({ ...appliedFilters, cursor: nextCursor });
      setItems((prev) => [...(prev ?? []), ...res.items]);
      setNextCursor(res.next_cursor ?? null);
      setTotalMatches(res.total ?? 0);
    } catch (cause: unknown) {
      setError(cause instanceof ApiError ? cause.message : copy.loadError);
    } finally {
      setCargandoMas(false);
    }
  }, [api, appliedFilters, cargandoMas, nextCursor]);

  useEffect(() => {
    let activo = true;
    const filtros = { traceId: initialTraceId || undefined, agentId: initialAgentId || undefined };
    api
      .buscarTransacciones(filtros)
      .then((res) => {
        if (!activo) return;
        setAppliedFilters(filtros);
        setItems(res.items);
        setNextCursor(res.next_cursor ?? null);
        setTotalMatches(res.total ?? res.items.length);
        setDuracionMs(res.duracion_ms);
        setError('');
      })
      .catch((cause: unknown) => {
        if (!activo) return;
        setError(cause instanceof ApiError ? cause.message : copy.loadError);
        setItems([]);
        setNextCursor(null);
        setTotalMatches(0);
      });
    return () => {
      activo = false;
    };
  }, [api, initialAgentId, initialTraceId]);

  useEffect(() => {
    if (tab !== 'history' || !agentId) return;
    let activo = true;
    api
      .historialAgente(agentId, { limite: 25 })
      .then((res) => {
        if (!activo) return;
        setHistorial(res.items);
        setHistorialCursor(res.next_cursor);
      })
      .catch(() => {
        if (activo) setHistorial([]);
      });
    return () => {
      activo = false;
    };
  }, [agentId, api, tab]);

  function limpiarFiltros(): void {
    setTraceId('');
    setAgentId('');
    setModelo('');
    setTool('');
    setDecision('');
    setCanal('');
    setConexion('');
    setUsuario('');
    setFromUtc('');
    setToUtc('');
    void buscar({});
  }

  async function cargarMasHistorial(): Promise<void> {
    if (!agentId || !historialCursor) return;
    const res = await api.historialAgente(agentId, { cursor: historialCursor, limite: 25 });
    setHistorial((prev) => [...(prev ?? []), ...res.items]);
    setHistorialCursor(res.next_cursor);
  }

  return (
    <section
      className={`reference-react-view gov-audit-page ${presentationMode ? 'gov-audit-presentation' : ''}`}
      data-testid="audit-page"
    >
      <PageHeader
        eyebrow={copy.title}
        title={copy.title}
        subtitle={copy.subtitle}
        actions={
          <button
            type="button"
            className="btn tiny"
            aria-pressed={presentationMode}
            onClick={() => setPresentationMode((v) => !v)}
            data-testid="audit-presentation-toggle"
          >
            {presentationMode ? copy.presentationActive : copy.presentationMode}
          </button>
        }
      />

      <TabBar
        label={copy.title}
        activeId={tab}
        onSelect={(id) => setTab(id === 'history' ? 'history' : 'decisions')}
        tabs={[
          { id: 'decisions', label: copy.decisionsTab, testId: 'audit-tab-decisions' },
          { id: 'history', label: copy.adminHistoryTab, testId: 'audit-tab-history' },
        ]}
      />

      {tab === 'decisions' ? (
        <>
          <FilterDisclosure
            open={filtersOpen}
            onToggle={() => setFiltersOpen((open) => !open)}
            active={Object.values(appliedFilters).some(Boolean)}
          >
            <form
              className="card card-pad gov-audit-filters"
              onSubmit={(event) => {
                event.preventDefault();
                void buscar();
              }}
              data-testid="audit-search-form"
            >
              <div className="op-compact-tools">
                <label>
                  {copy.traceId}
                  <input
                    className="field-input"
                    value={traceId}
                    onChange={(e) => setTraceId(e.target.value)}
                    placeholder="UUID"
                    data-testid="audit-filter-trace"
                  />
                </label>
                <label>
                  {copy.agent}
                  <select
                    className="field-select"
                    value={agentId}
                    onChange={(e) => setAgentId(e.target.value)}
                    data-testid="audit-filter-agent"
                  >
                    <option value="">{copy.allAgents}</option>
                    {agentes.map((a) => (
                      <option key={a.agent_id} value={a.agent_id}>
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {copy.decision}
                  <select
                    className="field-select"
                    value={decision}
                    onChange={(e) => setDecision(e.target.value)}
                    data-testid="audit-filter-decision"
                  >
                    <option value="">{copy.anyDecision}</option>
                    <option value="ALLOW">ALLOW</option>
                    <option value="DENY">DENY</option>
                    <option value="ALLOW_SHADOW">ALLOW_SHADOW</option>
                    <option value="GUARDRAIL_INTERVENED">GUARDRAIL_INTERVENED</option>
                    <option value="THROTTLED">THROTTLED</option>
                    <option value="UNAUTHORIZED">UNAUTHORIZED</option>
                  </select>
                </label>
                <label>
                  {copy.fromUtc}
                  <input
                    className="field-input"
                    value={fromUtc}
                    onChange={(e) => setFromUtc(e.target.value)}
                    placeholder="YYYY-MM-DDTHH:MM:SSZ"
                    data-testid="audit-filter-from"
                  />
                </label>
                <label>
                  {copy.toUtc}
                  <input
                    className="field-input"
                    value={toUtc}
                    onChange={(e) => setToUtc(e.target.value)}
                    placeholder="YYYY-MM-DDTHH:MM:SSZ"
                    data-testid="audit-filter-to"
                  />
                </label>
              </div>
              {moreFiltersOpen ? (
                <div className="op-compact-tools mt-4" data-testid="audit-more-filters-panel">
                  <label>
                    {copy.model}
                    <input
                      className="field-input"
                      value={modelo}
                      onChange={(e) => setModelo(e.target.value)}
                      data-testid="audit-filter-model"
                    />
                  </label>
                  <label>
                    {copy.tool}
                    <input
                      className="field-input"
                      value={tool}
                      onChange={(e) => setTool(e.target.value)}
                      data-testid="audit-filter-tool"
                    />
                  </label>
                  <label>
                    {copy.channel}
                    <select
                      className="field-select"
                      value={canal}
                      onChange={(e) => setCanal(e.target.value)}
                      data-testid="audit-filter-channel"
                    >
                      <option value="">{copy.anyChannel}</option>
                      <option value="inferencia">{activityChannelLabel('inferencia')}</option>
                      <option value="mcp">{activityChannelLabel('mcp')}</option>
                    </select>
                  </label>
                  <label>
                    {copy.connection}
                    <select
                      className="field-select"
                      value={conexion}
                      onChange={(e) => setConexion(e.target.value)}
                      data-testid="audit-filter-connection"
                    >
                      <option value="">{copy.anyConnection}</option>
                      <option value="A">Model (A)</option>
                      <option value="B">MCP Tools (B)</option>
                      <option value="C">User identity (C)</option>
                    </select>
                  </label>
                  <label>
                    {copy.person}
                    <input
                      className="field-input"
                      value={usuario}
                      onChange={(e) => setUsuario(e.target.value)}
                      data-testid="audit-filter-user"
                    />
                  </label>
                </div>
              ) : null}
              {(() => {
                const expertCount = [modelo, tool, canal, conexion, usuario].filter(
                  (v) => v.trim() !== '',
                ).length;
                const activeChips = [
                  modelo.trim() ? { label: `Model: ${modelo}`, clear: () => setModelo('') } : null,
                  tool.trim() ? { label: `Tool: ${tool}`, clear: () => setTool('') } : null,
                  canal
                    ? { label: `Channel: ${activityChannelLabel(canal)}`, clear: () => setCanal('') }
                    : null,
                  conexion ? { label: `Connection: ${conexion}`, clear: () => setConexion('') } : null,
                  usuario.trim() ? { label: `User: ${usuario}`, clear: () => setUsuario('') } : null,
                ].filter((c): c is { label: string; clear: () => void } => Boolean(c));
                return (
                  <>
                    {activeChips.length > 0 ? (
                      <div className="scope-chip-bar mt-4">
                        {activeChips.map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            className="scope-chip"
                            style={{ border: 0 }}
                            onClick={chip.clear}
                          >
                            {chip.label} ×
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <div className="button-row mt-4">
                      <Button variant="primary" type="submit" data-testid="audit-search-submit">
                        {copy.search}
                      </Button>
                      <Button
                        type="button"
                        data-testid="audit-more-filters-button"
                        onClick={() => setMoreFiltersOpen((open) => !open)}
                      >
                        {moreFiltersOpen
                          ? 'Fewer filters'
                          : expertCount > 0
                            ? `More filters (${expertCount})`
                            : 'More filters'}
                      </Button>
                      <Button type="button" onClick={limpiarFiltros} data-testid="audit-search-clear">
                        {copy.clear}
                      </Button>
                    </div>
                  </>
                );
              })()}
            </form>
          </FilterDisclosure>

          {error ? (
            <Alert type="error" header={copy.title}>
              {error}
            </Alert>
          ) : null}

          {cargando ? (
            <TableSkeleton
              testId="audit-loading"
              label="Loading audit records..."
              className="mt-4"
              rows={6}
              columns={[
                { label: copy.traceId, width: 'md' },
                { label: copy.agent, width: 'sm' },
                { label: copy.model, width: 'sm' },
                { label: copy.decision, pill: true, width: 'sm' },
                { label: copy.evidenceSealTitle, width: 'md' },
                { label: '', width: 'xs' },
              ]}
            />
          ) : null}

          {items && !cargando ? (
            <div className="card table-scroll mt-4">
              <p className="micro muted" data-testid="audit-results-summary">
                {copy.resultsSummary(items.length, duracionMs)}
                {totalMatches > items.length ? ` (of ${totalMatches} total)` : ''}
              </p>
              {items.length ? (
                <>
                  <table className="table" data-testid="audit-results-table">
                    <thead>
                      <tr>
                        <th>{copy.traceId}</th>
                        <th>{copy.agent}</th>
                        <th>{copy.model}</th>
                        <th>{copy.decision}</th>
                        <th>{copy.evidenceSealTitle}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const agentName =
                          item.agente.nombre ??
                          agentes.find((a) => a.agent_id === item.agente.agent_id)?.nombre ??
                          item.agente.agent_id;
                        return (
                          <tr key={item.registro_id} data-testid="audit-result-row">
                            <td className="mono">{item.trace_id ?? item.registro_id}</td>
                            <td>
                              <strong>{agentName}</strong>
                              <div className="micro muted mono">
                                <Timestamp iso={item.fin ?? item.inicio} />
                              </div>
                            </td>
                            <td>
                              {item.modelo ?? '—'}
                              {item.tools.length ? (
                                <div className="micro muted">{item.tools.join(', ')}</div>
                              ) : null}
                            </td>
                            <td>
                              <DecisionPill estado={item.estado} />
                            </td>
                            <td className="micro mono">
                              {item.evidencia.objeto_s3 ? (
                                <>
                                  GOVERNANCE
                                  {item.evidencia.retencion_hasta ? (
                                    <>
                                      {' '}
                                      · <Timestamp iso={item.evidencia.retencion_hasta} />
                                    </>
                                  ) : null}
                                </>
                              ) : (
                                copy.notCopiedYet
                              )}
                            </td>
                            <td>
                              {item.trace_id ? (
                                <Button
                                  onClick={(e) => {
                                    originButtonRef.current = e.currentTarget;
                                    setSeleccionada({
                                      traceId: item.trace_id as string,
                                      registroId: item.registro_id,
                                    });
                                  }}
                                  data-testid="audit-open-forensic-button"
                                >
                                  {copy.openForensicRoute}
                                </Button>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {nextCursor ? (
                    <div className="directory-footer">
                      <Button
                        type="button"
                        loading={cargandoMas}
                        data-testid="audit-load-more"
                        onClick={() => void cargarMas()}
                      >
                        Load more results
                      </Button>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="small muted" data-testid="audit-empty">
                  {copy.emptyResults}
                </p>
              )}
            </div>
          ) : null}

          {seleccionada ? (
            <div className="mt-4" ref={forensicContainerRef} tabIndex={-1}>
              <ForensicRoutePanel
                traceId={seleccionada.traceId}
                registroIdInicial={seleccionada.registroId}
                presentationMode={presentationMode}
                onCerrar={() => {
                  setSeleccionada(null);
                  requestAnimationFrame(() => originButtonRef.current?.focus());
                }}
              />
            </div>
          ) : null}
        </>
      ) : (
        <div className="mt-4">
          <FilterDisclosure
            open={historyFiltersOpen}
            onToggle={() => setHistoryFiltersOpen((open) => !open)}
            active={Boolean(agentId)}
          >
            <div className="card card-pad" style={{ marginBottom: 16 }}>
              <label style={{ display: 'grid', gap: 6, maxWidth: 360 }}>
                <span className="small muted">{copy.agent}</span>
                <select
                  className="field-select"
                  value={agentId}
                  onChange={(e) => {
                    setAgentId(e.target.value);
                    setHistorial(null);
                    setHistorialCursor(null);
                  }}
                  data-testid="audit-history-agent-select"
                >
                  <option value="">{copy.allAgents}</option>
                  {agentes.map((a) => (
                    <option key={a.agent_id} value={a.agent_id}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </FilterDisclosure>
          {agentId ? (
            <HistoryPanel
              items={historial}
              haySiguiente={Boolean(historialCursor)}
              onSiguiente={() => void cargarMasHistorial()}
            />
          ) : (
            <p className="small muted">{copy.selectAgentForHistory}</p>
          )}
        </div>
      )}
    </section>
  );
}
