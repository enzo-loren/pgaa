// #ai-dlc-gov
// Eventos guardados durante la pausa del flujo en vivo (BR8.2): las filas en pantalla quedan quietas y lo que llega
// se guarda sin mostrarse. Los eventos nuevos se cuentan; los cambios de filas que ya están en pantalla (el cierre,
// la copia) se aplican al reanudar. Con más de MAXIMO_PAUSA nuevos se conservan los más recientes y se avisa.
import type { LiveFlowEvent } from '../api/tipos';
import { ordenar } from './fusion';

export const MAXIMO_PAUSA = 2000;

export interface Retenidos {
  nuevos: Map<string, LiveFlowEvent>;
  cambios: Map<string, LiveFlowEvent>;
  desbordado: boolean;
}

export function sinRetenidos(): Retenidos {
  return { nuevos: new Map(), cambios: new Map(), desbordado: false };
}

function guardar(destino: Map<string, LiveFlowEvent>, fila: LiveFlowEvent): void {
  const previa = destino.get(fila.registro_id);
  if (!previa || (fila.version ?? '') >= (previa.version ?? '')) destino.set(fila.registro_id, fila);
}

/** Guarda lo que llegó durante la pausa. `enPantalla` son los registro_id que la vista muestra. */
export function retener(
  retenidos: Retenidos,
  enPantalla: ReadonlySet<string>,
  llegadas: LiveFlowEvent[],
): void {
  for (const fila of llegadas) {
    guardar(enPantalla.has(fila.registro_id) ? retenidos.cambios : retenidos.nuevos, fila);
  }
  if (retenidos.nuevos.size > MAXIMO_PAUSA) {
    const recientes = ordenar([...retenidos.nuevos.values()]).slice(0, MAXIMO_PAUSA);
    retenidos.nuevos = new Map(recientes.map((fila) => [fila.registro_id, fila]));
    retenidos.desbordado = true;
  }
}

/** Lo guardado, para agregarlo al reanudar; deja los retenidos vacíos. */
export function liberar(retenidos: Retenidos): { llegadas: LiveFlowEvent[]; nuevas: number } {
  const llegadas = [...retenidos.cambios.values(), ...retenidos.nuevos.values()];
  const nuevas = retenidos.nuevos.size;
  retenidos.nuevos = new Map();
  retenidos.cambios = new Map();
  retenidos.desbordado = false;
  return { llegadas, nuevas };
}
