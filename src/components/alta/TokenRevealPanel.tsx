// #ai-dlc-gov
// The agent_token is shown once with a copy button and warning; afterward, only its prefix remains (BR3.6). When the
// token, el foco va al panel (NFR6.3): quien usa el teclado llega a "Copiar token" con el siguiente Tab, aunque el
// botón que lo pidió quede deshabilitado (Firefox deja el foco en él).
import { interfaceCopy } from '../../format/interfaceCopy';
import { type ReactNode, useEffect, useRef } from 'react';
import { Alert as Alert } from '../../ui/legacy-primitives';
import { Box as Box } from '../../ui/legacy-primitives';
import { Button as Button } from '../../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../../ui/legacy-primitives';
import { TEXTO_FALLO_COPIA, useCopiar } from './useCopiar';

export interface TokenRevealPanelProps {
  token: string | null;
  prefijo: string;
  onConfirmar: () => void;
}

export function TokenRevealPanel({ token, prefijo, onConfirmar }: TokenRevealPanelProps): ReactNode {
  const [copia, copiar] = useCopiar();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (token) panel.current?.focus();
  }, [token]);
  if (!token) {
    return (
      <div data-testid="token-reveal-panel">
        <Box variant="key-label">{interfaceCopy.tokenRevealPanelLabels.agentToken}</Box>
        <span>
          {interfaceCopy.tokenRevealPanelLabels.prefixRetained}{' '}
          <code data-testid="token-prefix">{prefijo}</code>
        </span>
      </div>
    );
  }
  return (
    <div ref={panel} tabIndex={-1} data-testid="token-reveal-panel">
      <SpaceBetween size="s">
        <Alert type="warning" header={interfaceCopy.tokenRevealPanelLabels.copyTheTokenNow}>
          {interfaceCopy.tokenRevealPanelLabels.revealWarning}
        </Alert>
        <Box variant="key-label" className="card-title">
          {interfaceCopy.tokenRevealPanelLabels.agentToken}
        </Box>
        <div className="code-box">
          <pre>
            <code className="gov-codigo" data-testid="token-reveal-value">
              {token}
            </code>
          </pre>
        </div>
        <SpaceBetween size="xs" direction="horizontal">
          <Button data-testid="token-reveal-copy-button" iconName="copy" onClick={() => void copiar(token)}>
            {interfaceCopy.tokenRevealPanelLabels.copy}
          </Button>
          <Button data-testid="token-reveal-confirm-button" variant="primary" onClick={onConfirmar}>
            {interfaceCopy.tokenRevealPanelLabels.copiedAcknowledgement}
          </Button>
        </SpaceBetween>
        <span role="status" data-testid="token-reveal-copy-status">
          {copia === 'copiado'
            ? interfaceCopy.tokenRevealPanelLabels.copied
            : copia === 'fallo'
              ? TEXTO_FALLO_COPIA
              : ''}
        </span>
      </SpaceBetween>
    </div>
  );
}
