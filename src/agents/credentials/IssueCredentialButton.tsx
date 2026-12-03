// #ai-dlc-gov
// "Emitir credencial nueva" para rotar (BR3.1). Con dos vigentes queda deshabilitado con su motivo a la vista.
// Bloquea el doble envío; un 409 o un 503 muestran el mensaje de la API.
import { interfaceCopy } from '../../format/interfaceCopy';
import { type ReactNode, useId, useRef, useState } from 'react';
import { Button as Button } from '../../ui/legacy-primitives';
import { ApiError } from '../../api/client';
import type { CredencialEmitida } from '../../api/tipos';

export const MAXIMO_VIGENTES = 2;
export const TEXTO_DOS_VIGENTES = interfaceCopy.issueCredentialButtonLabels.twoActiveCredentials;

export interface IssueCredentialButtonProps {
  vigentes: number;
  emitir: () => Promise<CredencialEmitida>;
  onEmitida: (credencial: CredencialEmitida) => void;
}

export function IssueCredentialButton({
  vigentes,
  emitir,
  onEmitida,
}: IssueCredentialButtonProps): ReactNode {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);
  const aviso = useId();
  const lleno = vigentes >= MAXIMO_VIGENTES;

  const alEmitir = async (): Promise<void> => {
    if (enCurso.current || lleno) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    try {
      onEmitida(await emitir());
    } catch (causa) {
      setError(
        causa instanceof ApiError ? causa.message : interfaceCopy.issueCredentialButtonLabels.issueFailed,
      );
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <div className="gov-emitir">
      <Button
        data-testid="issue-credential-button"
        variant="primary"
        disabled={lleno || enviando}
        loading={enviando}
        loadingText={interfaceCopy.issueCredentialButtonLabels.issuingCredential}
        ariaDescribedby={lleno ? aviso : undefined}
        onClick={() => void alEmitir()}
      >
        {interfaceCopy.issueCredentialButtonLabels.issue}
      </Button>
      {lleno ? (
        <span id={aviso} className="gov-emitir__aviso" data-testid="issue-credential-limit-notice">
          {TEXTO_DOS_VIGENTES}
        </span>
      ) : null}
      {error ? (
        <span role="alert" className="gov-error" data-testid="issue-credential-error">
          {error}
        </span>
      ) : null}
    </div>
  );
}
