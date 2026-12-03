import { historyCopy } from '../format/english';
import { useEffect, useState, type FormEvent } from 'react';
import type { LiveFlowEvent, PaginaFlujo } from '../api/tipos';
import { useConsola } from '../app/contexto';
import { LiveFlowTable } from '../components/flujo/LiveFlowTable';
import { FilterDisclosure, TableSkeleton } from '../ui';
import { hayFiltros } from './filtros';
import { LiveFlowFilters, type LiveFlowFiltersProps } from './LiveFlowFilters';

interface Request {
  from: string;
  to: string;
  before?: string;
}

function recentRange(hours: number): Request {
  const now = Date.now();
  return {
    from: new Date(now - hours * 3600_000).toISOString(),
    to: new Date(now).toISOString(),
  };
}

export function ActivityHistory({
  filtros,
  onCambiar,
  cargarAgentes,
  onOpen,
}: Pick<LiveFlowFiltersProps, 'filtros' | 'onCambiar' | 'cargarAgentes'> & {
  onOpen: (row: LiveFlowEvent) => void;
}) {
  const { api } = useConsola();
  const [request, setRequest] = useState<Request>(() => recentRange(1));
  const [result, setResult] = useState<{
    request: Request;
    filtros: typeof filtros;
    page?: PaginaFlujo;
  } | null>(null);
  const [error, setError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [fromValue, setFromValue] = useState(() => request.from.slice(0, 16));
  const [toValue, setToValue] = useState(() => request.to.slice(0, 16));
  const current = result?.request === request && result.filtros === filtros ? result : null;

  const applyPresetRange = (hours: number) => {
    const range = recentRange(hours);
    setFromValue(range.from.slice(0, 16));
    setToValue(range.to.slice(0, 16));
    setError('');
    setRequest(range);
  };

  useEffect(() => {
    let active = true;
    api
      .leerFlujoEnVivo({ history: request, filtros })
      .then((page) => {
        if (active) setResult({ request, filtros, page });
      })
      .catch(() => {
        if (active) setResult({ request, filtros });
      });
    return () => {
      active = false;
    };
  }, [api, filtros, request]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from = new Date(`${form.get('from')}Z`);
    const to = new Date(`${form.get('to')}Z`);
    if (
      !Number.isFinite(from.getTime()) ||
      !Number.isFinite(to.getTime()) ||
      from >= to ||
      to.getTime() > Date.now()
    ) {
      setError(historyCopy.invalidRange);
      return;
    }
    setError('');
    setRequest({ from: from.toISOString(), to: to.toISOString() });
  };

  return (
    <div className="gov-activity-history">
      <FilterDisclosure
        open={filtersOpen}
        onToggle={() => setFiltersOpen((open) => !open)}
        active={hayFiltros(filtros)}
        toolbar={
          <span className="micro muted">
            {request.from.slice(0, 16).replace('T', ' ')} – {request.to.slice(0, 16).replace('T', ' ')} UTC
          </span>
        }
      >
        <LiveFlowFilters
          filtros={filtros}
          cargarAgentes={cargarAgentes}
          onCambiar={(next) => {
            onCambiar(next);
            if (request.before) setRequest({ from: request.from, to: request.to });
          }}
          avanzadosAbiertos={advanced}
          alternarAvanzados={() => setAdvanced((open) => !open)}
        />
        <p>{historyCopy.instructions}</p>
        <div className="catalog-filters" role="group" aria-label="Quick UTC ranges">
          <button
            type="button"
            className="filter-chip"
            data-testid="history-preset-1h"
            onClick={() => applyPresetRange(1)}
          >
            Last hour
          </button>
          <button
            type="button"
            className="filter-chip"
            data-testid="history-preset-24h"
            onClick={() => applyPresetRange(24)}
          >
            Last 24 hours
          </button>
        </div>
        <form className="gov-history-dates" onSubmit={submit}>
          <label title="All timestamps are evaluated in UTC">
            {historyCopy.start}
            <input
              className="field-select"
              type="datetime-local"
              name="from"
              value={fromValue}
              onChange={(e) => setFromValue(e.target.value)}
              required
            />
          </label>
          <label title="All timestamps are evaluated in UTC">
            {historyCopy.end}
            <input
              className="field-select"
              type="datetime-local"
              name="to"
              value={toValue}
              onChange={(e) => setToValue(e.target.value)}
              required
            />
          </label>
          <button type="submit" className="btn primary">
            {historyCopy.search}
          </button>
        </form>
        {error ? <p role="alert">{error}</p> : null}
      </FilterDisclosure>
      {!current ? (
        <TableSkeleton
          label={historyCopy.loading}
          rows={4}
          columns={[
            { label: 'Decision', pill: true, width: 'sm' },
            { label: 'What happened', width: 'lg' },
            { label: 'Agent', width: 'sm' },
            { label: 'Channel', width: 'xs' },
            { label: 'Time', width: 'sm' },
            { label: '', width: 'xs' },
          ]}
        />
      ) : null}
      {current && !current.page ? <p role="alert">{historyCopy.loadFailed}</p> : null}
      {current?.page ? (
        <>
          {current.page.items.length ? (
            <LiveFlowTable referencia filas={current.page.items} onAbrirDetalle={onOpen} />
          ) : (
            <p role="status">{historyCopy.empty}</p>
          )}
          {current.page.next_cursor ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                const before = current.page?.next_cursor;
                if (before) setRequest({ ...request, before });
              }}
            >
              {historyCopy.next}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
