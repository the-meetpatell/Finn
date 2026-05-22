import type { ElementType, HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type StackGap = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type StackAlign = 'start' | 'center' | 'end' | 'stretch';
export type StackJustify = 'start' | 'center' | 'end' | 'between' | 'around';

export interface StackProps extends HTMLAttributes<HTMLElement> {
  readonly children: ReactNode;
  readonly as?: ElementType;
  readonly direction?: 'row' | 'col' | 'row-reverse' | 'col-reverse';
  readonly responsive?: boolean;
  readonly gap?: StackGap;
  readonly align?: StackAlign;
  readonly justify?: StackJustify;
  readonly wrap?: boolean;
}

const GAP_CLASS: Record<StackGap, string> = {
  none: 'gap-0',
  xs: 'gap-1',
  sm: 'gap-2',
  md: 'gap-3 sm:gap-4',
  lg: 'gap-4 sm:gap-6',
  xl: 'gap-6 sm:gap-8',
};

const ALIGN_CLASS: Record<StackAlign, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
};

const JUSTIFY_CLASS: Record<StackJustify, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
  around: 'justify-around',
};

const DIRECTION_CLASS = {
  row: 'flex-row',
  col: 'flex-col',
  'row-reverse': 'flex-row-reverse',
  'col-reverse': 'flex-col-reverse',
} as const;

export const Stack = ({
  children,
  as: As = 'div',
  direction = 'col',
  responsive = false,
  gap = 'md',
  align,
  justify,
  wrap = false,
  className,
  ...rest
}: StackProps) => (
  <As
    className={cn(
      'flex',
      responsive ? 'flex-col sm:flex-row' : DIRECTION_CLASS[direction],
      GAP_CLASS[gap],
      align && ALIGN_CLASS[align],
      justify && JUSTIFY_CLASS[justify],
      wrap && 'flex-wrap',
      className,
    )}
    {...rest}
  >
    {children}
  </As>
);
