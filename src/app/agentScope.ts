export function readAgentScope(hash = window.location.hash): string {
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query);
  const explicit = params.get('agent') ?? params.get('agente');
  if (explicit !== null) return explicit;
  const id =
    /^#\/agent\/([^/]+)(?:\/|$)/.exec(path)?.[1] ?? /^#\/agentes\/([^/]+)\/tarjeta(?:\/|$)/.exec(path)?.[1];
  try {
    return id ? decodeURIComponent(id) : '';
  } catch {
    return '';
  }
}

export function agentScopeHref(hash: string, agent: string): string {
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query);
  params.delete('agente');
  if (agent) params.set('agent', agent);
  else params.delete('agent');
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

export function replaceAgentScope(agent: string): void {
  window.history.replaceState(window.history.state, '', agentScopeHref(window.location.hash, agent));
}

export function carryAgentScope(destination: string, source: string): string {
  const [path, query] = destination.split('?');
  if (!['#/catalog', '#/activity', '#/rules', '#/spending'].includes(path)) return destination;
  const params = new URLSearchParams(query);
  if (params.has('agent') || params.has('agente')) return destination;
  const agent = readAgentScope(source);
  return agent ? agentScopeHref(destination, agent) : destination;
}
