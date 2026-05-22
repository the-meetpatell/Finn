import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type BadgeTone = 'neutral' | 'pending' | 'posted' | 'danger' | 'info';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  readonly children: ReactNode;
  readonly tone?: BadgeTone;
}

const TONE_CLASS: Record<BadgeTone, string> = {
  neutral: 'bg-[#1a2030] text-[var(--foreground)]',
  pending: 'bg-[#3a2c00] text-[var(--warning)]',
  posted: 'bg-[#053a26] text-[var(--success)]',
  danger: 'bg-[#3a0c0c] text-[var(--danger)]',
  info: 'bg-[#0c2a3a] text-[var(--accent)]',
};

export const Badge = ({ children, tone = 'neutral', className, ...rest }: BadgeProps) => (
  <span
    className={cn(
      'inline-flex items-center rounded-md px-2 py-0.5 text-[0.72rem] font-semibold',
      TONE_CLASS[tone],
      className,
    )}
    {...rest}
  >
    {children}
  </span>
);
