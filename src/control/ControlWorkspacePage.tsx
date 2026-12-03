// #ai-dlc-gov
// Spending presenta primero los datos reales del período; el tab de controles reúne límites, tarifas,
// simulación, alertas e historial existentes. Rules abre directamente esos controles U4.
import { MetricCard } from '../ui';
import { interfaceCopy } from '../format/interfaceCopy';
import { formatUsd } from '../format/formato';
import { workspaceLabels } from '../format/english';
import { controlCopy } from '../format/english';
import { agentModeLabel } from '../format/english';
import { ToolsPanel } from '../agents/tools/ToolsPanel';
import { readAgentScope, replaceAgentScope } from '../app/agentScope';
import { useEffect, useState, type ReactNode } from 'react';
import type { Agente, AgenteConCredenciales, GastoAgente, OpcionAgente, TotalesGasto } from '../api/tipos';
import { collectPages } from '../api/pagination';
import { PagedAgentTable } from '../ui/PagedAgentTable';
import { AgentPicker } from '../ui/AgentPicker';
import { ApiError } from '../api/client';
import { useConsola } from '../app/contexto';
import { CATALOG_TABS } from '../components/catalogTabs';
import {
  CardGridSkeleton,
  DetailSkeleton,
  Drawer,
  PageHeader,
  SkeletonRegion,
  TabBar,
  TableSkeleton,
} from '../ui';
import { Alert, Button } from '../ui/legacy-primitives';
import { ControlPanel } from './ControlPanel';
import { ConsumptionPanel } from '../agents/consumption/ConsumptionPanel';

interface FilaGasto {
  opcion: OpcionAgente;
  responsable: string | null;
  consumo: GastoAgente['consumo'];
  limiteDiario: number | null;
}

function usd(valor: number): string {
  return formatUsd(valor).text;
}

function vistaInicial(): 'resumen' | 'controles' {
  return new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('view') === 'controls'
    ? 'controles'
    : 'resumen';
}

export function ControlWorkspacePage({ area = 'spending' }: { area?: 'spending' | 'rules' } = {}): ReactNode {
  const { api } = useConsola();
  const [inspeccion, setInspeccion] = useState<'controls' | 'tools' | null>(null);
  const [vista, setVista] = useState(vistaInicial);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [opciones, setOpciones] = useState<OpcionAgente[] | null>(null);
  const [agentesReglas, setAgentesReglas] = useState<Agente[]>([]);
  const [busquedaReglas, setBusquedaReglas] = useState('');
  const [resultadoResumen, setResultadoResumen] = useState<{
    clave: string;
    filas: FilaGasto[] | null;
    error: string;
  } | null>(null);
  const [resultadoAgente, setResultadoAgente] = useState<{
    clave: string;
    agente: AgenteConCredenciales | null;
    error: string;
  } | null>(null);
  const [agentScope, setAgentScope] = useState(() => (area === 'spending' ? readAgentScope() : ''));
  const [agentScopeName, setAgentScopeName] = useState('');
  const [seleccion, setSeleccion] = useState(() => readAgentScope());
  const elegirAgente = (agentId: string) => {
    replaceAgentScope(agentId);
    setSeleccion(agentId);
  };
  const [recarga, setRecarga] = useState(0);
  const [recargaGasto, setRecargaGasto] = useState(0);
  const [ordenGasto, setOrdenGasto] = useState<'costo' | 'solicitudes'>('costo');
  const [busquedaGasto, setBusquedaGasto] = useState('');
  const [modeloFiltro, setModeloFiltro] = useState(() => {
    const queryStr = window.location.hash.split('?')[1] ?? '';
    return new URLSearchParams(queryStr).get('model') ?? '';
  });
  const [ordenReglas, setOrdenReglas] = useState<'nombre' | 'estado'>('nombre');
  const [cursores, setCursores] = useState<(string | null)[]>([null]);
  const [paginaServidor, setPaginaServidor] = useState<{
    clave: string;
    total: number;
    siguiente: string | null;
    totales?: TotalesGasto;
  } | null>(null);
  const cursor = cursores.at(-1) ?? null;
  const busqueda = area === 'spending' ? busquedaGasto.trim() : busquedaReglas.trim();
  const [consulta, setConsulta] = useState(busqueda);
  useEffect(() => {
    const timer = window.setTimeout(() => setConsulta(busqueda), 250);
    return () => window.clearTimeout(timer);
  }, [busqueda]);
  const claveResumen = JSON.stringify([area, vista, ordenGasto, ordenReglas, consulta, cursor]);
  const paginaActual = paginaServidor?.clave === claveResumen ? paginaServidor : null;
  const paginacion = paginaActual
    ? {
        page: cursores.length,
        total: paginaActual.total,
        previous: cursores.length > 1 ? () => setCursores((pages) => pages.slice(0, -1)) : null,
        next: paginaActual.siguiente
          ? () => setCursores((pages) => [...pages, paginaActual.siguiente])
          : null,
      }
    : undefined;
  const resumenActual = resultadoResumen?.clave === claveResumen ? resultadoResumen : null;
  const resumen = resumenActual?.filas ?? null;
  const errorResumen = resumenActual?.error ?? '';
  const inspectorOpen = inspeccion !== null;
  const claveAgente = `${vista}|${inspectorOpen}|${seleccion}|${recarga}`;
  const agenteActual = resultadoAgente?.clave === claveAgente ? resultadoAgente : null;
  const agente = agenteActual?.agente ?? null;
  const error = agenteActual?.error ?? '';

  useEffect(() => {
    let vigente = true;
    void (async () => {
      try {
        if (vista === 'controles') {
          const page = await api.listarOpcionesAgentes(25);
          if (!vigente) return;
          setOpciones(page.items);
          setNextCursor(page.next_cursor);
          setSeleccion((actual) => actual || (page.items[0]?.agent_id ?? ''));
          return;
        }
        const esResumenGasto = area === 'spending';
        const paginaGasto = esResumenGasto ? await api.paginaGasto(cursor, ordenGasto, consulta) : null;
        const paginaReglas = !esResumenGasto
          ? await api.paginaDirectorio(cursor, ordenReglas, consulta)
          : null;
        if (!vigente) return;
        const gastos = paginaGasto?.totales
          ? paginaGasto.items
          : esResumenGasto
            ? await collectPages(
                (next) => api.listarGastoAgentes(next),
                () => vigente,
              )
            : null;
        const agentesReglasActuales =
          paginaReglas?.total !== undefined
            ? paginaReglas.items
            : !esResumenGasto
              ? await collectPages(
                  (next) => (next ? api.listarAgentes(50, next) : api.listarAgentes(50)),
                  () => vigente,
                )
              : [];
        if (!vigente) return;
        const pagina = paginaGasto ?? paginaReglas;
        if (pagina?.total !== undefined) {
          setPaginaServidor({
            clave: claveResumen,
            total: pagina.total,
            siguiente: pagina.next_cursor,
            totales: paginaGasto?.totales,
          });
        }
        setAgentesReglas(agentesReglasActuales);
        const agentes = (gastos ?? agentesReglasActuales).map(({ agent_id, nombre }) => ({
          agent_id,
          nombre,
        }));
        setOpciones(agentes);
        setSeleccion((actual) => actual || (agentes[0]?.agent_id ?? ''));
        if (!gastos) return;
        const filas = gastos.map(({ agent_id, nombre, responsable, consumo, limite_diario }) => ({
          opcion: { agent_id, nombre },
          responsable,
          consumo,
          limiteDiario: limite_diario,
        }));
        setResultadoResumen({ clave: claveResumen, filas, error: '' });
      } catch (cause) {
        if (!vigente) return;
        setOpciones([]);
        setResultadoResumen({
          clave: claveResumen,
          filas: null,
          error: cause instanceof ApiError ? cause.message : controlCopy.loadUsage,
        });
      }
    })();
    return () => {
      vigente = false;
    };
  }, [api, area, claveResumen, consulta, cursor, ordenGasto, ordenReglas, recarga, recargaGasto, vista]);

  useEffect(() => {
    if ((vista !== 'controles' && !inspectorOpen) || !seleccion) return undefined;
    let vigente = true;
    api
      .obtenerAgente(seleccion)
      .then((actual) => {
        if (vigente) setResultadoAgente({ clave: claveAgente, agente: actual, error: '' });
      })
      .catch((cause: unknown) => {
        if (vigente)
          setResultadoAgente({
            clave: claveAgente,
            agente: null,
            error: cause instanceof ApiError ? cause.message : controlCopy.loadAgent,
          });
      });
    return () => {
      vigente = false;
    };
  }, [api, claveAgente, inspectorOpen, seleccion, vista]);

  const knownScopeName =
    area === 'spending' && agentScope
      ? (opciones?.find((o) => o.agent_id === agentScope)?.nombre ??
        resultadoResumen?.filas?.find((f) => f.opcion.agent_id === agentScope)?.opcion.nombre ??
        '')
      : '';
  useEffect(() => {
    if (area !== 'spending' || !agentScope || knownScopeName) return undefined;
    let vigente = true;
    void api
      .obtenerAgente(agentScope)
      .then((found) => {
        if (vigente && found?.nombre) setAgentScopeName(found.nombre);
      })
      .catch(() => {
        // Keep agentScope ID fallback if lookup fails.
      });
    return () => {
      vigente = false;
    };
  }, [agentScope, api, area, knownScopeName]);

  const resumenBase = paginaActual
    ? (resumen ?? [])
    : (resumen ?? []).filter((fila) =>
        `${fila.opcion.nombre} ${fila.responsable ?? ''}`
          .toLowerCase()
          .includes(busquedaGasto.trim().toLowerCase()),
      );
  const resumenFiltrado =
    area === 'spending' && agentScope
      ? resumenBase.filter((fila) => fila.opcion.agent_id === agentScope)
      : resumenBase;
  const totalConsumo =
    paginaActual?.totales?.costo ?? resumenFiltrado.reduce((total, fila) => total + fila.consumo.costo, 0);
  const totalSolicitudes =
    paginaActual?.totales?.solicitudes ??
    resumenFiltrado.reduce((total, fila) => total + fila.consumo.solicitudes, 0);
  const limitesConocidos = resumenFiltrado.filter((fila) => fila.limiteDiario !== null);
  const totalLimites = paginaActual?.totales
    ? paginaActual.totales.limite_diario
    : limitesConocidos.length
      ? limitesConocidos.reduce((total, fila) => total + (fila.limiteDiario ?? 0), 0)
      : null;
  const modelos = new Map<string, number>();
  for (const fila of resumenFiltrado) {
    for (const modelo of fila.consumo.por_modelo ?? []) {
      if (modelo.costo !== undefined)
        modelos.set(modelo.modelo, (modelos.get(modelo.modelo) ?? 0) + modelo.costo);
    }
  }

  const modelosVisibles = (
    paginaActual?.totales?.por_modelo.map(({ modelo, costo }) => [modelo, costo] as const) ?? [...modelos]
  ).filter(([modelo]) => !modeloFiltro || modelo === modeloFiltro);

  const datosControl = (
    <>
      {error || errorResumen ? (
        <Alert
          type="error"
          header={controlCopy.loadControls}
          action={<Button onClick={() => setRecarga((n) => n + 1)}>{workspaceLabels.retry}</Button>}
        >
          {error || errorResumen}
        </Alert>
      ) : null}
      {!error && !errorResumen && (!opciones || (seleccion && !agente)) ? (
        <DetailSkeleton testId="control-workspace-loading" label="Loading agent controls..." />
      ) : null}
      {agente ? (
        <>
          <ControlPanel
            key={agente.agent_id}
            agentId={agente.agent_id}
            agente={agente}
            impactoSombra={agente.impacto_sombra}
            prioritizeLimits={area === 'spending' && inspectorOpen}
            onActualizado={() => setRecarga((n) => n + 1)}
            onLimitesActualizados={area === 'spending' ? () => setRecargaGasto((n) => n + 1) : undefined}
          />
          <ConsumptionPanel agentId={agente.agent_id} />
        </>
      ) : null}
    </>
  );

  const inspector = (
    <Drawer
      visible={inspeccion !== null}
      wide
      eyebrow={area === 'spending' ? 'SPENDING & LIMITS' : 'AGENT CONTROLS'}
      title={
        opciones?.find((opcion) => opcion.agent_id === seleccion)?.nombre ?? workspaceLabels.agentControls
      }
      onDismiss={() => setInspeccion(null)}
      footer={
        <button type="button" className="btn" onClick={() => setInspeccion(null)}>
          {workspaceLabels.close}
        </button>
      }
    >
      <div
        className="tabs"
        role="group"
        aria-label={interfaceCopy.workspace.inspectAgent}
        style={{ marginBottom: 16 }}
      >
        <button
          type="button"
          className="tab"
          aria-pressed={inspeccion === 'controls'}
          onClick={() => setInspeccion('controls')}
        >
          {workspaceLabels.controls}
        </button>
        <button
          type="button"
          className="tab"
          aria-pressed={inspeccion === 'tools'}
          onClick={() => setInspeccion('tools')}
        >
          {workspaceLabels.tools}
        </button>
      </div>
      <div hidden={inspeccion !== 'controls'}>{datosControl}</div>
      {inspeccion === 'tools' ? <ToolsPanel key={seleccion} agentId={seleccion} /> : null}
    </Drawer>
  );
  const controles = vista === 'controles';
  if (area === 'rules' && !controles) {
    return (
      <section data-testid="control-workspace">
        <RulesAgentCatalog
          cargando={opciones === null || Boolean(paginaServidor && !paginaActual && !errorResumen)}
          error={errorResumen}
          paginacion={paginacion}
          order={ordenReglas}
          onOrder={() => {
            setCursores([null]);
            setOrdenReglas((current) => (current === 'nombre' ? 'estado' : 'nombre'));
          }}
          agentes={
            paginaActual
              ? agentesReglas
              : agentesReglas.filter((item) =>
                  `${item.nombre} ${item.responsable ?? ''} ${item.preset}`
                    .toLowerCase()
                    .includes(busquedaReglas.trim().toLowerCase()),
                )
          }
          busqueda={busquedaReglas}
          onBuscar={(text) => {
            setCursores([null]);
            setBusquedaReglas(text);
          }}
          onRetry={() => setRecarga((n) => n + 1)}
          onAbrir={(agentId) => {
            elegirAgente(agentId);
            setInspeccion('controls');
          }}
        />
        {inspector}
      </section>
    );
  }
  return (
    <section
      className="gov-control-workspace reference-react-view"
      data-testid="control-workspace"
      aria-label={area === 'rules' ? interfaceCopy.workspace.rulesControls : workspaceLabels.spending}
    >
      <header className="page-heading">
        <div>
          <div className="page-eyebrow">
            <span className="mini-line" />
            {area === 'rules' ? interfaceCopy.workspace.policyLabel : interfaceCopy.workspace.usageAndLimits}
          </div>
          <h1>{area === 'rules' ? workspaceLabels.rules : workspaceLabels.spending}</h1>
          <p>
            {area === 'rules'
              ? interfaceCopy.workspace.rulesFor(agente?.nombre ?? interfaceCopy.workspace.selectedAgent)
              : interfaceCopy.workspace.spendingDescription}
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className={area === 'rules' ? 'btn tiny' : 'btn'}
            data-action={area === 'rules' ? undefined : 'open-explainer'}
            data-topic={area === 'rules' ? undefined : 'spending'}
            onClick={area === 'rules' ? () => setVista('resumen') : undefined}
          >
            {area === 'rules' ? (
              '←'
            ) : (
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
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M9 9a3 3 0 1 1 5 2c-1.5 1-2 2-2 3m0 3h.01" />
              </svg>
            )}
            {area === 'rules' ? interfaceCopy.workspace.backToAgents : controlCopy.aboutSpending}
          </button>
        </div>
      </header>
      {area === 'spending' && !controles ? (
        <div className="toolbar">
          <label className="input-wrap directory-search" style={{ width: 'min(560px, 100%)' }}>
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
              id="spending-agent-search"
              type="search"
              aria-label={controlCopy.searchSpending}
              placeholder={interfaceCopy.workspace.agentTeamOrOwner}
              value={busquedaGasto}
              onChange={(event) => {
                setCursores([null]);
                setBusquedaGasto(event.target.value);
              }}
            />
          </label>
        </div>
      ) : (
        <div className="toolbar">
          <div
            className="tabs"
            role="tablist"
            aria-label={
              area === 'rules' ? interfaceCopy.workspace.rulesViews : interfaceCopy.workspace.spendingViews
            }
          >
            {area === 'rules' ? null : (
              <a role="tab" className="tab" aria-selected="false" href="#/spending">
                {interfaceCopy.workspace.usageOverview}
              </a>
            )}
            {controles ? (
              <span role="tab" className="tab" aria-selected="true">
                {workspaceLabels.agentControls}
              </span>
            ) : (
              <a role="tab" className="tab" aria-selected="false" href="#/spending?view=controls">
                {workspaceLabels.agentControls}
              </a>
            )}
            {area === 'rules' ? (
              <a role="tab" className="tab" aria-selected="false" href="#/rules?view=builder">
                {interfaceCopy.workspace.ruleBuilder}
              </a>
            ) : null}
          </div>
        </div>
      )}

      {!controles ? (
        <>
          {errorResumen ? (
            <Alert
              type="error"
              header={controlCopy.loadSpending}
              action={<Button onClick={() => setRecarga((n) => n + 1)}>{workspaceLabels.retry}</Button>}
            >
              {errorResumen}
            </Alert>
          ) : null}
          {!resumen && !errorResumen ? (
            <SkeletonRegion
              testId="spending-summary-loading"
              label="Loading spending summary..."
              className="skeleton-stack mt-4"
            >
              <CardGridSkeleton variant="stats" count={4} label="Loading spending totals..." />
              <TableSkeleton
                label="Loading spending by agent..."
                rows={4}
                columns={[
                  workspaceLabels.agent,
                  workspaceLabels.owner,
                  { label: 'Spending', className: 'num' },
                  { label: 'Daily limit', className: 'num' },
                  { label: 'Requests', className: 'num' },
                  { label: '', width: 'xs' },
                ]}
              />
            </SkeletonRegion>
          ) : null}
          {resumen ? (
            <>
              {area === 'spending' && agentScope ? (
                <div className="scope-chip-bar mt-4" data-testid="spending-agent-scope-chip">
                  <span className="scope-chip" title={agentScope}>
                    Scoped to agent: {knownScopeName || agentScopeName || agentScope}
                  </span>
                  <button
                    type="button"
                    className="btn tiny"
                    data-testid="spending-clear-agent-scope"
                    onClick={() => {
                      replaceAgentScope('');
                      setAgentScope('');
                      setAgentScopeName('');
                    }}
                  >
                    Show all agents
                  </button>
                </div>
              ) : null}
              {modeloFiltro ? (
                <div className="scope-chip-bar mt-4" data-testid="spending-model-filter-chip">
                  <span className="scope-chip">Model filter: {modeloFiltro}</span>
                  <button type="button" className="btn tiny" onClick={() => setModeloFiltro('')}>
                    Clear model filter
                  </button>
                </div>
              ) : null}
              <div className="stat-grid reference-spending-stats" data-testid="reference-spending-stats">
                <MetricCard
                  label={interfaceCopy.workspace.reportedSpending}
                  icon="wallet"
                  value={usd(totalConsumo)}
                  detail={interfaceCopy.workspace.usdShownAgents}
                />
                <MetricCard
                  label={interfaceCopy.workspace.dailyBudgets}
                  icon="gauge"
                  value={totalLimites !== null ? usd(totalLimites) : '—'}
                  detail={interfaceCopy.workspace.usdShownAgents}
                />
                <MetricCard
                  label={interfaceCopy.workspace.requests}
                  icon="activity"
                  value={totalSolicitudes.toLocaleString('en-US')}
                  detail={interfaceCopy.workspace.reportingPeriod}
                />
              </div>
              <section className="card card-pad spending-next reference-spending-next">
                <div>
                  <h2 className="card-title">{interfaceCopy.workspace.investigateSpending}</h2>
                  <p className="card-subtitle">{interfaceCopy.workspace.chooseAnAgentBelowToSeeRecorded}</p>
                </div>
                <div className="spending-next-links">
                  <a className="btn tiny" href="#/activity">
                    {interfaceCopy.workspace.modelRequests}
                  </a>
                </div>
              </section>
              <div className="gov-spending-breakdown">
                <section className="card card-pad">
                  <h2 className="card-title">{controlCopy.byAgent}</h2>
                  <p className="card-subtitle">{interfaceCopy.workspace.reportingPeriodUsd}</p>
                  <div className="separator" />
                  {resumenFiltrado.length ? (
                    <PagedAgentTable
                      key={busquedaGasto}
                      server={paginacion}
                      rows={
                        paginaActual
                          ? resumenFiltrado
                          : [...resumenFiltrado].sort((a, b) => b.consumo[ordenGasto] - a.consumo[ordenGasto])
                      }
                      columns={[
                        workspaceLabels.agent,
                        workspaceLabels.owner,
                        <button
                          className="text-link"
                          aria-pressed={ordenGasto === 'costo'}
                          onClick={() => {
                            setCursores([null]);
                            setOrdenGasto('costo');
                          }}
                        >
                          {workspaceLabels.spending}
                        </button>,
                        <button
                          className="text-link"
                          aria-pressed={ordenGasto === 'solicitudes'}
                          onClick={() => {
                            setCursores([null]);
                            setOrdenGasto('solicitudes');
                          }}
                        >
                          {interfaceCopy.workspace.requests}
                        </button>,
                        interfaceCopy.workspace.dailyBudget,
                        workspaceLabels.controls,
                      ]}
                      renderRow={(fila) => {
                        const porcentaje = fila.limiteDiario
                          ? Math.min(100, Math.round((fila.consumo.costo / fila.limiteDiario) * 100))
                          : 0;
                        return (
                          <tr key={fila.opcion.agent_id}>
                            <th scope="row">{fila.opcion.nombre}</th>
                            <td>{fila.responsable || '—'}</td>
                            <td title={formatUsd(fila.consumo.costo).title}>
                              {formatUsd(fila.consumo.costo).text}
                            </td>
                            <td>{fila.consumo.solicitudes.toLocaleString('en-US')}</td>
                            <td>
                              {fila.limiteDiario === null ? (
                                interfaceCopy.workspace.noLimit
                              ) : (
                                <>
                                  {usd(fila.limiteDiario)}
                                  <progress
                                    value={porcentaje}
                                    max={100}
                                    aria-label={interfaceCopy.workspace.dailyBudgetFor(fila.opcion.nombre)}
                                    aria-valuenow={porcentaje}
                                  />
                                </>
                              )}
                            </td>
                            <td>
                              <button
                                className="text-link"
                                onClick={() => {
                                  elegirAgente(fila.opcion.agent_id);
                                  setInspeccion('controls');
                                }}
                              >
                                {controlCopy.manageControls}
                              </button>
                            </td>
                          </tr>
                        );
                      }}
                    />
                  ) : null}
                  {resumenFiltrado.length === 0 ? <p>{controlCopy.spendingSearchEmpty}</p> : null}
                </section>
                <section className="card card-pad">
                  <h2 className="card-title">{controlCopy.byModel}</h2>
                  <p className="card-subtitle">{interfaceCopy.workspace.estimatedCostUsd}</p>
                  <div className="separator" />
                  {modelosVisibles.length ? (
                    modelosVisibles.map(([modelo, costo]) => (
                      <div className="budget-item" key={modelo}>
                        <div className="budget-top">
                          <strong>{modelo}</strong>
                          <strong>{usd(costo)}</strong>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p>{interfaceCopy.workspace.noModelCostDataIsAvailableFor}</p>
                  )}
                </section>
              </div>
            </>
          ) : null}
        </>
      ) : (
        <>
          <AgentPicker
            agents={opciones ?? []}
            nextCursor={nextCursor}
            value={seleccion}
            label={interfaceCopy.workspace.agentToControl}
            onChange={elegirAgente}
          />
          {datosControl}
        </>
      )}
      {inspector}
    </section>
  );
}

function RulesAgentCatalog({
  agentes,
  busqueda,
  cargando,
  error,
  onBuscar,
  onRetry,
  onAbrir,
  paginacion,
  order,
  onOrder,
}: {
  agentes: Agente[];
  busqueda: string;
  cargando: boolean;
  error: string;
  onBuscar: (valor: string) => void;
  onRetry: () => void;
  onAbrir: (agentId: string) => void;
  paginacion?: React.ComponentProps<typeof PagedAgentTable<Agente>>['server'];
  order: 'nombre' | 'estado';
  onOrder: () => void;
}): ReactNode {
  return (
    <section className="reference-react-view rules-agent-catalog" data-testid="rules-agent-catalog">
      <PageHeader
        eyebrow={interfaceCopy.catalog.yourWorkspace}
        title={workspaceLabels.catalog}
        subtitle="Agents, tools, rules, and configured models in your workspace."
        actions={
          <button type="button" className="btn" data-action="open-explainer" data-topic="rules">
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
              <circle cx="12" cy="12" r="9" />
              <path d="M9 9a3 3 0 1 1 5 2c-1.5 1-2 2-2 3m0 3h.01" />
            </svg>
            {controlCopy.aboutRules}
          </button>
        }
      />
      <TabBar
        label={interfaceCopy.catalog.catalogSections}
        tabs={CATALOG_TABS}
        activeId="rules"
        rightSlot={
          <label className="input-wrap directory-search" style={{ width: 'min(300px, 100%)' }}>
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
              type="search"
              aria-label={controlCopy.searchRules}
              placeholder={interfaceCopy.workspace.searchByAgentTeamOwnerOrPolicy}
              value={busqueda}
              onChange={(event) => onBuscar(event.target.value)}
            />
          </label>
        }
      />
      {cargando ? (
        <TableSkeleton
          testId="rules-agent-loading"
          label="Loading agent rules..."
          rows={5}
          columns={[
            workspaceLabels.agent,
            workspaceLabels.owner,
            { label: interfaceCopy.workspace.mode, pill: true },
            interfaceCopy.workspace.policyLabel,
            workspaceLabels.tools,
            { label: workspaceLabels.controls, width: 'xs' },
          ]}
        />
      ) : error ? (
        <Alert
          type="error"
          header={controlCopy.loadAgents}
          action={<Button onClick={onRetry}>{workspaceLabels.retry}</Button>}
        >
          {error}
        </Alert>
      ) : agentes.length ? (
        <PagedAgentTable
          key={busqueda}
          testId="rules-agent-grid"
          rows={agentes}
          server={paginacion}
          columns={[
            workspaceLabels.agent,
            workspaceLabels.owner,
            <button className="text-link" aria-pressed={order === 'estado'} onClick={onOrder}>
              {interfaceCopy.workspace.mode}
            </button>,
            interfaceCopy.workspace.policyLabel,
            workspaceLabels.tools,
            workspaceLabels.controls,
          ]}
          renderRow={(agente) => (
            <tr key={agente.agent_id} data-testid="rules-agent-card">
              <th scope="row">{agente.nombre}</th>
              <td>{agente.responsable || interfaceCopy.workspace.noOwnerAssigned}</td>
              <td>
                <span className="pill pill-outlined mini">{agentModeLabel(agente.modo)}</span>
              </td>
              <td>
                {interfaceCopy.workspace.preset}
                {agente.preset}
              </td>
              <td>
                {agente.conexiones
                  ? interfaceCopy.catalog.toolsConnected(
                      agente.conexiones.B.centralizadas,
                      agente.conexiones.B.declaradas,
                    )
                  : interfaceCopy.workspace.noData}
              </td>
              <td>
                <button
                  className="btn tiny"
                  data-testid="rules-agent-open-button"
                  onClick={() => onAbrir(agente.agent_id)}
                >
                  {controlCopy.manageRules}
                </button>
              </td>
            </tr>
          )}
        />
      ) : (
        <div className="empty-state" data-testid="rules-agent-empty">
          <h3>{controlCopy.noMatchingAgents}</h3>
          <p>{interfaceCopy.workspace.tryADifferentNameOwnerOrPolicy}</p>
        </div>
      )}
    </section>
  );
}
