import { formatSeconds, parseTimeToSeconds } from '@/lib/format-timestamp'
import { getExternalSourceUrl } from '@/lib/media-url'
import { type TranscriptSegment } from '@/lib/parse-transcript'
import {
  type ChapterSummary,
  type SourceDetail,
  type SummaryContentShape,
  type SummaryItem,
} from '@/types/api'

export function sanitizeFilename(input: string): string {
  const cleaned = input
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96)

  return cleaned || 'alphy-export'
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8',
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return
  }

  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function buildTimestampedTxt(segments: TranscriptSegment[]): string {
  return segments
    .map((segment) => {
      const prefix = segment.timestamp ? `[${segment.timestamp}] ` : ''
      return `${prefix}${segment.text}`
    })
    .join('\n\n')
}

export function buildPlainTxt(segments: TranscriptSegment[]): string {
  return segments.map((segment) => segment.text).join('\n\n')
}

function normalizeChapters(content: SummaryContentShape | null | undefined): ChapterSummary[] {
  if (!content) {
    return []
  }

  if (typeof content === 'string') {
    return [{ summary: content }]
  }

  if (Array.isArray(content)) {
    if (content.length === 0) {
      return []
    }
    if (typeof content[0] === 'string') {
      return [{ summary: content as string[] }]
    }
    return content as ChapterSummary[]
  }

  return Object.values(content)
}

export function buildMarkdownExport(params: {
  source: SourceDetail
  summary?: SummaryItem | null
  segments: TranscriptSegment[]
}): string {
  const { source, summary, segments } = params
  const lines: string[] = []

  lines.push(`# ${source.title || 'Untitled Source'}`)
  lines.push('')

  const metaLines: string[] = []
  if (source.creator_name) {
    metaLines.push(`- **Creator:** ${source.creator_name}`)
  }
  const externalUrl = getExternalSourceUrl(source.source_type, source.source_id)
  if (externalUrl) {
    metaLines.push(`- **Source:** ${externalUrl}`)
  }
  if (source.source_mins !== null && source.source_mins !== undefined) {
    metaLines.push(`- **Duration:** ${Math.round(source.source_mins)} min`)
  }
  if (summary?.lang) {
    metaLines.push(`- **Language:** ${summary.lang}`)
  }

  if (metaLines.length > 0) {
    lines.push(...metaLines)
    lines.push('')
  }

  if (summary?.key_takeaways && summary.key_takeaways.length > 0) {
    lines.push('## Key Takeaways')
    lines.push('')
    for (const takeaway of summary.key_takeaways) {
      const trimmed = takeaway.trim()
      if (trimmed) {
        lines.push(`- ${trimmed}`)
      }
    }
    lines.push('')
  }

  const summaryContent = summary?.summary_prettified ?? summary?.summary ?? null
  const chapters = normalizeChapters(summaryContent)
  if (chapters.length > 0) {
    lines.push('## Summary')
    lines.push('')

    for (const chapter of chapters) {
      const secs = parseTimeToSeconds(chapter.at)
      const timeTag = secs !== null ? `[${formatSeconds(secs)}]` : ''
      const headingText = [timeTag, chapter.title?.trim()].filter(Boolean).join(' ')
      if (headingText) {
        lines.push(`### ${headingText}`)
        lines.push('')
      }

      if (Array.isArray(chapter.summary)) {
        for (const bullet of chapter.summary) {
          const trimmed = bullet.trim()
          if (trimmed) {
            lines.push(`- ${trimmed}`)
          }
        }
        lines.push('')
      } else if (typeof chapter.summary === 'string' && chapter.summary.trim()) {
        lines.push(chapter.summary.trim())
        lines.push('')
      }
    }
  }

  if (summary?.key_qa && Object.keys(summary.key_qa).length > 0) {
    lines.push('## Key Q&A')
    lines.push('')
    for (const [question, answer] of Object.entries(summary.key_qa)) {
      const text = typeof answer === 'string' ? answer : (answer?.answer ?? '')
      if (question.trim() && text.trim()) {
        lines.push(`**${question.trim()}**`)
        lines.push('')
        lines.push(text.trim())
        lines.push('')
      }
    }
  }

  if (segments.length > 0) {
    lines.push('## Transcript')
    lines.push('')
    lines.push(buildTimestampedTxt(segments))
    lines.push('')
  }

  return lines.join('\n').trimEnd() + '\n'
}
