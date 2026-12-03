// #ai-dlc-gov
// Credenciales de un agente: prefijo, estado con palabra, emitida en y revocada en (UTC) y la acción de revocar
// para operador_plataforma. Vigentes primero, después por emitida en descendente. Nunca muestra un token (BR3.6).
import { interfaceCopy } from '../../format/interfaceCopy';
import type { ReactNode } from 'react';
import type { Credencial } from '../../api/tipos';
import { Timestamp } from '../../ui';

const copy = interfaceCopy.credentialsTableLabels;

export function ordenarCredenciales(credenciales: Credencial[]): Credencial[] {
  return [...credenciales].sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === 'vigente' ? -1 : 1;
    if (a.emitida_en === b.emitida_en) return 0;
    return a.emitida_en < b.emitida_en ? 1 : -1;
  });
}

export function vigentes(credenciales: Credencial[]): number {
  return credenciales.filter((c) => c.estado === 'vigente').length;
}

export interface CredentialsTableProps {
  credenciales: Credencial[];
  puedeRevocar: boolean;
  onRevocar: (credencial: Credencial) => void;
}

export function CredentialsTable({
  credenciales,
  puedeRevocar,
  onRevocar,
}: CredentialsTableProps): ReactNode {
  if (credenciales.length === 0) {
    return (
      <p className="small muted" data-testid="credentials-table-empty">
        {interfaceCopy.credentialsTableLabels.empty}
      </p>
    );
  }
  const ordered = ordenarCredenciales(credenciales);
  return (
    <>
      <div className="table-scroll gov-tabla-scroll tool-desktop">
        <table className="table gov-tabla" data-testid="credentials-table">
          <caption className="gov-solo-lectores">
            {interfaceCopy.credentialsTableLabels.agentCredentialsActiveCredentialsFirst}
          </caption>
          <thead>
            <tr>
              <th scope="col">{interfaceCopy.credentialsTableLabels.prefix}</th>
              <th scope="col">{interfaceCopy.credentialsTableLabels.status}</th>
              <th scope="col">{interfaceCopy.credentialsTableLabels.issuedUtc}</th>
              <th scope="col">{interfaceCopy.credentialsTableLabels.revokedUtc}</th>
              {puedeRevocar ? <th scope="col">{interfaceCopy.credentialsTableLabels.action}</th> : null}
            </tr>
          </thead>
          <tbody>
            {ordered.map((credencial) => (
              <tr
                key={credencial.credential_id}
                data-testid="credentials-table-row"
                data-credential-id={credencial.credential_id}
                data-estado={credencial.estado}
                data-prefijo={credencial.prefijo}
              >
                <td>
                  <code className="mono">{credencial.prefijo}</code>
                </td>
                <td>
                  <span
                    className={`pill mini gov-credencial gov-credencial--${credencial.estado}`}
                    data-status={credencial.estado === 'vigente' ? 'allowed' : 'outside'}
                    data-testid="credentials-table-row-status"
                  >
                    {copy.states[credencial.estado] ?? copy.unknownState}
                  </span>
                </td>
                <td className="nowrap">
                  <Timestamp iso={credencial.emitida_en} />
                </td>
                <td className="nowrap">
                  {credencial.revocada_en ? (
                    <Timestamp iso={credencial.revocada_en} />
                  ) : (
                    interfaceCopy.credentialsTableLabels.notRevoked
                  )}
                </td>
                {puedeRevocar ? (
                  <td>
                    {credencial.estado === 'vigente' ? (
                      <button
                        type="button"
                        className="btn tiny danger gov-boton"
                        data-testid="credentials-table-revoke-button"
                        aria-label={copy.revokeCredential(credencial.prefijo)}
                        aria-haspopup="dialog"
                        onClick={() => onRevocar(credencial)}
                      >
                        {interfaceCopy.revokeCredentialDialogLabels.revoke}
                      </button>
                    ) : (
                      <span className="gov-solo-lectores">
                        {interfaceCopy.credentialsTableLabels.noAction}
                      </span>
                    )}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tool-mobile-list" aria-hidden="true">
        {ordered.map((credencial) => (
          <article className="card tool-mobile-card" key={`${credencial.credential_id}-mobile`}>
            <div className="space-between">
              <code className="mono">{credencial.prefijo}</code>
              <span
                className={`pill mini gov-credencial gov-credencial--${credencial.estado}`}
                data-status={credencial.estado === 'vigente' ? 'allowed' : 'outside'}
              >
                {copy.states[credencial.estado] ?? copy.unknownState}
              </span>
            </div>
            <p className="small muted">
              Issued: <Timestamp iso={credencial.emitida_en} />
            </p>
            {puedeRevocar && credencial.estado === 'vigente' ? (
              <div>
                <button type="button" className="btn tiny danger" onClick={() => onRevocar(credencial)}>
                  {interfaceCopy.revokeCredentialDialogLabels.revoke}
                </button>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </>
  );
}
