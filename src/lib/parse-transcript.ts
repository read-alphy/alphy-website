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
const MULTI_WS_REGEX = /\s{2,}/g

function cleanSubtitleText(raw: string): string {
  let out = raw
  if (out.includes('\\')) {
    out = out.replace(/\\h/gi, ' ')
  }
  if (out.includes('<')) {
    out = out.replace(/<[^>]+>/g, '')
  }
  if (out.includes('&')) {
    out = out.replace(HTML_ENTITY_REGEX, (entity) => HTML_ENTITIES[entity] ?? entity)
  }
  if (out.includes('\t') || out.includes('\r') || out.includes('\n')) {
    out = out.replace(/\s+/g, ' ').trim()
  } else if (out.includes('  ')) {
    out = out.replace(MULTI_WS_REGEX, ' ').trim()
  } else {
    out = out.trim()
  }
  return out
}

/** Fast parser for standard 12-char SRT timestamps `HH:MM:SS,mmm` (or `.mmm`). */
function parseFastSrtTimestamp(s: string, offset: number): number | null {
  if (offset + 12 > s.length) return null
  if (
    s.charCodeAt(offset + 2) !== 58 || // :
    s.charCodeAt(offset + 5) !== 58 || // :
    (s.charCodeAt(offset + 8) !== 44 && s.charCodeAt(offset + 8) !== 46) // , or .
  ) {
    return null
  }
  const h = (s.charCodeAt(offset) - 48) * 10 + (s.charCodeAt(offset + 1) - 48)
  const m = (s.charCodeAt(offset + 3) - 48) * 10 + (s.charCodeAt(offset + 4) - 48)
  const sec = (s.charCodeAt(offset + 6) - 48) * 10 + (s.charCodeAt(offset + 7) - 48)
  const ms =
    (s.charCodeAt(offset + 9) - 48) * 100 +
    (s.charCodeAt(offset + 10) - 48) * 10 +
    (s.charCodeAt(offset + 11) - 48)
  if (
    h < 0 || h > 99 ||
    m < 0 || m > 59 ||
    sec < 0 || sec > 59 ||
    ms < 0 || ms > 999
  ) {
    return null
  }
  return h * 3600 + m * 60 + sec + ms / 1000
}

function parseTimeRangeLine(line: string): [number, number] | null {
  // Hot path: canonical 29-char SRT line `00:01:05,000 --> 00:01:12,000`
  if (
    line.length === 29 &&
    line.charCodeAt(12) === 32 &&
    line.charCodeAt(13) === 45 &&
    line.charCodeAt(14) === 45 &&
    line.charCodeAt(15) === 62 &&
    line.charCodeAt(16) === 32
  ) {
    const start = parseFastSrtTimestamp(line, 0)
    const end = parseFastSrtTimestamp(line, 17)
    if (start !== null && end !== null) {
      return [start, end]
    }
  }

  const m = TIME_RANGE_REGEX.exec(line)
  if (!m) return null
  const start = parseTimeToSeconds(m[1])
  const end = parseTimeToSeconds(m[2])
  if (start === null || end === null) return null
  return [start, end]
}

/** Single-pass SRT/VTT cue scanner avoiding multi-pass split/map/filter allocations. */
function parseRawSrtCues(raw: string): RawCue[] {
  const len = raw.length
  let pos = raw.charCodeAt(0) === 0xfeff ? 1 : 0
  const cues: RawCue[] = []

  let blockStart = -1
  let blockEnd = -1
  let skipBlock = false
  let textBuf = ''

  const flushCue = () => {
    if (blockStart !== -1 && textBuf) {
      const cleaned = cleanSubtitleText(textBuf)
      if (cleaned) {
        cues.push({
          startSeconds: blockStart,
          endSeconds: blockEnd >= blockStart ? blockEnd : blockStart,
          text: cleaned,
        })
      }
    }
    blockStart = -1
    blockEnd = -1
    skipBlock = false
    textBuf = ''
  }

  while (pos < len) {
    let lineEnd = raw.indexOf('\n', pos)
    if (lineEnd === -1) lineEnd = len
    let endTrim = lineEnd
    if (endTrim > pos && raw.charCodeAt(endTrim - 1) === 13) {
      endTrim -= 1
    }

    // Trim leading/trailing ASCII whitespace without allocating unless needed
    let startTrim = pos
    while (startTrim < endTrim && raw.charCodeAt(startTrim) <= 32) startTrim += 1
    while (endTrim > startTrim && raw.charCodeAt(endTrim - 1) <= 32) endTrim -= 1

    pos = lineEnd + 1

    if (startTrim === endTrim) {
      flushCue()
      continue
    }

    if (skipBlock) continue

    const line = raw.slice(startTrim, endTrim)

    if (blockStart === -1) {
      if (line.startsWith('NOTE') || line.toUpperCase().startsWith('WEBVTT')) {
        skipBlock = true
        continue
      }
      if (line.includes('-->')) {
        const range = parseTimeRangeLine(line)
        if (range) {
          blockStart = range[0]
          blockEnd = range[1]
        }
      }
      continue
    }

    textBuf = textBuf ? `${textBuf} ${line}` : line
  }

  flushCue()
  return cues
}

function groupCuesIntoSegments(cues: RawCue[]): TranscriptSegment[] {
  if (cues.length === 0) {
    return []
  }

  const segments: TranscriptSegment[] = []
  let firstStart = 0
  let lastEnd = 0
  let count = 0
  let text = ''

  const flush = () => {
    if (count === 0) return
    if (text) {
      segments.push({
        index: segments.length,
        startSeconds: firstStart,
        endSeconds: lastEnd,
        timestamp: formatSeconds(firstStart),
        text,
      })
    }
    count = 0
    text = ''
  }

  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i]

    if (count > 0 && cue.startSeconds - lastEnd > 6) {
      flush()
    }

    if (count === 0) {
      firstStart = cue.startSeconds
      text = cue.text
    } else {
      text = `${text} ${cue.text}`
    }
    lastEnd = cue.endSeconds
    count += 1

    const lastChar = cue.text.charCodeAt(cue.text.length - 1)
    const endsSentence =
      lastChar === 46 || // .
      lastChar === 33 || // !
      lastChar === 63 || // ?
      /[.!?]["')\]]*$/.test(cue.text)

    if (count >= 10 || text.length >= 420 || (count >= 4 && endsSentence)) {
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

  if (raw.includes('-->')) {
    const cues = parseRawSrtCues(raw)
    if (cues.length > 0) {
      return groupCuesIntoSegments(cues)
    }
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
