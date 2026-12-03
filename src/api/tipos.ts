// #ai-dlc-gov
// Formas de la API de la consola (C3, modulo-a/especificaciones/consola.yaml y functional-spec.md §5).

export type RolConsola = 'operador_plataforma' | 'aprobador' | 'auditor';
export const ROLES_CONSOLA: readonly RolConsola[] = ['operador_plataforma', 'aprobador', 'auditor'];

export type ModoAgente = 'descubrimiento' | 'activo' | 'suspendido' | 'retirado';

export interface Agente {
  agent_id: string;
  nombre: string;
  descripcion?: string | null;
  version?: string | null;
  responsable?: string | null;
  aws_resource_arn?: string;
  aws_origen_tipo?: string;
  modo: ModoAgente;
  modo_previo?: string | null;
  modo_desde?: string;
  preset: string;
  modelos_permitidos?: string[];
  version_config: string;
  creado_en: string;
  creado_por?: string;
  indice?: number | null | 'sin_datos';
  maximo?: number;
  sin_datos?: boolean;
  conexiones?: {
    A: boolean;
    B: { centralizadas: number; declaradas: number };
    C: { con_usuario_valido: number; solicitudes: number };
  };
  costo_mes?: number | 'no_disponible';
}

export interface AgenteAlta {
  nombre: string;
  descripcion?: string;
  version?: string;
  responsable?: string;
  aws_resource_arn?: string;
  aws_origen_tipo?: string;
  preset?: '1' | '2' | '3';
  modelos_permitidos?: string[];
  estilo_bloqueo?: 'mensaje' | 'error_http';
  guardrail_en_descubrimiento?: 'bloquear' | 'sombra';
  token_usuario_invalido?: 'rechazar' | 'degradar';
  clientes_usuario_aceptados?: string[];
  tiene_usuarios_humanos?: boolean;
}

export interface OpcionesAltaAgente {
  items: Array<{ id: string }>;
  valores_por_defecto: Omit<AgenteAlta, 'nombre' | 'descripcion' | 'version'>;
}

export interface CredencialEmitida {
  credential_id: string;
  agent_token: string;
  prefijo: string;
  emitida_en: string;
}

export interface AltaCreada {
  agente: Agente;
  credencial: CredencialEmitida;
}

export interface PaginaAgentes {
  total?: number;
  items: Agente[];
  next_cursor: string | null;
}

export interface OpcionAgente {
  agent_id: string;
  nombre: string;
}

export interface PaginaOpcionesAgentes {
  items: OpcionAgente[];
  next_cursor: string | null;
}

export type EstadoCredencial = 'vigente' | 'revocada';

/** Credencial en la ficha del agente: nunca trae el token ni su huella (C3, functional-spec.md §5). */
export interface Credencial {
  credential_id: string;
  prefijo: string;
  estado: EstadoCredencial;
  emitida_en: string;
  revocada_en?: string | null;
}

export interface AgenteConCredenciales extends Agente {
  credenciales: Credencial[];
  impacto_sombra?: ImpactoSombra;
}

export interface LimiteAgente {
  agent_id: string;
  tipo: 'solicitudes' | 'tokens' | 'presupuesto';
  periodo: 'minuto' | 'dia' | 'mes';
  valor: number;
  accion: 'bloqueo' | 'throttle' | 'solo_alerta';
  user_id?: string;
  consumo_actual?: number | 'no_disponible';
}

export interface AlertaControl {
  alert_id: string;
  agent_id: string;
  tipo: string;
  umbral: number;
  periodo: string;
  version_config: string;
  creada_en: string;
  mensaje: string;
  vista?: boolean;
}

export interface CambioAdministrativo {
  registro_id: string;
  accion: string;
  objeto: string;
  hora: string;
  actor: string;
  estado_http?: number;
  antes?: Record<string, unknown>;
  despues?: Record<string, unknown>;
}

export interface TarifaModelo {
  modelo_id: string;
  version_tarifa: string;
  vigente_desde: string;
  entrada_usd_1000: number;
  salida_usd_1000: number;
}

export interface ResultadoSimulacionPreset {
  agent_id: string;
  preset_candidato: string;
  inicio_utc: string;
  fin_utc: string;
  version_config: string;
  version_reglas: string;
  evaluadas: number;
  omitidas: number;
  cambiadas: number;
  completa: boolean;
  motivos_omision: Record<string, number>;
  muestra: Array<Record<string, unknown>>;
}

export interface VersionEsquema {
  schema_version_id: string;
  hash: string;
  detectada_en: string;
  esquema?: Record<string, unknown>;
}

export type ClaseTool = 'lectura' | 'escritura' | 'destructiva_o_critica' | 'sin_clasificar';
export type SupervisionTool = 'autonoma' | 'notificar' | 'requiere_aprobacion';
export interface ToolAgente {
  tool_id: string;
  agent_id?: string;
  nombre: string;
  origen?: string;
  clase: ClaseTool;
  clase_origen: string;
  clase_confirmada: boolean;
  estado_aprobacion: 'aprobada' | 'pendiente_revision' | 'no_aprobada';
  supervision: SupervisionTool;
  target_id?: string | null;
  centralizada?: boolean;
  version_esquema: string;
  esquema_cambiado: boolean;
  esquema?: Record<string, unknown> | null;
  versiones?: VersionEsquema[];
  descubierta_en?: string;
  revisada_en?: string;
  revisada_por?: string;
  ultimo_uso?: string;
}
export interface ImpactoSombra {
  denegadas: number;
  retenidas: number;
  por_motivo?: Record<string, number>;
}

export type EstadoControl =
  | 'activo'
  | 'parcial'
  | 'en_sombra'
  | 'sin_evidencia'
  | 'no_disponible'
  | 'no_aplica'
  | 'fuera_del_perimetro';

export interface EstadoControlTarjeta {
  ctrl_id: string;
  estado: EstadoControl;
  disponibilidad: number;
  frase: string;
  cobertura?: number;
}

export interface TarjetaGobernanza {
  agent_id: string;
  nombre: string;
  responsable?: string | null;
  modo: ModoAgente;
  preset: string;
  ventana: { dias: number; desde: string; hasta: string };
  calculado_en: string;
  indice: number | null;
  maximo: number;
  sin_datos: boolean;
  mensaje: string | null;
  leyenda: string;
  estados: EstadoControlTarjeta[];
  siguiente_paso: null | {
    conexion: 'B' | 'C';
    controles_mas: number;
    puntos_mas: number;
    texto: string;
  };
  conexiones: {
    A: boolean;
    B: { centralizadas: number; declaradas: number };
    C: { con_usuario_valido: number; solicitudes: number };
  };
  impacto_sombra?: ImpactoSombra;
}
export interface LatenciaCanal {
  p50_ms?: number;
  p95_ms?: number;
  muestras: number;
  sin_datos?: boolean;
}
export interface ConsumoAgente {
  agent_id: string;
  periodo: 'dia' | 'mes';
  fecha: string;
  inicio_utc: string;
  fin_utc: string;
  tokens_entrada: number;
  tokens_salida: number;
  costo: number;
  costo_es_estimado?: boolean;
  sin_costo?: number;
  solicitudes: number;
  por_modelo: {
    modelo: string;
    solicitudes: number;
    tokens_entrada?: number;
    tokens_salida?: number;
    costo?: number;
  }[];
  latencia_gobierno: Record<string, LatenciaCanal>;
  actualizado_hasta: string | null;
}

export interface TotalesGasto {
  costo: number;
  solicitudes: number;
  limite_diario: number | null;
  por_modelo: Array<{ modelo: string; costo: number }>;
}

export interface GastoAgente extends OpcionAgente {
  responsable: string | null;
  consumo: Pick<ConsumoAgente, 'costo' | 'solicitudes' | 'tokens_entrada' | 'tokens_salida' | 'por_modelo'>;
  limite_diario: number | null;
}

/** Los ocho estados visuales de 04-ux §2 (BR7.1), en el orden de la tabla de 04-ux. */
export const ESTADOS_FILA = [
  'permitido',
  'en_sombra',
  'denegado',
  'filtrado',
  'limitado',
  'pendiente',
  'fuera_de_la_puerta',
  'sin_evidencia',
] as const;
export type EstadoFila = (typeof ESTADOS_FILA)[number];
export type SubtipoFila =
  'credencial' | 'solicitud_invalida' | 'rol' | 'error_del_proveedor' | 'proveedor_sin_respuesta' | null;

export const CANALES_FLUJO = ['inferencia', 'mcp'] as const;
export type CanalFlujo = (typeof CANALES_FLUJO)[number];

export interface CostoFila {
  valor: string;
  es_estimado: boolean;
}

export interface EvidenciaFila {
  estado_copia: string | null;
  objeto_s3: string | null;
  objeto_s3_version_id: string | null;
  retencion_hasta: string | null;
}

export interface AgenteFila {
  agent_id: string;
  nombre?: string | null;
  token_prefijo?: string;
}

export interface LiveFlowEvent {
  registro_id: string;
  /** registro_id para obtenerRegistro (U2). */
  detalle?: string;
  trace_id: string | null;
  hora: string;
  version: string | null;
  agente: AgenteFila;
  usuario: string;
  canal: string | null;
  modelo: string | null;
  estado: EstadoFila;
  subtipo: SubtipoFila;
  frase: string;
  frase_sombra?: string | null;
  origen_bloqueo?: 'guardrail' | 'regla' | null;
  fuera_de_la_puerta?: boolean;
  insignia_pii?: number;
  tarifa?: string;
  conexiones: Record<'A' | 'B' | 'C', boolean>;
  costo: CostoFila;
  /** Cantidad enmascarada en la evidencia; no es la insignia de 04-ux §2 (BR7.4). */
  datos_personales_en_evidencia?: number | null;
  contenido_no_disponible?: boolean;
  estado_registro: string | null;
  http_status: number | null;
  evidencia: EvidenciaFila;
}

export interface PaginaFlujo {
  items: LiveFlowEvent[];
  next_cursor: string | null;
  salto: boolean;
}

/** Filtros de leerFlujoEnVivo (BR8.1): se combinan con Y; dentro de estados y canales, con O. */
export interface FiltrosFlujo {
  agentId: string | null;
  /** sin_usuario o un user_id. */
  usuario: string | null;
  estados: EstadoFila[];
  canales: CanalFlujo[];
}

export const SIN_REGLA = 'sin regla en esta versión';

export interface ReglaDecision {
  policy_ids: string[];
  version_reglas?: string | null;
}

/** Una decisión C8 en el detalle técnico. */
export interface DecisionDetalle {
  componente: string;
  estado?: string | null;
  resultado: string;
  sombra: boolean;
  motivo: string | null;
  regla: typeof SIN_REGLA | ReglaDecision;
  segmento?: 'turno_usuario' | 'respuesta_modelo' | null;
  filtros?: string[];
  reutilizado_de?: string | null;
}

/** DecisionDetail (obtenerRegistro): vista del registro enmascarado; no se guarda. */
export interface DetalleDecision {
  registro_id: string;
  estado: EstadoFila;
  subtipo: SubtipoFila;
  frase: string;
  frase_sombra?: string | null;
  origen_bloqueo?: 'guardrail' | 'regla' | null;
  fuera_de_la_puerta?: boolean;
  insignia_pii?: number;
  decisiones: DecisionDetalle[];
  contexto_evaluado?: Record<string, unknown> | null;
  evidencia?: SelloEvidencia;
  transaccion?: Transaccion | null;
  /** EvidenceRecord de C4 tal como está en el índice. */
  registro: Record<string, unknown>;
}

export interface SelloEvidencia {
  estado_copia?: string | null;
  objeto_s3?: string | null;
  objeto_s3_version_id?: string | null;
  modo_retencion?: string | null;
  retencion_hasta?: string | null;
}

export interface ReglaDeterminanteForense {
  componente: string;
  estado?: string | null;
  resultado: string;
  sombra: boolean;
  motivo?: string | null;
  policy_ids: string[];
  version_reglas?: string | null;
  contexto_evaluado?: Record<string, unknown> | null;
  texto_regla?: string | null;
  texto_personalizado?: string | null;
  autor?: string | null;
  creada_en?: string | null;
}

export interface Transaccion {
  trace_id: string;
  tipo_correlacion: string;
  pasos: Array<{
    registro_id: string;
    inicio: string;
    fin?: string;
    decision_final?: string | null;
    correlacion?: string;
    correlacion_motivo?: string | null;
    canal?: string | null;
    agente?: {
      agent_id?: string;
      nombre?: string | null;
      modo?: string;
      preset?: string;
      version_config?: string;
    };
    principal?: {
      tipo?: string;
      user_id?: string;
      roles?: string[];
      conexiones_presentes?: string[];
    };
    modelo?: {
      modelo?: string;
      proveedor?: string;
      tools_declaradas?: Array<{ tool_id?: string; nombre?: string }>;
      tool_calls?: Array<{ id?: string; nombre?: string; tool_id?: string; quitado?: boolean }>;
      motivo_termino?: string;
    };
    contenido?: Record<string, unknown> | string | null;
    decisiones?: Array<Record<string, unknown>>;
    regla_determinante?: ReglaDeterminanteForense | null;
    datos_personales?: Record<string, unknown> | null;
    resultados_de_tools?: Array<{
      tool_call_id?: string;
      nombre?: string | null;
      hash_resultado?: string;
      longitud?: number;
      fuera_de_la_puerta?: boolean;
    }>;
    evidencia?: SelloEvidencia;
  }>;
  tool_calls: Array<{
    tool_call_id: string;
    nombre?: string | null;
    emitido_en?: string | null;
    resultado:
      | 'pendiente'
      | { registro_id?: string; hash_resultado?: string; longitud?: number; fuera_de_la_puerta?: boolean };
    fuera_de_la_puerta?: boolean;
  }>;
  versiones_reglas?: Record<string, VersionReglasHistorica>;
  versiones_config?: Record<string, VersionAgenteHistorica>;
  cambios_administrativos?: CambioAdministrativo[];
}

export interface FiltrosAuditoria {
  traceId?: string;
  agentId?: string;
  usuario?: string;
  from?: string;
  to?: string;
  modelo?: string;
  tool?: string;
  decision?: string;
  canal?: string;
  conexiones?: string[];
  limit?: number;
  cursor?: string | null;
}

export interface TransaccionAuditoriaItem {
  registro_id: string;
  trace_id: string | null;
  inicio: string;
  fin?: string | null;
  agente: {
    agent_id: string;
    nombre?: string | null;
    version_config?: string | null;
  };
  usuario: string;
  canal: string | null;
  modelo: string | null;
  tools: string[];
  decision_final: string | null;
  estado: EstadoFila;
  subtipo: SubtipoFila;
  frase: string;
  conexiones: Record<'A' | 'B' | 'C', boolean>;
  version_reglas?: string | null;
  fuera_de_la_puerta?: boolean;
  evidencia: SelloEvidencia;
}

export interface ResultadoBusquedaAuditoria {
  items: TransaccionAuditoriaItem[];
  total: number;
  duracion_ms: number;
  next_cursor: string | null;
}

export interface VersionReglasHistorica {
  policy_set_version_id: string;
  agent_id: string;
  numero: number;
  preset_id: string;
  texto: string;
  texto_personalizado: string;
  reglas_visuales: ReglaVisual[];
  autor: string;
  creada_en: string;
}

export interface VersionAgenteHistorica {
  config_version_id: string;
  agent_id: string;
  numero: number;
  creada_en: string;
  contenido: Record<string, unknown>;
}

export interface ResultadoPruebaInmutabilidad {
  registro_id: string;
  objeto_s3: string;
  objeto_s3_version_id: string;
  modo_retencion: string;
  retencion_hasta?: string | null;
  borrado_rechazado: boolean;
  codigo_error_s3: string;
  mensaje_s3: string;
  objeto_persiste: boolean;
  probado_en: string;
  registro_auditoria_id: string;
}

export const AGENTE_DESCONOCIDO = 'desconocido';
export const NO_DISPONIBLE = 'no_disponible';

export interface AgenteDescubiertoAws {
  aws_resource_arn: string;
  nombre: string;
  aws_origen_tipo: string;
  fuente: string;
  fuentes?: string[];
  estado_aws: string;
  descripcion?: string;
  estado_gobierno: 'descubierto' | 'gobernado';
  agent_id: string | null;
  modo: ModoAgente | null;
  nombre_gobernado?: string | null;
}

export interface ResultadoEscaneoAws {
  escaneado_en: string | null;
  conectores: Array<{ conector: string; estado: string; motivo: string; cantidad: number }>;
  items: AgenteDescubiertoAws[];
  resumen: { total: number; descubiertos: number; gobernados: number };
}

export interface ReglaVisual {
  id: string;
  efecto: 'permit' | 'forbid';
  motivo: string;
  principal_tipo: 'cualquiera' | 'solo_workload' | 'rol';
  rol?: string;
  alcance: 'tool' | 'clase';
  tool_id?: string;
  clase?: ClaseTool;
  condicion?: {
    parametro: string;
    tipo: 'integer' | 'number' | 'string' | 'boolean';
    operador: '==' | '!=' | '<' | '<=' | '>' | '>=';
    valor: string | number | boolean;
  };
}

export interface VersionReglasAgente {
  policy_set_version_id: string;
  numero: number;
  preset_id: string;
  texto: string;
  texto_personalizado: string;
  reglas_visuales: ReglaVisual[];
  autor: string;
  creada_en: string;
}

export interface ToolEsquemaParametros {
  tool_id: string;
  nombre: string;
  clase: ClaseTool;
  parametros: Array<{ nombre: string; tipo: 'integer' | 'number' | 'string' | 'boolean' }>;
}

export interface ReglasAgenteRespuesta {
  agent_id: string;
  preset: string;
  version_vigente: VersionReglasAgente;
  texto_preset: string;
  texto_personalizado: string;
  reglas_visuales: ReglaVisual[];
  versiones: VersionReglasAgente[];
  tools_esquema: ToolEsquemaParametros[];
}

export interface ResultadoValidacionReglas {
  valida: boolean;
  errores: string[];
  texto_cedar: string;
}

export type AprobacionEstado = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'VENCIDA';

export interface AprobacionSolicitud {
  approval_id: string;
  agent_id: string;
  agent_nombre?: string | null;
  user_id: string;
  originador_id?: string;
  modalidad: string;
  tool_id: string;
  tool_nombre: string;
  tool_clase: string;
  argumentos_enmascarados: string;
  trace_id: string;
  registro_id: string;
  estado: AprobacionEstado;
  creada_en: string;
  vence_en: string;
  resuelta_en?: string;
  resuelta_por?: string;
  resuelta_por_nombre?: string | null;
  comentario?: string;
  grant_id?: string;
}

export interface CatalogoToolItem {
  tool: ToolAgente;
  agente: Agente;
}

export interface PaginaCatalogoTools {
  items: CatalogoToolItem[];
  next_cursor: string | null;
}
