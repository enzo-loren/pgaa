// #ai-dlc-gov
// Detalle técnico de una decisión (F11, BR7.2, BR7.3): panel lateral "¿Por qué se decidió esto?" con el estado y la
// frase, las decisiones, el contexto evaluado y el registro JSON (obtenerRegistro). Atrapa el foco mientras está
// abierto y se cierra con Escape o con su botón; quien lo abre devuelve el foco a la fila. Es el mismo en todas las
// vistas.
import { DecisionDisclosure } from './DecisionDisclosure';
import { interfaceCopy } from '../format/interfaceCopy';
import { decisionComponents, decisionCopy, eventSummary, reasonLabel } from '../format/english';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Alert as Alert } from '../ui/legacy-primitives';
import { DetailSkeleton } from '../ui';
import { ApiError } from '../api/client';
import type { DetalleDecision, LiveFlowEvent } from '../api/tipos';
import { ConnectionChips } from '../components/flujo/ConnectionChips';
import { useConsola } from '../app/contexto';
import { type DatosPersonales, DecisionList } from './DecisionList';
import { DecisionStatus } from './DecisionStatus';
import { EvaluatedContext } from './EvaluatedContext';
import { useFocoAtrapado } from './foco';
import { RecordJson } from './RecordJson';
import { BlockOrigin } from './BlockOrigin';
import { TransactionSteps } from './TransactionSteps';
import type { Transaccion } from '../api/tipos';

export const TITULO_DETALLE = interfaceCopy.decision.title;
export const TEXTO_VENCIDO = interfaceCopy.decision.expired;

type Carga =
  | {
      clave: string;
      tipo: 'datos';
      detalle: DetalleDecision;
      transaccion?: Transaccion | null;
      transaccionError?: boolean;
    }
  | { clave: string; tipo: 'vencido' }
  | { clave: string; tipo: 'error'; mensaje: string };

export interface DecisionDetailPanelProps {
  registroId: string;
  conexiones?: LiveFlowEvent['conexiones'];
  onCerrar: () => void;
}

function Contenido({
  detalle,
  conexiones,
  transaccion,
  transaccionError,
  onCerrar,
}: {
  detalle: DetalleDecision;
  conexiones?: LiveFlowEvent['conexiones'];
  transaccion?: Transaccion | null;
  transaccionError?: boolean;
  onCerrar: () => void;
}): ReactNode {
  // Storage seal metadata belongs to the forensic view in Audit.
  const registro = { ...detalle.registro };
  delete registro.objeto_s3;
  delete registro.objeto_s3_version_id;
  delete registro.retencion_hasta;
  const datos = detalle.registro.datos_personales as DatosPersonales | undefined;
  const traceId =
    typeof detalle.registro.trace_id === 'string' && detalle.registro.trace_id
      ? detalle.registro.trace_id
      : transaccion?.trace_id;
  const determinante =
    detalle.decisiones.find((d) =>
      ['DENY', 'GUARDRAIL_INTERVENED', 'THROTTLED', 'UNAUTHORIZED', 'PENDING_APPROVAL'].includes(d.resultado),
    ) ?? detalle.decisiones[0];
  const motivoReal = determinante?.motivo ? reasonLabel(determinante.motivo) : null;

  return (
    <>
      <div className="gov-panel__resumen" data-testid="decision-detail-summary">
        <div className="space-between" style={{ gap: 8, flexWrap: 'wrap' }}>
          <DecisionStatus
            estado={detalle.estado}
            subtipo={detalle.subtipo}
            datosPersonalesEnRespuesta={detalle.insignia_pii ?? 0}
          />
          {traceId ? (
            <a
              className="btn tiny"
              href={`#/audit?trace=${encodeURIComponent(traceId)}`}
              data-testid="decision-view-in-audit"
              onClick={onCerrar}
            >
              View in Audit →
            </a>
          ) : null}
        </div>
        <p data-testid="decision-detail-phrase">{eventSummary(detalle)}</p>
        {determinante && motivoReal ? (
          <p className="micro muted" style={{ margin: '4px 0 0' }} data-testid="decision-detail-cause">
            <strong>
              {Object.hasOwn(decisionComponents, determinante.componente)
                ? decisionComponents[determinante.componente]
                : determinante.componente}
              :
            </strong>{' '}
            {motivoReal}
          </p>
        ) : null}
      </div>
      {conexiones ? (
        <DecisionDisclosure title={interfaceCopy.connectionChipsLabels.connections} defaultOpen>
          <ConnectionChips conexiones={conexiones} />
        </DecisionDisclosure>
      ) : null}
      <BlockOrigin origen={detalle.origen_bloqueo} decisiones={detalle.decisiones} />
      <DecisionDisclosure title={decisionCopy.decisions} defaultOpen>
        <DecisionList decisiones={detalle.decisiones} datosPersonales={datos} />
      </DecisionDisclosure>
      {transaccionError ? <Alert type="error">{decisionCopy.transactionFailed}</Alert> : null}
      <TransactionSteps transaccion={transaccion ?? detalle.transaccion} pasoActual={detalle.registro_id} />
      <EvaluatedContext contexto={detalle.contexto_evaluado} />
      <RecordJson registro={registro} />
    </>
  );
}

export function DecisionDetailPanel({
  registroId,
  conexiones,
  onCerrar,
}: DecisionDetailPanelProps): ReactNode {
  const { api } = useConsola();
  const panel = useRef<HTMLElement>(null);
  const [recarga, setRecarga] = useState(0);
  const [carga, setCarga] = useState<Carga | null>(null);
  const clave = `${registroId}|${recarga}`;
  const alTeclado = useFocoAtrapado(panel, onCerrar);

  useEffect(() => {
    let activo = true;
    api
      .obtenerRegistro(registroId)
      .then(async (detalle) => {
        const traceId = detalle.registro.trace_id;
        if (typeof traceId !== 'string' || !traceId) {
          if (activo) setCarga({ clave, tipo: 'datos', detalle });
          return;
        }
        try {
          const transaccion = await api.obtenerTransaccion(traceId);
          if (activo) setCarga({ clave, tipo: 'datos', detalle, transaccion });
        } catch {
          if (activo) setCarga({ clave, tipo: 'datos', detalle, transaccionError: true });
        }
      })
      .catch((error: unknown) => {
        if (!activo) return;
        if (error instanceof ApiError && error.status === 404) setCarga({ clave, tipo: 'vencido' });
        else
          setCarga({
            clave,
            tipo: 'error',
            mensaje: error instanceof ApiError ? error.message : interfaceCopy.decision.loadFailed,
          });
      });
    return () => {
      activo = false;
    };
  }, [api, registroId, clave]);

  const actual = carga?.clave === clave ? carga : null;
  let cuerpo: ReactNode;
  if (!actual) {
    cuerpo = <DetailSkeleton testId="decision-detail-loading" label="Loading decision details..." />;
  } else if (actual.tipo === 'vencido') {
    cuerpo = (
      <Alert type="info">
        <span data-testid="decision-detail-expired">{TEXTO_VENCIDO}</span>
      </Alert>
    );
  } else if (actual.tipo === 'error') {
    cuerpo = (
      <Alert type="error" header={interfaceCopy.decision.couldNotReadTheDetails}>
        <p data-testid="decision-detail-error">{actual.mensaje}</p>
        <button
          type="button"
          className="gov-boton"
          data-testid="decision-detail-retry-button"
          onClick={() => setRecarga((n) => n + 1)}
        >
          {interfaceCopy.decision.tryAgain}
        </button>
      </Alert>
    );
  } else {
    cuerpo = (
      <Contenido
        detalle={actual.detalle}
        conexiones={conexiones}
        transaccion={actual.transaccion}
        transaccionError={actual.transaccionError}
        onCerrar={onCerrar}
      />
    );
  }

  return (
    <>
      <div
        className="gov-panel__fondo"
        aria-hidden
        onClick={onCerrar}
        data-testid="decision-detail-backdrop"
      />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={TITULO_DETALLE}
        className="gov-panel"
        data-testid="decision-detail-panel"
        onKeyDown={alTeclado}
      >
        <header className="gov-panel__cabecera">
          <h2>{TITULO_DETALLE}</h2>
          <button
            type="button"
            className="gov-boton"
            data-testid="decision-detail-close-button"
            onClick={onCerrar}
          >
            {interfaceCopy.decision.close}
          </button>
        </header>
        <div className="gov-panel__cuerpo">{cuerpo}</div>
      </aside>
    </>
  );
}
