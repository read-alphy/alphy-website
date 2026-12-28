'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  FileAudio,
  Globe,
  Link2,
  Loader2,
  Lock,
  Upload,
  X,
} from 'lucide-react'

import { AuthorizationGate } from '@/components/shared/AuthorizationGate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError, uploadAudioWithProgress } from '@/lib/api/client'
import { getSourceDetail, submitSourceUrl } from '@/lib/api/endpoints'
import { formatSeconds } from '@/lib/format-timestamp'
import { getSourceTypeMeta, getThumbnailUrl, parseMediaUrl } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { useToast } from '@/providers/toast-provider'
import { type SourceDetail } from '@/types/api'

const EXTENSIONS = ['.mp3', '.m4a', '.wav', '.webm', '.mpga', '.mpeg'] as const
const MAX_BYTES = 500 * 1024 * 1024
const PROBE_TIMEOUT_MS = 5000

export interface AudioFileSelection {
  file: File
  durationSeconds: number | null
  estimatedMinutes: number | null
}

export interface AudioDropzoneProps {
  selection: AudioFileSelection | null
  onSelect: (selection: AudioFileSelection | null) => void
  disabled?: boolean
  className?: string
}

const formatBytes = (b: number) =>
  b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`

export function AudioDropzone({
  selection,
  onSelect,
  disabled = false,
  className,
}: AudioDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const urlRef = useRef<string | null>(null)
  const timerRef = useRef<number | null>(null)
  const readIdRef = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [probing, setProbing] = useState(false)

  const clearProbeTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const revokeUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }, [])

  useEffect(
    () => () => {
      readIdRef.current += 1
      clearProbeTimer()
      revokeUrl()
    },
    [clearProbeTimer, revokeUrl],
  )

  const processFile = useCallback(
    (file: File) => {
      setError(null)
      setProbing(false)
      const readId = ++readIdRef.current
      clearProbeTimer()
      revokeUrl()
      const lower = file.name.toLowerCase()
      if (!EXTENSIONS.some((ext) => lower.endsWith(ext))) {
        setError(`Unsupported format. Choose ${EXTENSIONS.join(', ')}.`)
        return onSelect(null)
      }
      if (file.size === 0) {
        setError('Selected file is empty.')
        return onSelect(null)
      }
      if (file.size > MAX_BYTES) {
        setError('File exceeds the 500 MB limit.')
        return onSelect(null)
      }

      onSelect({ file, durationSeconds: null, estimatedMinutes: null })
      setProbing(true)
      const objectUrl = URL.createObjectURL(file)
      urlRef.current = objectUrl
      const audio = new Audio()
      audio.preload = 'metadata'

      let settled = false
      const finish = (secs: number | null) => {
        if (settled) return
        settled = true
        clearProbeTimer()
        audio.onloadedmetadata = null
        audio.onerror = null
        audio.src = ''
        if (readIdRef.current !== readId) return
        revokeUrl()
        setProbing(false)
        const valid = secs !== null && Number.isFinite(secs) && secs >= 0
        onSelect({
          file,
          durationSeconds: valid ? secs : null,
          estimatedMinutes: valid ? Math.max(1, Math.ceil(secs / 60)) : null,
        })
      }

      timerRef.current = window.setTimeout(() => finish(null), PROBE_TIMEOUT_MS)
      audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : null)
      audio.onerror = () => finish(null)
      audio.src = objectUrl
    },
    [clearProbeTimer, onSelect, revokeUrl],
  )

  const clear = () => {
    readIdRef.current += 1
    clearProbeTimer()
    revokeUrl()
    setProbing(false)
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
    onSelect(null)
  }

  return (
    <div className={cn('space-y-3', className)}>
      <input
        ref={inputRef}
        type="file"
        accept={EXTENSIONS.join(',')}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) processFile(f)
          e.target.value = ''
        }}
        disabled={disabled}
        className="hidden"
        aria-label="Choose audio file"
      />
      {!selection ? (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={(e) => {
            e.preventDefault()
            setDragging(false)
          }}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const f = !disabled ? e.dataTransfer.files?.[0] : undefined
            if (f) processFile(f)
          }}
          aria-disabled={disabled}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-12 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            dragging
              ? 'border-primary bg-primary/5'
              : 'border-input bg-card hover:border-primary/50 hover:bg-accent/50',
            disabled && 'pointer-events-none opacity-60',
          )}
        >
          <div className="mb-3 rounded-full bg-background p-3 shadow-sm ring-1 ring-border">
            <Upload className="h-5 w-5 text-primary" />
          </div>
          <p className="text-sm font-medium text-foreground">Drop an audio file or browse</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            MP3, M4A, WAV, WEBM, MPGA, MPEG · up to 500 MB
          </p>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-primary/10 p-2.5 text-primary">
              <FileAudio className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="truncate text-sm font-medium text-foreground">{selection.file.name}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>{formatBytes(selection.file.size)}</span>
                {probing ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 animate-pulse" />
                    Reading duration…
                  </span>
                ) : selection.durationSeconds !== null ? (
                  <>
                    <span className="inline-flex items-center gap-1 font-mono text-foreground">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      {formatSeconds(selection.durationSeconds)}
                    </span>
                    {selection.estimatedMinutes !== null ? (
                      <span>~{selection.estimatedMinutes} min credit</span>
                    ) : null}
                  </>
                ) : (
                  <span>Duration unavailable</span>
                )}
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={clear}
            disabled={disabled}
            aria-label="Remove selected audio file"
            className="h-11 w-11 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  )
}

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
  const queryClient = useQueryClient()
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
  const isPrefilledMatch = Boolean(prefilledUrl && urlInput.trim() === prefilledUrl.trim())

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

    const runLookup = () => {
      void getSourceDetail(parsedUrl.sourceType, parsedUrl.sourceId, {
        signal: ctrl.signal,
        timeoutMs: 6000,
      })
        .then((d) => {
          if (!ctrl.signal.aborted && d && d.status !== 'failed') setExisting(d)
        })
        .catch((err: unknown) => {
          if (!ctrl.signal.aborted && !(err instanceof ApiError && err.isNotFound)) {
            setLookupFailed(true)
          }
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setChecking(false)
        })
    }

    if (isPrefilledMatch) {
      runLookup()
      return () => ctrl.abort()
    }

    const t = window.setTimeout(runLookup, 400)
    return () => {
      window.clearTimeout(t)
      ctrl.abort()
    }
  }, [user, parsedUrl, isPrefilledMatch, retry])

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
      <div className="mx-auto w-full max-w-2xl space-y-5 px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2 font-medium text-foreground">
            <Lock className="h-4 w-4 text-primary" />
            <span>Uploads default to private · We never train models on your audio</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Cached links: Free (0 credits) · New audio: 1 min credit/min · 100% auto-refund on
            failure · 1 free mini Deep Research run needs no login or card.{' '}
            <Link
              href="/research/sample-ai-pricing-margins"
              className="font-semibold text-primary underline underline-offset-4"
            >
              View sample research dossier
            </Link>
          </p>
        </div>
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
      void queryClient.invalidateQueries({ queryKey: ['library', user.uid, 'submissions'] })
      toast({ title: 'Media submitted', variant: 'success' })
      router.push(`/${encodeURIComponent(res.source_type)}/${encodeURIComponent(res.source_id)}`)
    } catch (err) {
      setUrlError(err instanceof ApiError ? err.message : 'Could not submit this link. Try again.')
    } finally {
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
      void queryClient.invalidateQueries({ queryKey: ['library', user.uid, 'uploads'] })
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
            <form onSubmit={(e) => void handleSubmitLink(e)} className="space-y-4" noValidate>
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
                      key={`${existing.source_type}:${existing.source_id}`}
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
                  aria-valuemin={0}
                  aria-valuemax={100}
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
