import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly children: ReactNode;
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly fullWidth?: boolean;
  readonly leadingIcon?: ReactNode;
  readonly trailingIcon?: ReactNode;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent)] border-[var(--accent)] text-white hover:bg-[var(--color-accent-strong)]',
  secondary: 'bg-[#1a2030] border-[var(--border)] text-[var(--foreground)] hover:bg-[#232a3a]',
  ghost: 'bg-transparent border-transparent text-[var(--foreground)] hover:bg-[#1a2030]',
  danger: 'bg-[var(--danger)] border-[var(--danger)] text-white hover:opacity-90',
  success: 'bg-[var(--success)] border-[var(--success)] text-[#02160e] hover:opacity-90',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'px-3 py-2 text-sm min-h-[40px]',
  md: 'px-4 py-2.5 min-h-[44px]',
  lg: 'px-5 py-3 text-base sm:text-lg min-h-[48px]',
};

export const Button = ({
  children,
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  leadingIcon,
  trailingIcon,
  className,
  type = 'button',
  ...rest
}: ButtonProps) => (
  <button
    type={type}
    className={cn(
      'inline-flex items-center justify-center gap-2 rounded-lg border font-medium',
      'transition-colors active:translate-y-px disabled:opacity-60 disabled:pointer-events-none',
      'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
      VARIANT_CLASS[variant],
      SIZE_CLASS[size],
      fullWidth && 'w-full',
      className,
    )}
    {...rest}
  >
    {leadingIcon ? <span aria-hidden>{leadingIcon}</span> : null}
    <span>{children}</span>
    {trailingIcon ? <span aria-hidden>{trailingIcon}</span> : null}
  </button>
);
