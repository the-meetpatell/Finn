import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type GridGap = 'none' | 'sm' | 'md' | 'lg' | 'xl';

export interface GridProps extends HTMLAttributes<HTMLDivElement> {
  readonly children: ReactNode;
  readonly cols?: { base?: number; sm?: number; md?: number; lg?: number; xl?: number };
  readonly minItemWidth?: string;
  readonly gap?: GridGap;
}

const GAP_CLASS: Record<GridGap, string> = {
  none: 'gap-0',
  sm: 'gap-2 sm:gap-3',
  md: 'gap-3 sm:gap-4 lg:gap-5',
  lg: 'gap-4 sm:gap-6 lg:gap-8',
  xl: 'gap-6 sm:gap-8 lg:gap-10',
};

const COL_CLASS: Record<string, Record<number, string>> = {
  base: {
    1: 'grid-cols-1',
    2: 'grid-cols-2',
    3: 'grid-cols-3',
    4: 'grid-cols-4',
    6: 'grid-cols-6',
    12: 'grid-cols-12',
  },
  sm: {
    1: 'sm:grid-cols-1',
    2: 'sm:grid-cols-2',
    3: 'sm:grid-cols-3',
    4: 'sm:grid-cols-4',
    6: 'sm:grid-cols-6',
    12: 'sm:grid-cols-12',
  },
  md: {
    1: 'md:grid-cols-1',
    2: 'md:grid-cols-2',
    3: 'md:grid-cols-3',
    4: 'md:grid-cols-4',
    6: 'md:grid-cols-6',
    12: 'md:grid-cols-12',
  },
  lg: {
    1: 'lg:grid-cols-1',
    2: 'lg:grid-cols-2',
    3: 'lg:grid-cols-3',
    4: 'lg:grid-cols-4',
    6: 'lg:grid-cols-6',
    12: 'lg:grid-cols-12',
  },
  xl: {
    1: 'xl:grid-cols-1',
    2: 'xl:grid-cols-2',
    3: 'xl:grid-cols-3',
    4: 'xl:grid-cols-4',
    6: 'xl:grid-cols-6',
    12: 'xl:grid-cols-12',
  },
};

export const Grid = ({
  children,
  cols = { base: 1, md: 2, lg: 3 },
  minItemWidth,
  gap = 'md',
  className,
  style,
  ...rest
}: GridProps) => {
  if (minItemWidth) {
    return (
      <div
        className={cn('grid', GAP_CLASS[gap], className)}
        style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${minItemWidth}, 1fr))`, ...style }}
        {...rest}
      >
        {children}
      </div>
    );
  }
  const classes = (Object.entries(cols) as [keyof typeof cols, number | undefined][])
    .map(([k, v]) => (v && COL_CLASS[k] ? COL_CLASS[k][v] : null))
    .filter(Boolean) as string[];
  return (
    <div className={cn('grid', classes, GAP_CLASS[gap], className)} {...rest}>
      {children}
    </div>
  );
};
