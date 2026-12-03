// #ai-dlc-gov
import { DecisionDisclosure } from './DecisionDisclosure';
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Timestamp } from '../ui';
import type { Transaccion } from '../api/tipos';

const copy = interfaceCopy.transaction;
const outcomes: Readonly<Record<string, string>> = copy.outcomes;

function textoDecisionFinal(decision: string | null | undefined): string {
  return decision ? (outcomes[decision] ?? copy.noEvidence) : copy.noEvidence;
}

function resumenResultado(call: Transaccion['tool_calls'][number], transaccion: Transaccion): string {
  const resultado = call.resultado;
  if (typeof resultado === 'string') return copy.pending;
  const indice = transaccion.pasos.findIndex((paso) => paso.registro_id === resultado.registro_id);
  return indice >= 0 ? copy.returnedAtStep(indice + 1) : copy.resultRecorded;
}

function esFueraDeLaPuerta(call: Transaccion['tool_calls'][number]): boolean {
  return (
    call.fuera_de_la_puerta === true ||
    (typeof call.resultado !== 'string' && call.resultado.fuera_de_la_puerta === true)
  );
}

export function TransactionSteps({
  transaccion,
  pasoActual,
}: {
  transaccion: Transaccion | null | undefined;
  pasoActual?: string;
}): ReactNode {
  if (!transaccion) return null;
  const actual = transaccion.pasos.findIndex((paso) => paso.registro_id === pasoActual);
  return (
    <DecisionDisclosure
      testId="transaction-steps"
      title={
        <>
          {interfaceCopy.transaction.thisRequestIsStep}
          {actual < 0 ? '—' : actual + 1}
          {interfaceCopy.transaction.of}
          {transaccion.pasos.length}
          {interfaceCopy.transaction.inTheTransaction}
        </>
      }
    >
      <ol>
        {transaccion.pasos.map((paso, index) => (
          <li key={`${paso.registro_id}-${index}`}>
            <Timestamp iso={paso.inicio} /> · {textoDecisionFinal(paso.decision_final)}
          </li>
        ))}
      </ol>
      {transaccion.tool_calls.length > 0 && (
        <ul>
          {transaccion.tool_calls.map((call) => (
            <li key={call.tool_call_id}>
              {call.nombre ?? copy.tool}: {resumenResultado(call, transaccion)}
              {esFueraDeLaPuerta(call) ? copy.outsideGateway : ''}
            </li>
          ))}
        </ul>
      )}
    </DecisionDisclosure>
  );
}
