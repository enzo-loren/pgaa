// #ai-dlc-gov
import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useEffect, useId, useRef } from 'react';

export interface DrawerProps {
  visible: boolean;
  title?: string;
  eyebrow?: string;
  wide?: boolean;
  closeAriaLabel?: string;
  onDismiss: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Right-side overlay drawer using the reference design system tokens and z-index scale. */
export function Drawer({
  visible,
  title,
  eyebrow,
  wide = false,
  closeAriaLabel = 'Close',
  onDismiss,
  footer,
  children,
}: DrawerProps): ReactNode {
  const headingId = useId();
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!visible) return undefined;
    const previous = document.activeElement;
    closeButton.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onDismiss]);

  if (!visible) return null;

  const keepFocusInside = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') return;
    const controls = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], summary, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]',
      ),
    ).filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0);
    const next = event.shiftKey ? controls.at(-1) : controls[0];
    const edge = event.shiftKey ? controls[0] : controls.at(-1);
    if (next && document.activeElement === edge) {
      event.preventDefault();
      next.focus();
    }
  };

  return (
    <>
      <div className="scrim" onClick={onDismiss} aria-hidden="true" />
      <div
        className={`drawer${wide ? ' drawer--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? headingId : undefined}
        onKeyDown={keepFocusInside}
      >
        <div className="drawer-header">
          <div>
            {eyebrow ? <div className="drawer-label">{eyebrow}</div> : null}
            {title ? <h2 id={headingId}>{title}</h2> : null}
          </div>
          <button
            ref={closeButton}
            type="button"
            className="icon-btn"
            aria-label={closeAriaLabel}
            onClick={onDismiss}
          >
            <svg
              className="icon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M5 5l14 14M19 5 5 19" />
            </svg>
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer ? <div className="drawer-footer">{footer}</div> : null}
      </div>
    </>
  );
}
