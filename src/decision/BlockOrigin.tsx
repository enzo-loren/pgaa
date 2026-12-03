// #ai-dlc-gov
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';

export function BlockOrigin({
  origen,
  decisiones = [],
}: {
  origen?: 'guardrail' | 'regla' | null;
  decisiones?: { componente: string; regla: string | { policy_ids: string[] } }[];
}): ReactNode {
  if (!origen) return null;
  if (origen === 'guardrail')
    return <p data-testid="block-origin">{interfaceCopy.blockOriginLabels.filteredByTheContentGuardrail}</p>;
  const regla = decisiones.find((decision) => decision.componente === 'cedar')?.regla;
  const ids = typeof regla === 'object' ? regla.policy_ids : [];
  return <p data-testid="block-origin">{interfaceCopy.blockOriginLabels.rule(ids)}</p>;
}
