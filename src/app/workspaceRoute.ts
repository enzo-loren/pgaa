import { workspaceLabels } from '../format/english';

export const WORKSPACE_LINKS = [
  { id: 'home', label: workspaceLabels.overview, testId: 'nav-overview-link' },
  { id: 'catalog', label: workspaceLabels.catalog, testId: 'nav-agentes-link' },
  { id: 'activity', label: workspaceLabels.activity, testId: 'nav-flujo-link' },
  { id: 'spending', label: workspaceLabels.spending, testId: 'nav-spending-link' },
  { id: 'approvals', label: workspaceLabels.approvals, testId: 'nav-approvals-link' },
  { id: 'audit', label: workspaceLabels.audit, testId: 'nav-audit-link' },
] as const;

const sections = ['overview', 'connections', 'rules', 'tools', 'spending', 'activity'] as const;
export type AgentSection = (typeof sections)[number];

export function canonicalWorkspaceHash(hash: string): string {
  const [path, query] = hash.split('?');
  const aliases: Record<string, string> = {
    '#/overview': '#/home',
    '#/agentes': '#/catalog',
    '#/flujo': '#/activity',
    '#/control': '#/spending',
  };
  const legacyCard =
    /^#\/agentes\/([^/]+)\/tarjeta$/.exec(path)?.[1] ??
    /^#\/agent\/([^/]+)\/governance-card$/.exec(path)?.[1];
  const canonical = legacyCard ? `#/agent/${legacyCard}` : (aliases[path] ?? path);
  const params = new URLSearchParams(query);
  const legacyAgent = params.get('agente');
  if (legacyAgent !== null) {
    if (!params.has('agent')) params.set('agent', legacyAgent);
    params.delete('agente');
  } else if (canonical === path) {
    return hash;
  }
  const suffix = params.toString();
  return suffix ? `${canonical}?${suffix}` : canonical;
}

export function workspaceRoute(hash: string) {
  const [path, query] = hash.replace(/^#\/?/, '').split('?');
  const params = new URLSearchParams(query);
  const [name, id, rawSection] = path.split('/');
  if (id && (name === 'agent' || (name === 'agentes' && rawSection === 'tarjeta'))) {
    const section =
      name === 'agentes' || rawSection === 'governance-card' ? 'overview' : (rawSection ?? 'overview');
    const valid = sections.find((entry) => entry === section);
    if (valid) {
      try {
        return {
          view: 'agent' as const,
          nav: 'catalog',
          agentId: decodeURIComponent(id),
          section: valid,
          label: workspaceLabels.agentDetails,
        };
      } catch {
        return { view: 'unavailable' as const, label: workspaceLabels.workspace };
      }
    }
  }
  switch (name) {
    case '':
    case 'home':
    case 'overview':
      return { view: 'overview', nav: 'home', label: workspaceLabels.overview } as const;
    case 'agentes':
    case 'catalog': {
      const tab = params.get('tab');
      return {
        view:
          tab === 'tools'
            ? 'tools'
            : tab === 'rules'
              ? 'rules'
              : tab === 'models'
                ? 'models'
                : ['agents', null].includes(tab)
                  ? 'catalog'
                  : 'unavailable',
        nav: 'catalog',
        label: workspaceLabels.catalog,
      } as const;
    }
    case 'flujo':
    case 'activity':
      return { view: 'activity', nav: 'activity', label: workspaceLabels.activity } as const;
    case 'rules':
      return {
        view: params.get('view') === 'builder' ? 'unavailable' : 'rules',
        nav: 'catalog',
        label: workspaceLabels.catalog,
      } as const;
    case 'control':
    case 'spending':
      return {
        view: params.get('view') === 'summary-mock' ? 'unavailable' : 'spending',
        nav: 'spending',
        label: workspaceLabels.spending,
      } as const;
    case 'approvals':
      return { view: 'approvals', nav: 'approvals', label: workspaceLabels.approvals } as const;
    case 'audit':
      return {
        view: 'audit',
        nav: 'audit',
        agentId: id ? decodeURIComponent(id) : '',
        traceId: params.get('trace') ?? '',
        label: workspaceLabels.audit,
      } as const;
    default:
      return { view: 'unavailable' as const, label: workspaceLabels.workspace };
  }
}
