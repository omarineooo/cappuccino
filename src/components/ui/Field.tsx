"use client";

import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils";

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  /** Extra classes for the input itself (className stays on the wrapper). */
  inputClassName?: string;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, hint, error, className, inputClassName, id, ...rest }, ref) {
  const auto = useId();
  const inputId = id ?? auto;
  const describedBy = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-12 w-full rounded-[var(--radius-btn)] bg-white px-4 text-[0.95rem] text-espresso shadow-[inset_0_0_0_1px_rgb(53_37_31/0.14)] outline-none transition-shadow placeholder:text-muted/70 focus:shadow-[inset_0_0_0_2px_var(--color-mocha)]",
          error && "shadow-[inset_0_0_0_2px_var(--color-bad)] focus:shadow-[inset_0_0_0_2px_var(--color-bad)]",
          inputClassName,
        )}
        {...rest}
      />
      {error ? (
        <p id={`${inputId}-err`} className="mt-1.5 text-sm text-bad" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
