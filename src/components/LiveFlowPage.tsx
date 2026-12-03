// #ai-dlc-gov
// Vista "¿Qué está pasando ahora?" (F9, F11, BR7.1 a BR7.6, BR8.1, BR8.2). Los filtros viven en la URL; cambiarlos
// monta de nuevo la lista para pedir sin cursor (BR8.1). La pausa deja quietas las filas y guarda lo que llega
// (BR8.2). Una fila o su estado abren el detalle técnico; al cerrarlo el foco vuelve a la fila. La consulta se
// detiene sola mientras la pestaña está oculta.
import { interfaceCopy } from '../format/interfaceCopy';
import { workspaceLabels } from '../format/english';
import { ActivityHistory } from '../live/ActivityHistory';
import { activityEventSummary, eventSummary } from '../format/english';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Alert as Alert } from '../ui/legacy-primitives';
import { Header as Header } from '../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../ui/legacy-primitives';
import type { ApiClient } from '../api/client';
import type { FiltrosFlujo, LiveFlowEvent } from '../api/tipos';
import { useConsola } from '../app/contexto';
import { DecisionDetailPanel } from '../decision/DecisionDetailPanel';
import { formatTimestamp } from '../format/formato';
import { FilterDisclosure, TableSkeleton, useTimeZoneMode } from '../ui';
import { claveFiltros, FILTROS_VACIOS, hayFiltros, useFiltrosEnUrl } from '../live/filtros';
import { LiveFlowFilters, type LiveFlowFiltersProps } from '../live/LiveFlowFilters';
import { NoMatchState } from '../live/NoMatchState';
import { PauseControl } from '../live/PauseControl';
import { PausedBanner } from '../live/PausedBanner';
import { type OpcionesFlujo, useLiveFlow } from '../live/useLiveFlow';
import { EmptyState, StaleIndicator } from './EstadosSimples';
import { LiveFlowTable } from './flujo/LiveFlowTable';

interface Abierto {
  registroId: string;
  detalleId: string;
  conexiones: LiveFlowEvent['conexiones'];
}

export function LiveFlowPage({
  opciones,
  referencia = false,
}: {
  opciones?: OpcionesFlujo;
  referencia?: boolean;
}): ReactNode {
  const { api } = useConsola();
  const [filtros, setFiltros] = useFiltrosEnUrl();
  const [view, setView] = useState<'live' | 'history'>('live');
  const [busqueda, setBusqueda] = useState('');
  const [modelo, setModelo] = useState('');
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [filtrosAvanzadosAbiertos, setFiltrosAvanzadosAbiertos] = useState(false);
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const contenedor = useRef<HTMLElement>(null);
  const cargarAgentes = useCallback(
    (limite: number, cursor?: string | null, query?: string) =>
      query ? api.listarOpcionesAgentes(limite, cursor, query) : api.listarOpcionesAgentes(limite, cursor),
    [api],
  );

  const abrirDetalle = useCallback((fila: LiveFlowEvent) => {
    setAbierto({
      registroId: fila.registro_id,
      detalleId: fila.detalle ?? fila.registro_id,
      conexiones: fila.conexiones,
    });
  }, []);

  const cerrarDetalle = useCallback(() => {
    const registroId = abierto?.registroId;
    setAbierto(null);
    const filas = contenedor.current?.querySelectorAll<HTMLElement>('[data-testid="live-flow-row"]') ?? [];
    const fila = [...filas].find((f) => f.dataset.registroId === registroId);
    fila?.querySelector<HTMLElement>('[data-testid="live-flow-row-detail-button"]')?.focus();
  }, [abierto]);

  return (
    <section
      ref={contenedor}
      data-testid="live-flow-page"
      className={referencia ? 'gov-flujo reference-react-view' : 'gov-flujo'}
      aria-labelledby="titulo-flujo"
    >
      <SpaceBetween size="m">
        {referencia ? (
          <header className="page-heading">
            <div>
              <div className="page-eyebrow">
                <span className="mini-line" />
                {interfaceCopy.activity.whatIsHappening}
              </div>
              <h1 id="titulo-flujo">{workspaceLabels.activity}</h1>
              <p>{interfaceCopy.activity.reviewModelAndToolDecisions}</p>
            </div>
          </header>
        ) : (
          <Header variant="h1" description={interfaceCopy.activity.updatedEverySecond}>
            <span id="titulo-flujo">{interfaceCopy.activity.whatIsHappeningNow}</span>
          </Header>
        )}
        {referencia ? (
          <div className="tabs" role="group" aria-label={interfaceCopy.activity.activityView}>
            <button
              type="button"
              className="tab"
              aria-pressed={view === 'live'}
              onClick={() => setView('live')}
            >
              {interfaceCopy.activity.live}
            </button>
            <button
              type="button"
              className="tab"
              aria-pressed={view === 'history'}
              onClick={() => setView('history')}
            >
              {interfaceCopy.activity.history}
            </button>
          </div>
        ) : null}
        {view === 'history' ? (
          <ActivityHistory
            filtros={filtros}
            onCambiar={setFiltros}
            cargarAgentes={cargarAgentes}
            onOpen={abrirDetalle}
          />
        ) : (
          <LiveFlowCuerpo
            key={claveFiltros(filtros)}
            api={api}
            opciones={opciones}
            filtros={filtros}
            referencia={referencia}
            busqueda={busqueda}
            modelo={modelo}
            onBuscar={setBusqueda}
            onCambiarFiltros={setFiltros}
            onCambiarModelo={setModelo}
            filtrosAbiertos={filtrosAbiertos}
            alternarFiltros={() => setFiltrosAbiertos((abiertos) => !abiertos)}
            avanzadosAbiertos={filtrosAvanzadosAbiertos}
            alternarAvanzados={() => setFiltrosAvanzadosAbiertos((abiertos) => !abiertos)}
            cargarAgentes={cargarAgentes}
            onAbrirDetalle={abrirDetalle}
            onQuitarFiltros={() => {
              setFiltros(FILTROS_VACIOS);
              setBusqueda('');
              setModelo('');
            }}
          />
        )}
      </SpaceBetween>
      {abierto ? (
        <DecisionDetailPanel
          registroId={abierto.detalleId}
          conexiones={abierto.conexiones}
          onCerrar={cerrarDetalle}
        />
      ) : null}
    </section>
  );
}

interface CuerpoProps {
  api: ApiClient;
  opciones?: OpcionesFlujo;
  filtros: FiltrosFlujo;
  referencia: boolean;
  busqueda: string;
  modelo: string;
  onBuscar: (valor: string) => void;
  onCambiarFiltros: LiveFlowFiltersProps['onCambiar'];
  onCambiarModelo: (valor: string) => void;
  filtrosAbiertos: boolean;
  alternarFiltros: () => void;
  avanzadosAbiertos: boolean;
  alternarAvanzados: () => void;
  cargarAgentes: LiveFlowFiltersProps['cargarAgentes'];
  onAbrirDetalle: (fila: LiveFlowEvent) => void;
  onQuitarFiltros: () => void;
}

function LiveFlowCuerpo({
  api,
  opciones,
  filtros,
  referencia,
  busqueda,
  modelo,
  onBuscar,
  onCambiarFiltros,
  onCambiarModelo,
  filtrosAbiertos,
  alternarFiltros,
  avanzadosAbiertos,
  alternarAvanzados,
  cargarAgentes,
  onAbrirDetalle,
  onQuitarFiltros,
}: CuerpoProps): ReactNode {
  const conFiltros = hayFiltros(filtros);
  const flujo = useLiveFlow(api, opciones, conFiltros ? filtros : undefined);
  const tzMode = useTimeZoneMode();
  const lastUpdateTs = flujo.ultimaActualizacion ? formatTimestamp(flujo.ultimaActualizacion, tzMode) : null;
  const [resolvedAgentName, setResolvedAgentName] = useState<string | null>(null);
  const rowAgentName = filtros.agentId
    ? flujo.filas.find((f) => f.agente.agent_id === filtros.agentId && f.agente.nombre)?.agente.nombre
    : undefined;
  useEffect(() => {
    if (!filtros.agentId || rowAgentName) return undefined;
    let active = true;
    void api
      .obtenerAgente(filtros.agentId)
      .then((agent) => {
        if (active && agent?.nombre) setResolvedAgentName(agent.nombre);
      })
      .catch(() => {
        // Keep agentId fallback if lookup fails.
      });
    return () => {
      active = false;
    };
  }, [api, filtros.agentId, rowAgentName]);
  const scopedAgentLabel = rowAgentName || resolvedAgentName || filtros.agentId;
  const anuncio = flujo.nuevas > 0 ? interfaceCopy.activity.newRequestCount(flujo.nuevas) : '';
  const modelos = [
    ...new Set(flujo.filas.map((fila) => fila.modelo).filter((valor): valor is string => Boolean(valor))),
  ].sort();
  const busquedaNormalizada = busqueda.trim().toLocaleLowerCase();
  const filasVisibles = flujo.filas.filter((fila) => {
    const coincideBusqueda =
      !busquedaNormalizada ||
      [
        fila.trace_id,
        activityEventSummary(fila),
        eventSummary(fila),
        fila.agente.nombre,
        fila.usuario,
        fila.modelo,
      ].some((valor) => valor?.toLocaleLowerCase().includes(busquedaNormalizada));
    return coincideBusqueda && (!modelo || fila.modelo === modelo);
  });

  let lista: ReactNode;
  if (flujo.cargando) {
    lista = (
      <TableSkeleton
        testId="live-flow-loading"
        label="Loading live activity..."
        rows={6}
        columns={[
          { label: interfaceCopy.activityTable.decision, pill: true, width: 'sm' },
          { label: interfaceCopy.activityTable.whatHappened, width: 'lg' },
          { label: interfaceCopy.activityTable.agent, width: 'sm' },
          { label: interfaceCopy.activityTable.channel, width: 'xs' },
          { label: interfaceCopy.activityTable.time, width: 'sm' },
          { label: '', width: 'xs' },
        ]}
      />
    );
  } else if (filasVisibles.length === 0 && !flujo.fallo) {
    lista =
      conFiltros || busqueda || modelo ? (
        referencia ? (
          <LiveFlowTable filas={[]} referencia onQuitarFiltros={onQuitarFiltros} />
        ) : (
          <NoMatchState onQuitarFiltros={onQuitarFiltros} />
        )
      ) : (
        <EmptyState vista="flujo" />
      );
  } else if (filasVisibles.length === 0 && flujo.fallo) {
    lista = (
      <div className="card card-pad">
        <p className="small muted" style={{ margin: 0 }}>
          Unable to load live activity right now. Retrying automatically…
        </p>
      </div>
    );
  } else {
    lista = <LiveFlowTable filas={filasVisibles} onAbrirDetalle={onAbrirDetalle} referencia={referencia} />;
  }

  return (
    <SpaceBetween size="m">
      {filtros.agentId ? (
        <div className="scope-chip-bar" data-testid="activity-agent-scope-chip">
          <span className="scope-chip" title={filtros.agentId}>
            Scoped to agent: {scopedAgentLabel}
          </span>
          <button
            type="button"
            className="btn tiny"
            data-testid="activity-clear-agent-scope"
            onClick={() => onCambiarFiltros({ ...filtros, agentId: null })}
          >
            Show all agents
          </button>
        </div>
      ) : null}
      <FilterDisclosure
        open={filtrosAbiertos}
        onToggle={alternarFiltros}
        active={conFiltros || Boolean(busquedaNormalizada || modelo)}
        toolbar={
          <div className="gov-flujo__barra">
            {flujo.pausado ? (
              <PausedBanner cantidad={flujo.enPausa} desbordado={flujo.desbordado} />
            ) : (
              <span data-testid="live-flow-last-update" title={lastUpdateTs?.title}>
                {lastUpdateTs
                  ? interfaceCopy.activity.lastUpdated(lastUpdateTs.text)
                  : interfaceCopy.activity.lastUpdatedNever}
              </span>
            )}
            <PauseControl pausado={flujo.pausado} onPausar={flujo.pausar} onReanudar={flujo.reanudar} />
          </div>
        }
      >
        <LiveFlowFilters
          filtros={filtros}
          onCambiar={onCambiarFiltros}
          cargarAgentes={cargarAgentes}
          referencia={referencia}
          busqueda={busqueda}
          onBuscar={onBuscar}
          modelo={modelo}
          modelos={modelos}
          onCambiarModelo={onCambiarModelo}
          avanzadosAbiertos={avanzadosAbiertos}
          alternarAvanzados={alternarAvanzados}
        />
      </FilterDisclosure>
      {flujo.fallo ? <StaleIndicator ultimaActualizacion={flujo.ultimaActualizacion} /> : null}
      {flujo.salto ? (
        <Alert type="info">
          <span data-testid="live-flow-gap-notice">
            {interfaceCopy.activity.theConsoleWasUnableToPollFor}
          </span>
        </Alert>
      ) : null}
      <div className="gov-solo-lectores" aria-live="polite" data-testid="live-flow-announcer">
        {anuncio}
      </div>
      {lista}
    </SpaceBetween>
  );
}
