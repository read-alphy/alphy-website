'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'

interface PopoverContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  rootRef: React.RefObject<HTMLDivElement | null>
  triggerRef: React.RefObject<HTMLElement | null>
}

const PopoverContext = React.createContext<PopoverContextValue | null>(null)

export interface PopoverProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}

function Popover({ open: controlledOpen, defaultOpen = false, onOpenChange, children }: PopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = controlledOpen ?? uncontrolledOpen
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const triggerRef = React.useRef<HTMLElement | null>(null)

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(next)
      }
      onOpenChange?.(next)
    },
    [controlledOpen, onOpenChange],
  )

  React.useEffect(() => {
    if (!open) return

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, setOpen])

  const ctx = React.useMemo(() => ({ open, setOpen, rootRef, triggerRef }), [open, setOpen])

  return (
    <PopoverContext.Provider value={ctx}>
      <div ref={rootRef} className="relative inline-flex">
        {children}
      </div>
    </PopoverContext.Provider>
  )
}

export interface PopoverTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
}

const PopoverTrigger = React.forwardRef<HTMLButtonElement, PopoverTriggerProps>(
  ({ asChild = false, onClick, children, ...props }, ref) => {
    const ctx = React.useContext(PopoverContext)
    if (!ctx) throw new Error('PopoverTrigger must be used within Popover')

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      ctx.triggerRef.current = e.currentTarget
      onClick?.(e)
      if (!e.defaultPrevented) {
        ctx.setOpen(!ctx.open)
      }
    }

    const triggerAttrs = {
      'aria-expanded': ctx.open,
      'aria-haspopup': 'dialog' as const,
      'data-state': ctx.open ? 'open' : 'closed',
    }

    if (asChild && React.isValidElement<React.ButtonHTMLAttributes<HTMLButtonElement>>(children)) {
      const childOnClick = children.props.onClick
      return React.cloneElement(children, {
        ...props,
        ...triggerAttrs,
        onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
          childOnClick?.(e)
          handleClick(e)
        },
      })
    }

    return (
      <button ref={ref} type="button" onClick={handleClick} {...triggerAttrs} {...props}>
        {children}
      </button>
    )
  },
)
PopoverTrigger.displayName = 'PopoverTrigger'

export interface PopoverContentProps extends React.HTMLAttributes<HTMLDivElement> {
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
}

const ALIGN_CLASSES: Record<'start' | 'center' | 'end', string> = {
  start: 'left-0',
  center: 'left-1/2 -translate-x-1/2',
  end: 'right-0',
}

const PopoverContent = React.forwardRef<HTMLDivElement, PopoverContentProps>(
  ({ className, align = 'center', sideOffset = 4, style, ...props }, ref) => {
    const ctx = React.useContext(PopoverContext)
    if (!ctx) throw new Error('PopoverContent must be used within Popover')
    const { open, rootRef } = ctx

    // Keep the panel inside the screen when its trigger sits near an edge.
    React.useLayoutEffect(() => {
      const el = rootRef.current?.querySelector<HTMLElement>('[role="dialog"]')
      if (!open || !el) return
      const { left, right } = el.getBoundingClientRect()
      const over = Math.max(0, right - (document.documentElement.clientWidth - 16))
      const shift = Math.max(16 - left, -over)
      if (over || left < 16) el.style.translate = `${shift}px 0`
    }, [open, rootRef])

    if (!open) return null

    return (
      <div
        ref={ref}
        role="dialog"
        data-state="open"
        style={{ marginTop: sideOffset, ...style }}
        className={cn(
          'absolute top-full z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-4 text-popover-foreground outline-none animate-in fade-in-0 zoom-in-95',
          ALIGN_CLASSES[align],
          className,
        )}
        {...props}
      />
    )
  },
)
PopoverContent.displayName = 'PopoverContent'

export { Popover, PopoverContent, PopoverTrigger }
