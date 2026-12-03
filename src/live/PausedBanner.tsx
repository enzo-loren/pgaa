// #ai-dlc-gov
// Aviso de la pausa (BR8.2): "En pausa · N eventos nuevos" y, con más de 2000, que los demás siguen en la evidencia.
// Los eventos no se anuncian uno por uno: la región en vivo repite el contador cada 10 s como máximo.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { interfaceCopy } from '../format/interfaceCopy';
import { MAXIMO_PAUSA } from './pausa';

export const INTERVALO_ANUNCIO_MS = 10_000;

export const TEXTO_DESBORDE = interfaceCopy.activity.pauseOverflow;

export function textoPausa(cantidad: number): string {
  return interfaceCopy.activity.pausedEventCount(cantidad);
}

/** Devuelve el texto a anunciar, cambiando a lo más una vez por intervalo y siempre con el último valor. */
export function useAnuncioEspaciado(texto: string, intervaloMs: number = INTERVALO_ANUNCIO_MS): string {
  const [anunciado, setAnunciado] = useState(texto);
  const ultimo = useRef(0);
  useEffect(() => {
    if (texto === anunciado) return undefined;
    const espera = Math.max(0, ultimo.current + intervaloMs - Date.now());
    const temporizador = setTimeout(() => {
      ultimo.current = Date.now();
      setAnunciado(texto);
    }, espera);
    return () => clearTimeout(temporizador);
  }, [texto, anunciado, intervaloMs]);
  return anunciado;
}

export function PausedBanner({ cantidad, desbordado }: { cantidad: number; desbordado: boolean }): ReactNode {
  const texto = textoPausa(Math.min(cantidad, MAXIMO_PAUSA));
  const anuncio = useAnuncioEspaciado(texto);
  return (
    <div className="gov-aviso-pausa" data-testid="paused-banner">
      <span className="gov-aviso-pausa__titulo">{texto}</span>
      {desbordado ? <p data-testid="paused-banner-overflow">{TEXTO_DESBORDE}</p> : null}
      <span className="gov-solo-lectores" aria-live="polite" data-testid="paused-banner-announcer">
        {anuncio}
      </span>
    </div>
  );
}
