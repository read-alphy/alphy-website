import { describe, expect, it } from 'vitest'

import { ApiError } from '@/lib/api/client'
import { buildMarkdownExport } from '@/lib/download'
import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { parseMediaUrl } from '@/lib/media-url'
import { parseTranscriptSegments } from '@/lib/parse-transcript'
import { type SourceDetail, type SummaryItem } from '@/types/api'

describe('parseMediaUrl', () => {
  it('parses YouTube watch, youtu.be, live, shorts, and mobile URLs', () => {
    const expected = {
      sourceType: 'yt' as const,
      sourceId: 'dQw4w9WgXcQ',
      normalizedUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      platformName: 'YouTube',
    }

    expect(parseMediaUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s')).toEqual(expected)
    expect(parseMediaUrl('https://youtu.be/dQw4w9WgXcQ?si=sharetoken')).toEqual(expected)
    expect(parseMediaUrl('https://www.youtube.com/live/dQw4w9WgXcQ?feature=share')).toEqual(expected)
    expect(parseMediaUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toEqual(expected)
    expect(parseMediaUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual(expected)
  })

  it('parses X Video status URLs across x.com and twitter.com', () => {
    expect(parseMediaUrl('https://x.com/alphyapp/status/1823456789012345678')).toEqual({
      sourceType: 'x',
      sourceId: '1823456789012345678',
      normalizedUrl: 'https://x.com/i/status/1823456789012345678',
      platformName: 'X',
    })

    expect(parseMediaUrl('https://twitter.com/jack/status/20?s=20')).toEqual({
      sourceType: 'x',
      sourceId: '20',
      normalizedUrl: 'https://x.com/i/status/20',
      platformName: 'X',
    })
  })

  it('parses X Spaces URLs', () => {
    expect(parseMediaUrl('https://x.com/i/spaces/1RDGllXyZABKL?s=20')).toEqual({
      sourceType: 'sp',
      sourceId: '1RDGllXyZABKL',
      normalizedUrl: 'https://x.com/i/spaces/1RDGllXyZABKL',
      platformName: 'X Spaces',
    })
  })

  it('parses Twitch VOD URLs', () => {
    expect(parseMediaUrl('https://www.twitch.tv/videos/2145678901?t=01h12m00s')).toEqual({
      sourceType: 'tw',
      sourceId: '2145678901',
      normalizedUrl: 'https://www.twitch.tv/videos/2145678901',
      platformName: 'Twitch',
    })
  })

  it('parses Apple Podcasts episode URLs', () => {
    expect(
      parseMediaUrl(
        'https://podcasts.apple.com/us/podcast/sample-show/id1234567890?i=1000654321098',
      ),
    ).toEqual({
      sourceType: 'ap',
      sourceId: '1234567890-1000654321098',
      normalizedUrl: 'https://podcasts.apple.com/podcast/id1234567890?i=1000654321098',
      platformName: 'Apple Podcasts',
    })
  })

  it('returns null for unsupported or malformed URLs', () => {
    expect(parseMediaUrl('')).toBeNull()
    expect(parseMediaUrl('   ')).toBeNull()
    expect(parseMediaUrl('not a url with spaces')).toBeNull()
    expect(parseMediaUrl('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull()
    expect(parseMediaUrl('https://www.youtube.com/watch?v=short')).toBeNull()
    expect(parseMediaUrl('https://www.twitch.tv/somechannel')).toBeNull()
    expect(parseMediaUrl('https://podcasts.apple.com/us/podcast/sample-show/id1234567890')).toBeNull()
    expect(parseMediaUrl('https://x.com/alphyapp')).toBeNull()
  })
})

describe('parseTimeToSeconds & formatSeconds', () => {
  it('treats zero values as 0 / 00:00 and never null', () => {
    expect(parseTimeToSeconds(0)).toBe(0)
    expect(parseTimeToSeconds('0')).toBe(0)
    expect(parseTimeToSeconds('00:00')).toBe(0)
    expect(parseTimeToSeconds('00:00:00')).toBe(0)
    expect(parseTimeToSeconds('PT0S')).toBe(0)
    expect(formatSeconds(0)).toBe('00:00')
  })

  it('parses floats, HH:MM:SS, compact duration, and ISO-8601 durations', () => {
    expect(parseTimeToSeconds(862.5)).toBe(862.5)
    expect(parseTimeToSeconds('862.5')).toBe(862.5)
    expect(parseTimeToSeconds('01:02:03')).toBe(3723)
    expect(parseTimeToSeconds('00:14:22,500')).toBe(862.5)
    expect(parseTimeToSeconds('14m22s')).toBe(862)
    expect(parseTimeToSeconds('PT1H2M3.5S')).toBe(3723.5)
  })

  it('formats seconds into MM:SS or H:MM:SS', () => {
    expect(formatSeconds(862.5)).toBe('14:22')
    expect(formatSeconds(3723)).toBe('1:02:03')
    expect(formatSeconds(null)).toBe('')
    expect(formatSeconds(undefined)).toBe('')
    expect(formatSeconds(-10)).toBe('')
  })

  it('returns null for empty, negative, or invalid inputs', () => {
    expect(parseTimeToSeconds(null)).toBeNull()
    expect(parseTimeToSeconds(undefined)).toBeNull()
    expect(parseTimeToSeconds('')).toBeNull()
    expect(parseTimeToSeconds('   ')).toBeNull()
    expect(parseTimeToSeconds(-5)).toBeNull()
    expect(parseTimeToSeconds(Number.NaN)).toBeNull()
    expect(parseTimeToSeconds('invalid')).toBeNull()
  })
})

describe('parseTranscriptSegments', () => {
  it('parses SRT cues, strips HTML/escapes, and groups cues into paragraphs', () => {
    const sampleSrt = [
      '1',
      '00:00:00,000 --> 00:00:02,500',
      '<i>Welcome</i> to Alphy &amp; friends\\htoday',
      '',
      '2',
      '00:00:02,600 --> 00:00:05,000',
      'We are exploring <b>audio search</b>',
      '',
      '3',
      '00:00:05,100 --> 00:00:07,500',
      'and how transcripts become &quot;readable&quot;',
      '',
      '4',
      '00:00:07,600 --> 00:00:10,250',
      'for long-form listeners.',
      '',
      '5',
      '00:00:20,000 --> 00:00:23,500',
      'After a long pause, a new section begins.',
    ].join('\n')

    const segments = parseTranscriptSegments(sampleSrt)

    expect(segments).toHaveLength(2)
    expect(segments[0]).toEqual({
      index: 0,
      startSeconds: 0,
      endSeconds: 10.25,
      timestamp: '00:00',
      text: 'Welcome to Alphy & friends today We are exploring audio search and how transcripts become "readable" for long-form listeners.',
    })
    expect(segments[1]).toEqual({
      index: 1,
      startSeconds: 20,
      endSeconds: 23.5,
      timestamp: '00:20',
      text: 'After a long pause, a new section begins.',
    })
  })

  it('splits paragraphs when cues have a gap greater than 6 seconds', () => {
    const srtWithGap = [
      '1',
      '00:01:00,000 --> 00:01:02,000',
      'First thought without punctuation',
      '',
      '2',
      '00:01:12,500 --> 00:01:15,000',
      'Second thought after ten second silence.',
    ].join('\n')

    const segments = parseTranscriptSegments(srtWithGap)
    expect(segments).toHaveLength(2)
    expect(segments[0].startSeconds).toBe(60)
    expect(segments[0].endSeconds).toBe(62)
    expect(segments[0].timestamp).toBe('01:00')
    expect(segments[1].startSeconds).toBe(72.5)
    expect(segments[1].endSeconds).toBe(75)
    expect(segments[1].timestamp).toBe('01:12')
  })

  it('falls back to plain-text paragraphs when input is not SRT/VTT', () => {
    const plain = 'First paragraph with &amp; entity.\n\nSecond <em>paragraph</em> here.'
    const segments = parseTranscriptSegments(plain)

    expect(segments).toEqual([
      {
        index: 0,
        startSeconds: 0,
        endSeconds: 0,
        timestamp: '',
        text: 'First paragraph with & entity.',
      },
      {
        index: 1,
        startSeconds: 0,
        endSeconds: 0,
        timestamp: '',
        text: 'Second paragraph here.',
      },
    ])
  })

  it('returns an empty array for null, undefined, or whitespace input', () => {
    expect(parseTranscriptSegments(null)).toEqual([])
    expect(parseTranscriptSegments(undefined)).toEqual([])
    expect(parseTranscriptSegments('   ')).toEqual([])
  })
})

describe('ApiError', () => {
  it('classifies 404 as not found and not a server/network error', () => {
    const err = new ApiError({ status: 404, message: 'Not found' })
    expect(err.isNotFound).toBe(true)
    expect(err.isUnauthorized).toBe(false)
    expect(err.isServerOrNetworkError).toBe(false)
    expect(err.isTimeout).toBe(false)
    expect(err.isNetworkError).toBe(false)
  })

  it('classifies 522 and 500 as server/network errors and not 404', () => {
    const err522 = new ApiError({ status: 522, message: 'Connection timed out' })
    expect(err522.isNotFound).toBe(false)
    expect(err522.isServerOrNetworkError).toBe(true)

    const err500 = new ApiError({ status: 500, message: 'Internal server error' })
    expect(err500.isNotFound).toBe(false)
    expect(err500.isServerOrNetworkError).toBe(true)
  })

  it('classifies timeout and network failures as server/network errors', () => {
    const timeoutErr = new ApiError({
      status: 0,
      message: 'Request timed out',
      isTimeout: true,
    })
    expect(timeoutErr.isTimeout).toBe(true)
    expect(timeoutErr.isNetworkError).toBe(false)
    expect(timeoutErr.isNotFound).toBe(false)
    expect(timeoutErr.isServerOrNetworkError).toBe(true)

    const networkErr = new ApiError({
      status: 0,
      message: 'Network error',
      isNetworkError: true,
    })
    expect(networkErr.isNetworkError).toBe(true)
    expect(networkErr.isTimeout).toBe(false)
    expect(networkErr.isNotFound).toBe(false)
    expect(networkErr.isServerOrNetworkError).toBe(true)
  })
})

describe('buildMarkdownExport', () => {
  it('exports metadata, takeaways, chapters including at: 0 as [00:00], Q&A, and transcript', () => {
    const source: SourceDetail = {
      source_type: 'yt',
      source_id: 'dQw4w9WgXcQ',
      title: 'Building Fast Readers',
      creator_name: 'Alphy Labs',
      source_mins: 42.4,
      is_public: true,
    }

    const summary: SummaryItem = {
      lang: 'en',
      key_takeaways: ['Zero timestamps are valid.', 'Summaries link back to moments.'],
      summary_prettified: [
        {
          at: 0,
          title: 'Opening Remarks',
          summary: ['Introduces the problem space.'],
        },
        {
          at: 862,
          title: 'Deep Dive',
          summary: 'Walks through latency and streaming behavior.',
        },
      ],
      key_qa: {
        'Why preserve 00:00?': 'Because opening chapters start at second zero.',
      },
    }

    const segments = [
      {
        index: 0,
        startSeconds: 0,
        endSeconds: 12,
        timestamp: '00:00',
        text: 'Welcome everyone to today’s session.',
      },
    ]

    const md = buildMarkdownExport({ source, summary, segments })

    expect(md).toContain('# Building Fast Readers')
    expect(md).toContain('- **Creator:** Alphy Labs')
    expect(md).toContain('- **Source:** https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(md).toContain('- **Duration:** 42 min')
    expect(md).toContain('- **Language:** en')
    expect(md).toContain('## Key Takeaways')
    expect(md).toContain('- Zero timestamps are valid.')
    expect(md).toContain('## Summary')
    expect(md).toContain('### [00:00] Opening Remarks')
    expect(md).toContain('### [14:22] Deep Dive')
    expect(md).toContain('## Key Q&A')
    expect(md).toContain('**Why preserve 00:00?**')
    expect(md).toContain('## Transcript')
    expect(md).toContain('[00:00] Welcome everyone to today’s session.')
  })
})
