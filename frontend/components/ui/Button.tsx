import { ButtonHTMLAttributes, forwardRef } from 'react';
import clsx from 'clsx';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={clsx(
          'inline-flex items-center justify-center font-medium rounded transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
          size === 'md' ? 'px-4 py-2 text-sm' : 'px-3 py-1.5 text-xs',
          variant === 'primary' && 'bg-ink text-paper hover:bg-signal',
          variant === 'secondary' && 'bg-white border border-line text-ink hover:border-ink',
          variant === 'ghost' && 'text-muted hover:text-ink hover:bg-line/50',
          variant === 'danger' && 'bg-white border border-trust-malicious text-trust-malicious hover:bg-trust-malicious hover:text-white',
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';