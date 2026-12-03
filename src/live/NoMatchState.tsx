// #ai-dlc-gov
// Vista sin resultados con filtros (BR8.1): distinta del flujo vacío de U1 y con la salida a la vista.
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Box as Box } from '../ui/legacy-primitives';
import { Button as Button } from '../ui/legacy-primitives';

export const TEXTO_SIN_COINCIDENCIAS = interfaceCopy.activityTable.noEventsMatchFilters;

export function NoMatchState({ onQuitarFiltros }: { onQuitarFiltros: () => void }): ReactNode {
  return (
    <Box textAlign="center" padding="l" data-testid="live-flow-no-match">
      <p>{TEXTO_SIN_COINCIDENCIAS}</p>
      <Button type="button" data-testid="live-flow-no-match-clear-button" onClick={onQuitarFiltros}>
        {interfaceCopy.activityTable.clearFilters}
      </Button>
    </Box>
  );
}
