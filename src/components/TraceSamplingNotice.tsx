// #ai-dlc-gov
// Aviso de la tasa de muestreo de trazas (BR9.1, NFR10.43): se ve en todas las vistas mientras la tasa sea menor
// que 100 %. Lo lee de config.json; no llama a la API y no se puede cerrar.
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Alert as Alert } from '../ui/legacy-primitives';

export interface TraceSamplingNoticeProps {
  /** telemetria.tasa_muestreo_trazas de config.json. Si falta, no es un número o es 1, no se muestra nada. */
  tasa: number | undefined;
}

/**
 * La tasa en porcentaje con una cifra decimal y coma, sin decimal cuando es entera ("50", "33,3"). Una tasa menor
 * que 1 nunca se muestra como 100: 0,9999 queda en 99,9.
 */
export function porcentajeDeTasa(tasa: number): string {
  const decimas = Math.min(Math.round(tasa * 1000), 999);
  return (decimas / 10).toString();
}

export function TraceSamplingNotice({ tasa }: TraceSamplingNoticeProps): ReactNode {
  if (tasa === undefined || !(tasa >= 0 && tasa < 1)) return null;
  return (
    <div role="status" data-testid="trace-sampling-notice" className="gov-aviso-muestreo">
      <Alert type="warning" header={interfaceCopy.traceSamplingNoticeLabels.traceSampling} announce={false}>
        {interfaceCopy.traceSamplingNoticeLabels.warning(porcentajeDeTasa(tasa))}
      </Alert>
    </div>
  );
}
