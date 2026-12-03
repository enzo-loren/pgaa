// #ai-dlc-gov
// Unión de las filas del flujo en vivo. La API relee los 5 s anteriores al cursor, así que llegan filas repetidas:
// se quedan por `registro_id` y gana la de `version` mayor (performance-design.md). Orden de LiveFlowEvent:
// hora descendente y desempate por registro_id descendente.
import type { LiveFlowEvent } from '../api/tipos';

/** Tope de filas en pantalla para que una pestaña abierta mucho tiempo no crezca sin fin. */
export const MAXIMO_FILAS = 500;
/** La API acepta hasta 50 ids en la relectura. */
export const MAXIMO_RELECTURA = 50;

export function ordenar(filas: LiveFlowEvent[]): LiveFlowEvent[] {
  return [...filas].sort((a, b) => {
    if (a.hora !== b.hora) return a.hora < b.hora ? 1 : -1;
    if (a.registro_id === b.registro_id) return 0;
    return a.registro_id < b.registro_id ? 1 : -1;
  });
}

export interface ResultadoFusion {
  filas: LiveFlowEvent[];
  nuevas: number;
}

export function fusionar(actuales: LiveFlowEvent[], llegadas: LiveFlowEvent[]): ResultadoFusion {
  const porId = new Map(actuales.map((fila) => [fila.registro_id, fila]));
  let nuevas = 0;
  for (const fila of llegadas) {
    const previa = porId.get(fila.registro_id);
    if (!previa) {
      nuevas += 1;
      porId.set(fila.registro_id, fila);
    } else if ((fila.version ?? '') >= (previa.version ?? '')) {
      porId.set(fila.registro_id, fila);
    }
  }
  return { filas: ordenar([...porId.values()]).slice(0, MAXIMO_FILAS), nuevas };
}

/** Filas cuyo registro sigue abierto: se releen cada 10 s para ver su paso a Sin evidencia o a cerrado. */
export function abiertas(filas: LiveFlowEvent[]): string[] {
  return filas
    .filter((fila) => fila.estado_registro === 'abierto')
    .map((fila) => fila.registro_id)
    .slice(0, MAXIMO_RELECTURA);
}
