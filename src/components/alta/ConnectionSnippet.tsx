// #ai-dlc-gov
// Guía personalizada de conexión A -> C -> B (OPS-01, BR3.6): fragmentos copiables para OpenAI / Strands (A),
// identidad de usuario X-Gov-User-Token / X-Gov-Trace-Id (C) y MCP (B), con impacto en cobertura.
import { interfaceCopy } from '../../format/interfaceCopy';
import { type ReactNode, useState } from 'react';
import { Box as Box } from '../../ui/legacy-primitives';
import { Button as Button } from '../../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../../ui/legacy-primitives';
import type { Agente, TarjetaGobernanza } from '../../api/tipos';
import { TEXTO_FALLO_COPIA, useCopiar } from './useCopiar';

export const MARCADOR_TOKEN = '<agent_token>';

export function armarFragmento(gatewayUrl: string, token: string | null): string {
  const baseUrl = `${gatewayUrl.replace(/\/+$/, '')}/inference/v1`;
  const clave = token ?? MARCADOR_TOKEN;
  return [
    `OPENAI_BASE_URL=${baseUrl}`,
    `OPENAI_API_KEY=${clave}`,
    '',
    '# Python, using the official OpenAI SDK',
    'from openai import OpenAI',
    `client = OpenAI(base_url="${baseUrl}", api_key="${clave}")`,
    '',
    '# Strands Agents (OpenAIModel)',
    '# OpenAIModel(client_args={"base_url": OPENAI_BASE_URL, "api_key": OPENAI_API_KEY})',
  ].join('\n');
}

export function armarFragmentoC(gatewayUrl: string): string {
  const baseUrl = `${gatewayUrl.replace(/\/+$/, '')}/inference/v1`;
  return [
    '# Forward end-user identity (JWT / OIDC) and trace correlation per request',
    `POST ${baseUrl}/chat/completions`,
    'Authorization: Bearer <agent_token>',
    'X-Gov-User-Token: <end_user_jwt>',
    'X-Gov-Trace-Id: <trace_uuid>',
  ].join('\n');
}

export function armarFragmentoB(gatewayUrl: string): string {
  const mcpUrl = `${gatewayUrl.replace(/\/+$/, '')}/mcp`;
  return [
    `MCP_URL=${mcpUrl}`,
    'Authorization: Bearer <agent_token>',
    'X-Gov-Trace-Id: <trace_uuid>',
    '# Register MCP tool targets in the gateway to enforce execution-time governance.',
  ].join('\n');
}

function CopyableBlock({ testId, title, text }: { testId: string; title: string; text: string }): ReactNode {
  const [copia, copiar] = useCopiar();
  return (
    <div style={{ marginTop: 8 }}>
      <div className="card-title-row" style={{ marginBottom: 6 }}>
        <span className="small muted">{title}</span>
        <Button data-testid={`${testId}-copy`} iconName="copy" onClick={() => void copiar(text)}>
          {interfaceCopy.connectionSnippetLabels.copy}
        </Button>
      </div>
      <div className="code-box">
        <pre>
          <code className="gov-codigo" data-testid={`${testId}-code`}>
            {text}
          </code>
        </pre>
      </div>
      <span role="status" className="small muted">
        {copia === 'copiado'
          ? interfaceCopy.connectionSnippetLabels.copied
          : copia === 'fallo'
            ? TEXTO_FALLO_COPIA
            : ''}
      </span>
    </div>
  );
}

export function ConnectionSnippet({
  gatewayUrl,
  token,
  agente,
  tarjeta,
}: {
  gatewayUrl: string;
  token: string | null;
  agente?: Agente;
  tarjeta?: TarjetaGobernanza | null;
}): ReactNode {
  const [copia, copiar] = useCopiar();
  const [pasoActivo, setPasoActivo] = useState<'A' | 'C' | 'B'>('A');
  const fragmento = armarFragmento(gatewayUrl, token);
  const fragmentoC = armarFragmentoC(gatewayUrl);
  const fragmentoB = armarFragmentoB(gatewayUrl);

  const conA = agente?.conexiones?.A ?? false;
  const conC = (agente?.conexiones?.C.con_usuario_valido ?? 0) > 0;
  const conB = (agente?.conexiones?.B.centralizadas ?? 0) > 0;
  const orden = ['A', 'C', 'B'] as const;

  const impactoC =
    tarjeta?.siguiente_paso?.conexion === 'C'
      ? `+${tarjeta.siguiente_paso.controles_mas} controls`
      : '+5 controls';
  const impactoB =
    tarjeta?.siguiente_paso?.conexion === 'B'
      ? `+${tarjeta.siguiente_paso.controles_mas} controls`
      : '+8 controls';

  return (
    <div data-testid="connection-snippet" className="gov-connection-snippet">
      <SpaceBetween size="m">
        <div className="card-title-row gov-connection-snippet__header">
          <div>
            <Box variant="key-label" className="card-title">
              {interfaceCopy.connectionSnippetLabels.connectionSnippet}
            </Box>
            <Box variant="p" className="card-subtitle">
              Recommended setup order: <strong>{orden.join(' → ')}</strong>. Start with Connection A to govern
              inference and discover tools, then add C for user identity before B.
            </Box>
          </div>
        </div>

        <div
          className="tabs"
          role="tablist"
          aria-label="Connection guide steps"
          data-testid="connection-guide-tabs"
        >
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={pasoActivo === 'A'}
            data-testid="connection-tab-A"
            onClick={() => setPasoActivo('A')}
          >
            1. Model (A) · {conA ? 'Connected' : 'Awaiting traffic (+12 controls)'}
          </button>
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={pasoActivo === 'C'}
            data-testid="connection-tab-C"
            onClick={() => setPasoActivo('C')}
          >
            2. User identity (C) · {conC ? 'Connected' : `Not connected (${impactoC})`}
          </button>
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={pasoActivo === 'B'}
            data-testid="connection-tab-B"
            onClick={() => setPasoActivo('B')}
          >
            3. MCP Tools (B) · {conB ? 'Connected' : `Not connected (${impactoB})`}
          </button>
        </div>

        {pasoActivo === 'A' ? (
          <div data-testid="connection-guide-A">
            <div className="card-title-row" style={{ marginBottom: 6 }}>
              <p className="small muted" style={{ margin: 0 }}>
                {interfaceCopy.connectionSnippetLabels.help}
              </p>
              <Button
                data-testid="connection-snippet-copy-button"
                iconName="copy"
                onClick={() => void copiar(fragmento)}
              >
                {interfaceCopy.connectionSnippetLabels.copy}
              </Button>
            </div>
            <div className="code-box">
              <pre>
                <code className="gov-codigo" data-testid="connection-snippet-code">
                  {fragmento}
                </code>
              </pre>
            </div>
            <span role="status" className="small muted" data-testid="connection-snippet-copy-status">
              {copia === 'copiado'
                ? interfaceCopy.connectionSnippetLabels.copied
                : copia === 'fallo'
                  ? TEXTO_FALLO_COPIA
                  : ''}
            </span>
          </div>
        ) : null}

        {pasoActivo === 'C' ? (
          <div data-testid="connection-guide-C">
            <p className="small muted">
              Recommended before Connection B when human users interact with the agent ({impactoC}). Accepts
              Cognito / OIDC JWTs configured for the agent in <code>X-Gov-User-Token</code>.
            </p>
            <CopyableBlock testId="connection-c" title="Connection C headers" text={fragmentoC} />
          </div>
        ) : null}

        {pasoActivo === 'B' ? (
          <div data-testid="connection-guide-B">
            <p className="small muted">Centralizes tool execution through the MCP gateway ({impactoB}).</p>
            <CopyableBlock testId="connection-b" title="Connection B MCP endpoint" text={fragmentoB} />
          </div>
        ) : null}
      </SpaceBetween>
    </div>
  );
}
