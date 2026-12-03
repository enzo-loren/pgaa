import { useId, useState, type ReactNode } from 'react';

export function DecisionDisclosure({
  title,
  children,
  defaultOpen = false,
  testId,
  toggleTestId,
  contentTestId,
}: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  testId?: string;
  toggleTestId?: string;
  contentTestId?: string;
}): ReactNode {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="gov-plegable" data-testid={testId}>
      <h3>
        <button
          type="button"
          className="gov-plegable__boton"
          data-testid={toggleTestId}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {title}
        </button>
      </h3>
      <div id={id} hidden={!open} data-testid={open ? contentTestId : undefined}>
        {open ? children : null}
      </div>
    </section>
  );
}
