import { InputHTMLAttributes, forwardRef } from 'react';
import clsx from 'clsx';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-sm font-medium text-ink">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={id}
          className={clsx(
            'w-full px-3 py-2 text-sm bg-white border rounded outline-none transition-colors',
            'placeholder:text-muted/70',
            error ? 'border-trust-malicious' : 'border-line focus:border-signal',
            className
          )}
          {...props}
        />
        {error && <p className="text-xs text-trust-malicious">{error}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';