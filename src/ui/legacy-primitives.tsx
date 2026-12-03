// #ai-dlc-gov
// Primitivas propias que permiten migrar las vistas conservando sus contratos de interacción.
import { interfaceCopy } from '../format/interfaceCopy';
import {
  forwardRef,
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type FormHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'quiet' | 'inline-link' | 'link' | 'normal';
  iconName?: string;
  ariaLabel?: string;
  ariaDescribedby?: string;
  loading?: boolean;
  loadingText?: string;
};
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    children,
    className = '',
    variant = 'normal',
    ariaLabel,
    ariaDescribedby,
    iconName: _iconName,
    loading = false,
    loadingText,
    ...props
  },
  ref,
): ReactNode {
  return (
    <button
      {...props}
      ref={ref}
      aria-describedby={ariaDescribedby}
      disabled={props.disabled || loading}
      aria-label={ariaLabel ?? props['aria-label']}
      className={`gov-ui-button gov-ui-button--${variant} ${className}`}
    >
      {loading ? (loadingText ?? children) : children}
    </button>
  );
});

type AlertProps = {
  children?: ReactNode;
  type?: 'info' | 'success' | 'warning' | 'error';
  header?: ReactNode;
  action?: ReactNode;
  className?: string;
  announce?: boolean;
  'data-testid'?: string;
};
export function Alert({
  children,
  type = 'info',
  header,
  action,
  className = '',
  announce = true,
  ...props
}: AlertProps): ReactNode {
  return (
    <section
      {...props}
      className={`gov-ui-alert gov-ui-alert--${type} ${className}`}
      role={announce ? (type === 'error' ? 'alert' : 'status') : undefined}
    >
      {header ? <h2>{header}</h2> : null}
      <div>{children}</div>
      {action ? <div className="gov-ui-alert__action">{action}</div> : null}
    </section>
  );
}

export function Box({
  children,
  padding,
  textAlign,
  float,
  variant,
  color,
  fontWeight,
  className = '',
  ...props
}: {
  children?: ReactNode;
  padding?: string;
  textAlign?: string;
  float?: string;
  variant?: string;
  color?: string;
  fontWeight?: string;
  className?: string;
  'data-testid'?: string;
}): ReactNode {
  const Tag = variant === 'p' ? 'p' : variant === 'key-label' ? 'strong' : 'div';
  return (
    <Tag
      {...props}
      className={`gov-ui-box ${textAlign ? `gov-ui-box--${textAlign}` : ''} ${className}`}
      style={{
        padding: padding ? `var(--gov-space-${padding}, 16px)` : undefined,
        float: float as 'right' | undefined,
        color: color === 'text-status-error' ? 'var(--gov-denegado)' : undefined,
        fontWeight: fontWeight === 'bold' ? 700 : undefined,
      }}
    >
      {children}
    </Tag>
  );
}

export function SpaceBetween({
  children,
  direction,
  size = 'm',
  className = '',
}: {
  children?: ReactNode;
  direction?: 'horizontal' | 'vertical';
  size?: string;
  className?: string;
}): ReactNode {
  return (
    <div
      className={`gov-ui-stack gov-ui-stack--${direction ?? 'vertical'} gov-ui-stack--${size} ${className}`}
    >
      {children}
    </div>
  );
}

export function Header({
  children,
  variant = 'h2',
  description,
  actions,
  className = '',
}: {
  children?: ReactNode;
  variant?: 'h1' | 'h2' | 'h3';
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}): ReactNode {
  const Tag = variant;
  return (
    <header className={`gov-ui-heading ${className}`}>
      <div>
        <Tag>{children}</Tag>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div>{actions}</div> : null}
    </header>
  );
}

export function Container({
  children,
  header,
  className = '',
  ...props
}: {
  children?: ReactNode;
  header?: ReactNode;
  className?: string;
  'data-testid'?: string;
}): ReactNode {
  return (
    <section {...props} className={`gov-ui-panel ${className}`}>
      {header ? <div className="gov-ui-panel__heading">{header}</div> : null}
      {children}
    </section>
  );
}

export function Spinner({ size: _size, ...props }: { size?: string; 'data-testid'?: string }): ReactNode {
  return (
    <div
      {...props}
      className="gov-ui-spinner"
      role="status"
      aria-label={interfaceCopy.legacyPrimitivesLabels.loading}
    >
      <span aria-hidden="true" />
      {interfaceCopy.legacyPrimitivesLabels.loadingEllipsis}
    </div>
  );
}

export function Link({
  children,
  href,
  ...props
}: {
  children?: ReactNode;
  href: string;
  'data-testid'?: string;
}): ReactNode {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}

export function ColumnLayout({
  children,
  columns = 2,
  className = '',
}: {
  children?: ReactNode;
  columns?: number;
  variant?: string;
  className?: string;
}): ReactNode {
  return (
    <div
      className={`gov-ui-columns ${className}`}
      style={{ '--gov-columns': columns } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

type Column<T> = { id: string; header: ReactNode; cell: (item: T) => ReactNode };
export function Table<T extends object>({
  items,
  columnDefinitions,
  loading,
  loadingText,
  empty,
  footer,
  ariaLabels,
  trackBy,
  variant: _variant,
  ...props
}: {
  items: T[];
  columnDefinitions: Column<T>[];
  loading?: boolean;
  loadingText?: string;
  empty?: ReactNode;
  footer?: ReactNode;
  ariaLabels?: { tableLabel?: string };
  trackBy?: keyof T;
  variant?: string;
  'data-testid'?: string;
}): ReactNode {
  if (loading) {
    const label = loadingText ?? interfaceCopy.legacyPrimitivesLabels.loadingEllipsis;
    return (
      <div {...props} className="gov-ui-table-wrap" role="status" aria-busy="true" aria-label={label}>
        <span className="gov-solo-lectores">{label}</span>
        <table aria-hidden="true">
          <thead>
            <tr>
              {columnDefinitions.map((c) => (
                <th key={c.id} scope="col">
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 4 }, (_, rowIndex) => (
              <tr key={rowIndex}>
                {columnDefinitions.map((c, colIndex) => (
                  <td key={c.id}>
                    <span
                      className={`skeleton-line ${colIndex === 0 ? 'skeleton-line--md' : 'skeleton-line--sm'}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <div className="gov-ui-table-wrap">
      <table {...props} aria-label={ariaLabels?.tableLabel}>
        <thead>
          <tr>
            {columnDefinitions.map((c) => (
              <th key={c.id} scope="col">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.length ? (
            items.map((item, i) => (
              <tr key={String(trackBy ? item[trackBy] : i)}>
                {columnDefinitions.map((c) => (
                  <td key={c.id}>{c.cell(item)}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columnDefinitions.length}>{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
      {footer ? <div className="gov-ui-table__footer">{footer}</div> : null}
    </div>
  );
}

export function Form({
  children,
  header,
  actions,
  ...props
}: FormHTMLAttributes<HTMLFormElement> & { header?: ReactNode; actions?: ReactNode }): ReactNode {
  return (
    <form {...props}>
      {header}
      <div>{children}</div>
      {actions}
    </form>
  );
}

export function FormField({
  children,
  label,
  description,
  errorText,
}: {
  children: ReactNode;
  label: ReactNode;
  description?: ReactNode;
  errorText?: ReactNode;
}): ReactNode {
  return (
    <label className="gov-ui-field">
      <span>{label}</span>
      {description ? <small>{description}</small> : null}
      {children}
      {errorText ? (
        <span className="gov-ui-field__error" role="alert">
          {errorText}
        </span>
      ) : null}
    </label>
  );
}

export function Input({
  onChange,
  nativeInputAttributes,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  value?: string;
  onChange?: (event: { detail: { value: string } }) => void;
  nativeInputAttributes?: Omit<InputHTMLAttributes<HTMLInputElement>, 'data-testid'> & {
    'data-testid'?: string;
  };
}): ReactNode {
  return (
    <input
      {...props}
      {...nativeInputAttributes}
      onChange={(event) => onChange?.({ detail: { value: event.currentTarget.value } })}
      className={`gov-ui-input ${props.className ?? ''}`}
    />
  );
}

export function Modal({
  children,
  visible,
  header,
  onDismiss,
  footer,
  closeAriaLabel = interfaceCopy.legacyPrimitivesLabels.closeDialog,
  showCloseButton = true,
  ...props
}: {
  children?: ReactNode;
  visible?: boolean;
  header?: ReactNode;
  onDismiss?: () => void;
  footer?: ReactNode;
  closeAriaLabel?: string;
  showCloseButton?: boolean;
  'data-testid'?: string;
}): ReactNode {
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!visible) return;
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const contenedor = previo?.closest<HTMLElement>('dialog') ?? null;
    const items = dialog.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
    );
    (items?.[0] ?? dialog.current)?.focus();
    return () => {
      if (previo?.isConnected) {
        previo.focus();
      } else if (contenedor?.isConnected) {
        contenedor
          .querySelector<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
          )
          ?.focus();
      }
    };
  }, [visible]);
  if (!visible) return null;
  return (
    <div
      className="gov-ui-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onDismiss?.();
      }}
    >
      <section
        {...props}
        ref={dialog}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && onDismiss) {
            e.preventDefault();
            e.stopPropagation();
            onDismiss();
          }
          if (e.key === 'Tab') {
            const controls = [
              ...(dialog.current?.querySelectorAll<HTMLElement>(
                'button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
              ) ?? []),
            ];
            if (e.shiftKey && document.activeElement === controls[0]) {
              e.preventDefault();
              controls.at(-1)?.focus();
            } else if (!e.shiftKey && document.activeElement === controls.at(-1)) {
              e.preventDefault();
              controls[0]?.focus();
            }
          }
        }}
        className="gov-ui-modal"
        role="dialog"
        aria-modal="true"
        aria-label={typeof header === 'string' ? header : undefined}
      >
        <header>
          <h2>{header}</h2>
          {showCloseButton ? (
            <button type="button" aria-label={closeAriaLabel} onClick={onDismiss}>
              ×
            </button>
          ) : null}
        </header>
        <div>{children}</div>
        {footer ? <footer>{footer}</footer> : null}
      </section>
    </div>
  );
}
