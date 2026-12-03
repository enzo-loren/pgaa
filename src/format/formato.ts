// #ai-dlc-gov
// Formatos de lo que la consola muestra: horas con la etiqueta UTC (BR6.6), costo (BR7.5) y modo del agente.
import type { CostoFila } from '../api/tipos';
import { agentModeLabel } from './english';
import { interfaceCopy } from './interfaceCopy';
import { NO_DISPONIBLE } from '../api/tipos';

export type TimeZoneMode = 'utc' | 'local';

const TIMEZONE_STORAGE_KEY = 'gov-console-timezone';
export const TIMEZONE_CHANGED_EVENT = 'gov:timezone-changed';

export function readTimeZoneMode(): TimeZoneMode {
  try {
    return localStorage.getItem(TIMEZONE_STORAGE_KEY) === 'local' ? 'local' : 'utc';
  } catch {
    return 'utc';
  }
}

export function writeTimeZoneMode(mode: TimeZoneMode): void {
  try {
    localStorage.setItem(TIMEZONE_STORAGE_KEY, mode);
  } catch {
    // Session can still reflect the toggle if storage is blocked.
  }
  window.dispatchEvent(new CustomEvent<TimeZoneMode>(TIMEZONE_CHANGED_EVENT, { detail: mode }));
}

/** "2026-10-29 14:03:07 UTC" desde una hora ISO-8601 con Z. Una hora ilegible se muestra como "hora no disponible". */
export function formatUtc(iso: string | null | undefined): string {
  if (!iso) return interfaceCopy.formats.timeUnavailable;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return interfaceCopy.formats.timeUnavailable;
  return `${fecha.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}

/** Local browser timestamp with short timezone label. */
export function formatLocal(iso: string | null | undefined): string {
  if (!iso) return interfaceCopy.formats.timeUnavailable;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return interfaceCopy.formats.timeUnavailable;
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = fecha.getFullYear();
  const m = pad(fecha.getMonth() + 1);
  const d = pad(fecha.getDate());
  const hh = pad(fecha.getHours());
  const mm = pad(fecha.getMinutes());
  const ss = pad(fecha.getSeconds());
  const offsetMin = -fecha.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMin);
  const offH = pad(Math.floor(absMin / 60));
  const offM = pad(absMin % 60);
  const tz =
    offsetMin === 0 ? 'UTC' : offM === '00' ? `UTC${sign}${Number(offH)}` : `UTC${sign}${offH}:${offM}`;
  return `${y}-${m}-${d} ${hh}:${mm}:${ss} ${tz}`;
}

/** Local browser timestamp for tooltips alongside UTC displays. */
export function formatLocalTooltip(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return undefined;
  return `Local: ${fecha.toLocaleString()}`;
}

/** Formats an ISO timestamp in the requested mode and provides the opposite timezone as tooltip. */
export function formatTimestamp(
  iso: string | null | undefined,
  mode: TimeZoneMode = readTimeZoneMode(),
): { text: string; title?: string } {
  if (!iso) return { text: interfaceCopy.formats.timeUnavailable };
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return { text: interfaceCopy.formats.timeUnavailable };
  if (mode === 'local') {
    return {
      text: formatLocal(iso),
      title: `UTC: ${formatUtc(iso)}`,
    };
  }
  return {
    text: formatUtc(iso),
    title: formatLocalTooltip(iso),
  };
}

/** Solo la fecha con la etiqueta UTC: "2026-10-30 UTC". */
export function formatFechaUtc(iso: string | null | undefined): string {
  if (!iso) return interfaceCopy.formats.dateUnavailable;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return interfaceCopy.formats.dateUnavailable;
  return `${fecha.toISOString().slice(0, 10)} UTC`;
}

/** Costo en dólares con la palabra "estimado", o "no disponible". Nunca 0 por falta de dato (BR7.5). */
export function formatCosto(costo: CostoFila | null | undefined): string {
  if (!costo || costo.valor === NO_DISPONIBLE || !costo.es_estimado) return interfaceCopy.formats.unavailable;
  const valor = Number(costo.valor);
  if (!Number.isFinite(valor)) return interfaceCopy.formats.unavailable;
  return interfaceCopy.formats.estimatedCost(costo.valor);
}

export function formatModo(modo: string): string {
  return agentModeLabel(modo);
}

/** Formatea montos USD evitando ocultar micro-costos positivos como "$0.00". */
export function formatUsd(valor: number): { text: string; title?: string } {
  if (valor > 0 && valor < 0.01) {
    return { text: '< $0.01', title: `$${valor.toFixed(6)} USD` };
  }
  return {
    text: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(valor),
  };
}
