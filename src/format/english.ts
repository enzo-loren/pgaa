// #ai-dlc-gov
export const decisionStatuses: Record<EstadoFila, string> = {
  permitido: 'Allowed',
  en_sombra: 'Would block',
  denegado: 'Blocked',
  filtrado: 'Filtered',
  limitado: 'Limited',
  pendiente: 'Pending',
  fuera_de_la_puerta: 'Outside gateway',
  sin_evidencia: 'No evidence',
};

export const deniedReasons: Record<string, string> = {
  credencial: 'credential',
  solicitud_invalida: 'invalid request',
  rol: 'role',
};

export const providerStatuses: Record<string, string> = {
  error_del_proveedor: 'Provider error',
  proveedor_sin_respuesta: 'Provider did not respond',
};

import type { CanalFlujo, EstadoFila, LimiteAgente, LiveFlowEvent, ModoAgente } from '../api/tipos';

export const agentModes: Record<ModoAgente, string> = {
  descubrimiento: 'Observe',
  activo: 'Enforce',
  suspendido: 'Paused',
  retirado: 'Retired',
};

export function agentModeLabel(mode: string): string {
  return Object.hasOwn(agentModes, mode) ? agentModes[mode as ModoAgente] : 'Unknown mode';
}

export const limitTypes: Record<LimiteAgente['tipo'], string> = {
  solicitudes: 'Requests',
  tokens: 'Tokens',
  presupuesto: 'Budget',
};

export const limitPeriods: Record<LimiteAgente['periodo'], string> = {
  minuto: 'Minute',
  dia: 'Day',
  mes: 'Month',
};

export const limitActions: Record<LimiteAgente['accion'], string> = {
  bloqueo: 'Block',
  throttle: 'Throttle requests',
  solo_alerta: 'Alert only',
};

export const activityChannels: Record<CanalFlujo, string> = { inferencia: 'Model', mcp: 'Tool' };
export function activityChannelLabel(channel: string | null): string {
  return channel && Object.hasOwn(activityChannels, channel)
    ? activityChannels[channel as CanalFlujo]
    : 'Unavailable';
}

export const legacyActivityChannels: Record<CanalFlujo, string> = { inferencia: 'Inference', mcp: 'MCP' };

export const activityFilterStatuses: Record<EstadoFila, string> = {
  ...decisionStatuses,
  pendiente: 'Needs approval',
  sin_evidencia: 'Not covered',
};

export const decisionComponents: Record<string, string> = {
  autenticacion: 'authentication',
  pii: 'personal data',
  cedar: 'authorization rules',
  guardrail: 'content guardrail',
  limite: 'request limit',
  presupuesto: 'budget',
  suspension: 'suspension',
  aprobacion: 'human approval',
};

export const decisionResults: Record<string, string> = {
  ALLOW: 'allowed',
  ALLOW_SHADOW: 'would allow',
  DENY: 'blocked',
  UNAUTHORIZED: 'rejected the credential',
  GUARDRAIL_INTERVENED: 'filtered',
  THROTTLED: 'limited',
  PENDING_APPROVAL: 'left pending approval',
  MASKED: 'masked',
  NO_APLICA: 'not applicable',
};

export const guardrailFilters: Readonly<Record<string, string>> = {
  PROMPT_ATTACK: 'Prompt attack',
  HATE: 'Hate',
  INSULTS: 'Insults',
  SEXUAL: 'Sexual content',
  VIOLENCE: 'Violence',
  MISCONDUCT: 'Misconduct',
  DENIED_TOPIC: 'Restricted topic',
};

export const personalDataTypes: Record<string, string> = { rut: 'RUT', correo: 'email', telefono: 'phone' };
export const workspaceLabels = {
  workspace: 'Workspace',
  overview: 'Overview',
  catalog: 'Catalog',
  activity: 'Activity',
  rules: 'Rules',
  models: 'Models',
  spending: 'Spending',
  approvals: 'Approvals',
  audit: 'Audit',
  agentDetails: 'Agent details',
  agentControls: 'Agent controls',
  controls: 'Controls',
  tools: 'Tools',
  close: 'Close',
  retry: 'Retry',
  agent: 'Agent',
  owner: 'Owner',
  allAgents: 'All agents',
} as const;

export const historyCopy = {
  instructions: 'Search by the time decisions were recorded.',
  start: 'From (UTC)',
  end: 'To (UTC)',
  search: 'Search history',
  loading: 'Loading history…',
  invalidRange: 'Choose a UTC start before the end, with both dates in the past.',
  loadFailed: 'Could not load activity history. Check the date range and try again.',
  empty: 'No decisions on this page.',
  next: 'Older results',
} as const;

export const decisionCopy = {
  decisions: 'Decisions',
  context: 'Evaluated context',
  noContext: 'This decision did not evaluate context',
  evidence: 'Evidence record (JSON)',
  evidenceHelp: 'Copy the original JSON to inspect captured content and exact evidence values.',
  copy: 'Copy original JSON',
  copied: 'JSON copied',
  transactionFailed: 'Could not read the transaction associated with this request.',
} as const;

export const controlCopy = {
  loadAgent: 'Could not load the agent',
  loadAgents: 'Could not load agents',
  loadUsage: 'Could not load the usage summary',
  loadControls: 'Could not load control data',
  loadSpending: 'Could not load spending data',
  noMatchingAgents: 'No matching agents',
  spendingSearchEmpty: 'No matching agents. Try a different name or team.',
  searchSpending: 'Search spending agents',
  searchRules: 'Search agents for rules',
  aboutSpending: 'About spending',
  aboutRules: 'How rules work',
  manageRules: 'Manage rules',
  manageControls: 'Manage controls →',
  byAgent: 'By agent',
  byModel: 'By model',
} as const;

const actions: Record<string, string> = {
  activar: 'Agent activated',
  suspender_agente: 'Agent paused',
  crear_agente: 'Agent created',
  editar_agente: 'Agent updated',
  cambiar_modo: 'Mode changed',
  guardar_reglas: 'Rules updated',
  crear_regla: 'Rule created',
  emitir_credencial: 'Credential issued',
  revocar_credencial: 'Credential revoked',
  editar_tool: 'Tool updated',
  editar_control: 'Controls updated',
  editar_tarifa: 'Rate updated',
  fijar_limite: 'Limit set',
  eliminar_limite: 'Limit removed',
  aprobar_solicitud: 'Approval granted',
  rechazar_solicitud: 'Approval rejected',
  acceso_denegado: 'Access denied',
  cambiar_perfil_telemetria: 'Telemetry profile updated',
  escanear_cuenta_aws: 'AWS account scanned',
  probar_inmutabilidad: 'Immutability tested',
};

function humanizeCode(code: string | null | undefined, fallback = 'Administrative change'): string {
  if (typeof code !== 'string') return fallback;
  const cleaned = code.replace(/[_-]+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned[0].toUpperCase() + cleaned.slice(1);
}

export function adminAction(code: string | null | undefined): string {
  if (typeof code === 'string' && Object.hasOwn(actions, code)) return actions[code];
  return humanizeCode(code, 'Administrative change');
}

const approvalStatuses: Record<string, string> = {
  PENDIENTE: 'Pending',
  APROBADA: 'Approved',
  RECHAZADA: 'Rejected',
  VENCIDA: 'Expired',
};

export function approvalStatusLabel(status: string | null | undefined): string {
  if (typeof status === 'string' && Object.hasOwn(approvalStatuses, status)) return approvalStatuses[status];
  return humanizeCode(status, 'Unknown');
}

const approvalModalities: Record<string, string> = {
  grant_intencion_a: 'Single-use grant (A)',
  grant_ejecucion_b: 'Execution grant (B)',
};

export function approvalModalityLabel(modality: string | null | undefined): string {
  if (typeof modality === 'string' && Object.hasOwn(approvalModalities, modality))
    return approvalModalities[modality];
  return humanizeCode(modality, 'Unknown');
}

const toolClasses: Record<string, string> = {
  lectura: 'Read',
  escritura: 'Write',
  destructiva_o_critica: 'Critical / destructive',
  sin_clasificar: 'Unclassified',
};

export function toolClassLabel(toolClass: string | null | undefined): string {
  if (typeof toolClass === 'string' && Object.hasOwn(toolClasses, toolClass)) return toolClasses[toolClass];
  return humanizeCode(toolClass, 'Unclassified');
}

const reasons: Record<string, string> = {
  'detector de datos personales no disponible': 'personal data detector unavailable',
  'la solicitud no llegó al modelo': 'the request did not reach the model',
  'el detector superó su plazo': 'the detector timed out',
  'el detector falló': 'the detector failed',
  'registro inválido': 'invalid record',
  'modelo permitido al agente': 'model allowed for the agent',
  'tool destructiva': 'destructive tool',
  'Tool destructiva': 'Destructive tool',
  'Tool sensible': 'Sensitive tool',
  Cuota: 'Quota',
  Regla: 'Rule',
  'motor Cedar no disponible': 'the authorization engine is unavailable',
  'El agente no pudo autenticarse': 'The agent could not authenticate',
  'tool destructiva, sin clasificar o no aprobada': 'destructive, unclassified, or unapproved tool',
  'tool de lectura o escritura aprobada': 'approved read or write tool',
  'la tool no está aprobada': 'the tool is not approved',
  'lectura disponible para el agente o rol de lectura':
    'read access is available to the agent or a read role',
  'escritura requiere usuario identificado con rol de escritura':
    'write access requires an identified user with a write role',
  'operación destructiva requiere rol de escritura y aprobación humana':
    'destructive operations require a write role and human approval',
  'requiere aprobación humana (conexión B)': 'Human approval is required (connection B)',
  'requiere usuario identificado (conexión C)': 'An identified user is required (connection C)',
  'requiere regla nominal por rol y tool': 'A named rule for the role and tool is required',
  sin_contexto_recuperable: 'no recoverable context',
};

export function reasonLabel(reason: string | null | undefined): string {
  if (!reason) return 'no reason recorded';
  if (Object.hasOwn(reasons, reason)) return reasons[reason];
  if (/^[a-z0-9_]+$/.test(reason)) return reason.replace(/_/g, ' ');
  return reason;
}

const fieldLabels: Record<string, string> = {
  registro_id: 'record_id',
  correlacion: 'correlation',
  correlacion_motivo: 'correlation_reason',
  canal: 'channel',
  inicio: 'started_at',
  fin: 'finished_at',
  ruta: 'route',
  agente: 'agent',
  modo: 'mode',
  version_config: 'configuration_version',
  token_prefijo: 'token_prefix',
  tipo: 'type',
  motivo: 'reason',
  conexiones_presentes: 'connections_present',
  modelo: 'model',
  proveedor: 'provider',
  mensajes: 'messages',
  hash_mensajes: 'message_hash',
  hash_respuesta: 'response_hash',
  tools_declaradas: 'declared_tools',
  motivo_termino: 'finish_reason',
  contenido: 'content',
  contenido_motivo: 'content_reason',
  resultados_de_tools: 'tool_results',
  decisiones: 'decisions',
  resultado: 'result',
  componente: 'component',
  regla: 'rule',
  version_reglas: 'rules_version',
  segmento: 'segment',
  filtros: 'filters',
  reutilizado_de: 'reused_from',
  contexto_evaluado: 'evaluated_context',
  datos_personales: 'personal_data',
  tipos: 'types',
  cantidad: 'count',
  consumo: 'usage',
  costo: 'cost',
  costo_es_estimado: 'estimated_cost',
  tokens_entrada: 'input_tokens',
  tokens_salida: 'output_tokens',
  estado: 'status',
  estado_http: 'http_status',
  mensaje: 'message',
  frase: 'summary',
  error_proveedor: 'provider_error',
  cerrado_por_barrido: 'closed_by_sweeper',
  sombra: 'shadow',
  habria: 'would_have',
  que_habria_cambiado: 'what_would_have_changed',
  accion: 'action',
  objeto: 'object',
  antes: 'before',
  despues: 'after',
  rol: 'role',
  recurso: 'resource',
  nombre: 'name',
  responsable: 'owner',
  modelos_permitidos: 'allowed_models',
  valor: 'value',
  periodo: 'period',
  descripcion: 'description',
  recortado: 'truncated',
  longitud_original: 'original_length',
  texto: 'text',
  mensajes_resumidos: 'summarized_messages',
  ultimo_turno_usuario: 'last_user_message',
  respuesta_texto: 'model_response',
  acceso_autorizado_por: 'access_authorized_by',
  argumentos: 'arguments',
  duracion_ms: 'duration_ms',
  emitido_en: 'issued_at',
  en_respuesta: 'in_response',
  enmascarado: 'masked',
  fuera_de_la_puerta: 'outside_gateway',
  hash_argumentos: 'arguments_hash',
  hash_resultado: 'result_hash',
  hash_texto: 'text_hash',
  latencia_gobierno_ms: 'governance_latency_ms',
  latencia_proveedor_ms: 'provider_latency_ms',
  latencia_total_ms: 'total_latency_ms',
  longitud: 'length',
  objeto_s3: 's3_object',
  objeto_s3_version_id: 's3_object_version_id',
  por_rol: 'by_role',
  quitado: 'removed',
  retencion_hasta: 'retain_until',
  sin_evidencia_de_decision: 'missing_decision_evidence',
  valor_anterior: 'previous_value',
  valor_nuevo: 'new_value',
  version_esquema: 'schema_version',
  version_tarifa: 'rate_version',
  tool_calls_omitidos: 'omitted_tool_calls',
  decision_final: 'final_decision',
};

const codeLabels: Record<string, string> = {
  descubrimiento: 'observe',
  activo: 'enforce',
  suspendido: 'paused',
  retirado: 'retired',
  no_disponible: 'unavailable',
  no_aplica: 'not_applicable',
  sin_evidencia: 'no_evidence',
  explicita: 'explicit',
  inferida: 'inferred',
  ninguna: 'none',
  inferencia: 'inference',
  aprobacion: 'approval',
  usuario: 'user',
  solo_workload: 'workload_only',
  operador_consola: 'console_operator',
  operador_plataforma: 'platform_operator',
  operador: 'operator',
  valido: 'valid',
  ausente: 'missing',
  invalido_degradado: 'invalid_degraded',
  invalido_rechazado: 'invalid_rejected',
  permitido: 'allowed',
  denegado: 'denied',
  abierto: 'open',
  cerrado: 'closed',
  autenticacion: 'authentication',
  turno_usuario: 'user_message',
  respuesta_modelo: 'model_response',
  tiempo_agotado: 'timed_out',
  limite: 'limit',
  presupuesto: 'budget',
  suspension: 'suspension',
  solicitudes: 'requests',
  minuto: 'minute',
  dia: 'day',
  mes: 'month',
  bloqueo: 'block',
  solo_alerta: 'alert_only',
  NO_APLICA: 'NOT_APPLICABLE',
  sin_regla: 'no_rule',
};

const proseFields = new Set(['motivo', 'contenido_motivo', 'correlacion_motivo', 'mensaje', 'frase']);
const codeFields = new Set([
  'modo',
  'correlacion',
  'canal',
  'tipo',
  'token',
  'estado',
  'componente',
  'regla',
  'segmento',
  'periodo',
  'rol',
  'roles',
  'decision_final',
  'resultado',
]);

const evidenceEnumLabels: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  modo: agentModes,
  canal: activityChannels,
  componente: decisionComponents,
  decision_final: decisionResults,
  filtros: guardrailFilters,
};

export function evidencePreview(value: unknown, field = ''): unknown {
  if (value != null && (field === 'texto' || field === 'argumentos')) {
    return 'See the original JSON for captured content';
  }
  if (Array.isArray(value)) return value.map((item: unknown) => evidencePreview(item, field));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        Object.hasOwn(fieldLabels, key) ? fieldLabels[key] : key,
        evidencePreview(entry, key),
      ]),
    );
  }
  if (typeof value !== 'string') return value;
  if (Object.hasOwn(evidenceEnumLabels, field)) {
    const labels = evidenceEnumLabels[field];
    return Object.hasOwn(labels, value) ? labels[value] : 'Unknown value';
  }
  if (field === 'resultado' && Object.hasOwn(decisionResults, value)) {
    return decisionResults[value];
  }
  if (field === 'accion') return Object.hasOwn(codeLabels, value) ? codeLabels[value] : adminAction(value);
  if (proseFields.has(field)) return reasonLabel(value);
  if (codeFields.has(field) || field === 'contenido') {
    return Object.hasOwn(codeLabels, value) ? codeLabels[value] : value;
  }
  return value;
}

const eventLabels: Record<string, string> = {
  permitido: 'Request allowed',
  en_sombra: 'The request would have been blocked in Enforce mode',
  denegado: 'Request denied',
  filtrado: 'Request filtered by the content policy',
  limitado: 'Request limit reached',
  pendiente: 'Request pending approval',
  fuera_de_la_puerta: 'Request handled outside the gateway',
  sin_evidencia: 'No decision was recorded for this request',
  credencial: 'The credential could not be authenticated',
  solicitud_invalida: 'The request was invalid',
  rol: 'The role does not allow this operation',
  error_del_proveedor: 'The provider could not complete the request',
  proveedor_sin_respuesta: 'The provider did not respond in time',
};

function shadowPolicyId(phrase: string): string | undefined {
  return /\bpolicy-[a-z0-9_-]+\b/i.exec(phrase)?.[0];
}

export function activityEventSummary(event: LiveFlowEvent): string {
  if (event.frase_sombra) {
    const policy = shadowPolicyId(event.frase_sombra);
    if (policy) return `Rule · ${policy}`;
    if (/filtrado por seguridad del contenido/i.test(event.frase_sombra))
      return 'Content policy in Enforce mode';
  }
  if (event.subtipo && Object.hasOwn(eventLabels, event.subtipo)) return eventLabels[event.subtipo];
  if (event.estado === 'filtrado') return 'Content policy intervened';
  if (event.estado === 'limitado') return 'Request limit reached';
  if (event.canal === 'mcp') return 'Tool request';
  if (event.canal === 'inferencia') return event.modelo ? `Model request · ${event.modelo}` : 'Model request';
  return 'Request';
}

export function eventSummary(event: {
  estado: string;
  subtipo: string | null;
  frase: string;
  frase_sombra?: string | null;
}): string {
  if (event.frase_sombra) {
    const policy = shadowPolicyId(event.frase_sombra);
    const summary = /filtrado por seguridad del contenido/i.test(event.frase_sombra)
      ? 'The content policy would have filtered the response in Enforce mode'
      : eventLabels.en_sombra;
    return policy ? `${summary} (${policy})` : summary;
  }
  if (event.subtipo && Object.hasOwn(eventLabels, event.subtipo)) return eventLabels[event.subtipo];
  if (event.estado === 'permitido') {
    const model = /(?:puede usar el modelo |may use model )([a-z0-9][a-z0-9.:[\]/_-]*)$/i.exec(
      event.frase,
    )?.[1];
    if (model) return `Allowed · the agent without an end user may use model ${model}`;
    if (/(?:ruta MCP|MCP route)$/i.test(event.frase)) return 'Allowed · the agent may use the MCP route';
  }
  return Object.hasOwn(eventLabels, event.estado) ? eventLabels[event.estado] : 'Request status unavailable';
}

export function formatAuthor(author?: string | null): string {
  return !author || author === 'sistema' ? 'system' : author;
}
