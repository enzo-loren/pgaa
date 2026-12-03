// #ai-dlc-gov
// Catálogo, comparación de esquemas y edición de tools (BR1.3, BR1.5, BR10.1, BR10.2).
import { interfaceCopy } from '../../format/interfaceCopy';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Alert as Alert } from '../../ui/legacy-primitives';
import { Button as Button } from '../../ui/legacy-primitives';
import { Container as Container } from '../../ui/legacy-primitives';
import { Header as Header } from '../../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../../ui/legacy-primitives';
import { ApiError } from '../../api/client';
import type { ClaseTool, SupervisionTool, ToolAgente } from '../../api/tipos';
import { esOperador, useConsola } from '../../app/contexto';
import { TableSkeleton, Timestamp } from '../../ui';

const clases: ClaseTool[] = ['lectura', 'escritura', 'destructiva_o_critica', 'sin_clasificar'];
const estados: ToolAgente['estado_aprobacion'][] = ['aprobada', 'pendiente_revision', 'no_aprobada'];
const supervisiones: SupervisionTool[] = ['autonoma', 'notificar', 'requiere_aprobacion'];
const nombreClase: Record<ClaseTool, string> = interfaceCopy.tools.classification;
const nombreEstado: Record<ToolAgente['estado_aprobacion'], string> =
  interfaceCopy.tools.approvalStatusLabels;
const nombreSupervision: Record<SupervisionTool, string> = interfaceCopy.tools.supervisionLabels;
const calculada: Record<ClaseTool, SupervisionTool> = {
  lectura: 'autonoma',
  escritura: 'notificar',
  destructiva_o_critica: 'requiere_aprobacion',
  sin_clasificar: 'requiere_aprobacion',
};

export function SuggestedBadge(): ReactNode {
  return (
    <span
      className="pill mini pill-outlined gov-insignia gov-insignia--sugerida"
      title={interfaceCopy.tools.thePlatformClassifiedThisToolByName}
    >
      {interfaceCopy.tools.suggested}
    </span>
  );
}

export function SchemaChangedBadge(): ReactNode {
  return (
    <span
      className="pill mini gov-insignia gov-insignia--cambio"
      data-status="filtered"
      aria-label={interfaceCopy.tools.warningSchemaChanged}
    >
      {interfaceCopy.tools.schemaChanged}
    </span>
  );
}

function propiedades(esquema: Record<string, unknown> | undefined): Record<string, unknown> {
  const raiz = esquema?.properties;
  return raiz && typeof raiz === 'object' ? (raiz as Record<string, unknown>) : {};
}

export function SchemaViewer({ esquema }: { esquema?: Record<string, unknown> }): ReactNode {
  const [mostrarJson, setMostrarJson] = useState(false);
  const campos = propiedades(esquema);
  const requeridos = Array.isArray(esquema?.required) ? esquema.required : [];
  return (
    <section aria-label={interfaceCopy.tools.toolParameters} data-testid="schema-viewer">
      <h3 id="schema-viewer-title">{interfaceCopy.tools.parameters}</h3>
      {Object.keys(campos).length ? (
        <ul>
          {Object.entries(campos).map(([nombre, campo]) => {
            const tipo =
              campo && typeof campo === 'object'
                ? (campo as Record<string, unknown>).type
                : interfaceCopy.tools.noType;
            return (
              <li key={nombre}>
                <strong>{nombre}</strong> · {String(tipo)} ·{' '}
                {requeridos.includes(nombre) ? interfaceCopy.tools.required : interfaceCopy.tools.optional}
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{interfaceCopy.tools.thisToolHasNoDeclaredParameters}</p>
      )}
      <Button data-testid="schema-viewer-json-button" onClick={() => setMostrarJson((abierto) => !abierto)}>
        {mostrarJson ? interfaceCopy.tools.hideJson : interfaceCopy.tools.viewJson}
      </Button>
      {mostrarJson ? <pre className="op-pre gov-codigo">{JSON.stringify(esquema ?? {}, null, 2)}</pre> : null}
    </section>
  );
}

export function SchemaDiff({
  anterior,
  actual,
}: {
  anterior?: Record<string, unknown>;
  actual?: Record<string, unknown>;
}): ReactNode {
  const previos = propiedades(anterior);
  const vigentes = propiedades(actual);
  const nombres = new Set([...Object.keys(previos), ...Object.keys(vigentes)]);
  const cambios = [...nombres].flatMap((nombre) => {
    if (!(nombre in previos)) return [interfaceCopy.tools.parameterAdded(nombre)];
    if (!(nombre in vigentes)) return [interfaceCopy.tools.parameterRemoved(nombre)];
    const tipoAntes = (previos[nombre] as Record<string, unknown>)?.type;
    const tipoAhora = (vigentes[nombre] as Record<string, unknown>)?.type;
    return tipoAntes !== tipoAhora
      ? [interfaceCopy.tools.parameterTypeChanged(nombre, String(tipoAntes), String(tipoAhora))]
      : [];
  });
  return (
    <section data-testid="schema-diff" aria-label={interfaceCopy.tools.schemaDiff}>
      <h3>{interfaceCopy.tools.changesFromThePreviousVersion}</h3>
      {cambios.length ? (
        <ul>
          {cambios.map((cambio) => (
            <li key={cambio}>{cambio}</li>
          ))}
        </ul>
      ) : (
        <p>{interfaceCopy.tools.noParameterChanges}</p>
      )}
    </section>
  );
}

function EditToolForm({
  agenteId,
  tool,
  guardar,
}: {
  agenteId: string;
  tool: ToolAgente;
  guardar: (actualizada: ToolAgente) => void;
}): ReactNode {
  const { api } = useConsola();
  const [clase, setClase] = useState(tool.clase);
  const [estado, setEstado] = useState(tool.estado_aprobacion);
  const [supervision, setSupervision] = useState(tool.supervision);
  const [supervisionTocada, setSupervisionTocada] = useState(false);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const supervisionActual = supervisionTocada ? supervision : calculada[clase];
  const enviar = async (): Promise<void> => {
    setGuardando(true);
    setError('');
    const cambios: Parameters<typeof api.editarTool>[2] = { revisada: true };
    if (clase !== tool.clase) cambios.clase = clase;
    if (estado !== tool.estado_aprobacion) cambios.estado_aprobacion = estado;
    if (supervisionTocada && supervision !== tool.supervision) cambios.supervision = supervision;
    try {
      guardar(await api.editarTool(agenteId, tool.tool_id, cambios));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : interfaceCopy.tools.saveFailedFallback);
    } finally {
      setGuardando(false);
    }
  };
  return (
    <div data-testid="edit-tool-form" className="gov-tools-edit-form">
      <h3>{interfaceCopy.tools.reviewTool}</h3>
      <SpaceBetween size="s">
        <div className="field-group">
          <label className="field-label">
            {interfaceCopy.tools.class}{' '}
            <select
              className="field-select op-select"
              data-testid="edit-tool-class"
              value={clase}
              onChange={(event) => setClase(event.target.value as ClaseTool)}
            >
              {clases.map((valor) => (
                <option key={valor} value={valor}>
                  {nombreClase[valor]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!tool.clase_confirmada ? (
          <Button data-testid="edit-tool-confirm-suggested" onClick={() => setClase(tool.clase)}>
            {interfaceCopy.tools.confirmSuggestedClass}
          </Button>
        ) : null}
        <div className="field-group">
          <label className="field-label">
            {interfaceCopy.tools.approvalStatus}{' '}
            <select
              className="field-select op-select"
              data-testid="edit-tool-state"
              value={estado}
              onChange={(event) => setEstado(event.target.value as ToolAgente['estado_aprobacion'])}
            >
              {estados.map((valor) => (
                <option key={valor} value={valor}>
                  {nombreEstado[valor]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="field-group">
          <label className="field-label">
            {interfaceCopy.tools.supervision}{' '}
            <select
              id="edit-tool-supervision"
              className="field-select op-select"
              data-testid="edit-tool-supervision"
              value={supervisionActual}
              onChange={(event) => {
                setSupervision(event.target.value as SupervisionTool);
                setSupervisionTocada(true);
              }}
            >
              {supervisiones.map((valor) => (
                <option key={valor} value={valor}>
                  {nombreSupervision[valor]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="micro muted">{interfaceCopy.tools.calculatedFromTheClassAndPresetChange}</p>
        {error ? (
          <Alert type="error" data-testid="edit-tool-error">
            {error}
          </Alert>
        ) : null}
        <div className="modal-actions">
          <Button
            variant="primary"
            data-testid="edit-tool-save-button"
            disabled={guardando}
            onClick={() => void enviar()}
          >
            {guardando ? interfaceCopy.tools.saving : interfaceCopy.tools.saveChanges}
          </Button>
        </div>
      </SpaceBetween>
    </div>
  );
}

function ToolDetailDrawer({
  agenteId,
  tool,
  operador,
  cerrar,
  guardar,
}: {
  agenteId: string;
  tool: ToolAgente;
  operador: boolean;
  cerrar: () => void;
  guardar: (actualizada: ToolAgente) => void;
}): ReactNode {
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    cerrarRef.current?.focus();
    const tecla = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cerrar();
        return;
      }
      if (event.key !== 'Tab') return;
      const elementos = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]',
      );
      if (!elementos?.length) return;
      const primero = elementos[0];
      const ultimo = elementos[elementos.length - 1];
      if (event.shiftKey && document.activeElement === primero) {
        event.preventDefault();
        ultimo.focus();
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault();
        primero.focus();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [cerrar]);
  const versiones = tool.versiones ?? [];
  const vigente =
    versiones.find((version) => version.schema_version_id === tool.version_esquema) ?? versiones.at(-1);
  const anterior = versiones.length > 1 ? versiones[versiones.length - 2] : undefined;
  return (
    <>
      <div className="scrim gov-panel__fondo" data-testid="tool-detail-backdrop" onClick={cerrar} />
      <aside
        ref={dialogRef}
        className="drawer gov-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tool-detail-title"
        data-testid="tool-detail-drawer"
      >
        <header className="drawer-header gov-panel__cabecera">
          <div>
            <div className="drawer-label">{interfaceCopy.catalogTools.detailsEyebrow}</div>
            <h2 id="tool-detail-title">{tool.nombre}</h2>
          </div>
          <Button ref={cerrarRef} data-testid="tool-detail-close-button" onClick={cerrar}>
            {interfaceCopy.tools.close}
          </Button>
        </header>
        <div className="drawer-body gov-panel__cuerpo">
          <SpaceBetween size="l">
            <SchemaViewer esquema={vigente?.esquema ?? tool.esquema ?? undefined} />
            {anterior ? (
              <SchemaDiff
                anterior={anterior.esquema}
                actual={vigente?.esquema ?? tool.esquema ?? undefined}
              />
            ) : (
              <p className="small muted">{interfaceCopy.tools.thereIsOnlyOneVersionOfThis}</p>
            )}
            {operador ? <EditToolForm agenteId={agenteId} tool={tool} guardar={guardar} /> : null}
          </SpaceBetween>
        </div>
      </aside>
    </>
  );
}

export function ToolsTable({
  tools,
  abrir,
}: {
  tools: ToolAgente[];
  abrir: (tool: ToolAgente) => void;
}): ReactNode {
  return (
    <div className="table-scroll gov-tabla-scroll">
      <table className="table gov-tabla" aria-label={interfaceCopy.tools.agentTools}>
        <thead>
          <tr>
            <th scope="col">{interfaceCopy.tools.name}</th>
            <th scope="col">{interfaceCopy.tools.class}</th>
            <th scope="col">{interfaceCopy.tools.approval}</th>
            <th scope="col">{interfaceCopy.tools.supervision}</th>
            <th scope="col">{interfaceCopy.tools.throughGateway}</th>
            <th scope="col">{interfaceCopy.tools.lastUsedUtc}</th>
          </tr>
        </thead>
        <tbody>
          {tools.map((tool) => {
            const approvalTone =
              tool.estado_aprobacion === 'aprobada'
                ? 'allowed'
                : tool.estado_aprobacion === 'no_aprobada'
                  ? 'blocked'
                  : 'pending';
            return (
              <tr key={tool.tool_id}>
                <td>
                  <div className="gov-tool-cell-inline">
                    <Button
                      variant="inline-link"
                      className="row-link"
                      data-testid="tool-detail-open-button"
                      ariaLabel={interfaceCopy.tools.viewDetails(tool.nombre)}
                      onClick={() => abrir(tool)}
                    >
                      {tool.nombre}
                    </Button>
                    {tool.esquema_cambiado ? <SchemaChangedBadge /> : null}
                  </div>
                </td>
                <td>
                  <div className="gov-tool-cell-inline">
                    <span>{nombreClase[tool.clase]}</span>
                    {!tool.clase_confirmada ? <SuggestedBadge /> : null}
                  </div>
                </td>
                <td>
                  <span className="pill mini" data-status={approvalTone}>
                    {nombreEstado[tool.estado_aprobacion]}
                  </span>
                </td>
                <td>{nombreSupervision[tool.supervision]}</td>
                <td>
                  {tool.centralizada ? (
                    <span className="pill mini" data-status="allowed" data-testid="tool-gate-status">
                      Centralized (MCP)
                    </span>
                  ) : !tool.ultimo_uso && !tool.descubierta_en ? (
                    <span className="pill mini" data-status="pending" data-testid="tool-gate-status">
                      Not observed
                    </span>
                  ) : (
                    <span className="pill mini" data-status="outside" data-testid="tool-gate-status">
                      Outside gate (A only)
                    </span>
                  )}
                </td>
                <td className="nowrap">
                  {tool.ultimo_uso ? (
                    <Timestamp iso={tool.ultimo_uso} />
                  ) : tool.descubierta_en ? (
                    <Timestamp iso={tool.descubierta_en} />
                  ) : (
                    interfaceCopy.tools.noData
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ToolsPanel({ agentId }: { agentId: string }): ReactNode {
  const { api, principal } = useConsola();
  const [tools, setTools] = useState<ToolAgente[] | null>(null);
  const [error, setError] = useState('');
  const [seleccionada, setSeleccionada] = useState<ToolAgente | null>(null);
  const [guardada, setGuardada] = useState(false);
  const operador = esOperador(principal);
  const elementoDisparador = useRef<HTMLElement | null>(null);
  useEffect(() => {
    let vigente = true;
    api
      .listarTools(agentId, false)
      .then((pagina) => {
        if (vigente) setTools(pagina.items);
      })
      .catch(() => {
        if (vigente) setError(interfaceCopy.tools.loadFailedFallback);
      });
    return () => {
      vigente = false;
    };
  }, [api, agentId]);
  const abrir = async (tool: ToolAgente): Promise<void> => {
    elementoDisparador.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSeleccionada(tool);
    try {
      const pagina = await api.listarTools(agentId, true);
      const completa = pagina.items.find((item) => item.tool_id === tool.tool_id);
      if (completa) setSeleccionada((actual) => (actual === tool ? completa : actual));
    } catch {
      /* el resumen ya permite revisar la tool; un error de detalle no oculta el catálogo */
    }
  };
  const cerrar = useCallback((): void => {
    setSeleccionada(null);
    requestAnimationFrame(() => elementoDisparador.current?.focus());
  }, []);
  const guardar = (actualizada: ToolAgente): void => {
    setTools((anteriores) =>
      (anteriores ?? []).map((tool) => (tool.tool_id === actualizada.tool_id ? actualizada : tool)),
    );
    setSeleccionada(actualizada);
    setGuardada(true);
  };
  return (
    <Container
      data-testid="tools-panel"
      header={<Header variant="h2">{interfaceCopy.tools.whichToolsDidThisAgentDeclare}</Header>}
    >
      <SpaceBetween size="s">
        {guardada ? (
          <Alert type="success">{interfaceCopy.tools.changesSavedTheyTakeEffectWithin10}</Alert>
        ) : null}
        {error ? <Alert type="error">{error}</Alert> : null}
        {tools === null && !error ? (
          <TableSkeleton
            testId="tools-loading"
            label={interfaceCopy.catalogTools.loadingTools}
            rows={4}
            columns={[
              { label: interfaceCopy.catalogTools.colTool, width: 'md' },
              { label: interfaceCopy.catalogTools.colClass, width: 'xs' },
              { label: interfaceCopy.catalogTools.colApproval, pill: true, width: 'sm' },
              { label: interfaceCopy.catalogTools.colExecution, pill: true, width: 'sm' },
              { label: '', width: 'xs' },
            ]}
          />
        ) : null}
        {tools?.length === 0 ? (
          <div className="empty-state gov-tools-empty" role="status">
            <div className="empty-icon" aria-hidden="true">
              <svg className="icon" width="22" height="22" viewBox="0 0 24 24" fill="none">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 5 5" />
              </svg>
            </div>
            <h3>{interfaceCopy.tools.thisAgentHasNotDeclaredAnyTools}</h3>
            <p>{interfaceCopy.tools.toolsAppearAutomaticallyWhenTheAgentSends}</p>
          </div>
        ) : null}
        {tools?.length ? (
          <ToolsTable
            tools={[...tools].sort(
              (a, b) =>
                Number(b.esquema_cambiado) - Number(a.esquema_cambiado) || a.nombre.localeCompare(b.nombre),
            )}
            abrir={(tool) => {
              setGuardada(false);
              void abrir(tool);
            }}
          />
        ) : null}
      </SpaceBetween>
      {seleccionada ? (
        <ToolDetailDrawer
          agenteId={agentId}
          tool={seleccionada}
          operador={operador}
          cerrar={cerrar}
          guardar={guardar}
        />
      ) : null}
    </Container>
  );
}
