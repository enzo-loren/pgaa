// #ai-dlc-gov
import { type ReactNode, useId } from 'react';
import { interfaceCopy } from '../format/interfaceCopy';

export function FilterDisclosure({
  open,
  onToggle,
  active = false,
  toolbar,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  active?: boolean;
  toolbar?: ReactNode;
  children: ReactNode;
}): ReactNode {
  const contentId = useId();

  return (
    <div className="workspace-filters">
      <div className="workspace-filters-bar">
        <button
          type="button"
          className="btn tiny"
          data-testid="workspace-filters-toggle"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={onToggle}
        >
          {interfaceCopy.filters.title}
        </button>
        {active && !open ? <span className="micro muted">{interfaceCopy.filters.applied}</span> : null}
        {toolbar}
      </div>
      <div id={contentId} className="workspace-filters-content" hidden={!open}>
        {children}
      </div>
    </div>
  );
}
