import * as React from 'react';
import { cn } from '@/lib/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'coral' | 'outline' | 'yellow' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  default: '!bg-[#3d53eb] !text-white !border-0 hover:!bg-[#2c3fc7]',
  coral: '!bg-gradient-to-r !from-[#ff0844] !to-[#ff8b67] !text-white !border-0 shadow-md hover:brightness-105',
  outline: '!border !border-[#ff0844] !text-[#ff0844] !bg-transparent hover:!bg-[#ff0844] hover:!text-white',
  yellow: '!bg-[#f9d423] !text-[#29323c] !border-0 hover:!bg-[#ecc614]',
  ghost: '!bg-transparent !border-0 text-current hover:!bg-black/5',
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-7 text-sm',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-bold uppercase tracking-wide transition-all disabled:pointer-events-none disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    />
  )
);
Button.displayName = 'Button';
