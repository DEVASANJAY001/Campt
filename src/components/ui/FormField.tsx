import { useState, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/cn';

const controlBase =
  'w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-all duration-150 hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20 disabled:opacity-50';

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

export function PasswordInput({
  className,
  error,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { error?: boolean }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        className={cn(
          controlBase,
          'h-9 pr-10',
          error && 'border-[#dc2626] focus:border-[#dc2626] focus:ring-[#dc2626]/20',
          className,
        )}
        aria-invalid={error || undefined}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
      >
        {visible ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
      </button>
    </div>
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
