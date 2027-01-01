import { describe, expect, it } from 'vitest'

import { isSafeHref } from '@/components/shared/MarkdownRenderer'
import {
  buildMarkdownExport,
  buildPlainTxt,
  buildTimestampedTxt,
  normalizeChapters,
  sanitizeFilename,
} from '@/lib/download'
import {
  calculateReadTime,
  countWords,
  formatSeconds,
  parseTimeToSeconds,
} from '@/lib/format-timestamp'
import { getLanguageName, LANGUAGE_CODES } from '@/lib/languages'
import {
  getExternalSourceUrl,
  getSourceTypeMeta,
  getThumbnailUrl,
  isValidSourceType,
  isVideoSource,
  parseMediaUrl,
} from '@/lib/media-url'
import { parseTranscriptSegments } from '@/lib/parse-transcript'
import { formatCommandLabel, STUDIO_TOOLS } from '@/lib/studio-tools'
import {
  getDomainLabel,
  getTopicFilterLabel,
  getTopicLabel,
  isValidTopicFilter,
  TOPIC_DOMAINS,
  TOPICS,
  TOPICS_BY_DOMAIN,
} from '@/lib/topics'
import { type SourceDetail, type SummaryItem } from '@/types/api'

describe('format-timestamp', () => {
  it('parses MM:SS and HH:MM:SS colon formats including 00:00 and SRT decimals', () => {
    expect(parseTimeToSeconds('00:00')).toBe(0)
    expect(parseTimeToSeconds('01:05')).toBe(65)
    expect(parseTimeToSeconds('1:02:03')).toBe(3723)
    expect(parseTimeToSeconds('00:01:05,500')).toBe(65.5)
    expect(parseTimeToSeconds('00:01:05.250')).toBe(65.25)
    expect(parseTimeToSeconds('0:00:00,000')).toBe(0)
  })

  it('rejects malformed colon timestamps', () => {
    expect(parseTimeToSeconds('1:2:3:4')).toBeNull()
    expect(parseTimeToSeconds(':05')).toBeNull()
    expect(parseTimeToSeconds('01:')).toBeNull()
    expect(parseTimeToSeconds('-1:05')).toBeNull()
    expect(parseTimeToSeconds('ab:cd')).toBeNull()
  })

  it('handles numbers, plain numeric strings, ISO-8601, and compact formats', () => {
    expect(parseTimeToSeconds(0)).toBe(0)
    expect(parseTimeToSeconds(862)).toBe(862)
    expect(parseTimeToSeconds(-1)).toBeNull()
    expect(parseTimeToSeconds(Number.NaN)).toBeNull()
    expect(parseTimeToSeconds('0')).toBe(0)
    expect(parseTimeToSeconds('862.5')).toBe(862.5)
    expect(parseTimeToSeconds('PT0S')).toBe(0)
    expect(parseTimeToSeconds('PT1H2M3.5S')).toBe(3723.5)
    expect(parseTimeToSeconds('P1DT2H')).toBe(93600)
    expect(parseTimeToSeconds('14m22s')).toBe(862)
    expect(parseTimeToSeconds('1h2m3s')).toBe(3723)
    expect(parseTimeToSeconds(null)).toBeNull()
    expect(parseTimeToSeconds(undefined)).toBeNull()
    expect(parseTimeToSeconds('')).toBeNull()
  })

  it('formats seconds into MM:SS and H:MM:SS including 0', () => {
    expect(formatSeconds(0)).toBe('00:00')
    expect(formatSeconds(5)).toBe('00:05')
    expect(formatSeconds(65.9)).toBe('01:05')
    expect(formatSeconds(3661)).toBe('1:01:01')
    expect(formatSeconds(-1)).toBe('')
    expect(formatSeconds(null)).toBe('')
    expect(formatSeconds(undefined)).toBe('')
  })

  it('counts words across chunks without allocations', () => {
    expect(countWords([])).toBe(0)
    expect(countWords(['', '   \t\n  '])).toBe(0)
    expect(countWords(['hello world'])).toBe(2)
    expect(countWords(['  one  two\nthree\tfour\u00A0five  '])).toBe(5)
    expect(countWords(['first chunk', 'second   chunk', 'third'])).toBe(5)
  })

  it('keeps calculateReadTime accurate', () => {
    expect(calculateReadTime('')).toBe(0)
    expect(calculateReadTime('one two three')).toBe(1)
    expect(calculateReadTime(Array(421).fill('word').join(' '), 210)).toBe(3)
  })
})

describe('media-url', () => {
  it('parses YouTube standard, short, live, shorts, embed, and music URLs', () => {
    expect(parseMediaUrl('https://www.youtube.com/watch?v=abcdefghijk&t=42s')).toEqual({
      sourceType: 'yt',
      sourceId: 'abcdefghijk',
      normalizedUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
      platformName: 'YouTube',
    })
    expect(parseMediaUrl('youtu.be/abcdefghijk')).toMatchObject({
      sourceType: 'yt',
      sourceId: 'abcdefghijk',
      normalizedUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
    })
    expect(parseMediaUrl('https://youtube.com/shorts/abcdefghijk')).toMatchObject({
      sourceType: 'yt',
      sourceId: 'abcdefghijk',
    })
    expect(parseMediaUrl('https://m.youtube.com/live/abcdefghijk')).toMatchObject({
      sourceType: 'yt',
      sourceId: 'abcdefghijk',
    })
    expect(parseMediaUrl('https://music.youtube.com/watch?v=abcdefghijk')).toMatchObject({
      sourceType: 'yt',
      sourceId: 'abcdefghijk',
    })
  })

  it('parses X Spaces, X video statuses, Twitch VODs, and Apple Podcasts', () => {
    expect(parseMediaUrl('https://x.com/i/spaces/1RDGllXyZABKL')).toEqual({
      sourceType: 'sp',
      sourceId: '1RDGllXyZABKL',
      normalizedUrl: 'https://x.com/i/spaces/1RDGllXyZABKL',
      platformName: 'X Spaces',
    })
    expect(parseMediaUrl('https://twitter.com/alphyapp/status/1234567890123')).toEqual({
      sourceType: 'x',
      sourceId: '1234567890123',
      normalizedUrl: 'https://x.com/i/status/1234567890123',
      platformName: 'X',
    })
    expect(parseMediaUrl('https://www.twitch.tv/videos/2145678901')).toEqual({
      sourceType: 'tw',
      sourceId: '2145678901',
      normalizedUrl: 'https://www.twitch.tv/videos/2145678901',
      platformName: 'Twitch',
    })
    expect(
      parseMediaUrl('https://podcasts.apple.com/us/podcast/sample/id123456789?i=1000654321'),
    ).toEqual({
      sourceType: 'ap',
      sourceId: '123456789-1000654321',
      normalizedUrl: 'https://podcasts.apple.com/podcast/id123456789?i=1000654321',
      platformName: 'Apple Podcasts',
    })
  })

  it('rejects invalid and unsupported URLs', () => {
    expect(parseMediaUrl('')).toBeNull()
    expect(parseMediaUrl('not a url')).toBeNull()
    expect(parseMediaUrl('https://example.com/video/123')).toBeNull()
    expect(parseMediaUrl('https://youtube.com/watch?v=short')).toBeNull()
    expect(parseMediaUrl('https://podcasts.apple.com/us/podcast/sample/id123456789')).toBeNull()
  })

  it('builds external source URLs with timestamps including 0', () => {
    expect(getExternalSourceUrl('yt', 'abcdefghijk')).toBe(
      'https://www.youtube.com/watch?v=abcdefghijk',
    )
    expect(getExternalSourceUrl('yt', 'abcdefghijk', 0)).toBe(
      'https://www.youtube.com/watch?v=abcdefghijk&t=0s',
    )
    expect(getExternalSourceUrl('yt', 'abcdefghijk', 65.8)).toBe(
      'https://www.youtube.com/watch?v=abcdefghijk&t=65s',
    )
    expect(getExternalSourceUrl('tw', '2145678901', 3665)).toBe(
      'https://www.twitch.tv/videos/2145678901?t=1h1m5s',
    )
    expect(getExternalSourceUrl('sp', '1RDGllXyZABKL')).toBe(
      'https://x.com/i/spaces/1RDGllXyZABKL',
    )
    expect(getExternalSourceUrl('x', '123456')).toBe('https://x.com/i/status/123456')
    expect(getExternalSourceUrl('ap', '123-456')).toBe(
      'https://podcasts.apple.com/podcast/id123?i=456',
    )
    expect(getExternalSourceUrl('up', 'notes')).toBeNull()
  })

  it('resolves thumbnails, valid source types, metadata, and video checks', () => {
    expect(getThumbnailUrl('yt', 'abcdefghijk')).toBe(
      'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
    )
    expect(getThumbnailUrl('yt', 'abcdefghijk', 'https://cdn.example/thumb.jpg')).toBe(
      'https://cdn.example/thumb.jpg',
    )
    expect(getThumbnailUrl('sp', 'space1')).toBe('/img/twitter_space.png')
    expect(isValidSourceType('yt')).toBe(true)
    expect(isValidSourceType('up')).toBe(true)
    expect(isValidSourceType('unknown')).toBe(false)
    expect(getSourceTypeMeta('up').badgeClass).toContain('text-foreground')
    expect(isVideoSource('yt')).toBe(true)
    expect(isVideoSource('tw')).toBe(true)
    expect(isVideoSource('x')).toBe(true)
    expect(isVideoSource('sp')).toBe(false)
    expect(isVideoSource('ap')).toBe(false)
    expect(isVideoSource('up')).toBe(false)
  })
})

describe('parse-transcript', () => {
  it('parses SRT cues, strips HTML/entities, and preserves timestamp 00:00', () => {
    const srt = [
      '1',
      '00:00:00,000 --> 00:00:04,500',
      '<i>Hello</i> &amp; welcome to &quot;Alphy&quot;.',
      '',
      '2',
      '00:01:05,000 --> 00:01:09,000',
      'A sound brings memories back.',
    ].join('\n')

    const segments = parseTranscriptSegments(srt)
    expect(segments).toHaveLength(2)
    expect(segments[0]).toMatchObject({
      index: 0,
      startSeconds: 0,
      endSeconds: 4.5,
      timestamp: '00:00',
      text: 'Hello & welcome to "Alphy".',
    })
    expect(segments[1]).toMatchObject({
      index: 1,
      startSeconds: 65,
      endSeconds: 69,
      timestamp: '01:05',
      text: 'A sound brings memories back.',
    })
  })

  it('parses WebVTT and groups contiguous cues cleanly', () => {
    const vtt = [
      'WEBVTT',
      '',
      'NOTE header comment',
      '',
      '00:00.000 --> 00:02.000',
      'First clause',
      '',
      '00:02.100 --> 00:04.000',
      'second clause',
      '',
      '00:04.200 --> 00:06.000',
      'third clause',
      '',
      '00:06.200 --> 00:08.000',
      'and sentence end.',
      '',
      '00:08.500 --> 00:10.000',
      'Next paragraph starts here.',
    ].join('\n')

    const segments = parseTranscriptSegments(vtt)
    expect(segments).toHaveLength(2)
    expect(segments[0].text).toBe('First clause second clause third clause and sentence end.')
    expect(segments[0].startSeconds).toBe(0)
    expect(segments[1].text).toBe('Next paragraph starts here.')
    expect(segments[1].startSeconds).toBe(8.5)
  })

  it('falls back to plain text paragraphs when not SRT/VTT', () => {
    expect(parseTranscriptSegments('')).toEqual([])
    expect(parseTranscriptSegments(null)).toEqual([])
    const segments = parseTranscriptSegments('First paragraph.\n\nSecond paragraph.')
    expect(segments).toHaveLength(2)
    expect(segments[0]).toMatchObject({ index: 0, startSeconds: 0, timestamp: '', text: 'First paragraph.' })
    expect(segments[1]).toMatchObject({ index: 1, startSeconds: 0, timestamp: '', text: 'Second paragraph.' })
  })
})

describe('download & normalizeChapters', () => {
  it('sanitizes filenames and builds plain/timestamped transcript text', () => {
    expect(sanitizeFilename('  How Memory: Works? / 2025  ')).toBe('How-Memory-Works-2025')
    expect(sanitizeFilename('***')).toBe('alphy-export')

    const segments = [
      { index: 0, startSeconds: 0, endSeconds: 4, timestamp: '00:00', text: 'Opening line.' },
      { index: 1, startSeconds: 65, endSeconds: 70, timestamp: '01:05', text: 'Next line.' },
    ]
    expect(buildPlainTxt(segments)).toBe('Opening line.\n\nNext line.')
    expect(buildTimestampedTxt(segments)).toBe('[00:00] Opening line.\n\n[01:05] Next line.')
  })

  it('preserves Record timestamp keys when chapter.at is omitted', () => {
    const chapters = normalizeChapters({
      '00:00': { title: 'Opening', summary: 'Intro notes' },
      '01:05': { title: 'Memory', summary: ['First point', 'Second point'] },
    })

    expect(chapters).toHaveLength(2)
    expect(chapters[0].at).toBe('00:00')
    expect(chapters[1].at).toBe('01:05')
  })

  it('preserves explicit numeric 0 timestamps without treating 0 as falsy', () => {
    const chapters = normalizeChapters({
      '05:00': { title: 'Zero start', at: 0, summary: 'Starts immediately' },
    })

    expect(chapters).toHaveLength(1)
    expect(chapters[0].at).toBe(0)
  })

  it('does not inject non-timestamp Record keys into chapter.at', () => {
    const chapters = normalizeChapters({
      intro: { title: 'Intro', summary: 'Overview' },
    })

    expect(chapters).toHaveLength(1)
    expect(chapters[0].at).toBeUndefined()
  })

  it('handles string, string[], and array shapes cleanly', () => {
    expect(normalizeChapters(null)).toEqual([])
    expect(normalizeChapters('   ')).toEqual([])
    expect(normalizeChapters('Single paragraph')).toEqual([{ summary: 'Single paragraph' }])
    expect(normalizeChapters(['One', 'Two'])).toEqual([{ summary: ['One', 'Two'] }])
    expect(normalizeChapters([{ title: 'Ch 1', at: 12, summary: 'Body' }])).toEqual([
      { title: 'Ch 1', at: 12, summary: 'Body' },
    ])
  })

  it('keeps Record timestamp keys and key_qa shapes in buildMarkdownExport output', () => {
    const source: SourceDetail = {
      source_type: 'yt',
      source_id: 'abcdefghijk',
      title: 'Memory Talk',
      creator_name: 'Mind Lab',
      source_mins: 42.4,
    }
    const summary: SummaryItem = {
      lang: 'en',
      key_takeaways: ['Memory evolves with each retelling.'],
      summary: {
        '00:00': { title: 'Opening', summary: 'Hello world.' },
        '01:05': { title: 'Recall', summary: ['First insight'] },
      },
      key_qa: {
        'What matters?': { answer: 'Context matters.' },
        'Simple string?': 'Yes.',
      },
    }

    const md = buildMarkdownExport({ source, summary, segments: [] })
    expect(md).toContain('# Memory Talk')
    expect(md).toContain('- **Duration:** 42 min')
    expect(md).toContain('- Memory evolves with each retelling.')
    expect(md).toContain('### [00:00] Opening')
    expect(md).toContain('### [01:05] Recall')
    expect(md).toContain('**What matters?**')
    expect(md).toContain('Context matters.')
    expect(md).toContain('**Simple string?**')
    expect(md).toContain('Yes.')
  })
})

describe('languages & studio-tools', () => {
  it('resolves language names including locale variants and fallbacks', () => {
    expect(LANGUAGE_CODES.en).toBe('English')
    expect(getLanguageName('en')).toBe('English')
    expect(getLanguageName('es-MX')).toBe('Español')
    expect(getLanguageName('pt_BR')).toBe('Português')
    expect(getLanguageName('zz')).toBe('ZZ')
    expect(getLanguageName('')).toBe('Unknown')
    expect(getLanguageName(null)).toBe('Unknown')
  })

  it('formats preset and custom Studio command labels', () => {
    expect(STUDIO_TOOLS.length).toBeGreaterThan(0)
    expect(formatCommandLabel('blog_post')).toBe('Blog Post')
    expect(formatCommandLabel('twitter_thread')).toBe('X Thread')
    expect(formatCommandLabel({ prompt: '  ' })).toBe('Custom Prompt')
    expect(formatCommandLabel({ prompt: 'Summarize key themes' })).toBe('Summarize key themes')
    const longPrompt = 'a'.repeat(80)
    const formatted = formatCommandLabel({ prompt: longPrompt })
    expect(formatted.length).toBe(64)
    expect(formatted.endsWith('...')).toBe(true)
  })
})

describe('MarkdownRenderer isSafeHref', () => {
  it('rejects protocol-relative // and /\\ URLs and unsafe schemes', () => {
    expect(isSafeHref('//evil.com')).toBe(false)
    expect(isSafeHref('/\\evil.com')).toBe(false)
    expect(isSafeHref('javascript:alert(1)')).toBe(false)
    expect(isSafeHref('data:text/html,<script>alert(1)</script>')).toBe(false)
    expect(isSafeHref('')).toBe(false)
  })

  it('allows relative paths, fragment links, http(s), and mailto URLs', () => {
    expect(isSafeHref('/explore')).toBe(true)
    expect(isSafeHref('#cite-1')).toBe(true)
    expect(isSafeHref('https://alphy.app/explore')).toBe(true)
    expect(isSafeHref('http://localhost:3000')).toBe(true)
    expect(isSafeHref('mailto:hello@alphy.app')).toBe(true)
  })
})

describe('topics taxonomy', () => {
  it('defines 10 domains and 40 canonical topics cleanly mapped', () => {
    expect(TOPIC_DOMAINS).toHaveLength(10)
    expect(TOPICS).toHaveLength(40)
    const groupedCount = Object.values(TOPICS_BY_DOMAIN).reduce((sum, list) => sum + list.length, 0)
    expect(groupedCount).toBe(40)
  })

  it('validates and formats both granular topics and parent domains', () => {
    expect(isValidTopicFilter('ai_ml')).toBe(true)
    expect(isValidTopicFilter('technology')).toBe(true)
    expect(isValidTopicFilter('  HISTORY  ')).toBe(true)
    expect(isValidTopicFilter('made_up')).toBe(false)
    expect(isValidTopicFilter('')).toBe(false)
    expect(isValidTopicFilter(null)).toBe(false)

    expect(getTopicLabel('ai_ml')).toBe('AI & Machine Learning')
    expect(getTopicLabel('technology')).toBeNull()
    expect(getDomainLabel('technology')).toBe('Technology & AI')
    expect(getTopicFilterLabel('technology')).toBe('Technology & AI')
    expect(getTopicFilterLabel('gaming_esports')).toBe('Gaming & Esports')
  })
})
