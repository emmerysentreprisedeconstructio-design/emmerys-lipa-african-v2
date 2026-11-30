import type { ReactNode } from 'react';

interface FieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export const inputClass = (hasError: boolean): string =>
  [
    'w-full rounded-lg border bg-white px-3.5 py-3 text-base text-[#10261E]',
    'placeholder:text-[#10261E]/40 outline-none transition-colors',
    'focus:border-[#0A3B2C] focus:ring-2 focus:ring-[#F5B21B]/60',
    hasError ? 'border-[#B3261E]' : 'border-[#10261E]/25',
  ].join(' ');

export function Field({ label, htmlFor, error, hint, children }: FieldProps) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-sm font-semibold text-[#10261E]"
      >
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${htmlFor}-hint`} className="mt-1 text-xs text-[#10261E]/60">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="mt-1 text-sm font-medium text-[#B3261E]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
