// #ai-dlc-gov
// Tabla de agentes: nombre (abre la ficha), modo con palabra y fecha de alta en UTC. Paginada con limit y cursor (C3).
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Button as Button } from '../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../ui/legacy-primitives';
import { Table as Table } from '../ui/legacy-primitives';
import type { Agente } from '../api/tipos';
import { formatModo } from '../format/formato';
import { Timestamp } from '../ui';

export interface AgentsTableProps {
  agentes: Agente[];
  pagina: number;
  hayAnterior: boolean;
  haySiguiente: boolean;
  cargando: boolean;
  onAnterior: () => void;
  onSiguiente: () => void;
  /** Abre la ficha del agente (U2). */
  onAbrir?: (agentId: string) => void;
  acciones?: ReactNode;
  vacio: ReactNode;
}

function Nombre({ agente, onAbrir }: { agente: Agente; onAbrir?: (agentId: string) => void }): ReactNode {
  if (!onAbrir) return agente.nombre;
  return (
    <Button
      variant="inline-link"
      data-testid="agents-table-open-button"
      data-agent-id={agente.agent_id}
      ariaLabel={`Open ${agente.nombre}`}
      onClick={() => onAbrir(agente.agent_id)}
    >
      {agente.nombre}
    </Button>
  );
}

export function CoverageCell({ agente }: { agente: Agente }): ReactNode {
  const indice = agente.indice;
  if (
    indice === undefined ||
    indice === null ||
    indice === 'sin_datos' ||
    agente.sin_datos ||
    agente.maximo === undefined
  )
    return <span>{interfaceCopy.agentsTableLabels.noData}</span>;
  const valor = Math.round(indice * 100);
  const maximo = Math.round(agente.maximo * 100);
  return (
    <span aria-label={interfaceCopy.agentsTableLabels.coverage(valor, maximo)}>
      {valor}
      {interfaceCopy.agentsTableLabels.of + ' '}
      {maximo}%{' '}
      <span className="gov-cobertura-mini" aria-hidden="true">
        <span style={{ width: `${Math.min(100, maximo ? (valor / maximo) * 100 : 0)}%` }} />
      </span>
    </span>
  );
}

function ConnectionChips({ agente }: { agente: Agente }): ReactNode {
  const conexiones = agente.conexiones;
  if (!conexiones) return <span>{interfaceCopy.agentsTableLabels.noData}</span>;
  const humanizadas = [
    {
      clave: 'A',
      texto: conexiones.A
        ? interfaceCopy.governanceDetails.connected
        : interfaceCopy.agentsTableLabels.noData,
      activa: conexiones.A,
    },
    {
      clave: 'B',
      texto: conexiones.B.declaradas
        ? interfaceCopy.governanceDetails.toolsThroughGateway(
            conexiones.B.centralizadas,
            conexiones.B.declaradas,
          )
        : interfaceCopy.governanceDetails.notConnected,
      activa: conexiones.B.centralizadas > 0,
    },
    {
      clave: 'C',
      texto: conexiones.C.solicitudes
        ? interfaceCopy.governanceDetails.verifiedIdentityShare(
            Math.round((conexiones.C.con_usuario_valido / conexiones.C.solicitudes) * 100),
          )
        : interfaceCopy.governanceDetails.notConnected,
      activa: conexiones.C.con_usuario_valido > 0,
    },
  ];
  return (
    <ul className="gov-fichas" aria-label={interfaceCopy.agentsTableLabels.connections}>
      {humanizadas.map(({ clave, texto, activa }) => (
        <li key={clave} className={`gov-ficha ${activa ? 'gov-ficha--presente' : 'gov-ficha--ausente'}`}>
          {clave} · {texto}
        </li>
      ))}
    </ul>
  );
}

function costoDelMes(agente: Agente): string {
  if (agente.costo_mes === undefined) return interfaceCopy.agentsTableLabels.noData;
  if (typeof agente.costo_mes === 'string') return interfaceCopy.agentsTableLabels.costUnavailable;
  const monto = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 }).format(
    agente.costo_mes,
  );
  const mes = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date());
  return interfaceCopy.agentsTableLabels.estimatedMonthlyCost(monto, mes);
}

export function AgentsTable(props: AgentsTableProps): ReactNode {
  return (
    <div data-testid="agents-table">
      <Table
        variant="full-page"
        loading={props.cargando}
        loadingText={interfaceCopy.agentsTableLabels.loadingAgents}
        items={props.agentes}
        trackBy="agent_id"
        empty={props.vacio}
        ariaLabels={{ tableLabel: 'Agents' }}
        columnDefinitions={[
          {
            id: 'nombre',
            header: interfaceCopy.agentsTableLabels.name,
            cell: (agente) => <Nombre agente={agente} onAbrir={props.onAbrir} />,
          },
          {
            id: 'modo',
            header: interfaceCopy.agentsTableLabels.mode,
            cell: (agente) => formatModo(agente.modo),
          },
          {
            id: 'creado_en',
            header: interfaceCopy.agentsTableLabels.createdUtc,
            cell: (agente) => <Timestamp iso={agente.creado_en} />,
          },
          {
            id: 'indice',
            header: interfaceCopy.agentsTableLabels.index,
            cell: (agente) => <CoverageCell agente={agente} />,
          },
          {
            id: 'conexiones',
            header: interfaceCopy.agentsTableLabels.connections,
            cell: (agente) => <ConnectionChips agente={agente} />,
          },
          {
            id: 'costo_mes',
            header: interfaceCopy.agentsTableLabels.costThisMonth,
            cell: (agente) => costoDelMes(agente),
          },
        ]}
        footer={
          props.hayAnterior || props.haySiguiente ? (
            <SpaceBetween direction="horizontal" size="xs">
              <Button
                data-testid="agents-previous-page-button"
                disabled={!props.hayAnterior}
                onClick={props.onAnterior}
              >
                {interfaceCopy.agentsTableLabels.previousPage}
              </Button>
              <span>{`Page ${props.pagina}`}</span>
              <Button
                data-testid="agents-next-page-button"
                disabled={!props.haySiguiente}
                onClick={props.onSiguiente}
              >
                {interfaceCopy.agentsTableLabels.nextPage}
              </Button>
            </SpaceBetween>
          ) : undefined
        }
      />
    </div>
  );
}
