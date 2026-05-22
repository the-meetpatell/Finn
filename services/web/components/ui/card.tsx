import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  readonly children: ReactNode;
  readonly padding?: 'none' | 'sm' | 'md' | 'lg';
  readonly tone?: 'default' | 'muted' | 'accent';
}

const PADDING_CLASS = {
  none: 'p-0',
  sm: 'p-3 sm:p-4',
  md: 'p-4 sm:p-5 lg:p-6',
  lg: 'p-5 sm:p-7 lg:p-8',
} as const;

const TONE_CLASS = {
  default: 'bg-[var(--card)] border-[var(--border)]',
  muted: 'bg-[#0e1422] border-[var(--border)]',
  accent: 'bg-[var(--card)] border-[var(--accent)]',
} as const;

export const Card = ({
  children,
  padding = 'md',
  tone = 'default',
  className,
  ...rest
}: CardProps) => (
  <div
    className={cn('rounded-xl border w-full', TONE_CLASS[tone], PADDING_CLASS[padding], className)}
    {...rest}
  >
    {children}
  </div>
);

export const CardHeader = ({ children, className, ...rest }: HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'mb-3 flex flex-col gap-1 sm:mb-4 sm:flex-row sm:items-center sm:justify-between',
      className,
    )}
    {...rest}
  >
    {children}
  </div>
);

export const CardTitle = ({ children, className, ...rest }: HTMLAttributes<HTMLHeadingElement>) => (
  <h2
    className={cn('font-semibold', className)}
    style={{ fontSize: 'var(--text-fluid-lg)' }}
    {...rest}
  >
    {children}
  </h2>
);

export const CardDescription = ({
  children,
  className,
  ...rest
}: HTMLAttributes<HTMLParagraphElement>) => (
  <p
    className={cn('text-[var(--muted)]', className)}
    style={{ fontSize: 'var(--text-fluid-sm)' }}
    {...rest}
  >
    {children}
  </p>
);
