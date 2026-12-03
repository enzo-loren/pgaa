// #ai-dlc-gov
import type { ReactNode } from 'react';

export interface TabItem {
  id: string;
  label: string;
  href?: string;
  count?: number;
  testId?: string;
}

export interface TabBarProps {
  label: string;
  tabs: readonly TabItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  rightSlot?: ReactNode;
}

/** Unified horizontal tab bar matching the reference design system. */
export function TabBar({ label, tabs, activeId, onSelect, rightSlot }: TabBarProps): ReactNode {
  return (
    <div className="toolbar">
      <div className="tabs" role="tablist" aria-label={label}>
        {tabs.map((tab) => {
          const selected = tab.id === activeId;
          const content = (
            <>
              {tab.label}
              {tab.count !== undefined ? <span className="tab-count">{tab.count}</span> : null}
            </>
          );
          if (tab.href) {
            return (
              <a
                key={tab.id}
                role="tab"
                className="tab"
                href={tab.href}
                aria-selected={selected}
                data-testid={tab.testId}
              >
                {content}
              </a>
            );
          }
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              className="tab"
              aria-selected={selected}
              data-testid={tab.testId}
              onClick={() => onSelect?.(tab.id)}
            >
              {content}
            </button>
          );
        })}
      </div>
      {rightSlot ? (
        <>
          <div className="grow" />
          {rightSlot}
        </>
      ) : null}
    </div>
  );
}
