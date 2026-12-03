// #ai-dlc-gov
// El registro enmascarado en JSON, plegado al abrir el detalle y con botón de copiar (BR7.3). Si el contenido no está
// en la evidencia, una nota arriba dice su motivo (BR7.2). Se muestra como texto, nunca como HTML.
import { DecisionDisclosure } from './DecisionDisclosure';
import { interfaceCopy } from '../format/interfaceCopy';
import { decisionCopy } from '../format/english';
import { type ReactNode } from 'react';
import { evidencePreview, reasonLabel } from '../format/english';
import { NO_DISPONIBLE } from '../api/tipos';
import { TEXTO_FALLO_COPIA, useCopiar } from '../components/alta/useCopiar';

export function motivoSinContenido(registro: Record<string, unknown>): string | null {
  if (registro.contenido !== NO_DISPONIBLE) return null;
  const motivo = registro.contenido_motivo;
  return typeof motivo === 'string' && motivo
    ? reasonLabel(motivo)
    : interfaceCopy.decision.reasonUnavailable;
}

export function RecordJson({ registro }: { registro: Record<string, unknown> }): ReactNode {
  const [copia, copiar] = useCopiar();
  const texto = JSON.stringify(registro, null, 2);
  const motivo = motivoSinContenido(registro);
  return (
    <section>
      {motivo ? (
        <p className="gov-nota" data-testid="record-json-unavailable-note">
          {interfaceCopy.decision.evidenceContentUnavailable(motivo)}
        </p>
      ) : null}
      <DecisionDisclosure title={decisionCopy.evidence} toggleTestId="record-json-toggle">
        <p>{decisionCopy.evidenceHelp}</p>
        <pre className="gov-codigo" data-testid="record-json-code">
          {JSON.stringify(evidencePreview(registro), null, 2)}
        </pre>
        <button
          type="button"
          className="gov-boton"
          data-testid="record-json-copy-button"
          onClick={() => void copiar(texto)}
        >
          {decisionCopy.copy}
        </button>
        <span role="status" data-testid="record-json-copy-status">
          {copia === 'copiado' ? decisionCopy.copied : copia === 'fallo' ? TEXTO_FALLO_COPIA : ''}
        </span>
      </DecisionDisclosure>
    </section>
  );
}
