// #ai-dlc-gov
// Entrada desde la ficha a la tarjeta calculada del mismo agente (BR10.4).
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Link as Link } from '../ui/legacy-primitives';

export function CardLink({ agentId }: { agentId: string }): ReactNode {
  return (
    <Link href={`#/agent/${encodeURIComponent(agentId)}/governance-card`} data-testid="agent-sheet-card-link">
      {interfaceCopy.agent.viewGovernanceCard}
    </Link>
  );
}
