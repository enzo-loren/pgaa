// #ai-dlc-gov
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: 'primary' | 'quiet' | 'danger';
};

export function Button({ children, className = '', variant = 'quiet', ...props }: Props): ReactNode {
  return (
    <button
      className={['gov-ui-button', `gov-ui-button--${variant}`, className].filter(Boolean).join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
