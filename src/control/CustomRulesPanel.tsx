// #ai-dlc-gov
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError } from '../api/client';
import type { ClaseTool, ReglaVisual, ReglasAgenteRespuesta, ResultadoValidacionReglas } from '../api/tipos';
import { useConsola } from '../app/contexto';
import { formatAuthor } from '../format/english';
import { Timestamp } from '../ui';
import { Alert, Button, Container, Header } from '../ui/legacy-primitives';

const OPERADORES_NUMERICOS = ['>', '>=', '<', '<=', '==', '!='] as const;
const OPERADORES_IGUALDAD = ['==', '!='] as const;

export function CustomRulesPanel({
  agentId,
  puedeEditar,
  onActualizado,
}: {
  agentId: string;
  puedeEditar: boolean;
  onActualizado: () => void;
}): ReactNode {
  const { api } = useConsola();
  const [datos, setDatos] = useState<ReglasAgenteRespuesta | null>(null);
  const [modoEditor, setModoEditor] = useState<'visual' | 'cedar'>('visual');
  const [efecto, setEfecto] = useState<'forbid' | 'permit'>('forbid');
  const [principalTipo, setPrincipalTipo] = useState<'cualquiera' | 'solo_workload' | 'rol'>('cualquiera');
  const [rol, setRol] = useState('');
  const [alcance, setAlcance] = useState<'tool' | 'clase'>('tool');
  const [toolId, setToolId] = useState('');
  const [clase, setClase] = useState<ClaseTool>('escritura');
  const [parametro, setParametro] = useState('');
  const [operador, setOperador] = useState<'==' | '!=' | '<' | '<=' | '>' | '>='>('>');
  const [valor, setValor] = useState('');
  const [motivo, setMotivo] = useState('Parameter limit exceeded');
  const [textoCedar, setTextoCedar] = useState('');
  const [validacion, setValidacion] = useState<ResultadoValidacionReglas | null>(null);
  const [error, setError] = useState('');
  const [mensajeOk, setMensajeOk] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    if (typeof api.obtenerReglasAgente !== 'function') return;
    let vigente = true;
    void api.obtenerReglasAgente(agentId).then(
      (resp) => {
        if (!vigente) return;
        setDatos(resp);
        setTextoCedar(resp.texto_personalizado || '');
        setToolId((prev) => {
          if (prev || resp.tools_esquema.length === 0) return prev;
          const primera = resp.tools_esquema[0];
          if (primera.parametros.length > 0) {
            setParametro((pPrev) => pPrev || primera.parametros[0].nombre);
          }
          return primera.tool_id;
        });
        setError('');
      },
      (cause) => {
        if (vigente) {
          setError(cause instanceof ApiError ? cause.message : 'Could not load custom rules.');
        }
      },
    );
    return () => {
      vigente = false;
    };
  }, [api, agentId, recarga]);

  const toolSeleccionada = useMemo(
    () => (datos?.tools_esquema ?? []).find((t) => t.tool_id === toolId) ?? null,
    [datos, toolId],
  );
  const paramSeleccionado = useMemo(
    () => (toolSeleccionada?.parametros ?? []).find((p) => p.nombre === parametro) ?? null,
    [toolSeleccionada, parametro],
  );

  const construirReglaVisual = (): ReglaVisual[] => {
    const regla: ReglaVisual = {
      id: `custom.${agentId.slice(0, 12)}.1`,
      efecto,
      motivo: motivo.trim() || 'Custom policy rule',
      principal_tipo: principalTipo,
      ...(principalTipo === 'rol' ? { rol: rol.trim() } : {}),
      alcance,
      ...(alcance === 'tool' ? { tool_id: toolId } : { clase }),
    };
    if (alcance === 'tool' && parametro && paramSeleccionado && valor.trim() !== '') {
      let valorTipado: string | number | boolean = valor.trim();
      if (paramSeleccionado.tipo === 'integer') valorTipado = Number.parseInt(valor.trim(), 10);
      else if (paramSeleccionado.tipo === 'number') valorTipado = Number.parseFloat(valor.trim());
      else if (paramSeleccionado.tipo === 'boolean') valorTipado = valor.trim().toLowerCase() === 'true';
      regla.condicion = {
        parametro,
        tipo: paramSeleccionado.tipo,
        operador,
        valor: valorTipado,
      };
    }
    return [regla];
  };

  const payloadActual = (): { reglas_visuales?: ReglaVisual[]; texto_cedar?: string } =>
    modoEditor === 'visual' ? { reglas_visuales: construirReglaVisual() } : { texto_cedar: textoCedar };

  const validar = async (): Promise<void> => {
    if (ocupado || typeof api.validarReglasAgente !== 'function') return;
    setOcupado(true);
    setError('');
    setMensajeOk('');
    try {
      const res = await api.validarReglasAgente(agentId, payloadActual());
      setValidacion(res);
      if (res.valida && modoEditor === 'visual') {
        setTextoCedar(res.texto_cedar);
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Validation failed.');
    } finally {
      setOcupado(false);
    }
  };

  const guardar = async (): Promise<void> => {
    if (ocupado || typeof api.guardarReglasAgente !== 'function') return;
    setOcupado(true);
    setError('');
    setMensajeOk('');
    try {
      const res = await api.guardarReglasAgente(agentId, payloadActual());
      setValidacion({ valida: true, errores: [], texto_cedar: res.version.texto_personalizado });
      setMensajeOk(`Saved version ${res.version.policy_set_version_id}.`);
      setRecarga((n) => n + 1);
      onActualizado();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Could not save rules.');
    } finally {
      setOcupado(false);
    }
  };

  const operadores =
    paramSeleccionado?.tipo === 'integer' || paramSeleccionado?.tipo === 'number'
      ? OPERADORES_NUMERICOS
      : OPERADORES_IGUALDAD;

  return (
    <Container
      data-testid="custom-rules-panel"
      header={
        <Header
          variant="h3"
          description="Create parameter-aware rules using the visual builder or Cedar editor. Every save creates an immutable version."
        >
          Custom rules & Cedar editor
        </Header>
      }
    >
      <div className="tabs" role="tablist" aria-label="Rule editor mode" style={{ marginBottom: 12 }}>
        <button
          type="button"
          role="tab"
          className="tab"
          aria-selected={modoEditor === 'visual'}
          data-testid="rules-mode-visual"
          onClick={() => setModoEditor('visual')}
        >
          Visual builder
        </button>
        <button
          type="button"
          role="tab"
          className="tab"
          aria-selected={modoEditor === 'cedar'}
          data-testid="rules-mode-cedar"
          onClick={() => setModoEditor('cedar')}
        >
          Cedar editor
        </button>
      </div>

      {modoEditor === 'visual' ? (
        <div data-testid="visual-rule-builder" style={{ display: 'grid', gap: 10 }}>
          <div
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}
          >
            <label className="gov-ui-field">
              Effect
              <select
                aria-label="Rule effect"
                data-testid="rule-effect-select"
                value={efecto}
                disabled={!puedeEditar}
                onChange={(e) => setEfecto(e.target.value as 'forbid' | 'permit')}
              >
                <option value="forbid">Deny (forbid)</option>
                <option value="permit">Allow (permit)</option>
              </select>
            </label>

            <label className="gov-ui-field">
              Principal
              <select
                aria-label="Rule principal"
                data-testid="rule-principal-select"
                value={principalTipo}
                disabled={!puedeEditar}
                onChange={(e) => setPrincipalTipo(e.target.value as 'cualquiera' | 'solo_workload' | 'rol')}
              >
                <option value="cualquiera">Any principal</option>
                <option value="solo_workload">Workload only (solo_workload)</option>
                <option value="rol">User role</option>
              </select>
            </label>

            {principalTipo === 'rol' ? (
              <label className="gov-ui-field">
                Role
                <input
                  aria-label="Role name"
                  value={rol}
                  disabled={!puedeEditar}
                  onChange={(e) => setRol(e.target.value)}
                />
              </label>
            ) : null}

            <label className="gov-ui-field">
              Scope
              <select
                aria-label="Rule scope"
                data-testid="rule-scope-select"
                value={alcance}
                disabled={!puedeEditar}
                onChange={(e) => setAlcance(e.target.value as 'tool' | 'clase')}
              >
                <option value="tool">Specific tool</option>
                <option value="clase">Tool class</option>
              </select>
            </label>

            {alcance === 'tool' ? (
              <label className="gov-ui-field">
                Tool
                <select
                  aria-label="Target tool"
                  data-testid="rule-tool-select"
                  value={toolId}
                  disabled={!puedeEditar}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setToolId(nextId);
                    const found = (datos?.tools_esquema ?? []).find((t) => t.tool_id === nextId);
                    setParametro(found?.parametros[0]?.nombre ?? '');
                  }}
                >
                  {(datos?.tools_esquema ?? []).map((t) => (
                    <option key={t.tool_id} value={t.tool_id}>
                      {t.nombre}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="gov-ui-field">
                Class
                <select
                  aria-label="Tool class"
                  value={clase}
                  disabled={!puedeEditar}
                  onChange={(e) => setClase(e.target.value as ClaseTool)}
                >
                  <option value="lectura">Read</option>
                  <option value="escritura">Write</option>
                  <option value="destructiva_o_critica">Destructive / Critical</option>
                </select>
              </label>
            )}
          </div>

          {alcance === 'tool' && (toolSeleccionada?.parametros.length ?? 0) > 0 ? (
            <div
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}
            >
              <label className="gov-ui-field">
                Parameter
                <select
                  aria-label="Rule parameter"
                  data-testid="rule-param-select"
                  value={parametro}
                  disabled={!puedeEditar}
                  onChange={(e) => setParametro(e.target.value)}
                >
                  {(toolSeleccionada?.parametros ?? []).map((p) => (
                    <option key={p.nombre} value={p.nombre}>
                      {p.nombre} ({p.tipo})
                    </option>
                  ))}
                </select>
              </label>

              <label className="gov-ui-field">
                Operator
                <select
                  aria-label="Rule operator"
                  data-testid="rule-operator-select"
                  value={operador}
                  disabled={!puedeEditar}
                  onChange={(e) => setOperador(e.target.value as typeof operador)}
                >
                  {operadores.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
              </label>

              <label className="gov-ui-field">
                Value
                <input
                  aria-label="Rule value"
                  data-testid="rule-value-input"
                  value={valor}
                  disabled={!puedeEditar}
                  onChange={(e) => setValor(e.target.value)}
                />
              </label>
            </div>
          ) : null}

          <label className="gov-ui-field">
            Reason
            <input
              aria-label="Rule reason"
              data-testid="rule-reason-input"
              value={motivo}
              disabled={!puedeEditar}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </label>
        </div>
      ) : (
        <div data-testid="cedar-rule-editor">
          <label className="gov-ui-field">
            Cedar policies (validated against discovered tool schemas)
            <textarea
              aria-label="Cedar policy editor"
              data-testid="cedar-editor-textarea"
              rows={8}
              style={{ width: '100%', fontFamily: 'monospace' }}
              value={textoCedar}
              disabled={!puedeEditar}
              onChange={(e) => setTextoCedar(e.target.value)}
            />
          </label>
        </div>
      )}

      {puedeEditar ? (
        <div className="gov-control__actions" style={{ marginTop: 10 }}>
          <Button data-testid="validate-rules-button" disabled={ocupado} onClick={() => void validar()}>
            Validate
          </Button>
          <Button
            variant="primary"
            data-testid="save-rules-button"
            loading={ocupado}
            onClick={() => void guardar()}
          >
            Save rules
          </Button>
        </div>
      ) : null}

      {validacion && !validacion.valida ? (
        <Alert type="error" data-testid="rules-validation-errors">
          {validacion.errores.join(' · ')}
        </Alert>
      ) : null}
      {validacion && validacion.valida && !mensajeOk ? (
        <Alert type="success" data-testid="rules-validation-ok">
          Cedar validation passed.
        </Alert>
      ) : null}
      {mensajeOk ? (
        <Alert type="success" data-testid="rules-save-ok">
          {mensajeOk}
        </Alert>
      ) : null}
      {error ? (
        <Alert type="error" data-testid="rules-error">
          {error}
        </Alert>
      ) : null}

      {(datos?.versiones.length ?? 0) > 0 ? (
        <div style={{ marginTop: 14 }} data-testid="rules-versions-list">
          <strong>Rule versions</strong>
          <ul>
            {(datos?.versiones ?? []).map((v) => (
              <li key={v.policy_set_version_id} data-testid="rules-version-item">
                <code>{v.policy_set_version_id}</code> · {formatAuthor(v.autor)} ·{' '}
                {v.creada_en ? <Timestamp iso={v.creada_en} /> : '—'}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Container>
  );
}
