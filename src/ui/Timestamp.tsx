// #ai-dlc-gov
import { type ReactNode, useEffect, useState } from 'react';
import {
  formatTimestamp,
  readTimeZoneMode,
  TIMEZONE_CHANGED_EVENT,
  type TimeZoneMode,
} from '../format/formato';

export function useTimeZoneMode(): TimeZoneMode {
  const [mode, setMode] = useState<TimeZoneMode>(() => readTimeZoneMode());

  useEffect(() => {
    const sync = (): void => setMode(readTimeZoneMode());
    window.addEventListener(TIMEZONE_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(TIMEZONE_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return mode;
}

export function Timestamp({
  iso,
  fallback = '—',
  compact = false,
  className,
}: {
  iso: string | null | undefined;
  fallback?: string;
  compact?: boolean;
  className?: string;
}): ReactNode {
  const mode = useTimeZoneMode();
  if (!iso) return <span className={className}>{fallback}</span>;
  const { text, title } = formatTimestamp(iso, mode);
  const label = compact ? text.replace(/^\d{4}-\d{2}-\d{2} (\d{2}:\d{2}):\d{2} /, '$1 ') : text;
  return (
    <time dateTime={iso} title={compact && title ? `${text} · ${title}` : title} className={className}>
      {label}
    </time>
  );
}
