'use client'

import * as React from 'react'
import { ChevronDown, ChevronUp, ExternalLink, Loader2, RotateCcw, RotateCw, X } from 'lucide-react'
import Script from 'next/script'

import { Button } from '@/components/ui/button'
import { formatSeconds } from '@/lib/format-timestamp'
import { getExternalSourceUrl } from '@/lib/media-url'
import { cn } from '@/lib/utils'
import { type SourceType } from '@/types/api'

export interface MediaSeekRequest {
  seconds: number
  nonce: number
}

export interface MediaPlayerDockProps {
  sourceType: SourceType
  sourceId: string
  title: string
  mediaUrl?: string | null
  mediaLoading?: boolean
  fullWidth?: boolean
  isOpen: boolean
  initialStartSeconds: number
  seekRequest: MediaSeekRequest | null
  onClose: () => void
  onTimeChange?: (seconds: number) => void
}

interface TwitchPlayer {
  addEventListener: (event: string, handler: () => void) => void
  seek: (seconds: number) => void
  play: () => void
  getCurrentTime: () => number
}
type TwitchWindow = Window & {
  Twitch?: {
    Player: {
      new (element: string, options: Record<string, unknown>): TwitchPlayer
      READY: string
    }
  }
}

function MediaPlayerBody({
  sourceType,
  sourceId,
  title,
  mediaUrl,
  mediaLoading = false,
  fullWidth,
  initialStartSeconds,
  seekRequest,
  onClose,
  onTimeChange,
}: Omit<MediaPlayerDockProps, 'isOpen'>) {
  // Captured once on mount so YouTube iframe src never reloads on subsequent seeks
  const [mountStart] = React.useState(() => Math.max(0, Math.floor(initialStartSeconds)))
  const [isMinimized, setIsMinimized] = React.useState(false)
  const [twitchReady, setTwitchReady] = React.useState(
    () => typeof window !== 'undefined' && Boolean((window as TwitchWindow).Twitch),
  )
  const [twitchFailed, setTwitchFailed] = React.useState(false)
  const [audioError, setAudioError] = React.useState(false)
  const [displayTime, setDisplayTime] = React.useState(mountStart)
  const twitchRef = React.useRef<TwitchPlayer | null>(null)
  const audioRef = React.useRef<HTMLAudioElement | null>(null)

  const iframeRef = React.useRef<HTMLIFrameElement | null>(null)
  const localTimeRef = React.useRef(mountStart)
  const lastNonceRef = React.useRef(seekRequest ? seekRequest.nonce : -1)
  const onTimeChangeRef = React.useRef(onTimeChange)
  React.useEffect(() => {
    onTimeChangeRef.current = onTimeChange
  }, [onTimeChange])

  React.useEffect(() => {
    setAudioError(false)
  }, [mediaUrl])

  const isAudioSource =
    sourceType === 'ap' || sourceType === 'sp' || sourceType === 'x' || sourceType === 'up'

  React.useEffect(() => {
    const SDK = (window as TwitchWindow).Twitch
    if (!twitchReady || !SDK) return
    const player = new SDK.Player('source-twitch', {
      video: sourceId,
      width: '100%',
      height: '100%',
      parent: [window.location.hostname],
    })
    let disposed = false
    let interval: ReturnType<typeof setInterval> | undefined
    player.addEventListener(SDK.Player.READY, () => {
      if (disposed) return
      twitchRef.current = player
      player.seek(localTimeRef.current)
      interval = setInterval(() => {
        const seconds = Math.floor(player.getCurrentTime())
        if (Number.isFinite(seconds) && seconds >= 0 && seconds !== localTimeRef.current) {
          localTimeRef.current = seconds
          setDisplayTime(seconds)
          onTimeChangeRef.current?.(seconds)
        }
      }, 1000)
    })
    return () => {
      disposed = true
      clearInterval(interval)
      twitchRef.current = null
    }
  }, [twitchReady, sourceId])

  const postYT = React.useCallback((payload: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify(payload), 'https://www.youtube.com')
  }, [])

  const seekAudio = React.useCallback((seconds: number) => {
    const sec = Math.max(0, Math.floor(seconds))
    localTimeRef.current = sec
    setDisplayTime(sec)
    onTimeChangeRef.current?.(sec)
    const el = audioRef.current
    if (el) {
      el.currentTime = sec
      void el.play?.().catch(() => {})
    }
  }, [])

  const seekYT = (seconds: number) => {
    const sec = Math.max(0, Math.floor(seconds))
    localTimeRef.current = sec
    setDisplayTime(sec)
    onTimeChangeRef.current?.(sec)
    postYT({ event: 'command', func: 'seekTo', args: [sec, true] })
    postYT({ event: 'command', func: 'playVideo', args: [] })
  }

  React.useEffect(() => {
    if (!seekRequest || seekRequest.nonce === lastNonceRef.current) return
    lastNonceRef.current = seekRequest.nonce
    const sec = Math.max(0, Math.floor(seekRequest.seconds))
    localTimeRef.current = sec
    setDisplayTime(sec)
    if (sourceType === 'yt') {
      postYT({ event: 'command', func: 'seekTo', args: [sec, true] })
      postYT({ event: 'command', func: 'playVideo', args: [] })
    } else if (sourceType === 'tw') {
      twitchRef.current?.seek(sec)
      twitchRef.current?.play()
    } else if (isAudioSource && audioRef.current) {
      audioRef.current.currentTime = sec
      void audioRef.current.play?.().catch(() => {})
    }
  }, [seekRequest, sourceType, isAudioSource, postYT])

  React.useEffect(() => {
    if (sourceType !== 'yt') return
    const onMsg = (e: MessageEvent) => {
      if (
        e.origin !== 'https://www.youtube.com' ||
        e.source !== iframeRef.current?.contentWindow ||
        typeof e.data !== 'string'
      )
        return
      try {
        const data = JSON.parse(e.data) as { event?: string; info?: { currentTime?: number } }
        const t = data.info?.currentTime
        if (data.event === 'infoDelivery' && typeof t === 'number' && Number.isFinite(t)) {
          const secs = Math.max(0, Math.floor(t))
          if (Math.abs(secs - localTimeRef.current) >= 1) {
            localTimeRef.current = secs
            setDisplayTime(secs)
            onTimeChangeRef.current?.(secs)
          }
        }
      } catch {
        /* ignore non-JSON payloads */
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [sourceType])

  const externalUrl = getExternalSourceUrl(sourceType, sourceId, displayTime)
  const ytUrl = `https://www.youtube.com/embed/${encodeURIComponent(sourceId)}?enablejsapi=1&start=${mountStart}&autoplay=1&rel=0`
  const canSkip = sourceType === 'yt' || (isAudioSource && Boolean(mediaUrl) && !audioError)

  return (
    <aside
      aria-label="Media player"
      className={cn(
        'col-start-1 row-start-2 min-w-0 border-b bg-card lg:row-start-1',
        !fullWidth && 'lg:col-start-2 lg:border-l',
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/80 px-2 py-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-medium text-foreground" title={title}>
            {title}
          </span>
          {(sourceType === 'yt' || sourceType === 'tw' || (isAudioSource && Boolean(mediaUrl) && !audioError)) && (
            <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
              {formatSeconds(displayTime)}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {canSkip &&
            ([-15, 15] as const).map((delta) => (
              <Button
                key={delta}
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground"
                onClick={() =>
                  sourceType === 'yt'
                    ? seekYT(localTimeRef.current + delta)
                    : seekAudio(localTimeRef.current + delta)
                }
                aria-label={delta < 0 ? 'Rewind 15 seconds' : 'Forward 15 seconds'}
              >
                {delta < 0 ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>15s</span>
                  </>
                ) : (
                  <>
                    <span>15s</span>
                    <RotateCw className="h-3.5 w-3.5" />
                  </>
                )}
              </Button>
            ))}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            onClick={() => setIsMinimized((p) => !p)}
            aria-label={isMinimized ? 'Expand player' : 'Minimize player'}
          >
            {isMinimized ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            onClick={onClose}
            aria-label="Close player"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className={cn('mx-auto max-w-[560px]', isMinimized && 'hidden')}>
        {sourceType === 'yt' && (
          <div className="relative aspect-video max-h-[min(30dvh,calc(100dvh-300px))] w-full bg-black">
            <iframe
              ref={iframeRef}
              src={ytUrl}
              title={title}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              onLoad={() => {
                postYT({ event: 'listening' })
                if (localTimeRef.current !== mountStart) seekYT(localTimeRef.current)
              }}
            />
          </div>
        )}
        {sourceType === 'tw' && (
          <div className="relative aspect-video max-h-[min(30dvh,calc(100dvh-300px))] w-full bg-black">
            <Script
              src="https://player.twitch.tv/js/embed/v1.js"
              onReady={() => setTwitchReady(true)}
              onError={() => setTwitchFailed(true)}
            />
            <div id="source-twitch" className="h-full w-full" />
            {twitchFailed && externalUrl && (
              <a
                className="absolute inset-0 flex items-center justify-center gap-2 text-white"
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open on Twitch <ExternalLink className="size-4" />
              </a>
            )}
          </div>
        )}
        {isAudioSource && (
          <div className="w-full p-3">
            {mediaLoading ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Finding direct audio stream…</span>
              </div>
            ) : mediaUrl && !audioError ? (
              <audio
                ref={audioRef}
                controls
                preload="metadata"
                src={mediaUrl}
                className="w-full"
                aria-label={title}
                onLoadedMetadata={(e) => {
                  const target = e.currentTarget
                  if (localTimeRef.current > 0) {
                    target.currentTime = localTimeRef.current
                  }
                }}
                onTimeUpdate={(e) => {
                  const secs = Math.max(0, Math.floor(e.currentTarget.currentTime))
                  if (Math.abs(secs - localTimeRef.current) >= 1) {
                    localTimeRef.current = secs
                    setDisplayTime(secs)
                    onTimeChangeRef.current?.(secs)
                  }
                }}
                onError={() => setAudioError(true)}
              />
            ) : (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-3 text-xs text-muted-foreground"
              >
                <span>Direct audio seek unavailable for this recording.</span>
                {externalUrl && (
                  <a
                    href={externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    Open original recording <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

export function MediaPlayerDock({ isOpen, ...props }: MediaPlayerDockProps) {
  return isOpen ? <MediaPlayerBody key={`${props.sourceType}:${props.sourceId}`} {...props} /> : null
}
