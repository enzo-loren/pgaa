// #ai-dlc-gov
// Scalable searchable Bedrock model selector designed for catalogs with hundreds of models.
import { useMemo, useState, type ReactNode } from 'react';
import { interfaceCopy } from '../format/interfaceCopy';
import { Button } from '../ui/legacy-primitives';

const INITIAL_VISIBLE = 50;

const PROVIDER_LABELS: Record<string, string> = {
  amazon: 'Amazon',
  anthropic: 'Anthropic',
  cohere: 'Cohere',
  deepseek: 'DeepSeek',
  meta: 'Meta',
  mistral: 'Mistral',
  openai: 'OpenAI',
  stability: 'Stability',
  ai21: 'AI21',
};

function modelProvider(modelId: string): string {
  const dot = modelId.indexOf('.');
  if (dot <= 0) return 'other';
  const prefix = modelId.slice(0, dot).toLowerCase();
  return prefix;
}

function providerLabel(provider: string): string {
  if (provider === 'other') return 'Other';
  return PROVIDER_LABELS[provider] ?? `${provider.slice(0, 1).toUpperCase()}${provider.slice(1)}`;
}

export function AllowedModelsSelector({
  availableModels,
  selectedModels,
  rawValue,
  saving,
  onChangeModels,
  onChangeRaw,
  onSave,
}: {
  availableModels: string[];
  selectedModels: string[];
  rawValue: string;
  saving: boolean;
  onChangeModels: (next: string[]) => void;
  onChangeRaw: (raw: string) => void;
  onSave: () => void;
}): ReactNode {
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [limit, setLimit] = useState(INITIAL_VISIBLE);

  const selectedSet = useMemo(() => new Set(selectedModels), [selectedModels]);

  const providers = useMemo(() => {
    const counts = new Map<string, number>();
    for (const model of availableModels) {
      const p = modelProvider(model);
      counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [availableModels]);

  const query = search.trim().toLowerCase();

  const filteredModels = useMemo(() => {
    return availableModels.filter((model) => {
      if (providerFilter !== 'all' && modelProvider(model) !== providerFilter) return false;
      if (!query) return true;
      return (
        model.toLowerCase().includes(query) ||
        providerLabel(modelProvider(model)).toLowerCase().includes(query)
      );
    });
  }, [availableModels, providerFilter, query]);

  const visibleModels = filteredModels.slice(0, limit);

  const toggleModel = (model: string, checked: boolean): void => {
    const next = checked ? [...selectedModels, model] : selectedModels.filter((current) => current !== model);
    onChangeModels(next);
  };

  return (
    <div className="gov-control__models-section">
      <div className="separator" />
      <div className="gov-model-picker" data-testid="allowed-models-picker">
        <div className="gov-model-picker__head">
          <div className="gov-model-picker__title-group">
            <strong className="small">{interfaceCopy.controls.allowedModels}</strong>
            <span className="pill mini pill-outlined">{selectedModels.length} selected</span>
          </div>
          {selectedModels.length > 0 ? (
            <button type="button" className="text-link micro" onClick={() => onChangeModels([])}>
              Clear all
            </button>
          ) : null}
        </div>

        {selectedModels.length > 0 ? (
          <div className="gov-model-picker__selected" aria-label="Selected models">
            {selectedModels.map((model) => (
              <span className="gov-model-chip" key={model}>
                <span className="mono">{model}</span>
                <button
                  type="button"
                  className="gov-model-chip__remove"
                  aria-label={`Remove ${model}`}
                  onClick={() => toggleModel(model, false)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="small muted gov-model-picker__empty">
            No models selected. Search below to allow Bedrock models for this agent.
          </p>
        )}

        {availableModels.length > 0 ? (
          <div className="gov-model-picker__browser">
            <label className="input-wrap gov-model-picker__search">
              <svg
                className="icon"
                width="16"
                height="16"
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
                type="search"
                aria-label="Search available Bedrock models"
                placeholder="Search Bedrock models (e.g. claude, nova, llama, gpt)..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setLimit(INITIAL_VISIBLE);
                }}
              />
            </label>

            {providers.length > 1 ? (
              <div
                className="catalog-filters gov-model-picker__providers"
                role="group"
                aria-label="Filter models by provider"
              >
                <button
                  type="button"
                  className={`filter-chip ${providerFilter === 'all' ? 'selected' : ''}`}
                  aria-pressed={providerFilter === 'all'}
                  onClick={() => {
                    setProviderFilter('all');
                    setLimit(INITIAL_VISIBLE);
                  }}
                >
                  All <span>{availableModels.length}</span>
                </button>
                {providers.map(([provider, count]) => (
                  <button
                    key={provider}
                    type="button"
                    className={`filter-chip ${providerFilter === provider ? 'selected' : ''}`}
                    aria-pressed={providerFilter === provider}
                    onClick={() => {
                      setProviderFilter(provider);
                      setLimit(INITIAL_VISIBLE);
                    }}
                  >
                    {providerLabel(provider)} <span>{count}</span>
                  </button>
                ))}
              </div>
            ) : null}

            <div className="gov-model-picker__list" role="group" aria-label="Available Bedrock models">
              {visibleModels.length > 0 ? (
                visibleModels.map((model) => {
                  const checked = selectedSet.has(model);
                  const prov = modelProvider(model);
                  return (
                    <label key={model} className={`gov-model-picker__row ${checked ? 'is-selected' : ''}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => toggleModel(model, event.target.checked)}
                      />
                      <span className="gov-model-picker__id mono">{model}</span>
                      {prov !== 'other' ? (
                        <span className="pill mini pill-outlined">{providerLabel(prov)}</span>
                      ) : null}
                    </label>
                  );
                })
              ) : (
                <p className="small muted gov-model-picker__no-match">No models match "{search.trim()}".</p>
              )}
            </div>

            <div className="gov-model-picker__foot">
              <span className="micro muted">
                Showing {visibleModels.length} of {filteredModels.length} models
                {filteredModels.length !== availableModels.length ? ` (${availableModels.length} total)` : ''}
              </span>
              {filteredModels.length > limit ? (
                <button
                  type="button"
                  className="text-link micro"
                  onClick={() => setLimit((n) => n + INITIAL_VISIBLE)}
                >
                  Show more models
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <details className="gov-control__advanced">
        <summary>{interfaceCopy.controls.advancedModelSettings}</summary>
        <label className="gov-ui-field">
          {interfaceCopy.controls.allowedModelsCommaSeparated}
          <input
            aria-label={interfaceCopy.controls.allowedModels}
            value={rawValue}
            onChange={(e) => onChangeRaw(e.target.value)}
          />
        </label>
      </details>
      <div className="gov-control__actions">
        <Button variant="primary" loading={saving} onClick={onSave}>
          {interfaceCopy.controls.saveAllowedModels}
        </Button>
      </div>
    </div>
  );
}
