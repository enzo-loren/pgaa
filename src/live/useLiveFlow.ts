// #ai-dlc-gov
// Consulta del flujo en vivo (F9, BR7.1, BR7.6, BR8.1, BR8.2, decisión 4 del plan de U1):
// - cada segundo pide lo posterior al cursor; la primera carga trae los 50 más recientes;
// - cada 10 s relee las filas abiertas que hay en pantalla;
// - con la pestaña oculta no consulta, y al volver consulta de inmediato;
// - si una consulta falla conserva las filas, marca el error y sigue intentando cada segundo;
// - los filtros van en cada consulta; quien los cambia monta la vista de nuevo para reiniciar la lista;
// - en pausa sigue consultando, guarda lo que llega sin mostrarlo y lo agrega al reanudar.
// Las consultas no se solapan: la siguiente se programa cuando termina la anterior.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiClient } from '../api/client';
import type { FiltrosFlujo, LiveFlowEvent } from '../api/tipos';
import { abiertas, fusionar } from './fusion';
import { liberar, retener, sinRetenidos } from './pausa';

export interface EstadoFlujo {
  filas: LiveFlowEvent[];
  cargando: boolean;
  fallo: boolean;
  ultimaActualizacion: string | null;
  salto: boolean;
  /** Filas nuevas de la última consulta, para el aviso discreto a lectores de pantalla. */
  nuevas: number;
  pausado: boolean;
  /** Eventos nuevos guardados durante la pausa. */
  enPausa: number;
  /** Durante la pausa llegaron más eventos de los que caben (BR8.2). */
  desbordado: boolean;
}

export interface FlujoEnVivo extends EstadoFlujo {
  pausar: () => void;
  reanudar: () => void;
}

export interface OpcionesFlujo {
  intervaloMs?: number;
  relecturaMs?: number;
  limite?: number;
}

type Lector = Pick<ApiClient, 'leerFlujoEnVivo'>;

const INICIAL: EstadoFlujo = {
  filas: [],
  cargando: true,
  fallo: false,
  ultimaActualizacion: null,
  salto: false,
  nuevas: 0,
  pausado: false,
  enPausa: 0,
  desbordado: false,
};

/**
 * Los filtros no cambian durante la vida de la vista: quien los cambia la monta de nuevo, y así la lista, el
 * cursor y la pausa empiezan otra vez (BR8.1).
 */
export function useLiveFlow(
  api: Lector,
  opciones: OpcionesFlujo = {},
  filtrosIniciales?: FiltrosFlujo,
): FlujoEnVivo {
  const { intervaloMs = 1000, relecturaMs = 10_000, limite = 50 } = opciones;
  const [estado, setEstado] = useState<EstadoFlujo>(INICIAL);
  const cursor = useRef<string | null>(null);
  const filas = useRef<LiveFlowEvent[]>([]);
  const primera = useRef(true);
  const filtros = useRef(filtrosIniciales);
  const enPausa = useRef(false);
  const retenidos = useRef(sinRetenidos());

  const aplicar = useCallback((llegadas: LiveFlowEvent[], salto: boolean | null) => {
    const ahora = new Date().toISOString();
    if (enPausa.current && !primera.current) {
      retener(retenidos.current, new Set(filas.current.map((f) => f.registro_id)), llegadas);
      const { nuevos, desbordado } = retenidos.current;
      setEstado((previo) => ({
        ...previo,
        cargando: false,
        fallo: false,
        ultimaActualizacion: ahora,
        salto: salto ?? previo.salto,
        nuevas: 0,
        enPausa: nuevos.size,
        desbordado,
      }));
      return;
    }
    const { filas: unidas, nuevas } = fusionar(filas.current, llegadas);
    filas.current = unidas;
    const esPrimera = primera.current;
    primera.current = false;
    setEstado((previo) => ({
      ...previo,
      filas: unidas,
      cargando: false,
      fallo: false,
      ultimaActualizacion: ahora,
      salto: salto ?? previo.salto,
      nuevas: esPrimera ? 0 : nuevas,
    }));
  }, []);

  const fallar = useCallback(() => {
    setEstado((previo) => ({ ...previo, cargando: false, fallo: true, nuevas: 0 }));
  }, []);

  const pausar = useCallback(() => {
    enPausa.current = true;
    setEstado((previo) => ({ ...previo, pausado: true, nuevas: 0 }));
  }, []);

  // Al reanudar, lo guardado entra arriba en su orden.
  const reanudar = useCallback(() => {
    enPausa.current = false;
    const { llegadas, nuevas } = liberar(retenidos.current);
    const { filas: unidas } = fusionar(filas.current, llegadas);
    filas.current = unidas;
    setEstado((previo) => ({
      ...previo,
      filas: unidas,
      nuevas,
      pausado: false,
      enPausa: 0,
      desbordado: false,
    }));
  }, []);

  useEffect(() => {
    let activo = true;
    let consulta: ReturnType<typeof setTimeout> | undefined;
    let relectura: ReturnType<typeof setTimeout> | undefined;
    let enCurso = false;

    const oculta = (): boolean => document.visibilityState === 'hidden';

    const consultar = async (): Promise<void> => {
      if (!activo || enCurso || oculta()) return;
      enCurso = true;
      try {
        const pagina = await api.leerFlujoEnVivo({
          despues: cursor.current,
          limite,
          ...(filtros.current ? { filtros: filtros.current } : {}),
        });
        if (!activo) return;
        cursor.current = pagina.next_cursor ?? cursor.current;
        aplicar(pagina.items, pagina.salto);
      } catch {
        if (activo) fallar();
      } finally {
        enCurso = false;
        if (activo && !oculta()) consulta = setTimeout(() => void consultar(), intervaloMs);
      }
    };

    const releer = async (): Promise<void> => {
      if (!activo) return;
      const ids = abiertas(filas.current);
      if (ids.length > 0 && !oculta()) {
        try {
          const pagina = await api.leerFlujoEnVivo({ registros: ids, limite: ids.length });
          if (activo) aplicar(pagina.items, null);
        } catch {
          if (activo) fallar();
        }
      }
      if (activo) relectura = setTimeout(() => void releer(), relecturaMs);
    };

    const alCambiarVisibilidad = (): void => {
      if (oculta()) {
        clearTimeout(consulta);
      } else {
        clearTimeout(consulta);
        void consultar();
      }
    };

    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    void consultar();
    relectura = setTimeout(() => void releer(), relecturaMs);
    return () => {
      activo = false;
      clearTimeout(consulta);
      clearTimeout(relectura);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [api, intervaloMs, relecturaMs, limite, aplicar, fallar]);

  return { ...estado, pausar, reanudar };
}
