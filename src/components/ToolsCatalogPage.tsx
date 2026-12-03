// #ai-dlc-gov
// Catalog -> Tools view matching the reference mockup: cross-agent tools directory with
// search, operational status filters, responsive table/cards, and detail/review drawer.
import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import type { Agente, ClaseTool, SupervisionTool, ToolAgente } from '../api/tipos';
import { esOperador, useConsola } from '../app/contexto';
import {
  TOOL_CLASS_SHORT,
  toolNeedsAction,
  toolOperationalStatus,
  type ToolOperationalStatus,
  type ToolStatusKey,
} from '../agents/tools/toolStatus';
import { SchemaChangedBadge, SchemaDiff } from '../agents/tools/ToolsPanel';
import { workspaceLabels } from '../format/english';
import { interfaceCopy } from '../format/interfaceCopy';
import { Alert } from '../ui/legacy-primitives';
import { PageHeader, TabBar, TableSkeleton } from '../ui';
import { CATALOG_TABS } from './catalogTabs';
import { CreateAgentForm } from './alta/CreateAgentForm';

type ToolFilter = 'all' | 'checked' | 'attention' | 'outside';

interface CatalogToolEntry {
  agent: Agente;
  tool: ToolAgente;
}

interface CatalogToolRow extends CatalogToolEntry {
  status: ToolOperationalStatus;
}

const INITIAL_LIMIT = 30;
const MAX_AGENT_PAGES = 5;
const TOOL_BATCH_SIZE = 8;

const SUPERVISION_BY_CLASS: Record<ClaseTool, SupervisionTool> = {
  lectura: 'autonoma',
  escritura: 'notificar',
  destructiva_o_critica: 'requiere_aprobacion',
  sin_clasificar: 'requiere_aprobacion',
};

const iconPaths = {
  check: <path d="m5 12 4 4L19 6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  unplug: <path d="m3 3 18 18M10 7l2-2 7 7-2 2M5 11l7 7-2 2" />,
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M5 5l14 14M19 5 5 19" />,
} as const;

function ToolIcon({ name, size = 15 }: { name: keyof typeof iconPaths; size?: number }): ReactNode {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconPaths[name]}
    </svg>
  );
}

function executionIcon(key: ToolStatusKey): keyof typeof iconPaths {
  if (key === 'outside' || key === 'retired') return 'unplug';
  if (key === 'checked') return 'check';
  if (key === 'observe') return 'eye';
  return 'clock';
}

function approvalLabel(estado: ToolAgente['estado_aprobacion']): string {
  if (estado === 'aprobada') return interfaceCopy.catalogTools.approved;
  if (estado === 'no_aprobada') return interfaceCopy.catalogTools.notApproved;
  return interfaceCopy.catalogTools.needsReview;
}

function reviewStatusSummary(estado: ToolAgente['estado_aprobacion']): string {
  if (estado === 'aprobada') return interfaceCopy.catalogTools.approvedLower;
  if (estado === 'no_aprobada') return interfaceCopy.catalogTools.rejectedLower;
  return interfaceCopy.catalogTools.pendingLower;
}

function CatalogToolDrawer({
  entry,
  status,
  operador,
  onClose,
  onSaved,
}: {
  entry: CatalogToolEntry;
  status: ToolOperationalStatus;
  operador: boolean;
  onClose: () => void;
  onSaved: (agentId: string, updated: ToolAgente) => void;
}): ReactNode {
  const { api } = useConsola();
  const { agent, tool } = entry;
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  const [clase, setClase] = useState<ClaseTool>(tool.clase);
  const [estado, setEstado] = useState<ToolAgente['estado_aprobacion']>(tool.estado_aprobacion);
  const [supervision, setSupervision] = useState<SupervisionTool>(tool.supervision);
  const [supervisionTouched, setSupervisionTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]',
      );
      if (!focusables?.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const currentSupervision = supervisionTouched
    ? supervision
    : clase !== tool.clase
      ? SUPERVISION_BY_CLASS[clase]
      : tool.supervision;

  const versions = tool.versiones ?? [];
  const currentVersion =
    versions.find((v) => v.schema_version_id === tool.version_esquema) ?? versions.at(-1);
  const previousVersion = versions.length > 1 ? versions[versions.length - 2] : undefined;
  const schemaObject = currentVersion?.esquema ?? tool.esquema ?? {};

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setError('');
    const changes: Parameters<typeof api.editarTool>[2] = { revisada: true };
    if (clase !== tool.clase) changes.clase = clase;
    if (estado !== tool.estado_aprobacion) changes.estado_aprobacion = estado;
    if (supervisionTouched && supervision !== tool.supervision) changes.supervision = supervision;
    try {
      const updated = await api.editarTool(agent.agent_id, tool.tool_id, changes);
      onSaved(agent.agent_id, {
        ...tool,
        ...updated,
        esquema: updated.esquema ?? tool.esquema,
        versiones: updated.versiones ?? tool.versiones,
      });
      setSavedNotice(true);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : interfaceCopy.tools.saveFailedFallback);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="scrim" data-testid="tool-detail-backdrop" onClick={onClose} />
      <aside
        ref={dialogRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tool-detail-title"
        data-testid="tool-detail-drawer"
      >
        <header className="drawer-header">
          <div>
            <div className="drawer-label">{interfaceCopy.catalogTools.detailsEyebrow}</div>
            <h2 id="tool-detail-title">{tool.nombre}</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn"
            aria-label={interfaceCopy.catalogTools.closeDetails}
            data-testid="tool-detail-close-button"
            onClick={onClose}
          >
            <ToolIcon name="x" size={18} />
          </button>
        </header>
        <div className="drawer-body">
          <div className="op-attribute">
            <span>{interfaceCopy.catalogTools.colAgent}</span>
            <a className="text-link" href={`#/agent/${encodeURIComponent(agent.agent_id)}`}>
              {agent.nombre}
            </a>
          </div>
          <div className="op-attribute">
            <span>{interfaceCopy.catalogTools.executionLabel}</span>
            <strong>{status.label}</strong>
          </div>
          <div className="op-attribute">
            <span>{interfaceCopy.catalogTools.suggestedClassLabel}</span>
            <strong>
              {TOOL_CLASS_SHORT[tool.clase]} ·{' '}
              {tool.clase_confirmada
                ? interfaceCopy.catalogTools.confirmed
                : interfaceCopy.catalogTools.suggestedLower}
            </strong>
          </div>
          <div className="op-attribute">
            <span>{interfaceCopy.catalogTools.reviewStatusLabel}</span>
            <strong>{reviewStatusSummary(tool.estado_aprobacion)}</strong>
          </div>
          <div className="op-attribute">
            <span>{interfaceCopy.catalogTools.schemaLabel}</span>
            <strong>{interfaceCopy.catalogTools.schemaVersion(tool.version_esquema || '1')}</strong>
          </div>
          <pre className="op-pre">{JSON.stringify(schemaObject, null, 2)}</pre>
          {previousVersion ? (
            <SchemaDiff
              anterior={previousVersion.esquema}
              actual={currentVersion?.esquema ?? tool.esquema ?? undefined}
            />
          ) : null}
          {!tool.centralizada ? (
            <div className="tip">
              <ToolIcon name="unplug" size={16} />
              <span>{interfaceCopy.catalogTools.outsideGatewayTip}</span>
            </div>
          ) : null}
          {operador && agent.modo !== 'retirado' ? (
            <>
              <h3>{interfaceCopy.tools.reviewTool}</h3>
              <form id="op-tool-form" data-testid="edit-tool-form" onSubmit={(e) => void handleSubmit(e)}>
                <div className="field-group">
                  <label className="field-label" htmlFor="catalog-tool-class">
                    {interfaceCopy.catalogTools.classificationLabel}
                  </label>
                  <select
                    id="catalog-tool-class"
                    className="field-select op-select"
                    data-testid="edit-tool-class"
                    value={clase}
                    onChange={(event) => setClase(event.target.value as ClaseTool)}
                  >
                    <option value="lectura">{TOOL_CLASS_SHORT.lectura}</option>
                    <option value="escritura">{TOOL_CLASS_SHORT.escritura}</option>
                    <option value="destructiva_o_critica">Critical / destructive</option>
                    <option value="sin_clasificar">{TOOL_CLASS_SHORT.sin_clasificar}</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="catalog-tool-decision">
                    {interfaceCopy.catalogTools.decisionLabel}
                  </label>
                  <select
                    id="catalog-tool-decision"
                    className="field-select op-select"
                    data-testid="edit-tool-state"
                    value={estado}
                    onChange={(event) => setEstado(event.target.value as ToolAgente['estado_aprobacion'])}
                  >
                    <option value="aprobada">{interfaceCopy.catalogTools.approveForCatalog}</option>
                    <option value="no_aprobada">{interfaceCopy.catalogTools.rejectTool}</option>
                    <option value="pendiente_revision">{interfaceCopy.catalogTools.keepPending}</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="catalog-tool-supervision">
                    {interfaceCopy.catalogTools.supervisionLabel}
                  </label>
                  <select
                    id="catalog-tool-supervision"
                    className="field-select op-select"
                    data-testid="edit-tool-supervision"
                    value={currentSupervision}
                    onChange={(event) => {
                      setSupervision(event.target.value as SupervisionTool);
                      setSupervisionTouched(true);
                    }}
                  >
                    <option value="autonoma">{interfaceCopy.tools.supervisionLabels.autonoma}</option>
                    <option value="notificar">{interfaceCopy.tools.supervisionLabels.notificar}</option>
                    <option value="requiere_aprobacion">
                      {interfaceCopy.catalogTools.humanApprovalOption}
                    </option>
                  </select>
                </div>
                <p className="micro muted">{interfaceCopy.catalogTools.humanApprovalNote}</p>
                {savedNotice ? (
                  <Alert type="success">{interfaceCopy.tools.changesSavedTheyTakeEffectWithin10}</Alert>
                ) : null}
                {error ? (
                  <Alert type="error" data-testid="edit-tool-error">
                    {error}
                  </Alert>
                ) : null}
                <div className="modal-actions">
                  <button
                    type="submit"
                    className="btn primary"
                    data-testid="edit-tool-save-button"
                    disabled={saving}
                  >
                    {saving ? interfaceCopy.tools.saving : interfaceCopy.catalogTools.reviewChanges}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <p className="op-note">
              {agent.modo === 'retirado'
                ? interfaceCopy.catalogTools.retiredAgentReadOnly
                : interfaceCopy.catalogTools.auditorReadOnly}
            </p>
          )}
        </div>
        <footer className="drawer-footer">
          <button type="button" className="btn" onClick={onClose}>
            {interfaceCopy.tools.close}
          </button>
        </footer>
      </aside>
    </>
  );
}

export function ToolsCatalogPage(): ReactNode {
  const { api, principal } = useConsola();
  const operador = esOperador(principal);
  const cargarOpcionesAlta = useCallback(() => api.listarModelosAlta(), [api]);

  const [entries, setEntries] = useState<CatalogToolEntry[] | null>(null);
  const [agentCount, setAgentCount] = useState(0);
  const [serverCursor, setServerCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [partialInfo, setPartialInfo] = useState<{ failedAgents: number; truncatedAgents: boolean } | null>(
    null,
  );
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState(-1);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ToolFilter>('all');
  const [limit, setLimit] = useState(INITIAL_LIMIT);
  const [selected, setSelected] = useState<CatalogToolEntry | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const triggerRef = useRef<HTMLElement | null>(null);
  const loading = loadedKey !== reloadKey;

  useEffect(() => {
    let active = true;

    const loadAll = async (): Promise<void> => {
      if (typeof api.listarCatalogoTools === 'function') {
        const page = await api.listarCatalogoTools(50, null);
        if (!active) return;
        const loaded = page.items.map(({ agente, tool }): CatalogToolEntry => ({ agent: agente, tool }));
        setAgentCount(new Set(loaded.map((item) => item.agent.agent_id)).size);
        setEntries(loaded);
        setServerCursor(page.next_cursor ?? null);
        setPartialInfo(null);
        setError('');
        setLoadedKey(reloadKey);
        return;
      }

      const agents: Agente[] = [];
      let cursor: string | null = null;
      let truncatedAgents = false;
      for (let page = 0; page < MAX_AGENT_PAGES; page++) {
        const res = await api.listarAgentes(50, cursor);
        agents.push(...res.items);
        if (!res.next_cursor) break;
        cursor = res.next_cursor;
        if (page === MAX_AGENT_PAGES - 1) truncatedAgents = true;
      }
      if (!active) return;
      setAgentCount(agents.length);
      if (agents.length === 0) {
        setEntries([]);
        setPartialInfo(null);
        setError('');
        setLoadedKey(reloadKey);
        return;
      }
      const loaded: CatalogToolEntry[] = [];
      let firstError: unknown = null;
      let failedAgents = 0;
      for (let start = 0; start < agents.length; start += TOOL_BATCH_SIZE) {
        const batch = agents.slice(start, start + TOOL_BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map(async (agent) => {
            const toolsPage = await api.listarTools(agent.agent_id, false);
            return toolsPage.items.map((tool): CatalogToolEntry => ({ agent, tool }));
          }),
        );
        if (!active) return;
        for (const result of results) {
          if (result.status === 'fulfilled') {
            loaded.push(...result.value);
          } else {
            failedAgents += 1;
            if (!firstError) firstError = result.reason;
          }
        }
      }
      if (loaded.length === 0 && firstError && failedAgents === agents.length) {
        throw firstError;
      }
      setEntries(loaded);
      setPartialInfo(failedAgents > 0 || truncatedAgents ? { failedAgents, truncatedAgents } : null);
      setError('');
      setLoadedKey(reloadKey);
    };

    loadAll().catch((cause: unknown) => {
      if (!active) return;
      setEntries(null);
      setPartialInfo(null);
      setError(cause instanceof ApiError ? cause.message : interfaceCopy.catalog.toolsAgentLoadFailed);
      setLoadedKey(reloadKey);
    });

    return () => {
      active = false;
    };
  }, [api, reloadKey]);

  const loadMoreServer = useCallback(async (): Promise<void> => {
    if (!serverCursor || loadingMore || typeof api.listarCatalogoTools !== 'function') return;
    setLoadingMore(true);
    try {
      const page = await api.listarCatalogoTools(50, serverCursor);
      const nextEntries = page.items.map(({ agente, tool }): CatalogToolEntry => ({ agent: agente, tool }));
      setEntries((prev) => {
        const merged = [...(prev ?? []), ...nextEntries];
        setAgentCount(new Set(merged.map((item) => item.agent.agent_id)).size);
        return merged;
      });
      setServerCursor(page.next_cursor ?? null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : interfaceCopy.catalog.toolsAgentLoadFailed);
    } finally {
      setLoadingMore(false);
    }
  }, [api, loadingMore, serverCursor]);

  const query = search.trim().toLowerCase();

  const searchedRows = useMemo<CatalogToolRow[]>(() => {
    if (!entries) return [];
    return entries
      .filter(({ agent, tool }) =>
        `${tool.nombre} ${TOOL_CLASS_SHORT[tool.clase]} ${agent.nombre}`.toLowerCase().includes(query),
      )
      .map((entry) => ({
        ...entry,
        status: toolOperationalStatus(entry.agent, entry.tool),
      }));
  }, [entries, query]);

  const counts = useMemo(
    () => ({
      all: searchedRows.length,
      checked: searchedRows.filter((row) => row.status.key !== 'outside').length,
      attention: searchedRows.filter((row) => toolNeedsAction(row.tool, row.status)).length,
      outside: searchedRows.filter((row) => row.status.key === 'outside').length,
    }),
    [searchedRows],
  );

  const visibleRows = useMemo(
    () =>
      searchedRows.filter((row) => {
        if (filter === 'all') return true;
        if (filter === 'checked') return row.status.key !== 'outside';
        if (filter === 'attention') return toolNeedsAction(row.tool, row.status);
        return row.status.key === 'outside';
      }),
    [searchedRows, filter],
  );

  const pagedRows = visibleRows.slice(0, limit);

  const openDetail = useCallback(
    async (entry: CatalogToolEntry): Promise<void> => {
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setSelected(entry);
      try {
        const detailPage = await api.listarTools(entry.agent.agent_id, true);
        const fullTool = detailPage.items.find((item) => item.tool_id === entry.tool.tool_id);
        if (fullTool) {
          setSelected((current) =>
            current &&
            current.agent.agent_id === entry.agent.agent_id &&
            current.tool.tool_id === entry.tool.tool_id
              ? { agent: current.agent, tool: fullTool }
              : current,
          );
        }
      } catch {
        // Keep summary details visible if schema fetch fails.
      }
    },
    [api],
  );

  const closeDetail = useCallback((): void => {
    setSelected(null);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  const handleSaved = useCallback((agentId: string, updated: ToolAgente): void => {
    setEntries((prev) =>
      (prev ?? []).map((item) =>
        item.agent.agent_id === agentId && item.tool.tool_id === updated.tool_id
          ? { ...item, tool: updated }
          : item,
      ),
    );
    setSelected((current) =>
      current && current.agent.agent_id === agentId && current.tool.tool_id === updated.tool_id
        ? { ...current, tool: updated }
        : current,
    );
  }, []);

  const filterChips: ReadonlyArray<{ id: ToolFilter; label: string; count: number }> = [
    { id: 'all', label: interfaceCopy.catalogTools.filterAll, count: counts.all },
    { id: 'checked', label: interfaceCopy.catalogTools.filterRouted, count: counts.checked },
    { id: 'attention', label: interfaceCopy.catalogTools.filterNeedsAction, count: counts.attention },
    { id: 'outside', label: interfaceCopy.catalogTools.filterOutsideGateway, count: counts.outside },
  ];

  const selectedStatus = selected ? toolOperationalStatus(selected.agent, selected.tool) : null;

  return (
    <section
      className="reference-react-view"
      data-testid="tools-catalog-page"
      aria-label={interfaceCopy.catalogTools.catalogTools}
    >
      <PageHeader
        eyebrow={interfaceCopy.catalogTools.yourWorkspace}
        title={workspaceLabels.catalog}
        subtitle="Agents, tools, rules, and configured models in your workspace."
        actions={
          operador ? (
            <button
              type="button"
              className="btn primary"
              data-testid="create-agent-button"
              onClick={() => setCreateOpen(true)}
            >
              <ToolIcon name="plus" size={15} />
              {interfaceCopy.catalog.addAgent}
            </button>
          ) : undefined
        }
      />

      <TabBar
        label={interfaceCopy.catalogTools.catalogSections}
        tabs={CATALOG_TABS}
        activeId="tools"
        rightSlot={
          <label className="input-wrap" style={{ width: 'min(300px, 100%)' }}>
            <ToolIcon name="search" size={17} />
            <input
              id="catalog-search"
              type="search"
              placeholder={interfaceCopy.catalogTools.searchToolsPlaceholder}
              aria-label={interfaceCopy.catalogTools.searchTools}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setLimit(INITIAL_LIMIT);
              }}
            />
          </label>
        }
      />

      {!loading && error ? (
        <Alert
          type="error"
          header={interfaceCopy.catalogTools.couldNotLoadTools}
          data-testid="tools-catalog-error"
          action={
            <button type="button" className="btn tiny" onClick={() => setReloadKey((k) => k + 1)}>
              {interfaceCopy.catalog.tryAgain}
            </button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <TableSkeleton
          testId="tools-catalog-loading"
          label={interfaceCopy.catalogTools.loadingTools}
          rows={6}
          columns={[
            { label: interfaceCopy.catalogTools.colTool, width: 'md' },
            { label: interfaceCopy.catalogTools.colAgent, width: 'sm' },
            { label: interfaceCopy.catalogTools.colClass, width: 'xs' },
            { label: interfaceCopy.catalogTools.colApproval, pill: true, width: 'sm' },
            { label: interfaceCopy.catalogTools.colExecution, pill: true, width: 'sm' },
            { label: '', width: 'xs' },
          ]}
        />
      ) : null}

      {!loading && entries !== null && !error ? (
        <>
          {partialInfo ? (
            <Alert
              type="warning"
              header="Partial tools coverage"
              data-testid="tools-partial-warning"
              action={
                <button type="button" className="btn tiny" onClick={() => setReloadKey((k) => k + 1)}>
                  {interfaceCopy.catalog.tryAgain}
                </button>
              }
            >
              {partialInfo.failedAgents > 0
                ? `Showing tools from ${agentCount - partialInfo.failedAgents} of ${agentCount} agents (${partialInfo.failedAgents} failed to load). `
                : ''}
              {partialInfo.truncatedAgents ? `Showing tools from the first ${agentCount} agents.` : ''}
            </Alert>
          ) : null}
          <div
            className="catalog-filters"
            role="group"
            aria-label={interfaceCopy.catalogTools.filterToolsByStatus}
          >
            {filterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`filter-chip ${filter === chip.id ? 'selected' : ''}`}
                aria-pressed={filter === chip.id}
                onClick={() => {
                  setFilter(chip.id);
                  setLimit(INITIAL_LIMIT);
                }}
              >
                {chip.label} <span>{chip.count}</span>
              </button>
            ))}
          </div>

          {pagedRows.length > 0 ? (
            <>
              <div className="card table-scroll tool-desktop">
                <table className="table" aria-label={interfaceCopy.catalogTools.catalogTools}>
                  <thead>
                    <tr>
                      <th scope="col">{interfaceCopy.catalogTools.colTool}</th>
                      <th scope="col">{interfaceCopy.catalogTools.colAgent}</th>
                      <th scope="col">{interfaceCopy.catalogTools.colClass}</th>
                      <th scope="col">{interfaceCopy.catalogTools.colApproval}</th>
                      <th scope="col">{interfaceCopy.catalogTools.colExecution}</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRows.map((row) => {
                      const approved = row.tool.estado_aprobacion === 'aprobada';
                      return (
                        <tr key={`${row.agent.agent_id}:${row.tool.tool_id}`}>
                          <td>
                            <div className="gov-tool-cell-inline">
                              <button
                                type="button"
                                className="row-link"
                                data-testid="tool-detail-open-button"
                                onClick={() => void openDetail(row)}
                              >
                                {row.tool.nombre}
                              </button>
                              {row.tool.esquema_cambiado ? <SchemaChangedBadge /> : null}
                            </div>
                            <span className="subtext">{row.status.detail}</span>
                          </td>
                          <td>
                            <a
                              href={`#/agent/${encodeURIComponent(row.agent.agent_id)}`}
                              className="text-link"
                            >
                              {row.agent.nombre}
                            </a>
                          </td>
                          <td>{TOOL_CLASS_SHORT[row.tool.clase]}</td>
                          <td>
                            <span className="pill mini" data-status={approved ? 'allowed' : 'pending'}>
                              <ToolIcon name={approved ? 'check' : 'clock'} size={11} />
                              {approvalLabel(row.tool.estado_aprobacion)}
                            </span>
                          </td>
                          <td>
                            <span className="pill mini" data-status={row.status.tone}>
                              <ToolIcon name={executionIcon(row.status.key)} size={11} />
                              {row.status.label}
                            </span>
                          </td>
                          <td>
                            <button type="button" className="btn tiny" onClick={() => void openDetail(row)}>
                              {approved ? interfaceCopy.catalogTools.view : interfaceCopy.catalogTools.review}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="tool-mobile-list">
                {pagedRows.map((row) => {
                  const approved = row.tool.estado_aprobacion === 'aprobada';
                  return (
                    <article
                      className="card tool-mobile-card"
                      key={`${row.agent.agent_id}:${row.tool.tool_id}`}
                    >
                      <div className="space-between">
                        <strong>{row.tool.nombre}</strong>
                        <span className="pill mini" data-status={approved ? 'allowed' : 'pending'}>
                          {approvalLabel(row.tool.estado_aprobacion)}
                        </span>
                      </div>
                      <p>
                        {row.agent.nombre} · {TOOL_CLASS_SHORT[row.tool.clase]}
                      </p>
                      <div className="space-between">
                        <span className="small muted">{row.status.label}</span>
                        <button type="button" className="btn tiny" onClick={() => void openDetail(row)}>
                          {approved ? interfaceCopy.catalogTools.view : interfaceCopy.catalogTools.review}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="directory-footer">
                <span>
                  {interfaceCopy.catalogTools.toolsShown(
                    Math.min(limit, visibleRows.length),
                    visibleRows.length,
                  )}
                </span>
                <div className="button-row">
                  {visibleRows.length > limit ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setLimit((current) => current + INITIAL_LIMIT)}
                    >
                      {interfaceCopy.catalogTools.showMoreTools}
                    </button>
                  ) : null}
                  {serverCursor ? (
                    <button
                      type="button"
                      className="btn"
                      data-testid="tools-catalog-load-more"
                      disabled={loadingMore}
                      onClick={() => void loadMoreServer()}
                    >
                      {loadingMore ? interfaceCopy.catalogTools.loadingTools : 'Load more from server'}
                    </button>
                  ) : null}
                </div>
              </div>
            </>
          ) : entries.length === 0 ? (
            <div className="empty-state" role="status" data-testid="tools-catalog-empty">
              <div className="empty-icon" aria-hidden="true">
                <ToolIcon name="search" size={24} />
              </div>
              <h3>
                {agentCount === 0
                  ? interfaceCopy.catalogTools.noAgentsAreAvailableInTheCatalog
                  : interfaceCopy.catalogTools.noToolsDiscoveredTitle}
              </h3>
              <p>
                {agentCount === 0
                  ? interfaceCopy.catalogTools.noToolsDiscoveredBody
                  : interfaceCopy.catalogTools.noToolsDiscoveredBody}
              </p>
            </div>
          ) : (
            <div className="empty-state" role="status">
              <div className="empty-icon" aria-hidden="true">
                <ToolIcon name="search" size={24} />
              </div>
              <h3>{interfaceCopy.catalogTools.noToolsInView}</h3>
              <p>{interfaceCopy.catalogTools.tryDifferentFilterOrSearch}</p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setFilter('all');
                  setSearch('');
                  setLimit(INITIAL_LIMIT);
                }}
              >
                {interfaceCopy.catalogTools.showAll}
              </button>
            </div>
          )}
        </>
      ) : null}

      {selected && selectedStatus ? (
        <CatalogToolDrawer
          key={`${selected.agent.agent_id}:${selected.tool.tool_id}`}
          entry={selected}
          status={selectedStatus}
          operador={operador}
          onClose={closeDetail}
          onSaved={handleSaved}
        />
      ) : null}

      {createOpen ? (
        <CreateAgentForm
          crear={(alta) => api.crearAgente(alta)}
          cargarOpciones={cargarOpcionesAlta}
          onCreado={(alta) => {
            setCreateOpen(false);
            window.location.hash = `#/agent/${encodeURIComponent(alta.agente.agent_id)}`;
          }}
          onCancelar={() => setCreateOpen(false)}
        />
      ) : null}
    </section>
  );
}
