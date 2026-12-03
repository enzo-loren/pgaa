// #ai-dlc-gov
// Cliente de la API de la consola (C3). Manda el token de acceso, lee los errores con el formato
// {"error": {"type", "code", "message"}} y, ante un 401, renueva la sesión una vez antes de pedir iniciar sesión.
import { interfaceCopy } from '../format/interfaceCopy';
import type {
  AgenteAlta,
  ConsumoAgente,
  AgenteConCredenciales,
  AltaCreada,
  CredencialEmitida,
  DetalleDecision,
  FiltrosAuditoria,
  FiltrosFlujo,
  GastoAgente,
  ResultadoBusquedaAuditoria,
  ResultadoPruebaInmutabilidad,
  VersionAgenteHistorica,
  VersionReglasHistorica,
  TotalesGasto,
  PaginaAgentes,
  PaginaCatalogoTools,
  PaginaOpcionesAgentes,
  PaginaFlujo,
  ReglasAgenteRespuesta,
  ReglaVisual,
  ResultadoEscaneoAws,
  ResultadoValidacionReglas,
  ToolAgente,
  TarjetaGobernanza,
  Transaccion,
  AlertaControl,
  AprobacionEstado,
  AprobacionSolicitud,
  CambioAdministrativo,
  LimiteAgente,
  ResultadoSimulacionPreset,
  TarifaModelo,
  OpcionesAltaAgente,
  VersionReglasAgente,
} from './tipos';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly campo: string | null = null,
  ) {
    super(message);
  }
}

export interface FuenteDeToken {
  getAccessToken(): Promise<string | null>;
  refresh(): Promise<string | null>;
}

const copy = interfaceCopy.apiErrors;
const MENSAJES_POR_ESTADO: Readonly<Record<number, string>> = copy.httpStatuses;
const ERROR_MESSAGES: Readonly<Record<string, string>> = copy.codes;

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function comoTexto(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.length > 0 ? valor : undefined;
}

function normalizarCambioAdministrativo(raw: Record<string, unknown>): CambioAdministrativo {
  const admin = esRegistro(raw.admin) ? raw.admin : undefined;
  const resultado = esRegistro(raw.resultado) ? raw.resultado : undefined;
  const horaAdmin = comoTexto(raw.hora_admin);
  const estadoHttp =
    typeof raw.estado_http === 'number'
      ? raw.estado_http
      : typeof resultado?.http_status === 'number'
        ? resultado.http_status
        : undefined;
  return {
    registro_id: comoTexto(raw.registro_id) ?? '',
    accion: comoTexto(raw.accion) ?? comoTexto(admin?.accion) ?? '',
    objeto: comoTexto(raw.objeto) ?? comoTexto(admin?.objeto) ?? comoTexto(raw.objeto_admin) ?? '',
    hora: comoTexto(raw.hora) ?? comoTexto(raw.inicio) ?? horaAdmin?.split('#')[0] ?? '',
    actor: comoTexto(raw.actor) ?? comoTexto(admin?.actor) ?? '',
    ...(estadoHttp !== undefined ? { estado_http: estadoHttp } : {}),
    antes: esRegistro(raw.antes)
      ? raw.antes
      : esRegistro(admin?.valor_anterior)
        ? admin.valor_anterior
        : undefined,
    despues: esRegistro(raw.despues)
      ? raw.despues
      : esRegistro(admin?.valor_nuevo)
        ? admin.valor_nuevo
        : undefined,
  };
}

function validationText(detail: string): string {
  if (/^(?:is required|es obligatorio)\b/.test(detail)) return copy.required;
  const length = /^(?:cannot exceed|no puede superar) (\d+) (?:characters|caracteres)$/.exec(detail)?.[1];
  if (length) return copy.maxLength(length);
  const maximum = /^(?:must be an integer between 1 and|debe ser un entero entre 1 y) (\d+)$/.exec(
    detail,
  )?.[1];
  if (maximum) return copy.wholeNumber(maximum);
  return copy.invalid;
}

async function leerError(respuesta: Response): Promise<ApiError> {
  let cuerpo: unknown;
  try {
    cuerpo = await respuesta.json();
  } catch {
    cuerpo = null;
  }
  const error = (cuerpo as { error?: { code?: unknown; message?: unknown } } | null)?.error;
  const code = typeof error?.code === 'string' ? error.code : `http_${respuesta.status}`;
  const fieldMatch =
    code === 'gov_validation_failed' && typeof error?.message === 'string'
      ? /^([a-z_][a-z_0-9]*):\s*(.*)$/i.exec(error.message)
      : null;
  const field = fieldMatch?.[1] ?? null;
  const validationMessage = fieldMatch?.[2];
  const message =
    code === 'gov_validation_failed'
      ? field
        ? validationText(validationMessage ?? '')
        : copy.invalidRequest
      : ((Object.hasOwn(ERROR_MESSAGES, code) ? ERROR_MESSAGES[code] : undefined) ??
        MENSAJES_POR_ESTADO[respuesta.status] ??
        copy.httpError(respuesta.status));
  return new ApiError(respuesta.status, code, message, field);
}

export class ApiClient {
  constructor(
    private readonly apiUrl: string,
    private readonly sesion: FuenteDeToken,
    private readonly alPerderSesion: () => void,
    private readonly fetcher: typeof fetch = (...args) => window.fetch(...args),
  ) {}

  private async llamar(
    metodo: string,
    ruta: string,
    cuerpo?: unknown,
    reintento = false,
    cabeceras: Record<string, string> = {},
  ): Promise<Response> {
    const token = reintento ? await this.sesion.refresh() : await this.sesion.getAccessToken();
    if (!token) {
      this.alPerderSesion();
      throw new ApiError(401, 'gov_unauthorized', MENSAJES_POR_ESTADO[401]);
    }
    let respuesta: Response;
    try {
      respuesta = await this.fetcher(`${this.apiUrl}/v1${ruta}`, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...cabeceras,
        },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      });
    } catch {
      throw new ApiError(0, 'gov_network', copy.network);
    }
    if (respuesta.status === 401 && !reintento) return this.llamar(metodo, ruta, cuerpo, true, cabeceras);
    if (respuesta.status === 401) this.alPerderSesion();
    return respuesta;
  }

  private async json<T>(
    metodo: string,
    ruta: string,
    cuerpo?: unknown,
    cabeceras: Record<string, string> = {},
  ): Promise<T> {
    const respuesta = await this.llamar(metodo, ruta, cuerpo, false, cabeceras);
    if (!respuesta.ok) throw await leerError(respuesta);
    return (await respuesta.json()) as T;
  }

  private async sinCuerpo(metodo: string, ruta: string): Promise<void> {
    const respuesta = await this.llamar(metodo, ruta);
    if (!respuesta.ok) throw await leerError(respuesta);
  }

  listarAgentes(limite: number, cursor?: string | null): Promise<PaginaAgentes> {
    const consulta = new URLSearchParams({ limit: String(limite) });
    if (cursor) consulta.set('cursor', cursor);
    return this.json('GET', `/agentes?${consulta.toString()}`);
  }

  listarGastoAgentes(cursor?: string): Promise<{ items: GastoAgente[]; next_cursor: string | null }> {
    const consulta = new URLSearchParams({ limit: '50', vista: 'gasto' });
    if (cursor) consulta.set('cursor', cursor);
    return this.json('GET', `/agentes?${consulta}`);
  }

  paginaDirectorio(cursor: string | null, orden: 'nombre' | 'estado', query: string): Promise<PaginaAgentes> {
    const params = new URLSearchParams({ limit: '25', orden, q: query });
    if (cursor) params.set('cursor', cursor);
    return this.json('GET', `/agentes?${params}`);
  }

  paginaGasto(
    cursor: string | null,
    orden: 'costo' | 'solicitudes',
    query: string,
  ): Promise<{
    items: GastoAgente[];
    next_cursor: string | null;
    total?: number;
    totales?: TotalesGasto;
  }> {
    const params = new URLSearchParams({ limit: '25', vista: 'gasto', orden, q: query });
    if (cursor) params.set('cursor', cursor);
    return this.json('GET', `/agentes?${params}`);
  }

  listarOpcionesAgentes(
    limite: number,
    cursor?: string | null,
    query?: string,
  ): Promise<PaginaOpcionesAgentes> {
    const consulta = new URLSearchParams({ limit: String(limite) });
    if (cursor) consulta.set('cursor', cursor);
    if (query) consulta.set('q', query);
    return this.json('GET', `/agentes/opciones?${consulta.toString()}`);
  }

  obtenerAgente(agentId: string): Promise<AgenteConCredenciales> {
    return this.json('GET', `/agentes/${encodeURIComponent(agentId)}`);
  }

  listarCatalogoTools(limite = 50, cursor?: string | null): Promise<PaginaCatalogoTools> {
    const consulta = new URLSearchParams({ limit: String(limite) });
    if (cursor) consulta.set('cursor', cursor);
    return this.json('GET', `/tools?${consulta.toString()}`);
  }

  listarTools(
    agentId: string,
    incluirEsquema = false,
  ): Promise<{ items: ToolAgente[]; next_cursor: string | null }> {
    const consulta = new URLSearchParams({ limit: '128', incluir_esquema: String(incluirEsquema) });
    return this.json('GET', `/agentes/${encodeURIComponent(agentId)}/tools?${consulta.toString()}`);
  }

  editarTool(
    agentId: string,
    toolId: string,
    cambios: Partial<Pick<ToolAgente, 'clase' | 'estado_aprobacion' | 'supervision'>> & { revisada?: true },
  ): Promise<ToolAgente> {
    return this.json(
      'PATCH',
      `/agentes/${encodeURIComponent(agentId)}/tools/${encodeURIComponent(toolId)}`,
      cambios,
    );
  }

  obtenerConsumo(agentId: string, periodo: 'dia' | 'mes'): Promise<ConsumoAgente> {
    const consulta = new URLSearchParams({ periodo });
    return this.json('GET', `/agentes/${encodeURIComponent(agentId)}/consumo?${consulta.toString()}`);
  }

  obtenerTarjeta(agentId: string): Promise<TarjetaGobernanza> {
    return this.json('GET', `/agentes/${encodeURIComponent(agentId)}/tarjeta`);
  }

  crearAgente(alta: AgenteAlta): Promise<AltaCreada> {
    return this.json('POST', '/agentes', alta);
  }

  listarModelosAlta(): Promise<OpcionesAltaAgente> {
    return this.json('GET', '/modelos');
  }

  /** Emite un agent_token nuevo para rotar (BR3.1). El token viene solo en esta respuesta. */
  emitirCredencial(agentId: string): Promise<CredencialEmitida> {
    return this.json('POST', `/agentes/${encodeURIComponent(agentId)}/credenciales`);
  }

  /** Revoca una credencial (BR3.3); responde 204 también si ya estaba revocada. */
  revocarCredencial(agentId: string, credentialId: string): Promise<void> {
    return this.sinCuerpo(
      'DELETE',
      `/agentes/${encodeURIComponent(agentId)}/credenciales/${encodeURIComponent(credentialId)}`,
    );
  }

  /** Detalle técnico de una decisión (BR7.3); 404 si no existe o venció en el índice. */
  obtenerRegistro(registroId: string): Promise<DetalleDecision> {
    return this.json('GET', `/registros/${encodeURIComponent(registroId)}`);
  }

  obtenerTransaccion(traceId: string): Promise<Transaccion> {
    return this.json('GET', `/transacciones/${encodeURIComponent(traceId)}`);
  }

  cambiarControlAgente(
    agentId: string,
    version: string,
    cambios: {
      modo?: 'activo' | 'descubrimiento' | 'suspendido' | 'reactivar';
      responsable?: string;
      modelos_permitidos?: string[];
    },
  ): Promise<Record<string, unknown>> {
    return this.json('PATCH', `/agentes/${encodeURIComponent(agentId)}/control`, cambios, {
      'If-Match': version,
    });
  }

  listarLimites(agentId: string): Promise<{ items: LimiteAgente[] }> {
    return this.json('GET', `/agentes/${encodeURIComponent(agentId)}/limites`);
  }

  fijarLimite(
    agentId: string,
    limite: Pick<LimiteAgente, 'tipo' | 'periodo' | 'valor' | 'accion' | 'user_id'>,
  ): Promise<LimiteAgente> {
    return this.json('PUT', `/agentes/${encodeURIComponent(agentId)}/limites`, limite);
  }

  listarAlertas(
    opciones: { agentId?: string; cursor?: string | null; limite?: number } = {},
  ): Promise<{ items: AlertaControl[]; next_cursor: string | null }> {
    const consulta = new URLSearchParams({ limit: String(opciones.limite ?? 50) });
    if (opciones.agentId) consulta.set('agent_id', opciones.agentId);
    if (opciones.cursor) consulta.set('cursor', opciones.cursor);
    return this.json('GET', `/alertas?${consulta.toString()}`);
  }

  async historialAgente(
    agentId: string,
    opciones: { cursor?: string | null; limite?: number } = {},
  ): Promise<{ items: CambioAdministrativo[]; next_cursor: string | null }> {
    const consulta = new URLSearchParams({ limit: String(opciones.limite ?? 50) });
    if (opciones.cursor) consulta.set('cursor', opciones.cursor);
    const res = await this.json<{ items?: Record<string, unknown>[]; next_cursor?: string | null }>(
      'GET',
      `/agentes/${encodeURIComponent(agentId)}/historial?${consulta.toString()}`,
    );
    return {
      items: (res.items ?? []).map(normalizarCambioAdministrativo),
      next_cursor: res.next_cursor ?? null,
    };
  }

  tarifasModelo(modelId: string): Promise<{ items: TarifaModelo[]; next_cursor: string | null }> {
    return this.json('GET', `/modelos/${encodeURIComponent(modelId)}/tarifa`);
  }

  editarTarifaModelo(
    modelId: string,
    tarifa: {
      vigente_desde: string;
      entrada_usd_1000: number;
      salida_usd_1000: number;
      version_esperada: string;
    },
  ): Promise<TarifaModelo> {
    return this.json('PUT', `/modelos/${encodeURIComponent(modelId)}/tarifa`, tarifa);
  }

  simularPreset(agentId: string, candidato: string): Promise<ResultadoSimulacionPreset> {
    return this.json('POST', `/agentes/${encodeURIComponent(agentId)}/simulaciones-preset`, {
      preset_candidato: candidato,
    });
  }

  editarAgente(
    agentId: string,
    cambios: { preset: string },
    versiones: { ifMatch: string; expectedRulesVersion: string },
  ): Promise<{ agent_id: string; preset: string; version_config: string }> {
    return this.json('PATCH', `/agentes/${encodeURIComponent(agentId)}`, cambios, {
      'If-Match': versiones.ifMatch,
      'X-Gov-Expected-Rules-Version': versiones.expectedRulesVersion,
    });
  }

  leerFlujoEnVivo(opciones: {
    despues?: string | null;
    limite?: number;
    registros?: string[];
    filtros?: FiltrosFlujo;
    history?: { from: string; to: string; before?: string };
  }): Promise<PaginaFlujo> {
    const consulta = new URLSearchParams({ limit: String(opciones.limite ?? 50) });
    if (opciones.history) {
      consulta.set('from', opciones.history.from);
      consulta.set('to', opciones.history.to);
      if (opciones.history.before) consulta.set('before', opciones.history.before);
    }
    if (opciones.despues) consulta.set('despues', opciones.despues);
    if (opciones.registros?.length) consulta.set('registros', opciones.registros.join(','));
    const filtros = opciones.filtros;
    if (filtros?.agentId) consulta.set('agent_id', filtros.agentId);
    if (filtros?.usuario) consulta.set('usuario', filtros.usuario);
    if (filtros?.estados.length) consulta.set('estado', filtros.estados.join(','));
    if (filtros?.canales.length) consulta.set('canal', filtros.canales.join(','));
    return this.json('GET', `/flujo-en-vivo?${consulta.toString()}`);
  }

  escanearCuentaAws(): Promise<ResultadoEscaneoAws> {
    return this.json('POST', '/descubrimiento/escanear', {});
  }

  listarAgentesDescubiertos(): Promise<ResultadoEscaneoAws> {
    return this.json('GET', '/descubrimiento/agentes');
  }

  obtenerReglasAgente(agentId: string): Promise<ReglasAgenteRespuesta> {
    return this.json('GET', `/agentes/${encodeURIComponent(agentId)}/reglas`);
  }

  validarReglasAgente(
    agentId: string,
    payload: { reglas_visuales?: ReglaVisual[]; texto_cedar?: string },
  ): Promise<ResultadoValidacionReglas> {
    return this.json('POST', `/agentes/${encodeURIComponent(agentId)}/reglas/validar`, payload);
  }

  guardarReglasAgente(
    agentId: string,
    payload: { reglas_visuales?: ReglaVisual[]; texto_cedar?: string },
  ): Promise<{ version: VersionReglasAgente }> {
    return this.json('PUT', `/agentes/${encodeURIComponent(agentId)}/reglas`, payload);
  }

  buscarTransacciones(filtros: FiltrosAuditoria = {}): Promise<ResultadoBusquedaAuditoria> {
    const consulta = new URLSearchParams();
    if (filtros.limit) consulta.set('limit', String(filtros.limit));
    if (filtros.cursor) consulta.set('cursor', filtros.cursor);
    if (filtros.traceId) consulta.set('trace_id', filtros.traceId);
    if (filtros.agentId) consulta.set('agent_id', filtros.agentId);
    if (filtros.usuario) consulta.set('usuario', filtros.usuario);
    if (filtros.from) consulta.set('from', filtros.from);
    if (filtros.to) consulta.set('to', filtros.to);
    if (filtros.modelo) consulta.set('modelo', filtros.modelo);
    if (filtros.tool) consulta.set('tool', filtros.tool);
    if (filtros.decision) consulta.set('decision', filtros.decision);
    if (filtros.canal) consulta.set('canal', filtros.canal);
    if (filtros.conexiones?.length) consulta.set('conexiones', filtros.conexiones.join(','));
    const qs = consulta.toString();
    return this.json('GET', `/auditoria/transacciones${qs ? `?${qs}` : ''}`);
  }

  obtenerVersionReglas(policySetVersionId: string): Promise<VersionReglasHistorica> {
    return this.json('GET', `/auditoria/versiones/reglas/${encodeURIComponent(policySetVersionId)}`);
  }

  obtenerVersionAgente(versionConfig: string): Promise<VersionAgenteHistorica> {
    return this.json('GET', `/auditoria/versiones/agente/${encodeURIComponent(versionConfig)}`);
  }

  probarInmutabilidad(registroId: string): Promise<ResultadoPruebaInmutabilidad> {
    return this.json('POST', `/evidencia/${encodeURIComponent(registroId)}/probar-inmutabilidad`, {});
  }

  listarAprobaciones(estado?: AprobacionEstado, limit = 50): Promise<{ items: AprobacionSolicitud[] }> {
    const consulta = new URLSearchParams({ limit: String(limit) });
    if (estado) consulta.set('estado', estado);
    return this.json('GET', `/aprobaciones?${consulta.toString()}`);
  }

  obtenerAprobacion(approvalId: string): Promise<AprobacionSolicitud> {
    return this.json('GET', `/aprobaciones/${encodeURIComponent(approvalId)}`);
  }

  aprobarSolicitud(approvalId: string, comentario = ''): Promise<AprobacionSolicitud> {
    return this.json('POST', `/aprobaciones/${encodeURIComponent(approvalId)}/aprobar`, { comentario });
  }

  rechazarSolicitud(approvalId: string, comentario = ''): Promise<AprobacionSolicitud> {
    return this.json('POST', `/aprobaciones/${encodeURIComponent(approvalId)}/rechazar`, { comentario });
  }
}
