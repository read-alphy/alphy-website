import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'

import { cn } from '@/lib/utils'

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0'

const BUTTON_VARIANTS = {
  default: 'bg-primary text-primary-foreground hover:bg-primary/85',
  destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/85',
  outline: 'border border-input bg-background hover:bg-secondary',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-[hsl(var(--stone-hover))]',
  ghost: 'hover:bg-secondary',
  dark: 'bg-foreground text-background hover:bg-foreground/80',
  link: 'text-primary underline-offset-4 hover:underline',
} as const

const BUTTON_SIZES = {
  default: 'h-[42px] px-5',
  sm: 'h-9 px-3.5 text-sm',
  lg: 'h-[52px] rounded-lg px-6',
  icon: 'h-9 w-9',
} as const

export type ButtonVariant = keyof typeof BUTTON_VARIANTS
export type ButtonSize = keyof typeof BUTTON_SIZES

export interface ButtonVariantsOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
}

function buttonVariants({
  variant = 'default',
  size = 'default',
  className,
}: ButtonVariantsOptions = {}): string {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className)
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
