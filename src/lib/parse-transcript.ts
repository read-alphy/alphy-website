import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'

export interface TranscriptSegment {
  index: number
  startSeconds: number
  endSeconds: number
  timestamp: string
  text: string
}

interface RawCue {
  startSeconds: number
  endSeconds: number
  text: string
}

const TIME_RANGE_REGEX =
  /(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)/

const HTML_ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
}
const HTML_ENTITY_REGEX = /&(?:amp|lt|gt|quot|#39|nbsp);/g

function cleanSubtitleText(raw: string): string {
  return raw
    .replace(/\\h/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(HTML_ENTITY_REGEX, (entity) => HTML_ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim()
}

function parseRawSrtCues(raw: string): RawCue[] {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const blocks = normalized.split(/\n{2,}/)
  const cues: RawCue[] = []

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)

    if (lines.length === 0) {
      continue
    }
    if (lines[0].toUpperCase().startsWith('WEBVTT') || lines[0].startsWith('NOTE')) {
      continue
    }

    let timeLineIndex = -1
    let match: RegExpExecArray | null = null
    for (let i = 0; i < lines.length; i++) {
      const m = TIME_RANGE_REGEX.exec(lines[i])
      if (m) {
        timeLineIndex = i
        match = m
        break
      }
    }

    if (timeLineIndex === -1 || !match) {
      continue
    }

    const startSeconds = parseTimeToSeconds(match[1])
    const endSeconds = parseTimeToSeconds(match[2])
    if (startSeconds === null || endSeconds === null) {
      continue
    }

    const textLines = lines.slice(timeLineIndex + 1)
    const text = cleanSubtitleText(textLines.join(' '))
    if (!text) {
      continue
    }

    cues.push({
      startSeconds,
      endSeconds: Math.max(endSeconds, startSeconds),
      text,
    })
  }

  return cues
}

function groupCuesIntoSegments(cues: RawCue[]): TranscriptSegment[] {
  if (cues.length === 0) {
    return []
  }

  const segments: TranscriptSegment[] = []
  let buffer: RawCue[] = []
  let bufferCharCount = 0

  const flush = () => {
    if (buffer.length === 0) {
      return
    }
    const first = buffer[0]
    const last = buffer[buffer.length - 1]
    const joinedText = buffer
      .map((cue) => cue.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (joinedText) {
      segments.push({
        index: segments.length,
        startSeconds: first.startSeconds,
        endSeconds: last.endSeconds,
        timestamp: formatSeconds(first.startSeconds),
        text: joinedText,
      })
    }

    buffer = []
    bufferCharCount = 0
  }

  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i]
    const prev = buffer.length > 0 ? buffer[buffer.length - 1] : null

    if (prev && cue.startSeconds - prev.endSeconds > 6) {
      flush()
    }

    buffer.push(cue)
    bufferCharCount += cue.text.length + 1

    const endsSentence = /[.!?]["')\]]*$/.test(cue.text)
    const shouldFlush =
      buffer.length >= 10 ||
      bufferCharCount >= 420 ||
      (buffer.length >= 4 && endsSentence)

    if (shouldFlush) {
      flush()
    }
  }

  flush()
  return segments
}

export function parseTranscriptSegments(raw: string | null | undefined): TranscriptSegment[] {
  if (!raw || !raw.trim()) {
    return []
  }

  const cues = parseRawSrtCues(raw)
  if (cues.length > 0) {
    return groupCuesIntoSegments(cues)
  }

  // Plain-text fallback when transcript is not in SRT/VTT format
  const normalized = raw.replace(/\r\n?/g, '\n').trim()
  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => cleanSubtitleText(p))
    .filter((p) => p.length > 0)

  if (paragraphs.length === 1 && paragraphs[0].length > 500) {
    const lines = normalized
      .split('\n')
      .map((line) => cleanSubtitleText(line))
      .filter((line) => line.length > 0)
    if (lines.length > 1) {
      return lines.map((text, index) => ({
        index,
        startSeconds: 0,
        endSeconds: 0,
        timestamp: '',
        text,
      }))
    }
  }

  return paragraphs.map((text, index) => ({
    index,
    startSeconds: 0,
    endSeconds: 0,
    timestamp: '',
    text,
  }))
}
