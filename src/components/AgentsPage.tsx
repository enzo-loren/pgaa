// #ai-dlc-gov
// Vista "¿Qué agentes tengo?" (F2, F3, BR6.4): lista paginada, alta para operador_plataforma y la ficha de cada
// agente, abierta desde su fila o después del alta. Carga, vacío y error son vistas distintas (04-ux §1, principio 9).
import { interfaceCopy } from '../format/interfaceCopy';
import { workspaceLabels } from '../format/english';
import { AgentAvatar, AgentConnectionTags } from './AgentVisuals';
import { agentModeLabel } from '../format/english';
import { CardGridSkeleton, Drawer, PageHeader, TabBar, TableSkeleton, Timestamp, WorkspaceIcon } from '../ui';
import { CATALOG_TABS } from './catalogTabs';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Alert as Alert } from '../ui/legacy-primitives';
import { Button as Button } from '../ui/legacy-primitives';
import { Header as Header } from '../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../ui/legacy-primitives';
import { ApiError } from '../api/client';
import type { Agente, AgenteDescubiertoAws, AltaCreada, ResultadoEscaneoAws } from '../api/tipos';
import { esOperador, useConsola } from '../app/contexto';
import { AgentSheet } from './alta/AgentSheet';
import { CreateAgentForm, type CreateAgentInitialData } from './alta/CreateAgentForm';
import { AgentsTable } from './AgentsTable';
import { DiscoveredAgentsPanel } from './DiscoveredAgentsPanel';
import { EmptyState } from './EstadosSimples';

export const TAMANO_PAGINA = 50;

type Vista =
  | { tipo: 'lista' }
  | { tipo: 'alta'; initialData?: CreateAgentInitialData }
  | { tipo: 'ficha'; agentId: string; alta?: AltaCreada; section?: 'overview' | 'connections' };

interface Lista {
  clave: string;
  agentes: Agente[];
  error: string | null;
  siguiente: string | null;
  total?: number;
}

function ReferenceAgentCards({
  agentes,
  onAbrir,
}: {
  agentes: Agente[];
  onAbrir: (agentId: string) => void;
}): ReactNode {
  return (
    <div className="agent-grid reference-agent-cards" data-testid="agents-table">
      {agentes.map((agente, index) => {
        const conexiones = agente.conexiones;
        const identidadActiva = (conexiones?.C.con_usuario_valido ?? 0) > 0;
        const identidadConSolicitudes = (conexiones?.C.solicitudes ?? 0) > 0;
        return (
          <article className="card agent-card" key={agente.agent_id} data-testid="reference-agent-card">
            <div className="agent-card-head">
              <AgentAvatar name={agente.nombre} index={index} />
              <span className="pill pill-outlined mini">{agentModeLabel(agente.modo)}</span>
            </div>
            <h3>{agente.nombre}</h3>
            <p>{agente.responsable || interfaceCopy.catalog.noOwnerAssigned}</p>
            <dl className="catalog-signals">
              <div>
                <dt>
                  <svg
                    className="icon"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.85"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 3 12 12M13 6l3-3M17 10l3-3M8 13l3-3M3 21l6-6" />
                  </svg>
                  {workspaceLabels.tools}
                </dt>
                <dd>
                  {agente.conexiones
                    ? interfaceCopy.catalog.toolsConnected(
                        agente.conexiones.B.centralizadas,
                        agente.conexiones.B.declaradas,
                      )
                    : interfaceCopy.catalog.noData}
                </dd>
              </div>
              <div>
                <dt>
                  <svg
                    className="icon"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.85"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="9" cy="8" r="3" />
                    <path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5" />
                  </svg>
                  {interfaceCopy.catalog.people}
                </dt>
                <dd>
                  {identidadConSolicitudes
                    ? identidadActiva
                      ? interfaceCopy.catalog.requestsSeen(agente.conexiones?.C.con_usuario_valido ?? 0)
                      : interfaceCopy.catalog.noNamedRequests
                    : interfaceCopy.catalog.disconnected}
                </dd>
              </div>
            </dl>
            <div className="agent-card-footer">
              <AgentConnectionTags connections={conexiones} />
              <button
                className="btn tiny"
                data-testid="agents-table-open-button"
                data-agent-id={agente.agent_id}
                aria-label={`Open ${agente.nombre}`}
                onClick={() => onAbrir(agente.agent_id)}
              >
                {interfaceCopy.catalog.open}
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function AgentsPage({
  referencia = false,
  onAbrirAgente,
}: {
  referencia?: boolean;
  onAbrirAgente?: (agentId: string) => void;
} = {}): ReactNode {
  const { api, config, principal } = useConsola();
  const cargarOpcionesAlta = useCallback(() => api.listarModelosAlta(), [api]);
  const operador = esOperador(principal);
  const puedeVerEscaneo = referencia && principal.roles.length > 0;
  const [vista, setVista] = useState<Vista>({ tipo: 'lista' });
  const [cursores, setCursores] = useState<(string | null)[]>([null]);
  const [lista, setLista] = useState<Lista | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<string>(() => {
    const queryStr = window.location.hash.split('?')[1] ?? '';
    return new URLSearchParams(queryStr).get('mode') ?? 'all';
  });
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (!referencia || catalogSearch.trim() === query) return;
    const timer = window.setTimeout(() => {
      setQuery(catalogSearch.trim());
      setCursores([null]);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [catalogSearch, query, referencia]);
  const [recarga, setRecarga] = useState(0);
  const cursor = cursores[cursores.length - 1];
  const clave = JSON.stringify([recarga, cursor, query]);
  const cargando = lista?.clave !== clave;
  const mostrandoLista = vista.tipo === 'lista' || vista.tipo === 'alta';
  const agentesBuscados =
    lista?.total !== undefined
      ? lista.agentes
      : (lista?.agentes ?? []).filter((agente) =>
          `${agente.nombre} ${agente.responsable ?? ''}`
            .toLowerCase()
            .includes(catalogSearch.trim().toLowerCase()),
        );
  const agentesReferencia =
    modeFilter === 'all' ? agentesBuscados : agentesBuscados.filter((a) => a.modo === modeFilter);

  useEffect(() => {
    if (!mostrandoLista) return undefined;
    let activo = true;
    const request =
      referencia && query
        ? api.paginaDirectorio(cursor, 'nombre', query)
        : api.listarAgentes(referencia ? 25 : TAMANO_PAGINA, cursor);
    request
      .then((pagina) => {
        if (activo)
          setLista({
            clave,
            agentes: pagina.items,
            error: null,
            siguiente: pagina.next_cursor,
            total: pagina.total,
          });
      })
      .catch((error: unknown) => {
        const mensaje = error instanceof ApiError ? error.message : interfaceCopy.catalog.agentListLoadFailed;
        if (activo) setLista({ clave, agentes: [], error: mensaje, siguiente: null });
      });
    return () => {
      activo = false;
    };
  }, [api, cursor, mostrandoLista, clave, query, referencia]);

  const [escaneo, setEscaneo] = useState<ResultadoEscaneoAws | null>(null);
  const [snapshotStatus, setSnapshotStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [escaneando, setEscaneando] = useState(false);
  const [errorEscaneo, setErrorEscaneo] = useState<string | null>(null);
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const scanSequence = useRef(0);

  useEffect(() => {
    if (!puedeVerEscaneo) return;
    let vigente = true;
    const sequence = scanSequence.current;
    void api.listarAgentesDescubiertos().then(
      (res) => {
        if (vigente && sequence === scanSequence.current) {
          setEscaneo(res);
          setSnapshotStatus('ready');
        }
      },
      () => {
        if (vigente && sequence === scanSequence.current) setSnapshotStatus('error');
      },
    );
    return () => {
      vigente = false;
    };
  }, [api, puedeVerEscaneo, recarga]);

  const ejecutarEscaneoAws = useCallback(async () => {
    if (escaneando || !operador) return;
    setEscaneando(true);
    setErrorEscaneo(null);
    try {
      const resultado = await api.escanearCuentaAws();
      scanSequence.current += 1;
      setEscaneo(resultado);
      setSnapshotStatus('ready');
    } catch (error) {
      setErrorEscaneo(error instanceof ApiError ? error.message : 'Could not scan AWS account.');
    } finally {
      setEscaneando(false);
    }
  }, [api, escaneando, operador]);

  const abrirOnboardingDescubierto = useCallback((item: AgenteDescubiertoAws) => {
    setDiscoveryOpen(false);
    setVista({
      tipo: 'alta',
      initialData: {
        nombre: item.nombre,
        descripcion: item.descripcion || '',
        aws_resource_arn: item.aws_resource_arn,
        aws_origen_tipo: item.aws_origen_tipo,
      },
    });
  }, []);

  const volverALista = useCallback(() => {
    setCursores([null]);
    setVista({ tipo: 'lista' });
    setRecarga((n) => n + 1);
  }, []);

  const abrirAgente = useCallback(
    (agentId: string) => {
      if (onAbrirAgente) {
        onAbrirAgente(agentId);
      } else {
        setVista({ tipo: 'ficha', agentId });
      }
    },
    [onAbrirAgente],
  );

  const botonAlta = operador ? (
    <Button data-testid="create-agent-button" variant="primary" onClick={() => setVista({ tipo: 'alta' })}>
      {interfaceCopy.catalog.addAgent}
    </Button>
  ) : undefined;
  const botonAltaReferencia = operador ? (
    <button
      type="button"
      className="btn primary"
      data-testid="create-agent-button"
      onClick={() => setVista({ tipo: 'alta' })}
    >
      <svg
        className="icon"
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
      {interfaceCopy.catalog.addAgent}
    </button>
  ) : undefined;
  const scanTime = escaneo?.escaneado_en;
  const scanFallback =
    snapshotStatus === 'loading'
      ? 'Loading…'
      : snapshotStatus === 'error' || errorEscaneo
        ? 'Unavailable'
        : 'Never';

  let contenido: ReactNode;
  if (vista.tipo === 'ficha') {
    contenido = (
      <AgentSheet
        agentId={vista.agentId}
        alta={vista.alta}
        initialSection={vista.section}
        gatewayUrl={config.gateway_url}
        referencia={referencia}
        onCerrar={volverALista}
        onOlvidarToken={() =>
          setVista((actual) =>
            actual.tipo === 'ficha' && actual.alta
              ? {
                  ...actual,
                  alta: { ...actual.alta, credencial: { ...actual.alta.credencial, agent_token: '' } },
                }
              : actual,
          )
        }
      />
    );
  } else if (!cargando && lista?.error) {
    contenido = (
      <Alert
        type="error"
        header={interfaceCopy.catalog.couldNotLoadTheAgentList}
        action={
          <Button data-testid="agents-retry-button" onClick={() => setRecarga((n) => n + 1)}>
            {interfaceCopy.catalog.tryAgain}
          </Button>
        }
      >
        <span data-testid="agents-error">{lista.error}</span>
      </Alert>
    );
  } else {
    contenido = referencia ? (
      <>
        <div className="catalog-filters" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Filter by mode">
            {[
              { id: 'all', label: 'All modes' },
              { id: 'activo', label: 'Enforce' },
              { id: 'descubrimiento', label: 'Observe' },
              { id: 'suspendido', label: 'Paused' },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`filter-chip ${modeFilter === chip.id ? 'selected' : ''}`}
                aria-pressed={modeFilter === chip.id}
                onClick={() => setModeFilter(chip.id)}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`btn tiny ${viewMode === 'cards' ? 'primary' : ''}`}
              onClick={() => setViewMode('cards')}
            >
              Cards
            </button>
            <button
              type="button"
              className={`btn tiny ${viewMode === 'table' ? 'primary' : ''}`}
              onClick={() => setViewMode('table')}
            >
              Table
            </button>
          </div>
        </div>
        {cargando ? (
          viewMode === 'table' ? (
            <TableSkeleton
              testId="agents-loading"
              label={interfaceCopy.catalog.loadingAgents}
              rows={5}
              columns={[
                'Agent',
                'Owner',
                { label: 'Mode', pill: true },
                'Preset',
                'Connection',
                { label: '', width: 'xs' },
              ]}
            />
          ) : (
            <CardGridSkeleton
              variant="agents"
              count={6}
              testId="agents-loading"
              label={interfaceCopy.catalog.loadingAgents}
            />
          )
        ) : null}
        {!cargando && agentesReferencia.length ? (
          viewMode === 'table' ? (
            <div className="card table-scroll" data-testid="agents-table">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Agent</th>
                    <th scope="col">Owner</th>
                    <th scope="col">Mode</th>
                    <th scope="col">Preset</th>
                    <th scope="col">Connection</th>
                    <th scope="col" />
                  </tr>
                </thead>
                <tbody>
                  {agentesReferencia.map((agente) => (
                    <tr key={agente.agent_id}>
                      <td>
                        <strong>{agente.nombre}</strong>
                      </td>
                      <td>{agente.responsable || interfaceCopy.catalog.noOwnerAssigned}</td>
                      <td>
                        <span className="pill pill-outlined mini">{agentModeLabel(agente.modo)}</span>
                      </td>
                      <td>Preset {agente.preset}</td>
                      <td>{agente.conexiones?.A ? 'Connected' : 'Awaiting connection'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn tiny"
                          data-testid="agents-table-open-button"
                          data-agent-id={agente.agent_id}
                          onClick={() => abrirAgente(agente.agent_id)}
                        >
                          {interfaceCopy.catalog.open} →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ReferenceAgentCards agentes={agentesReferencia} onAbrir={abrirAgente} />
          )
        ) : null}
        {!cargando && agentesReferencia.length === 0 ? (
          lista?.agentes.length || catalogSearch.trim() || modeFilter !== 'all' ? (
            <div className="empty-state">
              <p>{interfaceCopy.catalog.noMatchingAgentsTryADifferentName}</p>
              <button
                type="button"
                className="btn tiny"
                data-testid="catalog-clear-search"
                onClick={() => {
                  setCatalogSearch('');
                  setQuery('');
                  setModeFilter('all');
                }}
              >
                Clear search
              </button>
            </div>
          ) : (
            <EmptyState vista="agentes" />
          )
        ) : null}
        {!cargando && (agentesReferencia.length > 0 || cursores.length > 1 || lista?.siguiente) ? (
          <div className="directory-footer">
            <span>
              {interfaceCopy.catalog.page}
              {cursores.length} · {agentesReferencia.length}
              {interfaceCopy.catalog.agentsShown}
            </span>
            {cursores.length > 1 ? (
              <button
                className="btn tiny"
                data-testid="agents-previous-page-button"
                onClick={() => setCursores((c) => c.slice(0, -1))}
              >
                {interfaceCopy.catalog.previous}
              </button>
            ) : null}
            {lista?.siguiente ? (
              <button
                className="btn tiny"
                data-testid="agents-next-page-button"
                onClick={() => setCursores((c) => [...c, lista.siguiente])}
              >
                {interfaceCopy.catalog.showMoreAgents}
              </button>
            ) : null}
          </div>
        ) : null}
      </>
    ) : (
      <AgentsTable
        agentes={cargando ? [] : (lista?.agentes ?? [])}
        cargando={cargando}
        pagina={cursores.length}
        hayAnterior={cursores.length > 1}
        haySiguiente={!cargando && Boolean(lista?.siguiente)}
        onAnterior={() => setCursores((c) => c.slice(0, -1))}
        onSiguiente={() => setCursores((c) => [...c, lista?.siguiente ?? null])}
        onAbrir={(agentId) => setVista({ tipo: 'ficha', agentId })}
        vacio={
          <EmptyState
            vista="agentes"
            accion={
              operador ? (
                <Button data-testid="agents-empty-create-button" onClick={() => setVista({ tipo: 'alta' })}>
                  {interfaceCopy.catalog.createAnAgent}
                </Button>
              ) : undefined
            }
          />
        }
      />
    );
  }

  return (
    <section
      className={referencia ? 'reference-react-view' : undefined}
      data-testid="agents-page"
      aria-label={interfaceCopy.catalog.whichAgentsDoIHave}
    >
      <SpaceBetween size="m">
        {referencia && (vista.tipo === 'lista' || vista.tipo === 'alta') ? (
          <>
            <PageHeader
              eyebrow={interfaceCopy.catalog.yourWorkspace}
              title={workspaceLabels.catalog}
              subtitle="Agents, tools, rules, and configured models in your workspace."
              actions={
                <div className="catalog-header-actions">
                  {puedeVerEscaneo ? (
                    <div className="catalog-discovery">
                      <button
                        type="button"
                        className="btn"
                        aria-haspopup="dialog"
                        onClick={() => setDiscoveryOpen(true)}
                      >
                        <WorkspaceIcon name="cloud" size={16} />
                        AWS discovery
                      </button>
                      <span className="micro muted" role="status" data-testid="catalog-last-scan">
                        {escaneando ? (
                          'Scanning AWS…'
                        ) : (
                          <>
                            Last scan · <Timestamp iso={scanTime} fallback={scanFallback} />
                          </>
                        )}
                      </span>
                    </div>
                  ) : null}
                  {botonAltaReferencia}
                </div>
              }
            />
            <TabBar
              label={interfaceCopy.catalog.catalogSections}
              tabs={CATALOG_TABS}
              activeId="agents"
              rightSlot={
                <label className="input-wrap directory-search">
                  <svg
                    className="icon"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.85"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <circle cx="10.5" cy="10.5" r="6.5" />
                    <path d="m16 16 5 5" />
                  </svg>
                  <input
                    id="reference-catalog-search"
                    type="search"
                    aria-label={interfaceCopy.catalog.searchAgents}
                    placeholder={interfaceCopy.catalog.searchAgents2}
                    maxLength={120}
                    value={catalogSearch}
                    style={{ width: 'min(300px, 100%)' }}
                    onChange={(event) => setCatalogSearch(event.target.value)}
                  />
                </label>
              }
            />
          </>
        ) : referencia ? null : (
          <Header
            variant="h1"
            actions={vista.tipo === 'lista' || vista.tipo === 'alta' ? botonAlta : undefined}
          >
            <span>{interfaceCopy.catalog.whichAgentsDoIHave}</span>
          </Header>
        )}
        {contenido}
      </SpaceBetween>
      {puedeVerEscaneo && vista.tipo === 'lista' ? (
        <Drawer
          visible={discoveryOpen}
          title="AWS discovery"
          wide
          onDismiss={() => setDiscoveryOpen(false)}
          closeAriaLabel="Close AWS discovery"
        >
          <div className="aws-discovery-header">
            <span className="small muted">
              Last scan · <Timestamp iso={scanTime} fallback={scanFallback} />
            </span>
            {operador ? (
              <button
                className="btn tiny"
                type="button"
                data-testid="scan-aws-account-button"
                disabled={escaneando}
                onClick={() => void ejecutarEscaneoAws()}
              >
                {escaneando ? 'Scanning AWS account…' : 'Scan AWS account'}
              </button>
            ) : null}
          </div>
          <DiscoveredAgentsPanel
            resultado={escaneo}
            snapshotStatus={snapshotStatus}
            escaneando={escaneando}
            error={errorEscaneo}
            puedeEditar={operador}
            onOnboard={abrirOnboardingDescubierto}
            onAbrir={(agentId) => {
              setDiscoveryOpen(false);
              abrirAgente(agentId);
            }}
            onRetry={operador ? () => void ejecutarEscaneoAws() : undefined}
          />
        </Drawer>
      ) : null}
      {vista.tipo === 'alta' ? (
        <CreateAgentForm
          crear={(alta) => api.crearAgente(alta)}
          cargarOpciones={cargarOpcionesAlta}
          initialData={vista.initialData}
          onCreado={(alta) =>
            setVista({ tipo: 'ficha', agentId: alta.agente.agent_id, alta, section: 'connections' })
          }
          onCancelar={() => {
            setVista({ tipo: 'lista' });
            if (vista.initialData?.aws_resource_arn) setDiscoveryOpen(true);
          }}
        />
      ) : null}
    </section>
  );
}
