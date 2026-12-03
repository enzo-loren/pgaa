// #ai-dlc-gov
// Operational status calculation for catalog tools, matching the reference mockup semantics.
import type { Agente, ClaseTool, ToolAgente } from '../../api/tipos';

export type ToolStatusKey =
  | 'outside'
  | 'retired'
  | 'paused'
  | 'rejected'
  | 'review'
  | 'rule'
  | 'identity'
  | 'approval'
  | 'observe'
  | 'checked';

export type ToolStatusTone = 'outside' | 'blocked' | 'pending' | 'would_block' | 'allowed';

export interface ToolOperationalStatus {
  key: ToolStatusKey;
  label: string;
  detail: string;
  tone: ToolStatusTone;
}

export const TOOL_CLASS_SHORT: Record<ClaseTool, string> = {
  lectura: 'Read',
  escritura: 'Write',
  destructiva_o_critica: 'Critical',
  sin_clasificar: 'Unclassified',
};

export function toolOperationalStatus(agent: Agente, tool: ToolAgente): ToolOperationalStatus {
  if (!tool.centralizada) {
    return {
      key: 'outside',
      label: 'Outside gateway',
      detail: 'Tool execution is not checked here',
      tone: 'outside',
    };
  }
  if (agent.modo === 'retirado') {
    return {
      key: 'retired',
      label: 'Retired',
      detail: 'Agent is no longer active',
      tone: 'outside',
    };
  }
  if (agent.modo === 'suspendido') {
    return {
      key: 'paused',
      label: 'Paused',
      detail: 'Gateway calls are rejected',
      tone: 'blocked',
    };
  }
  if (tool.estado_aprobacion === 'no_aprobada') {
    return {
      key: 'rejected',
      label: 'Not approved',
      detail: 'An operator rejected this tool',
      tone: 'blocked',
    };
  }
  if (tool.estado_aprobacion !== 'aprobada') {
    return {
      key: 'review',
      label: 'Needs review',
      detail:
        agent.modo === 'descubrimiento'
          ? 'Review is required before enforcement'
          : 'Not permitted while rules are enforced',
      tone: 'pending',
    };
  }
  if (agent.preset === '3') {
    return {
      key: 'rule',
      label: 'Rule required',
      detail: 'No explicit permission is configured',
      tone: 'pending',
    };
  }
  const hasIdentity = (agent.conexiones?.C.con_usuario_valido ?? 0) > 0;
  if (
    agent.preset === '2' &&
    (tool.clase === 'escritura' || tool.clase === 'destructiva_o_critica') &&
    !hasIdentity
  ) {
    return {
      key: 'identity',
      label: 'Identity required',
      detail: 'Write and critical actions require an identified user',
      tone: 'pending',
    };
  }
  if (agent.preset === '2' && tool.clase === 'escritura' && hasIdentity && agent.modo === 'activo') {
    return {
      key: 'checked',
      label: 'Role checked',
      detail: 'The requesting user must have write permission',
      tone: 'allowed',
    };
  }
  if (agent.preset === '2' && tool.clase === 'destructiva_o_critica') {
    return {
      key: 'approval',
      label: 'Second review',
      detail: 'A separate reviewer must approve execution',
      tone: 'pending',
    };
  }
  if (agent.modo === 'descubrimiento') {
    return {
      key: 'observe',
      label: 'Rules observed',
      detail: 'Policy findings are recorded, not enforced',
      tone: 'would_block',
    };
  }
  return {
    key: 'checked',
    label: 'Checked on execution',
    detail: 'Policy applies at the gateway',
    tone: 'allowed',
  };
}

export function toolNeedsAction(tool: ToolAgente, status: ToolOperationalStatus): boolean {
  return tool.estado_aprobacion !== 'aprobada' || !['checked', 'observe', 'outside'].includes(status.key);
}
