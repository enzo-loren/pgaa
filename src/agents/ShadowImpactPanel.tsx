// #ai-dlc-gov
// Impacto calculado desde las evaluaciones en sombra de los últimos siete días (BR7.4).
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Container as Container } from '../ui/legacy-primitives';
import { Header as Header } from '../ui/legacy-primitives';
import { Link as Link } from '../ui/legacy-primitives';
import type { ImpactoSombra } from '../api/tipos';
import { reasonLabel } from '../format/english';
import { FILTROS_VACIOS, activityHref } from '../live/filtros';

export function ShadowImpactPanel({
  agentId,
  impacto,
}: {
  agentId: string;
  impacto?: ImpactoSombra;
}): ReactNode {
  if (!impacto) return null;
  const total = impacto.denegadas + impacto.retenidas;
  const href = activityHref({ ...FILTROS_VACIOS, agentId, estados: ['en_sombra'] });
  return (
    <Container
      data-testid="shadow-impact-panel"
      header={<Header variant="h2">{interfaceCopy.shadowImpactPanelLabels.shadowImpact}</Header>}
    >
      <p className="small muted">
        {total
          ? interfaceCopy.shadowImpactPanelLabels.changes(impacto.denegadas, impacto.retenidas)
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
      {total ? (
        <div className="gov-control__actions">
          <Link href={href} data-testid="shadow-impact-flow-link">
            {interfaceCopy.shadowImpactPanelLabels.viewRequests}
          </Link>
        </div>
      ) : null}
    </Container>
  );
}
