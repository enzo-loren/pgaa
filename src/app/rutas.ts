// #ai-dlc-gov
// Rutas de la consola por el fragmento de la URL (#/agentes, #/flujo). Sin dependencias de un enrutador.
import { useCallback, useEffect, useState } from 'react';

export type Ruta = 'agentes' | 'flujo' | 'spending';

export const RUTAS: Record<Ruta, string> = { agentes: '#/agentes', flujo: '#/flujo', spending: '#/spending' };

export function rutaDesdeHash(hash: string): Ruta {
  if (hash.startsWith('#/flujo')) return 'flujo';
  if (hash.startsWith('#/spending') || hash.startsWith('#/control')) return 'spending';
  return 'agentes';
}

export function agenteTarjetaDesdeHash(hash: string): string | null {
  const coincidencia = /^#\/agentes\/([^/]+)\/tarjeta\/?$/.exec(hash);
  if (!coincidencia) return null;
  try {
    return decodeURIComponent(coincidencia[1]);
  } catch {
    return null;
  }
}

export function useRuta(): [Ruta, (ruta: Ruta) => void] {
  const [ruta, setRuta] = useState<Ruta>(() => rutaDesdeHash(window.location.hash));

  useEffect(() => {
    const alCambiar = (): void => setRuta(rutaDesdeHash(window.location.hash));
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const ir = useCallback((destino: Ruta) => {
    if (window.location.hash !== RUTAS[destino]) window.location.hash = RUTAS[destino];
    setRuta(destino);
  }, []);

  return [ruta, ir];
}
