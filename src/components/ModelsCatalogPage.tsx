// #ai-dlc-gov
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ApiError } from '../api/client';
import type { TarifaModelo } from '../api/tipos';
import { esOperador, useConsola } from '../app/contexto';
import { TariffsPanel } from '../control/TariffsPanel';
import { workspaceLabels } from '../format/english';
import { formatUsd } from '../format/formato';
import { interfaceCopy } from '../format/interfaceCopy';
import { PageHeader, TabBar, TableSkeleton } from '../ui';
import { Alert, Button } from '../ui/legacy-primitives';
import { CATALOG_TABS } from './catalogTabs';

const PROVIDER_LABELS: Record<string, string> = {
  amazon: 'Amazon',
  anthropic: 'Anthropic',
  cohere: 'Cohere',
  deepseek: 'DeepSeek',
  gov: 'Simulated',
  meta: 'Meta',
  mistral: 'Mistral',
  openai: 'OpenAI',
};

function modelProvider(modelId: string): string {
  const prefix = modelId.split(/[.-]/)[0]?.toLowerCase() ?? '';
  return PROVIDER_LABELS[prefix] ?? (prefix ? prefix[0].toUpperCase() + prefix.slice(1) : 'Configured');
}

interface ModelUsage {
  requests: number;
  cost: number;
}

export function ModelsCatalogPage(): ReactNode {
  const { api, principal } = useConsola();
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [defaultAllowed, setDefaultAllowed] = useState<Set<string>>(new Set());
  const [usageByModel, setUsageByModel] = useState<Record<string, ModelUsage>>({});
  const [tariffs, setTariffs] = useState<TarifaModelo[] | null>(null);
  const [reload, setReload] = useState(0);
  const operador = esOperador(principal);

  useEffect(() => {
    let active = true;
    void Promise.allSettled([api.listarModelosAlta(), api.paginaGasto(null, 'costo', '')]).then(
      async ([modelsRes, spendingRes]) => {
        if (!active) return;
        let loadedModels: string[] = [];
        if (modelsRes.status === 'fulfilled') {
          loadedModels = modelsRes.value.items.map((item) => item.id);
          setModels(loadedModels);
          setDefaultAllowed(new Set(modelsRes.value.valores_por_defecto?.modelos_permitidos ?? []));
          setError('');
        } else {
          const reason = modelsRes.reason;
          setError(reason instanceof ApiError ? reason.message : 'Could not load configured models.');
          setModels([]);
        }
        if (spendingRes.status === 'fulfilled') {
          const acc: Record<string, ModelUsage> = {};
          for (const row of spendingRes.value.items) {
            for (const entry of row.consumo.por_modelo ?? []) {
              const prev = acc[entry.modelo] ?? { requests: 0, cost: 0 };
              acc[entry.modelo] = {
                requests: prev.requests + entry.solicitudes,
                cost: prev.cost + (entry.costo ?? 0),
              };
            }
          }
          setUsageByModel(acc);
        }
        if (loadedModels.length && typeof api.tarifasModelo === 'function') {
          const tariffResults = await Promise.allSettled(
            loadedModels.map((modelId) => api.tarifasModelo(modelId)),
          );
          if (!active) return;
          const allTariffs = tariffResults.flatMap((res) =>
            res.status === 'fulfilled' ? res.value.items : [],
          );
          setTariffs(allTariffs);
        } else {
          setTariffs([]);
        }
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [api, reload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return models;
    return models.filter((id) => id.toLowerCase().includes(q) || modelProvider(id).toLowerCase().includes(q));
  }, [models, search]);

  return (
    <section className="reference-react-view" data-testid="models-catalog-page" aria-label="Catalog models">
      <PageHeader
        eyebrow={interfaceCopy.catalog.yourWorkspace}
        title={workspaceLabels.catalog}
        subtitle="Agents, tools, rules, and configured models in your workspace."
      />
      <TabBar
        label={interfaceCopy.catalog.catalogSections}
        tabs={CATALOG_TABS}
        activeId="models"
        rightSlot={
          <label className="input-wrap" style={{ width: 'min(300px, 100%)' }}>
            <svg
              className="icon"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              id="models-catalog-search"
              type="search"
              placeholder="Search models..."
              aria-label="Search models"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        }
      />

      {loading ? (
        <TableSkeleton
          testId="models-catalog-loading"
          label="Loading configured models..."
          rows={5}
          columns={[
            { label: 'Model', width: 'lg' },
            { label: 'Provider', width: 'sm' },
            { label: 'Default policy', pill: true, width: 'sm' },
            { label: 'Requests today', width: 'xs', className: 'num' },
            { label: 'Cost today (USD)', width: 'xs', className: 'num' },
            { label: '', width: 'xs' },
          ]}
        />
      ) : null}

      {!loading && error ? (
        <Alert
          type="error"
          header="Could not load models"
          action={
            <Button
              onClick={() => {
                setLoading(true);
                setReload((n) => n + 1);
              }}
            >
              {workspaceLabels.retry}
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {!loading && !error ? (
        <div className="card table-scroll">
          {filtered.length ? (
            <table className="table" data-testid="models-catalog-table">
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">Provider</th>
                  <th scope="col">Default policy</th>
                  <th scope="col" className="num">
                    Requests today
                  </th>
                  <th scope="col" className="num">
                    Cost today (USD)
                  </th>
                  <th scope="col" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((id) => {
                  const usage = usageByModel[id] ?? { requests: 0, cost: 0 };
                  const cost = formatUsd(usage.cost);
                  const isDefault = defaultAllowed.has(id);
                  return (
                    <tr key={id} data-testid={`model-row-${id}`}>
                      <td className="mono">{id}</td>
                      <td>{modelProvider(id)}</td>
                      <td>
                        <span className={`pill mini ${isDefault ? '' : 'pill-outlined'}`}>
                          {isDefault ? 'Allowed by default' : 'Available'}
                        </span>
                      </td>
                      <td className="num">{usage.requests.toLocaleString('en-US')}</td>
                      <td className="num" title={cost.title}>
                        {cost.text}
                      </td>
                      <td className="num">
                        <a className="text-link" href={`#/spending?model=${encodeURIComponent(id)}`}>
                          Spending →
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty-state" data-testid="models-catalog-empty">
              No configured models match your search.
            </div>
          )}
        </div>
      ) : null}

      {operador ? (
        <div className="mt-6" data-testid="models-catalog-tariffs">
          <TariffsPanel
            modelos={models}
            items={tariffs}
            puedeEditar={operador}
            onSaved={() => setReload((n) => n + 1)}
          />
        </div>
      ) : null}
    </section>
  );
}
