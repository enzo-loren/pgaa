// #ai-dlc-gov
import { workspaceLabels } from '../format/english';
import { interfaceCopy } from '../format/interfaceCopy';
import type { TabItem } from '../ui';

export const CATALOG_TABS: readonly TabItem[] = [
  { id: 'agents', label: interfaceCopy.catalog.agents, href: '#/catalog', testId: 'catalog-tab-agents' },
  { id: 'tools', label: workspaceLabels.tools, href: '#/catalog?tab=tools', testId: 'catalog-tab-tools' },
  { id: 'rules', label: workspaceLabels.rules, href: '#/catalog?tab=rules', testId: 'catalog-tab-rules' },
  { id: 'models', label: workspaceLabels.models, href: '#/catalog?tab=models', testId: 'catalog-tab-models' },
];
