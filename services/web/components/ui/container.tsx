import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  readonly children: ReactNode;
  readonly size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  readonly padded?: boolean;
}

const SIZE_CLASS: Record<NonNullable<ContainerProps['size']>, string> = {
  sm: 'max-w-screen-sm',
  md: 'max-w-screen-md',
  lg: 'max-w-screen-lg',
  xl: 'max-w-[var(--container-app)]',
  full: 'max-w-none',
};

export const Container = ({
  children,
  size = 'xl',
  padded = true,
  className,
  ...rest
}: ContainerProps) => (
  <div
    className={cn('mx-auto w-full', SIZE_CLASS[size], padded && 'px-4 sm:px-6 lg:px-8', className)}
    {...rest}
  >
    {children}
  </div>
);
