// #ai-dlc-gov
// Una fila por decisión C8 (BR7.3): componente en lenguaje simple, resultado, si fue en sombra, motivo y su regla
// con versión, o "sin regla en esta versión". La decisión de datos personales dice cuántos enmascaró la evidencia
// y de qué tipos, o el motivo de su falla (BR7.4). Una decisión desconocida muestra una etiqueta genérica.
import type { ReactNode } from 'react';
import { type DecisionDetalle, type ReglaDecision, SIN_REGLA } from '../api/tipos';

import {
  decisionComponents,
  decisionResults,
  guardrailFilters,
  personalDataTypes,
  reasonLabel,
} from '../format/english';

import { interfaceCopy } from '../format/interfaceCopy';

const copy = interfaceCopy.decision;

export interface DatosPersonales {
  tipos?: string[];
  cantidad?: number;
}

export function nombreComponente(componente: string, segmento?: DecisionDetalle['segmento']): string {
  if (componente === 'guardrail') {
    if (segmento === 'turno_usuario') return copy.inputGuardrail;
    if (segmento === 'respuesta_modelo') return copy.outputGuardrail;
  }
  return Object.hasOwn(decisionComponents, componente)
    ? decisionComponents[componente]
    : copy.unknownComponent;
}

export function textoResultado(resultado: string): string {
  return Object.hasOwn(decisionResults, resultado) ? decisionResults[resultado] : copy.unknownResult;
}

export function textoRegla(regla: DecisionDetalle['regla'] | null | undefined): string {
  if (!regla || regla === SIN_REGLA || typeof regla === 'string') return copy.noRule;
  const { policy_ids: ids, version_reglas: version } = regla as ReglaDecision;
  if (!ids.length) return copy.noRule;
  return copy.ruleVersion(ids, version);
}

/** Lo que la decisión de datos personales le dice a la persona (BR7.4). */
export function textoDatosPersonales(
  decision: DecisionDetalle,
  datos: DatosPersonales | null | undefined,
): string {
  if (decision.estado && decision.estado !== 'ok') {
    return copy.personalDataDetectorFailed(reasonLabel(decision.motivo));
  }
  const cantidad = datos?.cantidad ?? 0;
  if (cantidad === 0) return copy.noPersonalData;
  const tipos = (datos?.tipos ?? [])
    .map((tipo) =>
      Object.hasOwn(personalDataTypes, tipo) ? personalDataTypes[tipo] : copy.unknownPersonalDataType,
    )
    .join(', ');
  return copy.maskedEvidence(cantidad, tipos);
}

export function DecisionList({
  decisiones,
  datosPersonales,
}: {
  decisiones: DecisionDetalle[];
  datosPersonales?: DatosPersonales | null;
}): ReactNode {
  if (decisiones.length === 0) {
    return <p data-testid="decision-list">{copy.noDecisions}</p>;
  }
  return (
    <ul className="gov-decisiones" data-testid="decision-list">
      {decisiones.map((decision, indice) => (
        <li key={`${decision.componente}-${indice}`} data-testid="decision-list-item">
          <strong>{nombreComponente(decision.componente, decision.segmento)}</strong>
          {`: ${textoResultado(decision.resultado)}`}
          {decision.sombra ? copy.shadow : ''}
          <dl className="gov-decisiones__datos">
            {decision.componente === 'guardrail' ? (
              <>
                <dt>{copy.segment}</dt>
                <dd>
                  {decision.segmento === 'turno_usuario'
                    ? copy.userMessage
                    : decision.segmento === 'respuesta_modelo'
                      ? copy.modelResponse
                      : copy.unavailable}
                </dd>
                <dt>{copy.filters}</dt>
                <dd>
                  {decision.filtros?.length
                    ? decision.filtros
                        .map((filter) =>
                          Object.hasOwn(guardrailFilters, filter)
                            ? guardrailFilters[filter]
                            : copy.unknownFilter,
                        )
                        .join(', ')
                    : copy.noFilters}
                </dd>
                {decision.reutilizado_de ? (
                  <>
                    <dt>{copy.review}</dt>
                    <dd>{copy.reusedReview}</dd>
                  </>
                ) : null}
              </>
            ) : null}
            <dt>{copy.reason}</dt>
            <dd>
              {decision.componente === 'pii'
                ? textoDatosPersonales(decision, datosPersonales)
                : reasonLabel(decision.motivo)}
            </dd>
            <dt>{copy.rule}</dt>
            <dd>{textoRegla(decision.regla)}</dd>
          </dl>
        </li>
      ))}
    </ul>
  );
}
