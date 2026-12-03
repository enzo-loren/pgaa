// #ai-dlc-gov
import type { ReactNode } from 'react';
import type { EstadoFila } from '../api/tipos';
import { decisionStatuses } from '../format/english';
import { estadoConocido } from './DecisionStatus';
import { PiiBadge } from './PiiBadge';

export const DECISION_STATUS_TOKEN: Record<EstadoFila, string> = {
  permitido: 'allowed',
  en_sombra: 'would_block',
  denegado: 'blocked',
  filtrado: 'filtered',
  limitado: 'limited',
  pendiente: 'pending',
  fuera_de_la_puerta: 'outside',
  sin_evidencia: 'missing',
};

const ICONOS_ESTADO: Record<EstadoFila, ReactNode> = {
  permitido: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16 9" />
    </>
  ),
  en_sombra: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  denegado: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.5 18.5 18.5 5.5" />
    </>
  ),
  filtrado: <path d="M4 4h16l-6.5 8v7l-3 2v-9L4 4Z" />,
  limitado: (
    <>
      <path d="M4 17a9 9 0 1 1 16 0" />
      <path d="m12 16 4-7" />
      <circle cx="12" cy="17" r="1" />
    </>
  ),
  pendiente: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  fuera_de_la_puerta: <path d="m3 3 18 18M10 7l2-2 7 7-2 2M5 11l7 7-2 2" />,
  sin_evidencia: (
    <>
      <path d="M10.4 3.8a1.8 1.8 0 0 1 3.2 0l8 14.6a1.8 1.8 0 0 1-1.6 2.6H4a1.8 1.8 0 0 1-1.6-2.6Z" />
      <path d="M12 9v5m0 3h.01" />
    </>
  ),
};

export function DecisionStatusIcon({ estado, size = 14 }: { estado: EstadoFila; size?: number }): ReactNode {
  return (
    <svg
      className="icon"
      data-testid="decision-status-icon"
      data-icono={estado}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONOS_ESTADO[estado]}
    </svg>
  );
}

export interface DecisionPillProps {
  estado: EstadoFila | string;
  piiCount?: number;
  href?: string;
}

export function DecisionPill({ estado, piiCount = 0, href }: DecisionPillProps): ReactNode {
  const conocido = estadoConocido(estado);
  const status = DECISION_STATUS_TOKEN[conocido];
  const content = (
    <>
      <DecisionStatusIcon estado={conocido} size={14} />
      <span data-testid="decision-status-word">{decisionStatuses[conocido]}</span>
      <PiiBadge cantidad={piiCount} />
    </>
  );

  if (href) {
    return (
      <a
        className="pill decision-pill"
        href={href}
        data-testid="decision-status"
        data-estado={conocido}
        data-status={status}
      >
        {content}
      </a>
    );
  }

  return (
    <span
      className="pill decision-pill"
      data-testid="decision-status"
      data-estado={conocido}
      data-status={status}
    >
      {content}
    </span>
  );
}
