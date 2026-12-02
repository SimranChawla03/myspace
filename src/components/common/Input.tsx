import * as React from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  rightElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, rightElement, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-[#493641]">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'flex h-10 w-full rounded-xl border border-[#F2D7E2] bg-white px-3.5 py-2 text-sm text-[#493641] placeholder:text-[#927A87]/70 transition-colors focus:border-[#D94F89] focus:outline-none focus:ring-2 focus:ring-[#F8CFE0]',
              error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-200',
              rightElement && 'pr-10',
              className,
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute inset-y-0 right-2.5 flex items-center">{rightElement}</div>
          )}
        </div>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        {!error && hint && <p className="text-xs text-[#927A87]">{hint}</p>}
      </div>
    );
  },
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id || generatedId;
    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label htmlFor={textareaId} className="block text-xs font-medium text-[#493641]">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          className={cn(
            'flex min-h-[88px] w-full rounded-xl border border-[#F2D7E2] bg-white px-3.5 py-2.5 text-sm text-[#493641] placeholder:text-[#927A87]/70 transition-colors focus:border-[#D94F89] focus:outline-none focus:ring-2 focus:ring-[#F8CFE0]',
            error && 'border-rose-400',
            className,
          )}
          {...props}
        />
        {error && <p className="text-xs text-rose-600">{error}</p>}
      </div>
    );
  },
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label htmlFor={selectId} className="block text-xs font-medium text-[#493641]">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'flex h-10 w-full rounded-xl border border-[#F2D7E2] bg-white px-3 py-2 text-sm text-[#493641] transition-colors focus:border-[#D94F89] focus:outline-none focus:ring-2 focus:ring-[#F8CFE0]',
            error && 'border-rose-400',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p className="text-xs text-rose-600">{error}</p>}
      </div>
    );
  },
);
Select.displayName = 'Select';
