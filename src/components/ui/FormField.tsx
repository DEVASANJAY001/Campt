import { type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

const controlBase =
  'w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20 disabled:opacity-50';

interface FieldWrapperProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  helper?: string;
  children: React.ReactNode;
  className?: string;
}

export function FieldWrapper({ id, label, required, error, helper, children, className }: FieldWrapperProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[12.5px] font-medium text-[var(--text-secondary)]">
        {label}
        {required && <span className="ml-0.5 text-[#dc2626]" aria-hidden="true">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[12px] text-[#dc2626] dark:text-[#fca5a5]">
          {error}
        </p>
      ) : helper ? (
        <p id={`${id}-help`} className="text-[12px] text-[var(--text-muted)]">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({
  className,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { error?: boolean }) {
  return (
    <input
      className={cn(
        controlBase,
        'h-9',
        error && 'border-[#dc2626] focus:border-[#dc2626] focus:ring-[#dc2626]/20',
        className,
      )}
      aria-invalid={error || undefined}
      {...props}
    />
  );
}

export function SelectInput({
  className,
  error,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }) {
  return (
    <select
      className={cn(
        controlBase,
        'h-9 pr-8',
        error && 'border-[#dc2626] focus:border-[#dc2626] focus:ring-[#dc2626]/20',
        className,
      )}
      aria-invalid={error || undefined}
      {...props}
    >
      {children}
    </select>
  );
}

export function TextArea({
  className,
  error,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  return (
    <textarea
      className={cn(
        controlBase,
        'py-2 min-h-[76px] resize-y',
        error && 'border-[#dc2626] focus:border-[#dc2626] focus:ring-[#dc2626]/20',
        className,
      )}
      aria-invalid={error || undefined}
      {...props}
    />
  );
}
