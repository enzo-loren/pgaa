// #ai-dlc-gov
import { type ReactNode, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import type { ResultadoPruebaInmutabilidad, SelloEvidencia, Transaccion } from '../api/tipos';
import { useConsola } from '../app/contexto';
import { formatAuthor } from '../format/english';
import { DetailSkeleton, Timestamp } from '../ui';
import { interfaceCopy } from '../format/interfaceCopy';
import { Alert, Button } from '../ui/legacy-primitives';

const copy = interfaceCopy.audit;

export interface ForensicRoutePanelProps {
  traceId: string;
  registroIdInicial?: string;
  presentationMode?: boolean;
  onCerrar?: () => void;
}

export function ForensicRoutePanel({
  traceId,
  registroIdInicial,
  presentationMode = false,
  onCerrar,
}: ForensicRoutePanelProps): ReactNode {
  const { api, principal } = useConsola();
  const [carga, setCarga] = useState<{
    clave: string;
    transaccion: Transaccion | null;
    error: string;
  } | null>(null);
  const [prueba, setPrueba] = useState<{
    clave: string;
    resultado: ResultadoPruebaInmutabilidad | null;
    error: string;
  } | null>(null);
  const [probando, setProbando] = useState(false);

  const esAuditor = principal.roles.includes('auditor');

  useEffect(() => {
    let activo = true;
    api
      .obtenerTransaccion(traceId)
      .then((datos) => {
        if (activo) setCarga({ clave: traceId, transaccion: datos, error: '' });
      })
      .catch((cause: unknown) => {
        if (activo) {
          setCarga({
            clave: traceId,
            transaccion: null,
            error: cause instanceof ApiError ? cause.message : copy.loadError,
          });
        }
      });
    return () => {
      activo = false;
    };
  }, [api, traceId]);

  const actual = carga?.clave === traceId ? carga : null;
  const cargando = actual === null;
  const transaccion = actual?.transaccion ?? null;
  const error = actual?.error ?? '';
  const resultadoPrueba = prueba?.clave === traceId ? prueba.resultado : null;
  const errorPrueba = prueba?.clave === traceId ? prueba.error : '';

  const pasoObjetivo =
    transaccion?.pasos.find((p) => p.registro_id === registroIdInicial) ??
    transaccion?.pasos.find((p) => p.regla_determinante) ??
    transaccion?.pasos[0];
  const sello: SelloEvidencia | undefined = pasoObjetivo?.evidencia;
  const reglaDeterminante = pasoObjetivo?.regla_determinante ?? null;
  const cambios = transaccion?.cambios_administrativos ?? [];

  async function ejecutarPruebaInmutabilidad(): Promise<void> {
    if (!pasoObjetivo) return;
    setProbando(true);
    setPrueba({ clave: traceId, resultado: null, error: '' });
    try {
      const resultado = await api.probarInmutabilidad(pasoObjetivo.registro_id);
      setPrueba({ clave: traceId, resultado, error: '' });
    } catch (cause: unknown) {
      setPrueba({
        clave: traceId,
        resultado: null,
        error: cause instanceof ApiError ? cause.message : copy.loadError,
      });
    } finally {
      setProbando(false);
    }
  }

  return (
    <section
      className={`card card-pad gov-audit-forensic ${presentationMode ? 'gov-audit-presentation' : ''}`}
      data-testid="forensic-route-panel"
    >
      <div className="card-title-row">
        <div>
          <h2 className="card-title">{copy.forensicTitle}</h2>
          <p className="card-subtitle mono" data-testid="forensic-trace-id">
            {traceId}
            {transaccion ? ` · ${copy.correlationType}: ${transaccion.tipo_correlacion}` : ''}
          </p>
        </div>
        {onCerrar ? (
          <Button onClick={onCerrar} data-testid="close-forensic-button">
            {copy.closeRoute}
          </Button>
        ) : null}
      </div>

      {cargando ? (
        <DetailSkeleton variant="forensic" testId="forensic-loading" label="Loading forensic route..." />
      ) : null}
      {error ? (
        <Alert type="error" header={copy.forensicTitle}>
          {error}
        </Alert>
      ) : null}

      {transaccion && !cargando ? (
        <div className="gov-forensic-grid">
          <section className="gov-forensic-section" data-testid="forensic-timeline">
            <h3>{copy.stepTimeline}</h3>
            <ol className="gov-control__list">
              {transaccion.pasos.map((paso, index) => (
                <li key={paso.registro_id} className="gov-control__list-item">
                  <div className="gov-control__list-main">
                    <strong>
                      #{index + 1} · {paso.canal ?? 'inference'} · {paso.decision_final ?? 'NO_EVIDENCE'}
                    </strong>{' '}
                    <span className="muted mono" data-testid="forensic-step-utc">
                      <Timestamp iso={paso.inicio} />
                    </span>
                    <div className="micro muted">
                      {paso.agente?.nombre ?? paso.agente?.agent_id ?? '—'} · {paso.modelo?.modelo ?? '—'}
                    </div>
                    {(paso.modelo?.tool_calls ?? []).length > 0 ? (
                      <ul className="micro">
                        {(paso.modelo?.tool_calls ?? []).map((call, callIdx) => (
                          <li key={`${paso.registro_id}-call-${call.id ?? callIdx}`}>
                            Tool call: <code>{call.nombre ?? call.tool_id ?? 'tool'}</code>
                            {call.quitado ? ' (hidden pre-model)' : ''}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {(paso.resultados_de_tools ?? []).length > 0 ? (
                      <ul className="micro">
                        {(paso.resultados_de_tools ?? []).map((res, resIdx) => (
                          <li key={`${paso.registro_id}-res-${res.tool_call_id ?? resIdx}`}>
                            Return <code>{res.nombre ?? res.tool_call_id}</code> ·{' '}
                            <span className="pill mini" data-status="outside">
                              {copy.outsideGateway}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {(paso.decisiones ?? []).map((dec, decIdx) => (
                      <div key={`${paso.registro_id}-dec-${decIdx}`} className="micro">
                        <code>{String(dec.componente ?? '')}</code> →{' '}
                        <strong>{String(dec.resultado ?? '')}</strong>
                        {dec.motivo ? ` (${String(dec.motivo)})` : ''}
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="gov-forensic-section" data-testid="forensic-determinant-rule">
            <h3>{copy.determinantRule}</h3>
            {reglaDeterminante ? (
              <div>
                <dl className="drawer-dl">
                  <dt>{copy.ruleVersion}</dt>
                  <dd className="mono" data-testid="forensic-rule-version">
                    {reglaDeterminante.version_reglas ?? '—'}
                  </dd>
                  <dt>{copy.ruleAuthor}</dt>
                  <dd data-testid="forensic-rule-author">{formatAuthor(reglaDeterminante.autor)}</dd>
                  <dt>{copy.ruleCreated}</dt>
                  <dd className="mono">
                    {reglaDeterminante.creada_en ? <Timestamp iso={reglaDeterminante.creada_en} /> : '—'}
                  </dd>
                </dl>
                {reglaDeterminante.texto_regla ? (
                  <pre className="op-pre" data-testid="forensic-rule-text">
                    {reglaDeterminante.texto_regla}
                  </pre>
                ) : null}
                {reglaDeterminante.contexto_evaluado ? (
                  <details>
                    <summary className="text-link">{copy.evaluatedContext}</summary>
                    <pre className="op-pre" data-testid="forensic-evaluated-context">
                      {JSON.stringify(reglaDeterminante.contexto_evaluado, null, 2)}
                    </pre>
                  </details>
                ) : null}
              </div>
            ) : (
              <p className="small muted">{copy.noDeterminantRule}</p>
            )}
          </section>

          <section className="gov-forensic-section" data-testid="forensic-admin-changes">
            <h3>{copy.adminChangesTitle}</h3>
            {cambios.length ? (
              <ul className="gov-control__list">
                {cambios.map((cambio) => (
                  <li key={cambio.registro_id} className="gov-control__list-item">
                    <strong>{cambio.accion}</strong> · {cambio.actor} ·{' '}
                    <span className="mono muted">
                      <Timestamp iso={cambio.hora} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">{copy.noAdminChanges}</p>
            )}
          </section>

          <section className="gov-forensic-section" data-testid="forensic-evidence-seal">
            <h3>{copy.evidenceSealTitle}</h3>
            {sSelloOrPlaceholder(sello, copy)}
            <div className="mt-4">
              {esAuditor ? (
                <Button
                  variant="primary"
                  disabled={probando || sello?.estado_copia !== 'copiada'}
                  onClick={() => void ejecutarPruebaInmutabilidad()}
                  data-testid="test-immutability-button"
                >
                  {probando ? copy.testingImmutability : copy.testImmutability}
                </Button>
              ) : (
                <p className="micro muted" data-testid="auditor-only-hint">
                  {copy.auditorOnlyHint}
                </p>
              )}
              {errorPrueba ? (
                <Alert type="error" header={copy.testImmutability}>
                  {errorPrueba}
                </Alert>
              ) : null}
              {resultadoPrueba ? (
                <div className="mt-4" data-testid="immutability-result">
                  <Alert type={resultadoPrueba.borrado_rechazado ? 'success' : 'warning'}>
                    <p>
                      {resultadoPrueba.borrado_rechazado
                        ? copy.immutabilityRejected
                        : copy.immutabilityUnexpected}
                    </p>
                    <p className="micro mono">
                      {resultadoPrueba.codigo_error_s3} · {copy.auditRecordId}:{' '}
                      {resultadoPrueba.registro_auditoria_id}
                    </p>
                  </Alert>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}

function sSelloOrPlaceholder(sello: SelloEvidencia | undefined, copyObj: typeof copy): ReactNode {
  if (!sello?.objeto_s3) {
    return <p className="small muted">{copyObj.notCopiedYet}</p>;
  }
  return (
    <dl className="drawer-dl">
      <dt>{copyObj.s3Object}</dt>
      <dd className="mono">{sello.objeto_s3}</dd>
      <dt>{copyObj.objectVersion}</dt>
      <dd className="mono">{sello.objeto_s3_version_id ?? '—'}</dd>
      <dt>{copyObj.retentionMode}</dt>
      <dd>{sello.modo_retencion ?? 'GOVERNANCE'}</dd>
      <dt>{copyObj.retentionUntil}</dt>
      <dd className="mono">{sello.retencion_hasta ? <Timestamp iso={sello.retencion_hasta} /> : '—'}</dd>
    </dl>
  );
}
