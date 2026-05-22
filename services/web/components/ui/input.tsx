import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '../../lib/cn';

const BASE = [
  'w-full rounded-lg border bg-[#0e1422] text-[var(--foreground)]',
  'placeholder:text-[var(--muted)]',
  'px-3 py-2.5 sm:px-4 sm:py-3',
  'border-[var(--border)]',
  'focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/30',
  'disabled:opacity-60 disabled:pointer-events-none',
].join(' ');

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly label?: string;
  readonly hint?: ReactNode;
  readonly error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, id, className, ...rest }, ref) => {
    const inputId = id ?? rest.name;
    return (
      <label htmlFor={inputId} className="flex flex-col gap-1.5 w-full">
        {label ? (
          <span className="text-sm font-medium text-[var(--foreground)]">{label}</span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? `${inputId}-hint` : undefined}
          className={cn(BASE, error && 'border-[var(--danger)]', className)}
          {...rest}
        />
        {error ? (
          <span id={`${inputId}-hint`} className="text-xs text-[var(--danger)]">
            {error}
          </span>
        ) : hint ? (
          <span id={`${inputId}-hint`} className="text-xs text-[var(--muted)]">
            {hint}
          </span>
        ) : null}
      </label>
    );
  },
);
Input.displayName = 'Input';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  readonly label?: string;
  readonly hint?: ReactNode;
  readonly error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, id, className, ...rest }, ref) => {
    const inputId = id ?? rest.name;
    return (
      <label htmlFor={inputId} className="flex flex-col gap-1.5 w-full">
        {label ? (
          <span className="text-sm font-medium text-[var(--foreground)]">{label}</span>
        ) : null}
        <textarea
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? `${inputId}-hint` : undefined}
          className={cn(
            BASE,
            'min-h-[88px] resize-y',
            error && 'border-[var(--danger)]',
            className,
          )}
          {...rest}
        />
        {error ? (
          <span id={`${inputId}-hint`} className="text-xs text-[var(--danger)]">
            {error}
          </span>
        ) : hint ? (
          <span id={`${inputId}-hint`} className="text-xs text-[var(--muted)]">
            {hint}
          </span>
        ) : null}
      </label>
    );
  },
);
Textarea.displayName = 'Textarea';
