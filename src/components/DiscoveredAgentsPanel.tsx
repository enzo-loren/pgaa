// #ai-dlc-gov
import { useState, type ReactNode } from 'react';
import type { AgenteDescubiertoAws, ResultadoEscaneoAws } from '../api/tipos';

const ORIGIN_LABELS: Record<string, string> = {
  aws_agent_registry: 'AWS Agent Registry',
  agentcore_runtime: 'AgentCore Runtime',
  bedrock_agent: 'Bedrock Agents',
  tagged_workload: 'Tagged Workload',
};

function shortArn(arn: string): string {
  return arn.length <= 34 ? arn : `${arn.slice(0, 15)}…${arn.slice(-18)}`;
}

export function DiscoveredAgentsPanel({
  resultado,
  snapshotStatus = 'ready',
  escaneando,
  error,
  puedeEditar,
  onOnboard,
  onAbrir,
  onRetry,
}: {
  resultado: ResultadoEscaneoAws | null;
  snapshotStatus?: 'loading' | 'ready' | 'error';
  escaneando: boolean;
  error: string | null;
  puedeEditar: boolean;
  onOnboard: (item: AgenteDescubiertoAws) => void;
  onAbrir: (agentId: string) => void;
  onRetry?: () => void;
}): ReactNode {
  const [copyResult, setCopyResult] = useState<{ arn: string; ok: boolean } | null>(null);

  const items = resultado?.items ?? [];
  const descubiertos = items.filter((item) => item.estado_gobierno === 'descubierto');
  const gobernados = items.filter((item) => item.estado_gobierno === 'gobernado');
  const noDisponibles = (resultado?.conectores ?? []).filter(
    (connector) => connector.estado !== 'disponible',
  );
  const hasScan = Boolean(resultado?.escaneado_en);

  const copyArn = async (arn: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(arn);
      setCopyResult({ arn, ok: true });
    } catch {
      setCopyResult({ arn, ok: false });
    }
  };

  return (
    <section data-testid="discovered-agents-panel" aria-label="Discovered AWS agents">
      {error ? (
        <div className="aws-scan-error" role="alert" data-testid="scan-aws-error">
          <div>
            <strong>Scan failed</strong>
            <p>{error}</p>
          </div>
          {onRetry ? (
            <button type="button" className="btn tiny" data-testid="scan-aws-retry-button" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      ) : null}

      <div role="status">
        {escaneando ? (
          <p>Scanning AWS account…</p>
        ) : snapshotStatus === 'loading' ? (
          <p>Loading the last scan…</p>
        ) : snapshotStatus === 'error' ? (
          <p>Could not load the last AWS scan.</p>
        ) : !hasScan && !error ? (
          <p>No AWS scan has been run yet.</p>
        ) : null}
      </div>

      {hasScan ? (
        <>
          {noDisponibles.length > 0 ? (
            <details className="aws-discovery-notice" data-testid="scan-connectors-notice">
              <summary>
                Partial results · {noDisponibles.length}{' '}
                {noDisponibles.length === 1 ? 'connector unavailable' : 'connectors unavailable'}
              </summary>
              <ul>
                {noDisponibles.map((connector) => (
                  <li key={connector.conector}>
                    <span className="mono">{connector.conector}</span> ({connector.motivo || 'unavailable'})
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          <h3>Unmanaged agents ({descubiertos.length})</h3>
          {descubiertos.length > 0 ? (
            <ul className="aws-discovery-list">
              {descubiertos.map((item) => {
                const arn = item.aws_resource_arn;
                return (
                  <li key={arn} className="aws-discovery-row" data-testid="discovered-agent-row">
                    <div className="aws-discovery-agent">
                      <strong>{item.nombre}</strong>
                      <span className="micro muted">
                        {ORIGIN_LABELS[item.aws_origen_tipo] ?? item.aws_origen_tipo}
                      </span>
                      <code className="arn-code" title={arn}>
                        <span aria-hidden="true">{shortArn(arn)}</span>
                        <span className="gov-solo-lectores">{arn}</span>
                      </code>
                    </div>
                    <div className="aws-discovery-actions">
                      <button
                        type="button"
                        className="btn tiny"
                        onClick={() => void copyArn(arn)}
                        aria-label={`Copy ARN for ${item.nombre}`}
                      >
                        {copyResult?.arn === arn ? (copyResult.ok ? 'Copied' : 'Copy failed') : 'Copy ARN'}
                      </button>
                      {puedeEditar ? (
                        <button
                          type="button"
                          className="btn tiny primary"
                          data-testid="onboard-discovered-button"
                          onClick={() => onOnboard(item)}
                        >
                          Onboard
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p data-testid="discovered-empty">No unmanaged agents found in this scan.</p>
          )}

          {gobernados.length > 0 ? (
            <details className="aws-discovery-notice">
              <summary>Already governed ({gobernados.length})</summary>
              <ul>
                {gobernados.map((item) => {
                  const agentId = item.agent_id;
                  return (
                    <li key={item.aws_resource_arn}>
                      {agentId ? (
                        <button type="button" className="text-link" onClick={() => onAbrir(agentId)}>
                          {item.nombre_gobernado || item.nombre}
                        </button>
                      ) : (
                        item.nombre
                      )}
                    </li>
                  );
                })}
              </ul>
            </details>
          ) : null}

          <span className="gov-solo-lectores" role="status">
            {copyResult ? (copyResult.ok ? 'ARN copied' : 'Could not copy ARN') : ''}
          </span>
        </>
      ) : null}
    </section>
  );
}
