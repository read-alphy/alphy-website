'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Compass, FolderPlus, Loader2, Upload } from 'lucide-react'

import { AuthFrame } from '@/components/auth/AuthFrame'
import { Button } from '@/components/ui/button'
import { saveUserMetadata } from '@/lib/api/endpoints'
import { useAuth } from '@/providers/auth-provider'

const ONBOARDING_STEPS = [
  {
    title: 'Explore archive',
    description: 'Find a talk, a podcast or a specific moment.',
    href: '/explore',
    icon: Compass,
  },
  {
    title: 'Submit link or audio',
    description: 'Get a transcript and a summary.',
    href: '/submit',
    icon: Upload,
  },
  {
    title: 'Create an Arc',
    description: 'Group recordings and ask questions about them together.',
    href: '/arc/createArc',
    icon: FolderPlus,
  },
] as const

export function WelcomeClient() {
  const router = useRouter()
  const { user } = useAuth()
  const [continuing, setContinuing] = useState(false)

  const dismissWelcome = () => {
    if (user) void saveUserMetadata({ show_welcome_form: 'false' }).catch(() => undefined)
  }

  const handleContinue = async () => {
    setContinuing(true)
    if (user) await saveUserMetadata({ show_welcome_form: 'false' }).catch(() => undefined)
    router.push('/')
  }

  return (
    <AuthFrame
      title="Welcome to Alphy"
      maxWidthClass="max-w-xl"
      footer={
        <Button type="button" className="w-full" onClick={handleContinue} disabled={continuing}>
          {continuing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              Continue to Alphy
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      }
    >
      <div className="divide-y border-t">
        {ONBOARDING_STEPS.map(({ title, description, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={dismissWelcome}
            className="group flex items-start gap-3.5 py-5 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-semibold text-foreground group-hover:text-primary">{title}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
            </div>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </div>
    </AuthFrame>
  )
}
