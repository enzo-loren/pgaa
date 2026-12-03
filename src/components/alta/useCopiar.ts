// #ai-dlc-gov
// Copiar al portapapeles con un estado que se anuncia (copiado, o el motivo si el navegador no lo permite).
import { interfaceCopy } from '../../format/interfaceCopy';
import { useCallback, useState } from 'react';

export type EstadoCopia = 'inicial' | 'copiado' | 'fallo';

export function useCopiar(): [EstadoCopia, (texto: string) => Promise<void>] {
  const [estado, setEstado] = useState<EstadoCopia>('inicial');
  const copiar = useCallback(async (texto: string) => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(texto);
      setEstado('copiado');
    } catch {
      setEstado('fallo');
    }
  }, []);
  return [estado, copiar];
}

export const TEXTO_FALLO_COPIA = interfaceCopy.clipboard.copyFailed;
