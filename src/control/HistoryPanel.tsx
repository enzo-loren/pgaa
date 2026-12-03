// #ai-dlc-gov
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Button, Container, Header } from '../ui/legacy-primitives';
import { ListSkeleton } from '../ui';
import { adminAction, evidencePreview } from '../format/english';
import type { CambioAdministrativo } from '../api/tipos';

export function HistoryPanel({
  items,
  haySiguiente,
  onSiguiente,
}: {
  items: CambioAdministrativo[] | null;
  haySiguiente: boolean;
  onSiguiente: () => void;
}): ReactNode {
  return (
    <Container
      data-testid="history-panel"
      header={<Header variant="h3">{interfaceCopy.history.administrativeHistory}</Header>}
    >
      {items === null ? (
        <ListSkeleton rows={3} label={interfaceCopy.history.loading} />
      ) : items.length ? (
        <ol className="gov-control__list">
          {items.map((cambio) => (
            <li key={cambio.registro_id} className="gov-control__list-item">
              <div className="gov-control__list-main">
                <strong>{adminAction(cambio.accion)}</strong> ·{' '}
                <span className="muted">
                  {cambio.hora} · {cambio.actor}
                </span>
                <details className="gov-control__details">
                  <summary>{interfaceCopy.history.viewChanges}</summary>
                  <dl className="drawer-dl">
                    <dt>{interfaceCopy.history.before}</dt>
                    <dd>
                      <code>{JSON.stringify(evidencePreview(cambio.antes ?? {}))}</code>
                    </dd>
                    <dt>{interfaceCopy.history.after}</dt>
                    <dd>
                      <code>{JSON.stringify(evidencePreview(cambio.despues ?? {}))}</code>
                    </dd>
                  </dl>
                </details>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="small muted">{interfaceCopy.history.empty}</p>
      )}
      {haySiguiente ? (
        <div className="gov-control__actions">
          <Button onClick={onSiguiente}>{interfaceCopy.history.viewOlderChanges}</Button>
        </div>
      ) : null}
    </Container>
  );
}
