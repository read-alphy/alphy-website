'use client'

import * as React from 'react'

interface CollapsibleContextValue {
  open: boolean
  contentId: string
  toggle: () => void
}

const CollapsibleContext = React.createContext<CollapsibleContextValue | null>(null)

export interface CollapsibleProps extends React.HTMLAttributes<HTMLDivElement> {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

const Collapsible = React.forwardRef<HTMLDivElement, CollapsibleProps>(
  ({ open: controlledOpen, defaultOpen = false, onOpenChange, children, ...props }, ref) => {
    const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
    const open = controlledOpen ?? uncontrolledOpen
    const contentId = React.useId()

    const toggle = React.useCallback(() => {
      const next = !open
      if (controlledOpen === undefined) {
        setUncontrolledOpen(next)
      }
      onOpenChange?.(next)
    }, [controlledOpen, onOpenChange, open])

    const ctx = React.useMemo(() => ({ open, contentId, toggle }), [open, contentId, toggle])

    return (
      <CollapsibleContext.Provider value={ctx}>
        <div ref={ref} data-state={open ? 'open' : 'closed'} {...props}>
          {children}
        </div>
      </CollapsibleContext.Provider>
    )
  },
)
Collapsible.displayName = 'Collapsible'

export interface CollapsibleTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
}

const CollapsibleTrigger = React.forwardRef<HTMLButtonElement, CollapsibleTriggerProps>(
  ({ asChild = false, onClick, children, ...props }, ref) => {
    const ctx = React.useContext(CollapsibleContext)
    if (!ctx) throw new Error('CollapsibleTrigger must be used within Collapsible')

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(e)
      if (!e.defaultPrevented) ctx.toggle()
    }

    const triggerProps = {
      'aria-expanded': ctx.open,
      'aria-controls': ctx.contentId,
      'data-state': ctx.open ? 'open' : 'closed',
    }

    if (asChild && React.isValidElement<React.ButtonHTMLAttributes<HTMLButtonElement>>(children)) {
      const childOnClick = children.props.onClick
      return React.cloneElement(children, {
        ...props,
        ...triggerProps,
        onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
          childOnClick?.(e)
          handleClick(e)
        },
      })
    }

    return (
      <button ref={ref} type="button" onClick={handleClick} {...triggerProps} {...props}>
        {children}
      </button>
    )
  },
)
CollapsibleTrigger.displayName = 'CollapsibleTrigger'

const CollapsibleContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ children, ...props }, ref) => {
    const ctx = React.useContext(CollapsibleContext)
    if (!ctx) throw new Error('CollapsibleContent must be used within Collapsible')
    if (!ctx.open) return null

    return (
      <div ref={ref} id={ctx.contentId} data-state="open" {...props}>
        {children}
      </div>
    )
  },
)
CollapsibleContent.displayName = 'CollapsibleContent'

export { Collapsible, CollapsibleContent, CollapsibleTrigger }
