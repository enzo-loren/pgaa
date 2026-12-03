// #ai-dlc-gov
// Fichas de las conexiones A, B y C. Una conexión ausente se ve como ausente, con texto; nunca se oculta (BR7.2).
import { interfaceCopy } from '../../format/interfaceCopy';
import type { ReactNode } from 'react';

const CONEXIONES = [
  { letra: 'A', nombre: interfaceCopy.connectionChipsLabels.inference },
  { letra: 'B', nombre: interfaceCopy.connectionChipsLabels.toolsViaMcp },
  { letra: 'C', nombre: interfaceCopy.connectionChipsLabels.userIdentity },
] as const;

export function ConnectionChips({
  conexiones,
}: {
  conexiones: Partial<Record<'A' | 'B' | 'C', boolean>> | null | undefined;
}): ReactNode {
  return (
    <ul
      className="gov-fichas"
      aria-label={interfaceCopy.connectionChipsLabels.connections}
      data-testid="connection-chips"
    >
      {CONEXIONES.map(({ letra, nombre }) => {
        const presente = conexiones?.[letra] === true;
        const status = interfaceCopy.connectionChipsLabels.status(nombre, presente);
        return (
          <li
            key={letra}
            className={`gov-ficha gov-ficha--${presente ? 'presente' : 'ausente'}`}
            data-testid={`connection-chip-${letra.toLowerCase()}`}
            data-presente={presente}
            aria-label={`${letra} · ${status}`}
          >
            {letra} · {status}
          </li>
        );
      })}
    </ul>
  );
}
