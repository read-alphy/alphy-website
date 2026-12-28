'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Coins,
  Globe,
  Link2,
  Loader2,
  Lock,
  Upload,
  X,
} from 'lucide-react'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { AudioDropzone, type AudioFileSelection } from '@/components/submit/AudioDropzone'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError, uploadAudioWithProgress } from '@/lib/api/client'
import { getSourceDetail, submitSourceUrl } from '@/lib/api/endpoints'
import { getSourceTypeMeta, getThumbnailUrl, parseMediaUrl } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { type SourceDetail } from '@/types/api'

function ErrorAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="break-words">{message}</span>
      </div>
      {/credit|not enough minutes/i.test(message) ? (
        <Link href="/plans" className="shrink-0 font-medium underline underline-offset-4">
          Add credits
        </Link>
      ) : null}
    </div>
  )
}

export function SubmitClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, isAuthReady, credits, isStatusLoading, isStatusError, refreshCredits } = useAuth()
  const { toast } = useToast()

  const prefilledUrl = searchParams.get('url') ?? ''
  const [tab, setTab] = useState<'link' | 'upload'>('link')
  const [urlInput, setUrlInput] = useState(prefilledUrl)
  const [submittingUrl, setSubmittingUrl] = useState(false)
  const [urlError, setUrlError] = useState<string | null>(null)
  const [checking, setChecking] = useState(Boolean(prefilledUrl))
  const [lookupFailed, setLookupFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [existing, setExisting] = useState<SourceDetail | null>(null)

  const [audio, setAudio] = useState<AudioFileSelection | null>(null)
  const [isPublic, setIsPublic] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setUrlInput(prefilledUrl)
    setUrlError(null)
  }, [prefilledUrl])
  useEffect(() => () => abortRef.current?.abort(), [])

  const parsedUrl = useMemo(() => parseMediaUrl(urlInput), [urlInput])
  const parsedMeta = useMemo(
    () => (parsedUrl ? getSourceTypeMeta(parsedUrl.sourceType) : null),
    [parsedUrl],
  )

  useEffect(() => {
    setLookupFailed(false)
    if (!user || !parsedUrl) {
      setExisting(null)
      setChecking(false)
      return
    }
    const ctrl = new AbortController()
    setChecking(true)
    setExisting(null)
    const t = setTimeout(() => {
      void getSourceDetail(parsedUrl.sourceType, parsedUrl.sourceId, {
        signal: ctrl.signal,
        timeoutMs: 6000,
      })
        .then((d) => {
          if (!ctrl.signal.aborted && d && d.status !== 'failed') setExisting(d)
        })
        .catch((err: unknown) => {
          if (!ctrl.signal.aborted && !(err instanceof ApiError && err.isNotFound)) setLookupFailed(true)
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setChecking(false)
        })
    }, 400)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [user, parsedUrl, retry])

  if (!isAuthReady) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-7 px-5 py-8 sm:px-8 sm:py-14">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    )
  }
  if (!user) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
        <AuthorizationGate
          mode="auth-required"
          nextPath={prefilledUrl ? `/submit?url=${encodeURIComponent(prefilledUrl)}` : '/submit'}
          title="Sign in to submit media"
          description="Submit YouTube, Apple Podcasts, X Spaces, Twitch VODs, or upload your own audio."
        />
      </div>
    )
  }

  const handleSubmitLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setUrlError(null)
    if (!urlInput.trim()) return setUrlError('Paste a media URL to continue.')
    if (!parsedUrl)
      return setUrlError(
        'Unsupported link. Paste a YouTube, Apple Podcasts episode, X Space, X video, or Twitch VOD URL.',
      )
    if (checking || submittingUrl || lookupFailed) return
    if (existing) {
      router.push(
        `/${encodeURIComponent(existing.source_type)}/${encodeURIComponent(existing.source_id)}`,
      )
      return
    }
    setSubmittingUrl(true)
    try {
      const res = await submitSourceUrl(parsedUrl.normalizedUrl)
      void refreshCredits(true)
      toast({ title: 'Media submitted', variant: 'success' })
      router.push(`/${encodeURIComponent(res.source_type)}/${encodeURIComponent(res.source_id)}`)
    } catch (err) {
      setUrlError(err instanceof ApiError ? err.message : 'Could not submit this link. Try again.')
      setSubmittingUrl(false)
    }
  }

  const handleUpload = async () => {
    if (!audio) return setUploadError('Choose an audio file to upload.')
    setUploadError(null)
    setUploading(true)
    setProgress(0)
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      const res = await uploadAudioWithProgress({
        file: audio.file,
        isPublic,
        onProgress: setProgress,
        signal: ctrl.signal,
      })
      void refreshCredits(true)
      toast({ title: 'Audio uploaded', description: 'Transcription has started.', variant: 'success' })
      setAudio(null)
      setIsPublic(false)
      router.push(`/up/${encodeURIComponent(res.source_id)}`)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') toast({ title: 'Upload canceled' })
      else setUploadError(err instanceof ApiError ? err.message : 'Audio upload failed. Try again.')
    } finally {
      abortRef.current = null
      setUploading(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-7 px-5 py-8 sm:px-8 sm:py-14">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">Submit media</h1>
        <Link
          href="/plans"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start text-sm font-medium text-foreground transition-colors hover:text-primary sm:self-auto"
        >
          <Coins className="h-3.5 w-3.5 text-primary" />
          <span>
            {isStatusLoading
              ? '…'
              : isStatusError
                ? 'Balance unavailable'
                : `${Math.floor(credits).toLocaleString()} min`}
          </span>
          <span className="text-muted-foreground">&middot; Add credits</span>
        </Link>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v === 'upload' ? 'upload' : 'link')}>
        <div className="pb-6">
          <TabsList aria-label="Media type" className="grid h-12 w-full grid-cols-2">
            <TabsTrigger value="link" className="h-10 gap-2 px-1" disabled={uploading}>
              <Link2 className="h-4 w-4" />
              Paste Link
            </TabsTrigger>
            <TabsTrigger value="upload" className="h-10 gap-2 px-1" disabled={submittingUrl}>
              <Upload className="h-4 w-4" />
              Upload Audio
            </TabsTrigger>
          </TabsList>
        </div>

        <div>
          <TabsContent value="link" className="mt-0 space-y-4">
            <form onSubmit={handleSubmitLink} className="space-y-4" noValidate>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="submit-url-input">Media URL</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    {checking && parsedUrl ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Checking archive…
                      </span>
                    ) : null}
                    {parsedMeta ? (
                      <span
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-[11px] font-medium',
                          parsedMeta.badgeClass,
                        )}
                      >
                        {parsedMeta.label}
                      </span>
                    ) : null}
                  </div>
                </div>
                <Input
                  id="submit-url-input"
                  type="url"
                  className="h-12 bg-card text-base"
                  aria-invalid={Boolean(urlError)}
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value)
                    setUrlError(null)
                  }}
                  placeholder="https://www.youtube.com/watch?v=…"
                  disabled={submittingUrl}
                />
                <p className="text-sm leading-relaxed text-muted-foreground">
                  YouTube, Apple Podcasts, X Spaces, X videos and Twitch recordings.
                </p>
              </div>

              {existing ? (
                <div className="flex flex-col gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getThumbnailUrl(existing.source_type, existing.source_id, existing.thumbnail)}
                      alt=""
                      onError={(event) => {
                        event.currentTarget.style.display = 'none'
                      }}
                      className="hidden h-12 w-20 shrink-0 rounded-md object-cover sm:block"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        In the archive · Free
                      </p>
                      <p className="truncate text-sm font-semibold text-foreground">
                        {existing.title || 'Untitled source'}
                      </p>
                      {existing.creator_name ? (
                        <p className="truncate text-xs text-muted-foreground">{existing.creator_name}</p>
                      ) : null}
                    </div>
                  </div>
                  <Button asChild className="h-11 shrink-0">
                    <Link
                      href={`/${encodeURIComponent(existing.source_type)}/${encodeURIComponent(existing.source_id)}`}
                    >
                      Open summary
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              ) : null}

              {urlError ? <ErrorAlert message={urlError} /> : null}

              {lookupFailed ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  Could not check the archive.
                  <Button type="button" variant="outline" onClick={() => setRetry((n) => n + 1)}>
                    Try again
                  </Button>
                </div>
              ) : (
                !existing && (
                  <Button
                    type="submit"
                    className="h-12 w-full"
                    disabled={submittingUrl || checking || !urlInput.trim()}
                  >
                    {submittingUrl ? (
                      <>
                        <Loader2 className="animate-spin" />
                        Submitting…
                      </>
                    ) : (
                      <>
                        Transcribe and summarize
                        <ArrowRight />
                      </>
                    )}
                  </Button>
                )
              )}
            </form>
          </TabsContent>

          <TabsContent
            value="upload"
            forceMount
            hidden={tab !== 'upload'}
            className="mt-0 space-y-5 data-[state=inactive]:hidden"
          >
            <AudioDropzone
              selection={audio}
              onSelect={(sel) => {
                setAudio(sel)
                setUploadError(null)
                if (!sel) setIsPublic(false)
              }}
              disabled={uploading}
            />

            <div className="flex items-start justify-between gap-4 border-y py-5">
              <div className="flex items-start gap-2.5">
                {isPublic ? (
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                ) : (
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <div className="space-y-0.5">
                  <Label htmlFor="upload-visibility-switch" className="text-sm font-medium">
                    Make transcript public
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {isPublic
                      ? 'Anyone can find and read the transcript.'
                      : 'Only you can read the transcript.'}
                  </p>
                </div>
              </div>
              <Switch
                id="upload-visibility-switch"
                checked={isPublic}
                onCheckedChange={setIsPublic}
                disabled={uploading}
              />
            </div>

            {uploading ? (
              <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-4">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>Uploading audio…</span>
                  <span className="font-mono text-muted-foreground">{progress}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Audio upload"
                  aria-valuenow={progress}
                  className="h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ) : null}

            {uploadError ? <ErrorAlert message={uploadError} /> : null}

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                className="h-12 flex-1"
                onClick={() => void handleUpload()}
                disabled={uploading || !audio}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading ({progress}%)
                  </>
                ) : (
                  <>
                    Upload and transcribe
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
              {uploading ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-12"
                  onClick={() => abortRef.current?.abort()}
                >
                  <X className="h-4 w-4" />
                  Cancel
                </Button>
              ) : null}
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}
