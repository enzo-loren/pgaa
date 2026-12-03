// #ai-dlc-gov
// Tabla del flujo en vivo con las columnas de BR7.2. Todo texto de la API se muestra como texto, nunca como HTML.
// Un clic en la fila o en su estado abre el detalle técnico (BR7.3); el estado es un botón para llegar con teclado.
import { interfaceCopy } from '../../format/interfaceCopy';
import { activityChannelLabel, activityEventSummary } from '../../format/english';
import type { ReactNode } from 'react';
import type { AgenteFila, LiveFlowEvent } from '../../api/tipos';
import { AGENTE_DESCONOCIDO } from '../../api/tipos';
import { DecisionPill } from '../../decision/DecisionPill';
import { DecisionStatus } from '../../decision/DecisionStatus';
import { Timestamp } from '../../ui';
import { CostCell } from './CostCell';
import { OutsideGateTag } from './OutsideGateTag';

export function nombreDeAgente(agente: AgenteFila): string {
  if (agente.agent_id === AGENTE_DESCONOCIDO) {
    return interfaceCopy.activityTable.unknownAgentWithPrefix(agente.token_prefijo);
  }
  return agente.nombre || agente.agent_id;
}

function AuditTraceLink({ trace }: { trace: string }): ReactNode {
  return (
    <a
      className="text-link activity-trace-link"
      aria-label={interfaceCopy.activityTable.viewTraceInAudit(trace)}
      title={trace}
      href={`#/audit?trace=${encodeURIComponent(trace)}`}
      onClick={(event) => event.stopPropagation()}
    >
      Trace {trace.slice(0, 8)}
    </a>
  );
}

function ActivitySummary({ event }: { event: LiveFlowEvent }): ReactNode {
  const summary = activityEventSummary(event);
  return event.frase_sombra ? <span data-testid="shadow-phrase">{summary}</span> : summary;
}

export interface LiveFlowTableProps {
  filas: LiveFlowEvent[];
  onAbrirDetalle?: (fila: LiveFlowEvent) => void;
  onQuitarFiltros?: () => void;
  referencia?: boolean;
}

export function LiveFlowTable({
  filas,
  onAbrirDetalle,
  onQuitarFiltros,
  referencia = false,
}: LiveFlowTableProps): ReactNode {
  if (referencia) {
    return (
      <div className="reference-activity-table-wrap">
        <table className="gov-flujo__tabla gov-flujo__tabla--referencia" data-testid="live-flow-table">
          <caption className="gov-solo-lectores">
            {interfaceCopy.activityTable.recentDecisionsNewestFirst}
          </caption>
          <colgroup>
            <col className="reference-activity-col-decision" />
            <col className="reference-activity-col-action" />
            <col className="reference-activity-col-agent" />
            <col className="reference-activity-col-channel" />
            <col className="reference-activity-col-time" />
            <col className="reference-activity-col-details" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">{interfaceCopy.activityTable.decision}</th>
              <th scope="col">{interfaceCopy.activityTable.whatHappened}</th>
              <th scope="col">{interfaceCopy.activityTable.agent}</th>
              <th scope="col">{interfaceCopy.activityTable.channel}</th>
              <th scope="col">{interfaceCopy.activityTable.time}</th>
              <th scope="col">
                <span className="gov-solo-lectores">{interfaceCopy.activityTable.details}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr
                key={fila.registro_id}
                data-testid="live-flow-row"
                data-registro-id={fila.registro_id}
                data-trace-id={fila.trace_id ?? ''}
                onClick={(evento) => {
                  if (evento.target instanceof Element && evento.target.closest('a,button')) return;
                  onAbrirDetalle?.(fila);
                }}
              >
                <td>
                  <DecisionPill estado={fila.estado} piiCount={fila.insignia_pii ?? 0} />
                </td>
                <td>
                  <button
                    type="button"
                    className="reference-activity-action"
                    data-testid="live-flow-row-detail-button"
                    aria-haspopup="dialog"
                    onClick={() => onAbrirDetalle?.(fila)}
                  >
                    <ActivitySummary event={fila} />
                  </button>
                  <span className="reference-activity-subtext">
                    <span>
                      {fila.usuario === 'sin_usuario' ? interfaceCopy.activityTable.noUser : fila.usuario}
                      {fila.trace_id ? (
                        <>
                          {' '}
                          · <AuditTraceLink trace={fila.trace_id} />
                        </>
                      ) : null}
                    </span>
                    <span className="reference-activity-cost">
                      <CostCell costo={fila.costo} tarifa={fila.tarifa} compact />
                    </span>
                  </span>
                  {fila.fuera_de_la_puerta && fila.estado !== 'fuera_de_la_puerta' ? (
                    <span className="reference-activity-meta">
                      <OutsideGateTag />
                    </span>
                  ) : null}
                </td>
                <td>
                  <a className="text-link" href={`#/agent/${encodeURIComponent(fila.agente.agent_id)}`}>
                    {nombreDeAgente(fila.agente)}
                  </a>
                </td>
                <td>{activityChannelLabel(fila.canal)}</td>
                <td className="nowrap">
                  <Timestamp iso={fila.hora} compact />
                </td>
                <td>
                  <button
                    type="button"
                    className="reference-activity-explain"
                    aria-label={interfaceCopy.activityTable.explain(fila.registro_id)}
                    onClick={() => onAbrirDetalle?.(fila)}
                  >
                    <svg
                      className="icon"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.85"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filas.length === 0 && onQuitarFiltros ? (
          <div className="empty-state" data-testid="live-flow-no-match">
            <div className="empty-icon">
              <svg
                className="icon"
                width="24"
                height="24"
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
            </div>
            <h3>{interfaceCopy.activityTable.noMatchingEvents}</h3>
            <p>{interfaceCopy.activityTable.clearYourFiltersToSeeMoreActivity}</p>
            <button
              type="button"
              className="btn tiny"
              data-testid="live-flow-no-match-clear-button"
              onClick={onQuitarFiltros}
            >
              {interfaceCopy.activityTable.clearFilters}
            </button>
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <table className="gov-flujo__tabla" data-testid="live-flow-table">
      <caption className="gov-solo-lectores">{interfaceCopy.activityTable.recentRequestsNewestFirst}</caption>
      <thead>
        <tr>
          <th scope="col">{interfaceCopy.activityTable.time}</th>
          <th scope="col">{interfaceCopy.activityTable.agent}</th>
          <th scope="col">{interfaceCopy.activityTable.user}</th>
          <th scope="col">{interfaceCopy.activityTable.channel}</th>
          <th scope="col">{interfaceCopy.activityTable.model}</th>
          <th scope="col">{interfaceCopy.activityTable.status}</th>
          <th scope="col">{interfaceCopy.activityTable.whatHappened}</th>
          <th scope="col">{interfaceCopy.activityTable.cost}</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((fila) => {
          const abrir = onAbrirDetalle ? () => onAbrirDetalle(fila) : undefined;
          return (
            <tr
              key={fila.registro_id}
              data-testid="live-flow-row"
              data-registro-id={fila.registro_id}
              data-trace-id={fila.trace_id ?? ''}
              className={abrir ? 'gov-flujo__fila--abrible' : undefined}
              onClick={abrir}
            >
              <td>
                <Timestamp iso={fila.hora} />
              </td>
              <td>{nombreDeAgente(fila.agente)}</td>
              <td>{fila.usuario === 'sin_usuario' ? interfaceCopy.activityTable.noUser : fila.usuario}</td>
              <td>
                {fila.canal
                  ? fila.canal === 'mcp'
                    ? interfaceCopy.activityTable.toolChannel
                    : interfaceCopy.activityTable.inferenceChannel
                  : interfaceCopy.activityTable.unavailable}
              </td>
              <td>{fila.modelo ?? interfaceCopy.activityTable.unavailable}</td>
              <td>
                {abrir ? (
                  <button
                    type="button"
                    className="gov-estado-boton"
                    data-testid="live-flow-row-detail-button"
                    aria-haspopup="dialog"
                    onClick={(evento) => {
                      evento.stopPropagation();
                      abrir();
                    }}
                  >
                    <DecisionStatus
                      estado={fila.estado}
                      subtipo={fila.subtipo}
                      datosPersonalesEnRespuesta={fila.insignia_pii ?? 0}
                    />
                    <span className="gov-solo-lectores">
                      {interfaceCopy.activityTable.viewWhyThisDecisionWasMade}
                    </span>
                  </button>
                ) : (
                  <DecisionStatus
                    estado={fila.estado}
                    subtipo={fila.subtipo}
                    datosPersonalesEnRespuesta={fila.insignia_pii ?? 0}
                  />
                )}
              </td>
              <td>
                <ActivitySummary event={fila} />
                {fila.trace_id ? (
                  <div>
                    <AuditTraceLink trace={fila.trace_id} />
                  </div>
                ) : null}
                {fila.fuera_de_la_puerta && fila.estado !== 'fuera_de_la_puerta' ? <OutsideGateTag /> : null}
              </td>
              <td>
                <CostCell costo={fila.costo} tarifa={fila.tarifa} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
