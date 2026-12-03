// #ai-dlc-gov
// Avisos de una sola pieza: NoRoleNotice (F6, BR6.3), EmptyState (BR7.6) y StaleIndicator (BR7.6).
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { formatUtc } from '../format/formato';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';

export const TEXTO_SIN_ROL = interfaceCopy.estadosSimplesLabels.missingRole;

export function NoRoleNotice({ onSalir }: { onSalir?: () => void }): ReactNode {
  return (
    <main className="gov-shell__contenido">
      <Alert kind="warning" title={interfaceCopy.estadosSimplesLabels.noConsoleRole}>
        <p data-testid="no-role-notice">{TEXTO_SIN_ROL}</p>
      </Alert>
      {onSalir ? (
        <div className="gov-state-action">
          <Button data-testid="no-role-logout-button" onClick={onSalir}>
            {interfaceCopy.shell.signOut}
          </Button>
        </div>
      ) : null}
    </main>
  );
}

export const TEXTOS_VACIO = {
  flujo: interfaceCopy.estadosSimplesLabels.noRequests,
  agentes: interfaceCopy.estadosSimplesLabels.noAgents,
} as const;

export function EmptyState({
  vista,
  accion,
}: {
  vista: keyof typeof TEXTOS_VACIO;
  accion?: ReactNode;
}): ReactNode {
  const testId = vista === 'flujo' ? 'live-flow-empty' : 'agents-empty';
  return (
    <div className="gov-empty-state" data-testid={testId}>
      <p>{TEXTOS_VACIO[vista]}</p>
      {accion}
    </div>
  );
}

/** Aviso de que la última consulta falló; las filas que había se conservan (BR7.6). */
export function StaleIndicator({ ultimaActualizacion }: { ultimaActualizacion: string | null }): ReactNode {
  const texto = ultimaActualizacion
    ? interfaceCopy.estadosSimplesLabels.refreshFailedWithTimestamp(formatUtc(ultimaActualizacion))
    : interfaceCopy.estadosSimplesLabels.refreshFailed;
  return (
    <Alert kind="warning">
      <span data-testid="stale-indicator">{texto}</span>
    </Alert>
  );
}
