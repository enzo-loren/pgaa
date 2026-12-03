// #ai-dlc-gov
// Ficha del agente (F2, F3, BR3.1 a BR3.6): modo, preset, fecha de alta y sus credenciales (obtenerAgente). Se abre
// después del alta, con el token a la vista una vez, o desde la lista de agentes, sin token. Emitir una credencial
// nueva muestra su token una vez con el mismo panel. Mientras un token está a la vista, salir de la ficha, de la
// vista o de la pestaña pide confirmación; sin token, salir no pregunta.
import { interfaceCopy } from '../../format/interfaceCopy';
import { agentModeLabel, decisionStatuses, workspaceLabels } from '../../format/english';
import { LiveFlowTable } from '../flujo/LiveFlowTable';
import { eventSummary } from '../../format/english';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Alert as Alert } from '../../ui/legacy-primitives';
import { Box as Box } from '../../ui/legacy-primitives';
import { Button as Button } from '../../ui/legacy-primitives';
import { ColumnLayout as ColumnLayout } from '../../ui/legacy-primitives';
import { Container as Container } from '../../ui/legacy-primitives';
import { Header as Header } from '../../ui/legacy-primitives';
import { Link as Link } from '../../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../../ui/legacy-primitives';
import { DetailSkeleton, TableSkeleton } from '../../ui';
import { ApiError } from '../../api/client';
import type {
  Agente,
  AgenteConCredenciales,
  AltaCreada,
  ConsumoAgente,
  CredencialEmitida,
  LiveFlowEvent,
} from '../../api/tipos';
import { CredentialsPanel } from '../../agents/credentials/CredentialsPanel';
import { ConsumptionPanel } from '../../agents/consumption/ConsumptionPanel';
import { ShadowImpactPanel } from '../../agents/ShadowImpactPanel';
import { ControlPanel } from '../../control/ControlPanel';
import { ToolsPanel } from '../../agents/tools/ToolsPanel';
import { DecisionDetailPanel } from '../../decision/DecisionDetailPanel';
import { esOperador, useConsola, useGuardaDeNavegacion } from '../../app/contexto';
import { formatModo, formatUsd } from '../../format/formato';
import { Timestamp } from '../../ui';
import { FILTROS_VACIOS, activityHref } from '../../live/filtros';
import { ConnectionSnippet } from './ConnectionSnippet';
import { LeaveConfirmModal } from './LeaveConfirmModal';
import { TokenRevealPanel } from './TokenRevealPanel';

type AgentSection = 'overview' | 'connections' | 'rules' | 'tools' | 'spending' | 'activity';

export interface AgentSheetProps {
  agentId: string;
  /** El resultado del alta, con el token que se muestra una sola vez. */
  alta?: AltaCreada;
  gatewayUrl: string;
  referencia?: boolean;
  initialSection?: AgentSection;
  onAgentLoaded?: (name: string) => void;
  onCerrar: () => void;
  /** Se llama cuando el token deja de estar a la vista, para que nadie más lo conserve en memoria. */
  onOlvidarToken?: () => void;
}

interface Revelado {
  token: string | null;
  prefijo: string;
}

type Carga = { agente: AgenteConCredenciales } | { error: string };

const ESTADOS_REFERENCIA: Record<LiveFlowEvent['estado'], string> = {
  permitido: 'allowed',
  en_sombra: 'would_block',
  denegado: 'blocked',
  filtrado: 'filtered',
  limitado: 'limited',
  pendiente: 'pending',
  fuera_de_la_puerta: 'outside',
  sin_evidencia: 'missing',
};

const ICONOS_ESTADO_REFERENCIA: Record<string, ReactNode> = {
  allowed: <path d="m5 12 4 4L19 6" />,
  would_block: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  blocked: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.5 18.5 18.5 5.5" />
    </>
  ),
  filtered: <path d="M4 4h16l-6.5 8v7l-3 2v-9L4 4Z" />,
  limited: (
    <>
      <path d="M4 17a9 9 0 1 1 16 0" />
      <path d="m12 16 4-7" />
      <circle cx="12" cy="17" r="1" />
    </>
  ),
  pending: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  outside: <path d="m3 3 18 18M10 7l2-2 7 7-2 2M5 11l7 7-2 2" />,
  missing: (
    <>
      <path d="M10.4 3.8a1.8 1.8 0 0 1 3.2 0l8 14.6a1.8 1.8 0 0 1-1.6 2.6H4a1.8 1.8 0 0 1-1.6-2.6Z" />
      <path d="M12 9v5m0 3h.01" />
    </>
  ),
};

function IconoEstadoReferencia({
  estado,
  size = 16,
}: {
  estado: LiveFlowEvent['estado'];
  size?: number;
}): ReactNode {
  const referencia = ESTADOS_REFERENCIA[estado];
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
      {ICONOS_ESTADO_REFERENCIA[referencia]}
    </svg>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }): ReactNode {
  return (
    <div>
      <Box variant="key-label">{etiqueta}</Box>
      <div>{children}</div>
    </div>
  );
}

function reveladoInicial(alta: AltaCreada | undefined): Revelado | null {
  if (!alta) return null;
  return { token: alta.credencial.agent_token || null, prefijo: alta.credencial.prefijo };
}

/** La ficha leída; al recargar se conserva la anterior hasta que llega la nueva. */
function useAgente(agentId: string): [Carga | null, () => void] {
  const { api } = useConsola();
  const [recarga, setRecarga] = useState(0);
  const [carga, setCarga] = useState<Carga | null>(null);

  useEffect(() => {
    let activo = true;
    api
      .obtenerAgente(agentId)
      .then((agente) => activo && setCarga({ agente }))
      .catch((error: unknown) => {
        const mensaje = error instanceof ApiError ? error.message : interfaceCopy.agent.detailLoadFailed;
        if (activo) setCarga({ error: mensaje });
      });
    return () => {
      activo = false;
    };
  }, [api, agentId, recarga]);

  const recargar = useCallback(() => setRecarga((n) => n + 1), []);
  return [carga, recargar];
}

export function AgentSheet({
  agentId,
  alta,
  gatewayUrl,
  referencia = false,
  initialSection = 'overview',
  onAgentLoaded,
  onCerrar,
  onOlvidarToken,
}: AgentSheetProps): ReactNode {
  const { api, principal } = useConsola();
  const [revelado, setRevelado] = useState<Revelado | null>(() => reveladoInicial(alta));
  const [confirmando, setConfirmando] = useState(false);
  const [carga, recargar] = useAgente(agentId);
  const guarda = useGuardaDeNavegacion();
  const tokenVisible = Boolean(revelado?.token);
  // Mientras se recarga se sigue mostrando lo último leído, para que la tabla no parpadee.
  const vigente = carga;
  const leido = vigente && 'agente' in vigente ? vigente.agente : null;
  const agente: Agente | null = leido ?? alta?.agente ?? null;

  useEffect(() => {
    if (agente?.nombre) onAgentLoaded?.(agente.nombre);
  }, [agente?.nombre, onAgentLoaded]);

  const ocultarToken = (): void => {
    setRevelado((actual) => (actual ? { token: null, prefijo: actual.prefijo } : actual));
    onOlvidarToken?.();
  };

  useEffect(() => {
    if (!tokenVisible) {
      guarda.registrar(null);
      return undefined;
    }
    guarda.registrar(() => true);
    const antesDeSalir = (evento: BeforeUnloadEvent): void => {
      evento.preventDefault();
      evento.returnValue = '';
    };
    window.addEventListener('beforeunload', antesDeSalir);
    return () => {
      guarda.registrar(null);
      window.removeEventListener('beforeunload', antesDeSalir);
    };
  }, [tokenVisible, guarda]);

  const cerrar = (): void => {
    if (tokenVisible) {
      setConfirmando(true);
      return;
    }
    onCerrar();
  };

  const alEmitir = (credencial: CredencialEmitida): void => {
    setRevelado({ token: credencial.agent_token, prefijo: credencial.prefijo });
    recargar();
  };

  let credenciales: ReactNode;
  if (leido) {
    credenciales = (
      <CredentialsPanel
        nombreAgente={agente?.nombre}
        credenciales={leido.credenciales ?? []}
        puedeOperar={esOperador(principal)}
        emitir={() => api.emitirCredencial(agentId)}
        revocar={(credentialId) => api.revocarCredencial(agentId, credentialId)}
        onEmitida={alEmitir}
        onRevocada={recargar}
      />
    );
  } else if (vigente && 'error' in vigente) {
    credenciales = (
      <Alert
        type="error"
        header={interfaceCopy.agent.couldNotLoadTheAgentDetails}
        action={
          <Button data-testid="agent-sheet-retry-button" onClick={recargar}>
            {interfaceCopy.agent.tryAgain}
          </Button>
        }
      >
        <span data-testid="agent-sheet-error">{vigente.error}</span>
      </Alert>
    );
  } else {
    credenciales = (
      <TableSkeleton
        rows={3}
        framed={false}
        testId="agent-sheet-loading"
        label="Loading credentials..."
        columns={['Credential', { label: 'Status', pill: true }, 'Created', { label: '', width: 'xs' }]}
      />
    );
  }

  return (
    <div data-testid="agent-sheet">
      {referencia && !agente && !(vigente && 'error' in vigente) ? (
        <DetailSkeleton variant="agent" testId="agent-sheet-loading" label="Loading agent details..." />
      ) : referencia && agente ? (
        <ReferenceAgentDetail
          initialSection={alta ? 'connections' : initialSection}
          agente={agente}
          agentId={agentId}
          gatewayUrl={gatewayUrl}
          credencialesActivas={leido?.credenciales.filter((item) => item.estado === 'vigente').length ?? 0}
          onCerrar={cerrar}
          credenciales={credenciales}
          revelado={
            revelado ? (
              <TokenRevealPanel
                token={revelado.token}
                prefijo={revelado.prefijo}
                onConfirmar={ocultarToken}
              />
            ) : null
          }
          tools={<ToolsPanel agentId={agentId} />}
          rules={
            <>
              <ControlPanel
                agentId={agentId}
                agente={agente}
                impactoSombra={leido?.impacto_sombra}
                onActualizado={recargar}
              />
              {agente.modo === 'descubrimiento' && 'impacto_sombra' in (leido ?? {}) ? (
                <ShadowImpactPanel agentId={agentId} impacto={leido?.impacto_sombra} />
              ) : null}
            </>
          }
          connections={
            <ConnectionSnippet gatewayUrl={gatewayUrl} token={revelado?.token ?? null} agente={agente} />
          }
        />
      ) : (
        <Container
          header={
            <Header
              variant="h2"
              description={interfaceCopy.agent.connectTheAgentUsingTheSnippetBelow}
              actions={
                <Button data-testid="agent-sheet-close-button" onClick={cerrar}>
                  {interfaceCopy.agent.backToList}
                </Button>
              }
            >
              {agente?.nombre ?? workspaceLabels.agentDetails}
            </Header>
          }
        >
          <SpaceBetween size="l">
            {agente ? (
              <>
                <ColumnLayout columns={3} variant="text-grid">
                  <Dato etiqueta={interfaceCopy.agent.mode}>{formatModo(agente.modo)}</Dato>
                  <Dato etiqueta={interfaceCopy.agent.presetLabel}>
                    {interfaceCopy.agent.preset + agente.preset}
                  </Dato>
                  <Dato etiqueta={interfaceCopy.agent.created}>
                    <Timestamp iso={agente.creado_en} />
                  </Dato>
                </ColumnLayout>
                <Link href={activityHref({ ...FILTROS_VACIOS, agentId })} data-testid="agent-sheet-flow-link">
                  {interfaceCopy.agent.viewItsRequestsInLiveActivity}
                </Link>
              </>
            ) : null}
            {agente ? (
              <>
                <ControlPanel
                  agentId={agentId}
                  agente={agente}
                  impactoSombra={leido?.impacto_sombra}
                  onActualizado={recargar}
                />
                <ToolsPanel agentId={agentId} />
                <ConsumptionPanel agentId={agentId} />
                {agente.modo === 'descubrimiento' && 'impacto_sombra' in (leido ?? {}) ? (
                  <ShadowImpactPanel agentId={agentId} impacto={leido?.impacto_sombra} />
                ) : null}
              </>
            ) : null}
            {revelado ? (
              <TokenRevealPanel
                token={revelado.token}
                prefijo={revelado.prefijo}
                onConfirmar={ocultarToken}
              />
            ) : null}
            <ConnectionSnippet gatewayUrl={gatewayUrl} token={revelado?.token ?? null} />
            {credenciales}
          </SpaceBetween>
        </Container>
      )}
      <LeaveConfirmModal
        visible={confirmando}
        onQuedarse={() => setConfirmando(false)}
        onSalir={() => {
          setConfirmando(false);
          ocultarToken();
          onCerrar();
        }}
      />
    </div>
  );
}

function ReferenceAgentDetail({
  initialSection,
  agente,
  agentId,
  gatewayUrl,
  credencialesActivas,
  onCerrar,
  credenciales,
  revelado,
  tools,
  rules,
  connections,
}: {
  initialSection: AgentSection;
  agente: Agente;
  agentId: string;
  gatewayUrl: string;
  credencialesActivas: number;
  onCerrar: () => void;
  credenciales: ReactNode;
  revelado: ReactNode;
  tools: ReactNode;
  rules: ReactNode;
  connections: ReactNode;
}): ReactNode {
  const { api } = useConsola();
  const [seccion, setSeccion] = useState<AgentSection>(initialSection);
  const cambiarSeccion = (next: AgentSection): void => {
    setSeccion(next);
    if (window.location.hash.startsWith('#/agent/')) {
      window.history.replaceState(null, '', `#/agent/${encodeURIComponent(agentId)}/${next}`);
    }
  };
  const [consumoDia, setConsumoDia] = useState<ConsumoAgente | null>(null);
  const [eventos, setEventos] = useState<LiveFlowEvent[]>([]);
  const [error, setError] = useState('');
  const [registroAbierto, setRegistroAbierto] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    void Promise.allSettled([
      api.obtenerConsumo(agentId, 'dia'),
      api.leerFlujoEnVivo({
        limite: 5,
        filtros: { agentId, usuario: null, estados: [], canales: [] },
      }),
    ]).then(([consumo, flujo]) => {
      if (!vigente) return;
      if (consumo.status === 'fulfilled') setConsumoDia(consumo.value);
      else setError(interfaceCopy.agent.dailySpendingLoadFailed);
      if (flujo.status === 'fulfilled') setEventos(flujo.value.items);
      else setError((previo) => `${previo}${previo ? ' ' : ''}Could not load recent activity.`);
    });
    return () => {
      vigente = false;
    };
  }, [api, agentId]);

  const tabs: Array<{ id: typeof seccion; label: string }> = [
    { id: 'overview', label: interfaceCopy.agent.overviewTab },
    { id: 'rules', label: interfaceCopy.agent.rulesTab },
    { id: 'tools', label: interfaceCopy.agent.tools },
    { id: 'spending', label: interfaceCopy.agent.spending },
    { id: 'activity', label: interfaceCopy.agent.activityTab },
    { id: 'connections', label: interfaceCopy.agent.connectionsTab },
  ];
  const costoFormateado = consumoDia ? formatUsd(consumoDia.costo) : null;
  const toolsRouted = agente.conexiones?.B.centralizadas ?? 0;
  const toolsDeclared = agente.conexiones?.B.declaradas ?? 0;
  const requestsTotal = agente.conexiones?.C.solicitudes ?? 0;
  const requestsNamed = agente.conexiones?.C.con_usuario_valido ?? 0;
  const initials =
    agente.nombre
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || agente.nombre.slice(0, 2).toUpperCase();
  const modeIcon =
    agente.modo === 'activo' ? (
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Zm-3.5-10 2.4 2.5 4.8-5" />
    ) : agente.modo === 'suspendido' ? (
      <>
        <rect x="6" y="5" width="4" height="14" rx="1" />
        <rect x="14" y="5" width="4" height="14" rx="1" />
      </>
    ) : (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    );

  return (
    <>
      <section
        className="reference-react-view reference-agent-detail"
        data-testid="reference-agent-detail"
        aria-label={interfaceCopy.agent.agentDetails}
      >
        <div className="page-eyebrow reference-agent-detail__breadcrumb">
          <a
            className="text-link"
            href="#/catalog"
            data-testid="agent-sheet-close-button"
            onClick={(event) => {
              event.preventDefault();
              onCerrar();
            }}
          >
            {interfaceCopy.agent.catalog}
          </a>
          <svg
            className="icon"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>{' '}
          {interfaceCopy.agent.agent}
        </div>
        <header className="detail-head">
          <div className="reference-agent-detail__identity">
            <span className="avatar sage" aria-hidden="true">
              {initials}
            </span>
            <div>
              <h1>{agente.nombre}</h1>
              <p>
                {agente.descripcion ||
                  interfaceCopy.agent.ownerDescription(
                    agente.responsable || interfaceCopy.catalog.noOwnerAssigned,
                  )}
              </p>
              {agente.modo === 'retirado' ? (
                <span className="pill mini pill-outlined">{agentModeLabel(agente.modo)}</span>
              ) : !agente.conexiones?.A ? (
                <span className="pill mini connection-awaiting">{interfaceCopy.agent.awaitingRequest}</span>
              ) : null}
            </div>
          </div>
          <div className="detail-actions">
            {seccion === 'overview' ? (
              <button className="btn primary" type="button" onClick={() => cambiarSeccion('rules')}>
                <svg
                  className="icon"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.85"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Zm-3.5-10 2.4 2.5 4.8-5" />
                </svg>
                {interfaceCopy.agent.reviewRules}
              </button>
            ) : null}
          </div>
        </header>
        <nav
          className="agent-tabs"
          role="tablist"
          aria-label={interfaceCopy.agent.sectionsFor(agente.nombre)}
        >
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              className="agent-tab"
              type="button"
              role="tab"
              id={`agent-section-${tab.id}`}
              aria-controls="agent-section-panel"
              tabIndex={seccion === tab.id ? 0 : -1}
              onKeyDown={(event) => {
                const offsets = { ArrowLeft: -1, ArrowRight: 1 };
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                const next = tabs[(index + offsets[event.key] + tabs.length) % tabs.length];
                cambiarSeccion(next.id);
                document.getElementById(`agent-section-${next.id}`)?.focus();
              }}
              aria-selected={seccion === tab.id}
              onClick={() => cambiarSeccion(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        {error ? (
          <p className="reference-agent-detail__error" role="status">
            {error}
          </p>
        ) : null}
        <div className="agent-sticky-bar" data-testid="agent-sticky-bar">
          <div className="agent-sticky-bar__title">
            <strong>{agente.nombre}</strong>
            <span className="pill pill-outlined mini">{agentModeLabel(agente.modo)}</span>
            <span className="micro muted">
              Preset {agente.preset} · Created <Timestamp iso={agente.creado_en} />
            </span>
          </div>
          <span className="micro muted">{tabs.find((t) => t.id === seccion)?.label}</span>
        </div>
        <div role="tabpanel" id="agent-section-panel" aria-labelledby={`agent-section-${seccion}`}>
          {seccion === 'overview' ? (
            <>
              <div className="detail-summary">
                <div className="detail-metric">
                  <strong>{consumoDia?.solicitudes.toLocaleString('en-US') ?? '—'}</strong>
                  <span>{interfaceCopy.agent.modelRequests}</span>
                </div>
                <div className="detail-metric">
                  <strong title={costoFormateado?.title}>{costoFormateado?.text ?? '—'}</strong>
                  <span>{interfaceCopy.agent.dailySpending}</span>
                </div>
                <div className="detail-metric">
                  <strong>
                    {agente.conexiones?.B.centralizadas ?? '—'}
                    {interfaceCopy.agent.of}
                    {agente.conexiones?.B.declaradas ?? '—'}
                  </strong>
                  <span>{interfaceCopy.agent.toolsRouted}</span>
                </div>
              </div>
              <section className="card card-pad mt-4 agent-connection-summary reference-agent-connection-summary">
                <div className="card-title-row">
                  <div>
                    <h2 className="card-title">{interfaceCopy.agent.modelGatewayConnection}</h2>
                    <p className="card-subtitle">{interfaceCopy.agent.connectionValuesForTheAgentSOpenai}</p>
                  </div>
                  <button className="text-link" type="button" onClick={() => cambiarSeccion('connections')}>
                    {interfaceCopy.agent.connectionGuide}
                  </button>
                </div>
                <dl className="drawer-dl">
                  <dt>{interfaceCopy.agent.connection}</dt>
                  <dd>
                    <span
                      className={`pill mini ${agente.conexiones?.A ? 'connection-verified' : 'connection-awaiting'}`}
                    >
                      {agente.conexiones?.A ? (
                        <svg
                          className="icon"
                          width="11"
                          height="11"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="m5 12 4 4L19 6" />
                        </svg>
                      ) : null}
                      {agente.conexiones?.A
                        ? interfaceCopy.agent.connectedStatus
                        : interfaceCopy.agent.awaitingRequest}
                    </span>
                  </dd>
                  <dt>{interfaceCopy.agent.baseUrl}</dt>
                  <dd className="mono">
                    {gatewayUrl.replace(/\/$/, '')}
                    {interfaceCopy.agent.v1}
                  </dd>
                  <dt>{interfaceCopy.agent.apiKey}</dt>
                  <dd>{interfaceCopy.agent.storedAsAOneTimeCredentialNever}</dd>
                  <dt>{interfaceCopy.agent.credentials}</dt>
                  <dd>
                    {credencialesActivas}
                    {interfaceCopy.agent.active}
                  </dd>
                </dl>
                <div className={`connection-next${agente.conexiones?.A ? ' verified' : ''}`}>
                  <strong>
                    {agente.conexiones?.A ? (
                      <>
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
                          <path d="m5 12 4 4L19 6" />
                        </svg>
                        {interfaceCopy.agent.modelConnectionActive}
                      </>
                    ) : (
                      interfaceCopy.agent.modelConnectionInactive
                    )}
                  </strong>
                  {agente.conexiones?.A ? null : (
                    <p>{interfaceCopy.agent.configureTheModelGatewayConnectionToReceive}</p>
                  )}
                </div>
              </section>
              <div className="detail-grid mt-6">
                <div className="detail-stack">
                  <section className="card card-pad">
                    <div className="card-title-row">
                      <div>
                        <h2 className="card-title">{interfaceCopy.agent.toolsAndIdentity}</h2>
                        <p className="card-subtitle">{interfaceCopy.agent.whatIsHandledForThisAgent}</p>
                      </div>
                      <button
                        className="btn tiny"
                        type="button"
                        onClick={() => cambiarSeccion('connections')}
                      >
                        {interfaceCopy.agent.manage}
                      </button>
                    </div>
                    <div className="connection-grid">
                      <div className={`connection-card ${agente.conexiones?.A ? 'connected' : ''}`}>
                        <div className="connection-letter" aria-hidden="true">
                          <svg
                            className="icon"
                            width="17"
                            height="17"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.85"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M12 3 14.5 9.5 21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z" />
                          </svg>
                        </div>
                        <div>
                          <h3>{interfaceCopy.agent.model}</h3>
                          <p>{interfaceCopy.agent.modelRequestsReachTheGateway}</p>
                        </div>
                        <span
                          className={`pill mini ${agente.conexiones?.A ? '' : 'pill-outlined'}`}
                          data-status={agente.conexiones?.A ? 'allowed' : undefined}
                        >
                          {agente.conexiones?.A ? interfaceCopy.agent.enabled : interfaceCopy.agent.disabled}
                        </span>
                      </div>
                      <div
                        className={`connection-card ${agente.conexiones?.B.centralizadas ? 'connected' : ''}`}
                      >
                        <div className="connection-letter" aria-hidden="true">
                          <svg
                            className="icon"
                            width="17"
                            height="17"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.85"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="m6 3 12 12M13 6l3-3M17 10l3-3M8 13l3-3M3 21l6-6" />
                          </svg>
                        </div>
                        <div>
                          <h3>{interfaceCopy.agent.tools}</h3>
                          <p>
                            {toolsRouted}
                            {interfaceCopy.agent.routed}
                            {Math.max(0, toolsDeclared - toolsRouted)}
                            {interfaceCopy.agent.outside}
                          </p>
                        </div>
                        <span
                          className={`pill mini ${agente.conexiones?.B.centralizadas ? '' : 'pill-outlined'}`}
                          data-status={agente.conexiones?.B.centralizadas ? 'allowed' : undefined}
                        >
                          {agente.conexiones?.B.centralizadas
                            ? interfaceCopy.agent.enabled
                            : interfaceCopy.agent.disabled}
                        </span>
                      </div>
                      <div
                        className={`connection-card ${agente.conexiones?.C.con_usuario_valido ? 'connected' : ''}`}
                      >
                        <div className="connection-letter" aria-hidden="true">
                          <svg
                            className="icon"
                            width="17"
                            height="17"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.85"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="9" cy="8" r="3" />
                            <path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5" />
                          </svg>
                        </div>
                        <div>
                          <h3>{interfaceCopy.agent.identity}</h3>
                          <p>
                            {requestsTotal
                              ? interfaceCopy.agent.recentRequestAttribution(
                                  requestsNamed,
                                  Math.max(0, requestsTotal - requestsNamed),
                                )
                              : interfaceCopy.agent.noUserAttribution}
                          </p>
                        </div>
                        <span
                          className={`pill mini ${agente.conexiones?.C.con_usuario_valido ? '' : 'pill-outlined'}`}
                          data-status={agente.conexiones?.C.con_usuario_valido ? 'allowed' : undefined}
                        >
                          {agente.conexiones?.C.con_usuario_valido
                            ? interfaceCopy.agent.enabled
                            : interfaceCopy.agent.disabled}
                        </span>
                      </div>
                    </div>
                  </section>
                  <section className="card card-pad">
                    <div className="card-title-row">
                      <div>
                        <h2 className="card-title">{interfaceCopy.agent.recentActivity}</h2>
                        <p className="card-subtitle">{interfaceCopy.agent.fromThisAgent}</p>
                      </div>
                      <a
                        className="btn tiny"
                        href={activityHref({ agentId, usuario: null, estados: [], canales: [] })}
                      >
                        {interfaceCopy.agent.allActivity}
                      </a>
                    </div>
                    {eventos.length ? (
                      eventos.slice(0, 4).map((evento) => (
                        <div className="activity-item" key={evento.registro_id}>
                          <span className="activity-glyph">
                            <IconoEstadoReferencia estado={evento.estado} />
                          </span>
                          <div className="activity-body">
                            <div className="space-between">
                              <span className="activity-line">{eventSummary(evento)}</span>
                              <span
                                className="pill mini"
                                data-status={ESTADOS_REFERENCIA[evento.estado]}
                                data-estado={evento.estado}
                              >
                                <IconoEstadoReferencia estado={evento.estado} size={11} />
                                {decisionStatuses[evento.estado]}
                              </span>
                            </div>
                            <div className="activity-note">
                              {evento.agente.nombre} ·{' '}
                              {evento.canal === 'mcp'
                                ? interfaceCopy.agent.toolExecution
                                : interfaceCopy.agent.modelRequest}{' '}
                              ·{' '}
                              <button
                                className="text-link"
                                type="button"
                                onClick={() => setRegistroAbierto(evento.detalle ?? evento.registro_id)}
                              >
                                {interfaceCopy.agent.seeWhy}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="empty-state">
                        <p className="small muted">
                          {interfaceCopy.agent.noActivityRequestsFromThisAgentWill}
                        </p>
                      </div>
                    )}
                  </section>
                </div>
                <div className="detail-stack">
                  <section className="card card-pad">
                    <h2 className="card-title">{interfaceCopy.agent.rulesAndMode}</h2>
                    <p className="card-subtitle">{interfaceCopy.agent.policyAndRequestHandling}</p>
                    <div className="separator" />
                    <div className="space-between mb-4">
                      <strong className="small">{interfaceCopy.agent.mode}</strong>
                      <span className="pill pill-outlined">
                        <svg
                          className="icon"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.85"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          {modeIcon}
                        </svg>
                        {agentModeLabel(agente.modo)}
                      </span>
                    </div>
                    <p className="micro muted">{interfaceCopy.agent.modeDescription[agente.modo]}</p>
                    <div className="separator" />
                    <div className="space-between mb-4">
                      <strong className="small">{interfaceCopy.agent.policy}</strong>
                      <button
                        className="text-link small"
                        type="button"
                        onClick={() => cambiarSeccion('rules')}
                      >
                        {interfaceCopy.agent.preset}
                        {agente.preset}
                      </button>
                    </div>
                    <div className="space-between mb-4">
                      <strong className="small">{interfaceCopy.agent.tools}</strong>
                      <span className="small muted">
                        {agente.conexiones?.B.declaradas ?? 0}
                        {interfaceCopy.agent.declared}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="text-link micro"
                        onClick={() => cambiarSeccion('spending')}
                      >
                        {interfaceCopy.agent.spending}
                      </button>
                      <button
                        type="button"
                        className="text-link micro"
                        onClick={() => cambiarSeccion('tools')}
                      >
                        {interfaceCopy.agent.tools}
                      </button>
                      <button
                        type="button"
                        className="text-link micro"
                        onClick={() => cambiarSeccion('activity')}
                      >
                        {interfaceCopy.agent.activityTab}
                      </button>
                    </div>
                  </section>
                </div>
              </div>
            </>
          ) : null}
          {seccion === 'connections' ? (
            <div className="reference-agent-detail__stack">
              {revelado ? <section className="card card-pad">{revelado}</section> : null}
              <section className="card card-pad">{connections}</section>
              {credenciales}
            </div>
          ) : null}
          {seccion === 'rules' ? <div className="reference-agent-detail__stack">{rules}</div> : null}
          {seccion === 'tools' ? <div className="reference-agent-detail__stack">{tools}</div> : null}
          {seccion === 'spending' ? (
            <div className="reference-agent-detail__stack">
              <div className="card card-pad">
                <div className="card-title-row">
                  <div>
                    <h2 className="card-title">Spending &amp; limits</h2>
                    <p className="card-subtitle">
                      Daily/monthly usage for this agent and quick access to limits
                    </p>
                  </div>
                  <button type="button" className="btn tiny" onClick={() => cambiarSeccion('rules')}>
                    Manage limits →
                  </button>
                </div>
              </div>
              <ConsumptionPanel agentId={agentId} />
            </div>
          ) : null}
          {seccion === 'activity' ? (
            <section
              className="card card-pad gov-flujo reference-react-view reference-agent-activity"
              aria-label={interfaceCopy.agent.recentAgentActivity}
            >
              <div className="card-title-row">
                <div>
                  <h2 className="card-title">{interfaceCopy.agent.recentActivity}</h2>
                  <p className="card-subtitle">{interfaceCopy.agent.fromThisAgent}</p>
                </div>
                <a className="btn tiny" href={`#/activity?agent=${encodeURIComponent(agentId)}`}>
                  {interfaceCopy.agent.openActivity} <span aria-hidden="true">→</span>
                </a>
              </div>
              {eventos.length ? (
                <LiveFlowTable
                  referencia
                  filas={eventos}
                  onAbrirDetalle={(event) => setRegistroAbierto(event.detalle ?? event.registro_id)}
                />
              ) : (
                <div className="empty-state">
                  <p className="small muted">{interfaceCopy.agent.noRecentDecisions}</p>
                </div>
              )}
            </section>
          ) : null}
        </div>
      </section>
      {registroAbierto ? (
        <DecisionDetailPanel registroId={registroAbierto} onCerrar={() => setRegistroAbierto(null)} />
      ) : null}
    </>
  );
}
