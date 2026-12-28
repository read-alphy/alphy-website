import { type SourceType, VALID_SOURCE_TYPES } from '@/types/api'

export interface ParsedMediaUrl {
  sourceType: SourceType
  sourceId: string
  normalizedUrl: string
  platformName: string
}

const VALID_TYPE_SET = new Set<string>(VALID_SOURCE_TYPES)
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/
const X_SPACE_ID_REGEX = /^[A-Za-z0-9_-]{8,30}$/
const NUMERIC_ID_REGEX = /^\d+$/

export function isValidSourceType(type: string): type is SourceType {
  return VALID_TYPE_SET.has(type)
}

export function isVideoSource(sourceType: SourceType): boolean {
  return sourceType === 'yt' || sourceType === 'tw' || sourceType === 'x'
}

function tryParseUrl(input: string): URL | null {
  const trimmed = input.trim()
  if (!trimmed || /\s/.test(trimmed)) {
    return null
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    return new URL(withProtocol)
  } catch {
    return null
  }
}

export function parseMediaUrl(input: string): ParsedMediaUrl | null {
  const url = tryParseUrl(input)
  if (!url) {
    return null
  }

  const hostname = url.hostname.toLowerCase().replace(/^www\./, '')
  const segments = url.pathname.split('/').filter(Boolean)

  // YouTube short link: youtu.be/<id>
  if (hostname === 'youtu.be') {
    const id = segments[0]
    if (id && YOUTUBE_ID_REGEX.test(id)) {
      return {
        sourceType: 'yt',
        sourceId: id,
        normalizedUrl: `https://www.youtube.com/watch?v=${id}`,
        platformName: 'YouTube',
      }
    }
    return null
  }

  // YouTube standard/mobile/music/live/shorts
  if (
    hostname === 'youtube.com' ||
    hostname === 'm.youtube.com' ||
    hostname === 'music.youtube.com'
  ) {
    if (segments[0] === 'watch' || segments.length === 0) {
      const v = url.searchParams.get('v')
      if (v && YOUTUBE_ID_REGEX.test(v)) {
        return {
          sourceType: 'yt',
          sourceId: v,
          normalizedUrl: `https://www.youtube.com/watch?v=${v}`,
          platformName: 'YouTube',
        }
      }
    }

    if (
      (segments[0] === 'live' ||
        segments[0] === 'shorts' ||
        segments[0] === 'embed' ||
        segments[0] === 'v') &&
      segments[1] &&
      YOUTUBE_ID_REGEX.test(segments[1])
    ) {
      const id = segments[1]
      return {
        sourceType: 'yt',
        sourceId: id,
        normalizedUrl: `https://www.youtube.com/watch?v=${id}`,
        platformName: 'YouTube',
      }
    }

    return null
  }

  // X / Twitter (Spaces & Video Statuses)
  if (
    hostname === 'x.com' ||
    hostname === 'twitter.com' ||
    hostname === 'mobile.x.com' ||
    hostname === 'mobile.twitter.com'
  ) {
    // /i/spaces/<spaceId>
    if (
      segments[0] === 'i' &&
      segments[1] === 'spaces' &&
      segments[2] &&
      X_SPACE_ID_REGEX.test(segments[2])
    ) {
      const spaceId = segments[2]
      return {
        sourceType: 'sp',
        sourceId: spaceId,
        normalizedUrl: `https://x.com/i/spaces/${spaceId}`,
        platformName: 'X Spaces',
      }
    }

    // /<user>/status/<id>, /i/status/<id>, /i/web/status/<id>
    const statusIdx = segments.indexOf('status')
    if (
      statusIdx >= 1 &&
      segments[statusIdx + 1] &&
      NUMERIC_ID_REGEX.test(segments[statusIdx + 1])
    ) {
      const statusId = segments[statusIdx + 1]
      return {
        sourceType: 'x',
        sourceId: statusId,
        normalizedUrl: `https://x.com/i/status/${statusId}`,
        platformName: 'X',
      }
    }

    return null
  }

  // Twitch VODs: twitch.tv/videos/<id> or twitch.com/videos/<id>
  if (
    hostname === 'twitch.tv' ||
    hostname === 'm.twitch.tv' ||
    hostname === 'twitch.com' ||
    hostname === 'm.twitch.com'
  ) {
    if (segments[0] === 'videos' && segments[1] && NUMERIC_ID_REGEX.test(segments[1])) {
      const vodId = segments[1]
      return {
        sourceType: 'tw',
        sourceId: vodId,
        normalizedUrl: `https://www.twitch.tv/videos/${vodId}`,
        platformName: 'Twitch',
      }
    }
    return null
  }

  // Apple Podcasts: podcasts.apple.com/.../id<podcastId>?i=<episodeId>
  if (hostname === 'podcasts.apple.com') {
    const idSegment = segments.find((seg) => /^id\d+$/.test(seg))
    const episodeId = url.searchParams.get('i')
    if (idSegment && episodeId && NUMERIC_ID_REGEX.test(episodeId)) {
      const podcastId = idSegment.slice(2)
      return {
        sourceType: 'ap',
        sourceId: `${podcastId}-${episodeId}`,
        normalizedUrl: `https://podcasts.apple.com/podcast/id${podcastId}?i=${episodeId}`,
        platformName: 'Apple Podcasts',
      }
    }
    return null
  }

  return null
}

function formatTwitchTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  return `${hrs}h${mins}m${secs}s`
}

export function getExternalSourceUrl(
  sourceType: SourceType,
  sourceId: string,
  timestampSeconds?: number,
): string | null {
  const hasTimestamp =
    timestampSeconds !== undefined &&
    Number.isFinite(timestampSeconds) &&
    timestampSeconds >= 0

  switch (sourceType) {
    case 'yt': {
      const base = `https://www.youtube.com/watch?v=${sourceId}`
      return hasTimestamp ? `${base}&t=${Math.floor(timestampSeconds)}s` : base
    }
    case 'sp':
      return `https://x.com/i/spaces/${sourceId}`
    case 'x':
      return `https://x.com/i/status/${sourceId}`
    case 'tw': {
      const base = `https://www.twitch.tv/videos/${sourceId}`
      return hasTimestamp ? `${base}?t=${formatTwitchTimestamp(timestampSeconds)}` : base
    }
    case 'ap': {
      const dashIndex = sourceId.indexOf('-')
      if (dashIndex > 0) {
        const podcastId = sourceId.slice(0, dashIndex)
        const episodeId = sourceId.slice(dashIndex + 1)
        return `https://podcasts.apple.com/podcast/id${podcastId}?i=${episodeId}`
      }
      return `https://podcasts.apple.com/podcast/id${sourceId}`
    }
    case 'up':
      return null
  }
}

const FALLBACK_THUMBNAILS: Readonly<Record<Exclude<SourceType, 'yt'>, string>> = {
  sp: '/img/twitter_space.png',
  x: '/img/X.png',
  tw: '/img/twitchSource.png',
  ap: '/img/apple_podcast_banner.png',
  up: '/img/ALPHY_BG_REMOVED_DARK.png',
}

export function getThumbnailUrl(
  sourceType: SourceType,
  sourceId: string,
  customThumbnail?: string | null,
): string {
  if (customThumbnail && customThumbnail.trim().length > 0) {
    return customThumbnail.trim()
  }

  if (sourceType === 'yt') {
    return `https://i.ytimg.com/vi/${sourceId}/hqdefault.jpg`
  }

  return FALLBACK_THUMBNAILS[sourceType]
}

export interface SourceTypeMeta {
  readonly label: string
  readonly shortLabel: string
  readonly badgeClass: string
}

const SOURCE_TYPE_META: Readonly<Record<SourceType, SourceTypeMeta>> = {
  yt: {
    label: 'YouTube',
    shortLabel: 'YT',
    badgeClass:
      'bg-red-500/10 text-red-700 border-red-500/20 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30',
  },
  sp: {
    label: 'X Spaces',
    shortLabel: 'Spaces',
    badgeClass:
      'bg-violet-500/10 text-violet-700 border-violet-500/20 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
  },
  x: {
    label: 'X Video',
    shortLabel: 'X',
    badgeClass:
      'bg-zinc-500/10 text-zinc-700 border-zinc-500/20 dark:bg-zinc-400/15 dark:text-zinc-200 dark:border-zinc-400/30',
  },
  tw: {
    label: 'Twitch',
    shortLabel: 'Twitch',
    badgeClass:
      'bg-purple-500/10 text-purple-700 border-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  },
  ap: {
    label: 'Apple Podcasts',
    shortLabel: 'Podcast',
    badgeClass:
      'bg-fuchsia-500/10 text-fuchsia-700 border-fuchsia-500/20 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:border-fuchsia-500/30',
  },
  up: {
    label: 'Audio Upload',
    shortLabel: 'Upload',
    badgeClass:
      'bg-emerald-500/10 text-emerald-800 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  },
}

export function getSourceTypeMeta(sourceType: SourceType): SourceTypeMeta {
  return SOURCE_TYPE_META[sourceType]
}
