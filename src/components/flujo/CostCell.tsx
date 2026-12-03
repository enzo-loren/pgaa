// #ai-dlc-gov
// Costo de una fila: monto en dólares con la palabra "estimado", o "no disponible". Nunca 0 por falta de dato (BR7.5).
import type { ReactNode } from 'react';
import type { CostoFila } from '../../api/tipos';
import { formatCosto } from '../../format/formato';

export function CostCell({
  costo,
  tarifa,
  compact = false,
}: {
  costo: CostoFila | null | undefined;
  tarifa?: string | null;
  compact?: boolean;
}): ReactNode {
  const texto = formatCosto(costo);
  const visible =
    compact && texto !== 'Unavailable' ? texto.replace('US$ ', '$').replace(' estimated', ' est.') : texto;
  return (
    <span
      data-testid="cost-cell"
      aria-label={compact ? texto : undefined}
      title={tarifa ? `Rate: ${tarifa}` : undefined}
    >
      {visible}
    </span>
  );
}
