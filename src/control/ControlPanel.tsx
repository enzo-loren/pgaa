// #ai-dlc-gov
import { interfaceCopy } from '../format/interfaceCopy';
import { agentModeLabel, reasonLabel } from '../format/english';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Button, Container, Header, Modal } from '../ui/legacy-primitives';
import { DetailSkeleton, ListSkeleton } from '../ui';
import type {
  Agente,
  ImpactoSombra,
  LimiteAgente,
  AlertaControl,
  CambioAdministrativo,
  TarifaModelo,
  ToolAgente,
} from '../api/tipos';
import { ApiError } from '../api/client';
import { useConsola } from '../app/contexto';
import { LimitsPanel } from './LimitsPanel';
import { SimulationPanel } from './SimulationPanel';
import { CustomRulesPanel } from './CustomRulesPanel';
import { AlertsPanel } from './AlertsPanel';
import { HistoryPanel } from './HistoryPanel';
import { TariffsPanel } from './TariffsPanel';
import { AllowedModelsSelector } from './AllowedModelsSelector';

export function ControlPanel({
  agentId,
  agente,
  impactoSombra,
  prioritizeLimits = false,
  onActualizado,
  onLimitesActualizados,
}: {
  agentId: string;
  agente: Agente;
  impactoSombra?: ImpactoSombra;
  prioritizeLimits?: boolean;
  onActualizado: () => void;
  onLimitesActualizados?: () => void;
}): ReactNode {
  const { api, principal } = useConsola();
  const operador = principal.roles.includes('operador_plataforma');
  const [limites, setLimites] = useState<LimiteAgente[] | null>(null);
  const [alertas, setAlertas] = useState<AlertaControl[] | null>(null);
  const [historial, setHistorial] = useState<CambioAdministrativo[] | null>(null);
  const [tarifas, setTarifas] = useState<TarifaModelo[] | null>(null);
  const [cursorAlertas, setCursorAlertas] = useState<string | null>(null);
  const [siguienteAlertas, setSiguienteAlertas] = useState<string | null>(null);
  const [cursorHistorial, setCursorHistorial] = useState<string | null>(null);
  const [siguienteHistorial, setSiguienteHistorial] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accion, setAccion] = useState<'activar' | 'descubrimiento' | 'suspender' | 'reactivar' | null>(null);
  const [responsable, setResponsable] = useState('');
  const [errorResponsable, setErrorResponsable] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const [toolsPendientes, setToolsPendientes] = useState<ToolAgente[] | null>(null);
  const [cargandoTools, setCargandoTools] = useState(false);
  const [errorTools, setErrorTools] = useState<string | null>(null);
  const [borradorModelos, setBorradorModelos] = useState<{ version: string; valor: string } | null>(null);
  const impacto =
    impactoSombra ??
    ('impacto_sombra' in agente ? (agente as { impacto_sombra?: ImpactoSombra }).impacto_sombra : undefined);
  const modelos =
    borradorModelos && borradorModelos.version === agente.version_config
      ? borradorModelos.valor
      : (agente.modelos_permitidos ?? []).join(', ');

  const [catalogoModelos, setCatalogoModelos] = useState<string[]>([]);
  useEffect(() => {
    if (!operador) return;
    let vigente = true;
    void api.listarModelosAlta().then(
      (catalogo) => {
        if (vigente) setCatalogoModelos((catalogo.items ?? []).map((modelo) => modelo.id));
      },
      () => {},
    );
    return () => {
      vigente = false;
    };
  }, [api, operador]);

  useEffect(() => {
    if (accion !== 'activar') return;
    let vigente = true;
    void api.listarTools(agentId).then(
      (res) => {
        if (!vigente) return;
        const pendientes = (res.items ?? []).filter(
          (tool) => tool.clase === 'sin_clasificar' || tool.estado_aprobacion === 'pendiente_revision',
        );
        setToolsPendientes(pendientes);
        setCargandoTools(false);
      },
      (cause: unknown) => {
        if (!vigente) return;
        setErrorTools(cause instanceof ApiError ? cause.message : interfaceCopy.controls.toolsCheckFailed);
        setToolsPendientes(null);
        setCargandoTools(false);
      },
    );
    return () => {
      vigente = false;
    };
  }, [accion, agentId, api]);
  const modelosSeleccionados = modelos
    .split(',')
    .map((modelo) => modelo.trim())
    .filter(Boolean);
  const opcionesModelos = [...new Set([...catalogoModelos, ...(agente.modelos_permitidos ?? [])])];

  useEffect(() => {
    let vigente = true;
    const cargar = async (): Promise<void> => {
      const resultados = await Promise.allSettled([
        api.listarLimites(agentId),
        api.listarAlertas({ agentId, cursor: cursorAlertas, limite: 50 }),
        api.historialAgente(agentId, { cursor: cursorHistorial, limite: 50 }),
        Promise.all((agente.modelos_permitidos ?? []).map((m) => api.tarifasModelo(m))),
      ]);
      if (!vigente) return;
      const fallas: unknown[] = [];
      const [rLimites, rAlertas, rHistorial, rTarifas] = resultados;
      if (rLimites.status === 'fulfilled') setLimites(rLimites.value.items);
      else fallas.push(rLimites.reason);
      if (rAlertas.status === 'fulfilled') {
        setAlertas(rAlertas.value.items);
        setSiguienteAlertas(rAlertas.value.next_cursor);
      } else fallas.push(rAlertas.reason);
      if (rHistorial.status === 'fulfilled') {
        setHistorial(rHistorial.value.items);
        setSiguienteHistorial(rHistorial.value.next_cursor);
      } else fallas.push(rHistorial.reason);
      if (rTarifas.status === 'fulfilled') setTarifas(rTarifas.value.flatMap((p) => p.items));
      else {
        setTarifas([]);
        fallas.push(rTarifas.reason);
      }
      if (fallas.length) {
        const causa = fallas[0];
        setError(causa instanceof ApiError ? causa.message : interfaceCopy.controls.refreshFailed);
      } else setError(null);
    };
    void cargar();
    return () => {
      vigente = false;
    };
  }, [
    api,
    agentId,
    agente.version_config,
    agente.modelos_permitidos,
    cursorAlertas,
    cursorHistorial,
    recarga,
  ]);

  const cargar = (): void => {
    setCursorAlertas(null);
    setCursorHistorial(null);
    setRecarga((actual) => actual + 1);
  };

  const confirmarAccion = async (): Promise<void> => {
    if (!accion) return;
    if (accion === 'activar' && !responsable.trim()) {
      setErrorResponsable(interfaceCopy.controls.responsibleRequired);
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await api.cambiarControlAgente(agentId, agente.version_config ?? '', {
        modo:
          accion === 'activar'
            ? 'activo'
            : accion === 'descubrimiento'
              ? 'descubrimiento'
              : accion === 'suspender'
                ? 'suspendido'
                : 'reactivar',
        ...(accion === 'activar' ? { responsable: responsable.trim() } : {}),
      });
      setAccion(null);
      setResponsable('');
      onActualizado();
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? interfaceCopy.controls.configurationConflict
          : cause instanceof Error
            ? cause.message
            : interfaceCopy.controls.saveControlFailed,
      );
    } finally {
      setEnviando(false);
    }
  };

  const guardarModelos = async (): Promise<void> => {
    const permitidos = [
      ...new Set(
        modelos
          .split(',')
          .map((modelo) => modelo.trim())
          .filter(Boolean),
      ),
    ];
    setError('');
    setEnviando(true);
    try {
      await api.cambiarControlAgente(agentId, agente.version_config ?? '', {
        modelos_permitidos: permitidos,
      });
      onActualizado();
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? interfaceCopy.controls.configurationConflict
          : cause instanceof Error
            ? cause.message
            : interfaceCopy.controls.saveModelsFailed,
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section
      className="gov-control"
      data-testid="u4-control-panel"
      aria-label={interfaceCopy.controls.agentControls}
    >
      <Header variant="h2" description={interfaceCopy.controls.manageAgentControlsAndReviewRecordedChanges}>
        {interfaceCopy.controls.agentControls}
      </Header>
      {error ? (
        <Alert
          type="error"
          header={interfaceCopy.controls.couldNotCompleteTheOperation}
          action={<Button onClick={cargar}>{interfaceCopy.controls.retry}</Button>}
        >
          {error}
        </Alert>
      ) : null}
      {prioritizeLimits ? (
        <>
          <LimitsPanel
            agentId={agentId}
            items={limites}
            puedeEditar={operador}
            onSaved={() => {
              cargar();
              onLimitesActualizados?.();
            }}
          />
          <TariffsPanel
            modelos={agente.modelos_permitidos ?? []}
            items={tarifas}
            puedeEditar={operador}
            onSaved={cargar}
          />
        </>
      ) : null}
      <SimulationPanel agentId={agentId} agente={agente} puedeEditar={operador} onApplied={onActualizado} />
      <CustomRulesPanel agentId={agentId} puedeEditar={operador} onActualizado={onActualizado} />
      <Container header={<Header variant="h3">{interfaceCopy.controls.modeAndModels}</Header>}>
        <div className="space-between gov-control__mode-row">
          <p className="gov-control__mode-text">
            {interfaceCopy.controls.currentMode}
            <span className="pill pill-outlined">
              <strong>{agentModeLabel(agente.modo)}</strong>
            </span>
          </p>
          {operador ? (
            <div className="gov-control__actions">
              {agente.modo === 'descubrimiento' ? (
                <Button
                  variant="primary"
                  data-testid="activate-agent"
                  onClick={() => {
                    setToolsPendientes(null);
                    setErrorTools(null);
                    setCargandoTools(true);
                    setAccion('activar');
                  }}
                >
                  {interfaceCopy.controls.activateAgent}
                </Button>
              ) : null}
              {agente.modo === 'activo' ? (
                <>
                  <Button data-testid="return-agent-to-discovery" onClick={() => setAccion('descubrimiento')}>
                    {interfaceCopy.controls.returnToObserve}
                  </Button>
                  <Button data-testid="suspend-agent" onClick={() => setAccion('suspender')}>
                    {interfaceCopy.controls.pauseAgent}
                  </Button>
                </>
              ) : null}
              {agente.modo === 'suspendido' ? (
                <Button
                  variant="primary"
                  data-testid="reactivate-agent"
                  onClick={() => setAccion('reactivar')}
                >
                  {interfaceCopy.controls.resumeAgent}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
        {agente.sin_datos ? (
          <Alert type="warning" announce={false}>
            {interfaceCopy.controls.noTrafficDataActivatingAppliesControlsTo}
          </Alert>
        ) : null}
        {operador ? (
          <AllowedModelsSelector
            availableModels={opcionesModelos}
            selectedModels={modelosSeleccionados}
            rawValue={modelos}
            saving={enviando}
            onChangeModels={(next) =>
              setBorradorModelos({
                version: agente.version_config ?? '',
                valor: next.join(', '),
              })
            }
            onChangeRaw={(valor) => setBorradorModelos({ version: agente.version_config ?? '', valor })}
            onSave={() => void guardarModelos()}
          />
        ) : null}
      </Container>
      {!prioritizeLimits ? (
        <>
          <LimitsPanel
            agentId={agentId}
            items={limites}
            puedeEditar={operador}
            onSaved={() => {
              cargar();
              onLimitesActualizados?.();
            }}
          />
          <TariffsPanel
            modelos={agente.modelos_permitidos ?? []}
            items={tarifas}
            puedeEditar={operador}
            onSaved={cargar}
          />
        </>
      ) : null}
      <AlertsPanel
        items={alertas}
        haySiguiente={Boolean(siguienteAlertas)}
        onSiguiente={() => setCursorAlertas(siguienteAlertas)}
      />
      <HistoryPanel
        items={historial}
        haySiguiente={Boolean(siguienteHistorial)}
        onSiguiente={() => setCursorHistorial(siguienteHistorial)}
      />
      {(!limites || !alertas || !historial || !tarifas) && !error ? (
        <DetailSkeleton testId="u4-control-loading" label="Loading controls..." />
      ) : null}
      <Modal
        visible={accion !== null}
        header={
          accion === 'activar'
            ? interfaceCopy.controls.confirmActivation
            : accion === 'descubrimiento'
              ? interfaceCopy.controls.returnToObserve
              : accion === 'suspender'
                ? interfaceCopy.controls.pauseAgent
                : interfaceCopy.controls.resumeAgent
        }
        onDismiss={() => setAccion(null)}
        data-testid="control-confirm-dialog"
        footer={
          <div className="gov-control__actions">
            <Button onClick={() => setAccion(null)}>{interfaceCopy.controls.cancel}</Button>
            <Button
              variant="primary"
              loading={enviando}
              loadingText={interfaceCopy.controls.saving}
              onClick={() => void confirmarAccion()}
            >
              {accion === 'activar'
                ? interfaceCopy.controls.confirmActivation
                : accion === 'descubrimiento'
                  ? interfaceCopy.controls.confirmObserve
                  : accion === 'suspender'
                    ? interfaceCopy.controls.confirmPause
                    : interfaceCopy.controls.confirmResume}
            </Button>
          </div>
        }
      >
        {accion ? (
          <>
            <p>
              {accion === 'activar'
                ? interfaceCopy.controls.activationEffect
                : accion === 'descubrimiento'
                  ? interfaceCopy.controls.observeEffect
                  : accion === 'suspender'
                    ? interfaceCopy.controls.pauseEffect
                    : interfaceCopy.controls.resumeEffect}
            </p>
            {accion === 'activar' ? (
              <>
                <div className="gov-control__activation-summary" data-testid="activation-shadow-impact">
                  <strong>{interfaceCopy.controls.shadowImpactSummaryTitle}</strong>
                  {impacto ? (
                    <>
                      <p className="small muted">
                        {impacto.denegadas + impacto.retenidas > 0
                          ? interfaceCopy.shadowImpactPanelLabels.changes(
                              impacto.denegadas,
                              impacto.retenidas,
                            )
                          : interfaceCopy.shadowImpactPanelLabels.noChanges}
                      </p>
                      {impacto.por_motivo && Object.keys(impacto.por_motivo).length ? (
                        <ul className="gov-control__list">
                          {Object.entries(impacto.por_motivo).map(([motivo, cantidad]) => (
                            <li key={motivo} className="gov-control__list-item">
                              <span>{reasonLabel(motivo)}: </span>
                              <strong>{cantidad}</strong>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </>
                  ) : (
                    <p className="small muted">{interfaceCopy.controls.shadowImpactUnavailable}</p>
                  )}
                </div>
                <div className="gov-control__activation-tools" data-testid="activation-pending-tools">
                  <strong>{interfaceCopy.controls.unclassifiedOrPendingToolsTitle}</strong>
                  {cargandoTools ? (
                    <ListSkeleton rows={2} label={interfaceCopy.controls.loadingToolsForActivation} />
                  ) : errorTools ? (
                    <p className="small muted" role="alert">
                      {errorTools}
                    </p>
                  ) : toolsPendientes && toolsPendientes.length > 0 ? (
                    <ul className="gov-control__list">
                      {toolsPendientes.map((tool) => {
                        const etiquetas: string[] = [];
                        if (tool.clase === 'sin_clasificar') {
                          etiquetas.push(interfaceCopy.controls.toolUnclassifiedTag);
                        }
                        if (tool.estado_aprobacion === 'pendiente_revision') {
                          etiquetas.push(interfaceCopy.controls.toolPendingReviewTag);
                        }
                        return (
                          <li key={tool.tool_id} className="gov-control__list-item">
                            <span>{tool.nombre}</span>
                            {etiquetas.length ? ` (${etiquetas.join(', ')})` : ''}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="small muted">{interfaceCopy.controls.noUnclassifiedOrPendingTools}</p>
                  )}
                </div>
                <label className="gov-ui-field">
                  {interfaceCopy.controls.responsiblePerson}
                  <input
                    aria-label={interfaceCopy.controls.responsiblePerson}
                    value={responsable}
                    onChange={(e) => {
                      setResponsable(e.target.value);
                      setErrorResponsable('');
                    }}
                  />
                  {errorResponsable ? <span role="alert">{errorResponsable}</span> : null}
                </label>
              </>
            ) : null}
          </>
        ) : null}
      </Modal>
    </section>
  );
}
