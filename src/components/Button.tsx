import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/utils';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'ghost' | 'outline';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  mobileSize?: 'touch' | 'touch-lg';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', mobileSize, ...props }, ref) => {
    return (
      <button
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium transition active:scale-[.98]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
          {
            'bg-primary text-primary-foreground hover:bg-primary/90': variant === 'default',
            'hover:bg-muted': variant === 'ghost',
            'ring-1 ring-inset ring-border hover:bg-muted': variant === 'outline',
            'h-10 px-4 phone:h-11': size === 'default',
            'h-9 px-3.5 phone:h-11': size === 'sm',
            'h-11 px-6': size === 'lg',
            'h-10 w-10 md:h-10 md:w-10 phone:h-11 phone:w-11': size === 'icon' && !mobileSize,
            // Mobile touch targets (44px minimum)
            'h-11 w-11 md:h-10 md:w-10': (size === 'icon' && mobileSize === 'touch') || mobileSize === 'touch',
            'h-12 w-12 md:h-10 md:w-10': mobileSize === 'touch-lg',
          },
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
