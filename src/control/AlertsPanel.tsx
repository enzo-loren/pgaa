// #ai-dlc-gov
import { limitPeriods, limitTypes } from '../format/english';
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Button, Container, Header } from '../ui/legacy-primitives';
import { ListSkeleton } from '../ui';
import type { AlertaControl } from '../api/tipos';

export function AlertsPanel({
  items,
  haySiguiente,
  onSiguiente,
}: {
  items: AlertaControl[] | null;
  haySiguiente: boolean;
  onSiguiente: () => void;
}): ReactNode {
  return (
    <Container
      data-testid="alerts-panel"
      header={<Header variant="h3">{interfaceCopy.alerts.recentAlerts}</Header>}
    >
      {items === null ? (
        <ListSkeleton rows={3} label={interfaceCopy.alerts.loading} />
      ) : items.length ? (
        <ul className="gov-control__list">
          {items.map((alerta) => (
            <li key={alerta.alert_id} className="gov-control__list-item">
              <div className="gov-control__list-main">
                <strong>
                  {alerta.umbral}% ·{' '}
                  {Object.hasOwn(limitTypes, alerta.tipo)
                    ? limitTypes[alerta.tipo as keyof typeof limitTypes]
                    : interfaceCopy.alerts.usage}
                </strong>{' '}
                ·{' '}
                {Object.hasOwn(limitPeriods, alerta.periodo)
                  ? limitPeriods[alerta.periodo as keyof typeof limitPeriods].toLowerCase()
                  : interfaceCopy.alerts.configuredPeriod}{' '}
                · <span className="muted">{alerta.creada_en}</span>
                {interfaceCopy.alerts.usageReached} {alerta.umbral}
                {interfaceCopy.alerts.ofTheConfiguredLimit}
                <small className="subtext">
                  {interfaceCopy.alerts.configuration}
                  {alerta.version_config}
                </small>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">{interfaceCopy.alerts.empty}</p>
      )}
      {haySiguiente ? (
        <div className="gov-control__actions">
          <Button onClick={onSiguiente}>{interfaceCopy.alerts.viewOlderAlerts}</Button>
        </div>
      ) : null}
    </Container>
  );
}
