// #ai-dlc-gov
import type { ReactNode } from 'react';
import type { Agente } from '../api/tipos';
import { interfaceCopy } from '../format/interfaceCopy';
import { WorkspaceIcon } from '../ui/WorkspaceIcon';

const AVATAR_TONES = ['sage', 'lavender', 'peach'] as const;
const copy = interfaceCopy.catalog;

export function AgentAvatar({ name, index }: { name: string; index: number }): ReactNode {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();

  return (
    <span className={`avatar ${AVATAR_TONES[index % AVATAR_TONES.length]}`} aria-hidden="true">
      {initials}
    </span>
  );
}

export function AgentConnectionTags({ connections }: { connections: Agente['conexiones'] }): ReactNode {
  const modelConnected = connections?.A === true;
  const tools = connections?.B?.centralizadas ?? 0;
  const identityObserved = (connections?.C?.con_usuario_valido ?? 0) > 0;
  const paths = [
    {
      label: copy.model,
      active: modelConnected,
      detail: modelConnected ? copy.modelConnected : copy.modelDisconnected,
    },
    {
      label: `${copy.tools} · ${tools}`,
      active: tools > 0,
      detail: tools > 0 ? copy.toolConnected : copy.toolDisconnected,
    },
    {
      label: copy.identity,
      active: identityObserved,
      detail: copy.userIdentityAppliesOnlyToRequestsCarrying,
    },
  ];

  return (
    <span
      className="path-tags"
      role="group"
      aria-label={copy.connectionPaths(modelConnected, tools > 0, identityObserved)}
    >
      {paths.map(({ label, active, detail }) => (
        <span className={`path-tag ${active ? 'on' : 'off'}`} key={label} title={detail}>
          <WorkspaceIcon name={active ? 'check' : 'disconnected'} size={11} />
          {label}
        </span>
      ))}
    </span>
  );
}
