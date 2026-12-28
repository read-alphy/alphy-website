'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Clock, FileAudio, Upload, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { formatSeconds } from '@/lib/format-timestamp'
import { cn } from '@/lib/utils'

const EXTENSIONS = ['.mp3', '.m4a', '.wav', '.webm', '.mpga', '.mpeg'] as const
const MAX_BYTES = 500 * 1024 * 1024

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

export function AudioDropzone({ selection, onSelect, disabled = false, className }: AudioDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const urlRef = useRef<string | null>(null)
  const readIdRef = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [probing, setProbing] = useState(false)

  const revokeUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }, [])

  useEffect(
    () => () => {
      readIdRef.current += 1
      revokeUrl()
    },
    [revokeUrl],
  )

  const processFile = useCallback(
    (file: File) => {
      setError(null)
      setProbing(false)
      const readId = ++readIdRef.current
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

      const finish = (secs: number | null) => {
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
      audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : null)
      audio.onerror = () => finish(null)
      audio.src = objectUrl
    },
    [onSelect, revokeUrl],
  )

  const clear = () => {
    readIdRef.current += 1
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
