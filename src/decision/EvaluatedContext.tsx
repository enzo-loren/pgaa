// #ai-dlc-gov
// Evaluated context de la decisión determinante, plegado al abrir el detalle (BR7.3). Ya viene enmascarado.
import { DecisionDisclosure } from './DecisionDisclosure';
import { decisionCopy } from '../format/english';
import { type ReactNode } from 'react';

import { evidencePreview } from '../format/english';

export const TEXTO_SIN_CONTEXTO = decisionCopy.noContext;

export function EvaluatedContext({
  contexto,
}: {
  contexto: Record<string, unknown> | null | undefined;
}): ReactNode {
  const vacio = !contexto || Object.keys(contexto).length === 0;
  return (
    <DecisionDisclosure
      title={decisionCopy.context}
      toggleTestId="evaluated-context-toggle"
      contentTestId="evaluated-context"
    >
      {vacio ? (
        <p>{TEXTO_SIN_CONTEXTO}</p>
      ) : (
        <pre className="gov-codigo">{JSON.stringify(evidencePreview(contexto), null, 2)}</pre>
      )}
    </DecisionDisclosure>
  );
}
