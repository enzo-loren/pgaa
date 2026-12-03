// #ai-dlc-gov
// "¿Con qué credenciales se conecta este agente?" (F2, F3, BR3.1 a BR3.4). Muestra las credenciales y, para
// operador_plataforma, emitir y revocar. Al cerrar el diálogo de revocación el foco vuelve al botón que lo abrió, o
// al de emitir si la credencial ya no tiene acción.
import { interfaceCopy } from '../../format/interfaceCopy';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Container as Container } from '../../ui/legacy-primitives';
import { Header as Header } from '../../ui/legacy-primitives';
import type { Credencial, CredencialEmitida } from '../../api/tipos';
import { CredentialsTable, vigentes } from './CredentialsTable';
import { IssueCredentialButton } from './IssueCredentialButton';
import { RevokeCredentialDialog } from './RevokeCredentialDialog';

export const TITULO_CREDENCIALES = interfaceCopy.credentialsTableLabels.title;
export const TEXTO_ROTACION = interfaceCopy.credentialsTableLabels.rotationHelp;

export interface CredentialsPanelProps {
  nombreAgente?: string;
  credenciales: Credencial[];
  puedeOperar: boolean;
  emitir: () => Promise<CredencialEmitida>;
  revocar: (credentialId: string) => Promise<void>;
  onEmitida: (credencial: CredencialEmitida) => void;
  onRevocada: (credentialId: string) => void;
}

export function CredentialsPanel(props: CredentialsPanelProps): ReactNode {
  const { nombreAgente = 'Agent', credenciales, puedeOperar, emitir, revocar, onEmitida, onRevocada } = props;
  const [revocando, setRevocando] = useState<Credencial | null>(null);
  /** Adónde va el foco al cerrar el diálogo: el botón de la credencial (cancelar) o el panel (revocada). */
  const focoPendiente = useRef<{ credentialId: string } | 'panel' | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const cantidadVigentes = vigentes(credenciales);

  // Se hace después de que el diálogo se cerró, para que el foco no vuelva a quedar atrapado en él.
  useEffect(() => {
    const objetivo = focoPendiente.current;
    const raiz = panel.current;
    if (!objetivo || revocando || !raiz) return;
    focoPendiente.current = null;
    const fila =
      objetivo === 'panel'
        ? undefined
        : [...raiz.querySelectorAll<HTMLElement>('[data-testid="credentials-table-row"]')].find(
            (f) => f.dataset.credentialId === objetivo.credentialId,
          );
    const boton = fila?.querySelector<HTMLElement>('[data-testid="credentials-table-revoke-button"]');
    (boton ?? raiz).focus();
  }, [revocando]);

  return (
    <div ref={panel} tabIndex={-1} className="gov-credenciales" data-testid="credentials-panel">
      <Container
        header={
          <Header
            variant="h3"
            description={TEXTO_ROTACION}
            actions={
              puedeOperar ? (
                <IssueCredentialButton vigentes={cantidadVigentes} emitir={emitir} onEmitida={onEmitida} />
              ) : undefined
            }
          >
            {TITULO_CREDENCIALES}
          </Header>
        }
      >
        <CredentialsTable credenciales={credenciales} puedeRevocar={puedeOperar} onRevocar={setRevocando} />
      </Container>
      {revocando ? (
        <RevokeCredentialDialog
          nombreAgente={nombreAgente}
          credencial={revocando}
          unicaVigente={cantidadVigentes === 1}
          revocar={() => revocar(revocando.credential_id)}
          onRevocada={() => {
            focoPendiente.current = 'panel';
            setRevocando(null);
            onRevocada(revocando.credential_id);
          }}
          onCancelar={() => {
            focoPendiente.current = { credentialId: revocando.credential_id };
            setRevocando(null);
          }}
        />
      ) : null}
    </div>
  );
}
