// #ai-dlc-gov
// Consumo acotado al período UTC y latencia de gobierno (BR5.8 a BR5.10, NFR6.3).
import { interfaceCopy } from '../../format/interfaceCopy';
import { type ReactNode, useEffect, useState } from 'react';
import { Container as Container } from '../../ui/legacy-primitives';
import { Header as Header } from '../../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../../ui/legacy-primitives';
import type { ConsumoAgente } from '../../api/tipos';
import { useConsola } from '../../app/contexto';
import { DetailSkeleton, Timestamp } from '../../ui';

function usd(valor: number): string {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 }).format(valor);
}

export function PeriodSummary({ consumo }: { consumo: ConsumoAgente }): ReactNode {
  return (
    <dl className="gov-consumo__resumen" data-testid="period-summary">
      <div className="detail-metric">
        <dt>{interfaceCopy.consumptionPanelLabels.requests}</dt>
        <dd>{consumo.solicitudes}</dd>
      </div>
      <div className="detail-metric">
        <dt>{interfaceCopy.consumptionPanelLabels.inputTokens}</dt>
        <dd>{consumo.tokens_entrada.toLocaleString('en-US')}</dd>
      </div>
      <div className="detail-metric">
        <dt>{interfaceCopy.consumptionPanelLabels.outputTokens}</dt>
        <dd>{consumo.tokens_salida.toLocaleString('en-US')}</dd>
      </div>
      <div className="detail-metric">
        <dt>{interfaceCopy.consumptionPanelLabels.estimatedCost}</dt>
        <dd>
          {usd(consumo.costo)}
          {' ' + interfaceCopy.consumptionPanelLabels.usdEstimated}
        </dd>
      </div>
      {consumo.sin_costo ? (
        <div className="detail-metric">
          <dt>{interfaceCopy.consumptionPanelLabels.requestsWithoutCost}</dt>
          <dd>
            {consumo.sin_costo}
            {' ' + interfaceCopy.consumptionPanelLabels.requestsWithUnknownCost}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

export function ByModelTable({ consumo }: { consumo: ConsumoAgente }): ReactNode {
  const modelos = consumo.por_modelo ?? [];
  return (
    <section className="gov-consumo__section" data-testid="by-model-table">
      <h3 className="card-title">{interfaceCopy.consumptionPanelLabels.byModel}</h3>
      {modelos.length ? (
        <div className="table-scroll gov-tabla-scroll">
          <table className="table gov-tabla">
            <thead>
              <tr>
                <th scope="col">{interfaceCopy.consumptionPanelLabels.model}</th>
                <th scope="col">{interfaceCopy.consumptionPanelLabels.requests}</th>
                <th scope="col">{interfaceCopy.consumptionPanelLabels.estimatedCostUsd}</th>
              </tr>
            </thead>
            <tbody>
              {modelos.map((fila) => (
                <tr key={fila.modelo}>
                  <th scope="row">{fila.modelo}</th>
                  <td>{fila.solicitudes}</td>
                  <td>
                    {fila.costo === undefined
                      ? interfaceCopy.consumptionPanelLabels.unavailable
                      : usd(fila.costo)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="small muted">{interfaceCopy.consumptionPanelLabels.noModelDataForThisPeriod}</p>
      )}
    </section>
  );
}

export function GovernanceLatency({ consumo }: { consumo: ConsumoAgente }): ReactNode {
  const canales = Object.entries(consumo.latencia_gobierno ?? {});
  return (
    <section className="gov-consumo__section" data-testid="governance-latency">
      <h3 className="card-title">{interfaceCopy.consumptionPanelLabels.latencyAddedByThePlatform}</h3>
      <p className="card-subtitle">
        {interfaceCopy.consumptionPanelLabels.platformTimeExcludingTheModelProvider}
      </p>
      {canales.length ? (
        <ul className="gov-control__list">
          {canales.map(([canal, latencia]) => (
            <li key={canal} className="gov-control__list-item">
              <div className="gov-control__list-main">
                {latencia.sin_datos
                  ? `${canal}: No data`
                  : `${canal}: p50 ${latencia.p50_ms ?? '—'} ms · p95 ${latencia.p95_ms ?? '—'} ms · ${latencia.muestras} requests`}
                {latencia.muestras < 20 ? (
                  <span className="gov-consumo__pocas-muestras">
                    {' '}
                    {interfaceCopy.consumptionPanelLabels.tooFewSamples}
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">{interfaceCopy.consumptionPanelLabels.noLatencyData}</p>
      )}
    </section>
  );
}

export function ConsumptionPanel({ agentId }: { agentId: string }): ReactNode {
  const { api } = useConsola();
  const [periodo, setPeriodo] = useState<'dia' | 'mes'>('dia');
  const [resultado, setResultado] = useState<{
    agentId: string;
    periodo: 'dia' | 'mes';
    consumo?: ConsumoAgente;
    error?: string;
  } | null>(null);
  useEffect(() => {
    let activo = true;
    api
      .obtenerConsumo(agentId, periodo)
      .then((consumo) => {
        if (activo) setResultado({ agentId, periodo, consumo });
      })
      .catch(() => {
        if (activo)
          setResultado({ agentId, periodo, error: interfaceCopy.consumptionPanelLabels.loadFailed });
      });
    return () => {
      activo = false;
    };
  }, [api, agentId, periodo]);
  const vigente = resultado?.agentId === agentId && resultado.periodo === periodo ? resultado : null;
  const consumo = vigente?.consumo ?? null;
  const error = vigente?.error ?? '';
  const corte = consumo
    ? periodo === 'mes'
      ? interfaceCopy.consumptionPanelLabels.periodStart(
          new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(
            new Date(`${consumo.fecha.slice(0, 7)}-01T00:00:00Z`),
          ),
          Number(consumo.fecha.slice(8, 10)) || 1,
        )
      : interfaceCopy.consumptionPanelLabels.utcDate(consumo.fecha)
    : '';
  return (
    <Container
      data-testid="consumption-panel"
      header={<Header variant="h2">{interfaceCopy.consumptionPanelLabels.howMuchDoesThisAgentUse}</Header>}
    >
      <SpaceBetween size="m">
        <label className="gov-consumo__periodo">
          {interfaceCopy.consumptionPanelLabels.period}
          <select
            aria-label={interfaceCopy.consumptionPanelLabels.period}
            value={periodo}
            data-testid="consumption-period-select"
            onChange={(event) => setPeriodo(event.target.value as 'dia' | 'mes')}
          >
            <option value="dia">{interfaceCopy.consumptionPanelLabels.currentDay}</option>
            <option value="mes">{interfaceCopy.consumptionPanelLabels.currentMonth}</option>
          </select>
        </label>
        {consumo ? (
          <>
            <p className="small muted">
              {periodo === 'mes' ? `Total ${corte}` : `Period: ${corte}`}
              {' ' + interfaceCopy.consumptionPanelLabels.allCutoffsInUtc}
            </p>
            <PeriodSummary consumo={consumo} />
            <div className="separator" />
            <ByModelTable consumo={consumo} />
            <div className="separator" />
            <GovernanceLatency consumo={consumo} />
            <p className="micro muted">
              {interfaceCopy.consumptionPanelLabels.updatedThrough}
              {consumo.actualizado_hasta ? (
                <Timestamp iso={consumo.actualizado_hasta} />
              ) : (
                interfaceCopy.consumptionPanelLabels.noData
              )}
              .
            </p>
          </>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          <DetailSkeleton
            variant="consumption"
            testId="consumption-loading"
            label={interfaceCopy.legacyPrimitivesLabels.loading}
          />
        )}
      </SpaceBetween>
    </Container>
  );
}
