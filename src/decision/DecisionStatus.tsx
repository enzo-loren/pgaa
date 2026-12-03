// #ai-dlc-gov
// Los ocho estados de 04-ux §2 con palabra, ícono y color propios; nunca solo color (BR7.1, BR7.6). El rojo es solo
// de Denegado. Un estado desconocido se muestra como Sin evidencia, nunca como cumplido (BR7.2). Es el mismo en
// todas las vistas. La insignia PII de respuesta de U3 se agrega como señal separada (BR4.6).
import type { ReactNode } from 'react';
import type { EstadoFila, SubtipoFila } from '../api/tipos';
import { decisionStatuses, deniedReasons, providerStatuses } from '../format/english';
import { PiiBadge } from './PiiBadge';

/** Estado conocido o Sin evidencia: un valor que la consola no conoce nunca se ve como cumplido. */
export function estadoConocido(estado: string): EstadoFila {
  return Object.hasOwn(decisionStatuses, estado) ? (estado as EstadoFila) : 'sin_evidencia';
}

const TRAZO = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 } as const;

/** Un dibujo por estado, para que se distingan en escala de grises (04-ux §2). */
const DIBUJOS: Record<EstadoFila, ReactNode> = {
  // Visto en círculo
  permitido: (
    <>
      <circle cx="8" cy="8" r="7" {...TRAZO} strokeWidth={2} />
      <path d="M4.5 8.2l2.3 2.3 4.7-4.9" {...TRAZO} strokeWidth={2} />
    </>
  ),
  // Ojo
  en_sombra: (
    <>
      <path d="M1 8c1.8-3.2 4.2-4.8 7-4.8s5.2 1.6 7 4.8c-1.8 3.2-4.2 4.8-7 4.8S2.8 11.2 1 8z" {...TRAZO} />
      <circle cx="8" cy="8" r="2.2" fill="currentColor" />
    </>
  ),
  // Escudo con barra
  denegado: (
    <>
      <path d="M8 1l6 2.2v4.3c0 3.6-2.6 6.3-6 7.5-3.4-1.2-6-3.9-6-7.5V3.2z" {...TRAZO} />
      <path d="M4 12L12 4" stroke="currentColor" strokeWidth="1.8" />
    </>
  ),
  // Embudo
  filtrado: <path d="M1.5 2h13L9.5 8.2V14l-3-1.6V8.2z" {...TRAZO} strokeLinejoin="round" />,
  // Velocímetro
  limitado: (
    <>
      <path d="M2 12a6 6 0 1 1 12 0" {...TRAZO} />
      <path d="M8 12l3.2-4" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="8" cy="12" r="1.2" fill="currentColor" />
    </>
  ),
  // Reloj
  pendiente: (
    <>
      <circle cx="8" cy="8" r="7" {...TRAZO} />
      <path d="M8 4v4.3l2.8 1.8" {...TRAZO} strokeWidth={1.8} />
    </>
  ),
  // Eslabón roto
  fuera_de_la_puerta: (
    <>
      <path d="M6.5 4.5L5 3a2.8 2.8 0 0 0-4 4l1.6 1.6" {...TRAZO} />
      <path d="M9.5 11.5L11 13a2.8 2.8 0 0 0 4-4l-1.6-1.6" {...TRAZO} />
      <path d="M10 1.5v2M14.5 6h-2M6 14.5v-2M1.5 10h2" stroke="currentColor" strokeWidth="1.4" />
    </>
  ),
  // Triángulo
  sin_evidencia: (
    <>
      <path d="M8 1.5L15 14.5H1z" {...TRAZO} />
      <path d="M8 6v4M8 11.5v1.2" stroke="currentColor" strokeWidth="1.8" />
    </>
  ),
};

function Icono({ estado }: { estado: EstadoFila }): ReactNode {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      aria-hidden
      focusable={false}
      data-testid="decision-status-icon"
      data-icono={estado}
    >
      {DIBUJOS[estado]}
    </svg>
  );
}

export function DecisionStatus({
  estado,
  subtipo,
  datosPersonalesEnRespuesta = 0,
}: {
  estado: EstadoFila;
  subtipo: SubtipoFila;
  datosPersonalesEnRespuesta?: number;
}): ReactNode {
  const conocido = estadoConocido(estado);
  const detalle = conocido === 'denegado' && subtipo ? deniedReasons[subtipo] : undefined;
  const insignia = conocido === 'permitido' && subtipo ? providerStatuses[subtipo] : undefined;
  return (
    <span
      className={`gov-estado gov-estado--${conocido}`}
      data-testid="decision-status"
      data-estado={conocido}
    >
      <Icono estado={conocido} />
      <span data-testid="decision-status-word">{decisionStatuses[conocido]}</span>
      {detalle ? <span className="gov-estado__subtipo">· {detalle}</span> : null}
      {insignia ? (
        <span className="gov-insignia gov-insignia--proveedor" data-testid="provider-error-badge">
          {insignia}
        </span>
      ) : null}
      <PiiBadge cantidad={datosPersonalesEnRespuesta} />
    </span>
  );
}
