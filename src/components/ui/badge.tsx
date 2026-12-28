import * as React from 'react'

import { cn } from '@/lib/utils'

const BADGE_BASE =
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2'

const BADGE_VARIANTS = {
  default: 'border-transparent bg-primary text-primary-foreground shadow-sm hover:bg-primary/90',
  secondary: 'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
  destructive:
    'border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90',
  outline: 'border-border text-foreground',
} as const

export type BadgeVariant = keyof typeof BADGE_VARIANTS

export interface BadgeVariantsOptions {
  variant?: BadgeVariant
  className?: string
}

function badgeVariants({ variant = 'default', className }: BadgeVariantsOptions = {}): string {
  return cn(BADGE_BASE, BADGE_VARIANTS[variant], className)
}

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: BadgeVariant
}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
