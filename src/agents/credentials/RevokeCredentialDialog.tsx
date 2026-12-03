// #ai-dlc-gov
// Confirmación de la revocación (BR3.3, BR3.4): nombra el prefijo, avisa que deja de valer en 60 s o menos y, si es la
// única vigente, que el agente no podrá conectarse hasta emitir otra. Un error muestra el mensaje y no cierra.
// El diálogo atrapa el foco mientras está abierto; quien lo abre devuelve el foco al cerrarse.
import { interfaceCopy } from '../../format/interfaceCopy';
import { type ReactNode, useRef, useState } from 'react';
import { Alert as Alert } from '../../ui/legacy-primitives';
import { Box as Box } from '../../ui/legacy-primitives';
import { Button as Button } from '../../ui/legacy-primitives';
import { Modal as Modal } from '../../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../../ui/legacy-primitives';
import { ApiError } from '../../api/client';
import type { Credencial } from '../../api/tipos';

export const TEXTO_UNICA_VIGENTE = interfaceCopy.revokeCredentialDialogLabels.onlyActiveCredential;

export interface RevokeCredentialDialogProps {
  nombreAgente?: string;
  credencial: Credencial;
  unicaVigente: boolean;
  revocar: () => Promise<void>;
  onRevocada: () => void;
  onCancelar: () => void;
}

export function RevokeCredentialDialog(props: RevokeCredentialDialogProps): ReactNode {
  const { nombreAgente = 'Agent', credencial, unicaVigente, revocar, onRevocada, onCancelar } = props;
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);

  const confirmar = async (): Promise<void> => {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    try {
      await revocar();
      onRevocada();
    } catch (causa) {
      setError(
        causa instanceof ApiError ? causa.message : interfaceCopy.revokeCredentialDialogLabels.revokeFailed,
      );
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <Modal
      visible
      onDismiss={() => {
        if (!enCurso.current) onCancelar();
      }}
      closeAriaLabel="Cancel revocation"
      showCloseButton={false}
      header={interfaceCopy.revokeCredentialDialogLabels.revokeCredential}
      data-testid="revoke-credential-dialog"
      footer={
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button data-testid="revoke-credential-cancel-button" disabled={enviando} onClick={onCancelar}>
              {interfaceCopy.revokeCredentialDialogLabels.cancel}
            </Button>
            <Button
              data-testid="revoke-credential-confirm-button"
              variant="primary"
              loading={enviando}
              loadingText={interfaceCopy.revokeCredentialDialogLabels.revokingCredential}
              onClick={() => void confirmar()}
            >
              {interfaceCopy.revokeCredentialDialogLabels.revoke}
            </Button>
          </SpaceBetween>
        </Box>
      }
    >
      <SpaceBetween size="s">
        <p className="gov-revocar__agente">
          <strong>{nombreAgente}</strong>
        </p>
        <p className="gov-revocar__detalle" data-testid="revoke-credential-dialog-message">
          {interfaceCopy.revokeCredentialDialogLabels.effect}
        </p>
        <label className="gov-revocar__credencial">
          <span>{interfaceCopy.revokeCredentialDialogLabels.credentialToRevoke}</span>
          <output className="gov-revocar__prefijo" data-testid="revoke-credential-prefix">
            {credencial.prefijo}
          </output>
        </label>
        {unicaVigente ? (
          <p className="gov-revocar__warning" role="alert" data-testid="revoke-credential-last-warning">
            {TEXTO_UNICA_VIGENTE}
          </p>
        ) : null}
        {error ? (
          <Alert type="error">
            <span data-testid="revoke-credential-error">{error}</span>
          </Alert>
        ) : null}
      </SpaceBetween>
    </Modal>
  );
}
