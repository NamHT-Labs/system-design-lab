import * as React from 'react';
import { cn } from '@/lib/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'brand' | 'ice' | 'success' | 'warning';
}

const TONE_CLASSES: Record<NonNullable<BadgeProps['tone']>, string> = {
  brand: 'bg-gradient-to-r from-[#6a11cb] to-[#2575fc] text-white',
  ice: 'bg-[#e9f1fe] text-[#3d53eb]',
  success: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border border-amber-200',
};

export function Badge({ className, tone = 'ice', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3 py-1 font-mono text-xs font-bold tracking-wide',
        TONE_CLASSES[tone],
        className
      )}
      {...props}
    />
  );
}
