import * as React from 'react'

import { cn } from '@/lib/utils'

export interface MarkdownRendererProps {
  content: string
  className?: string
}

const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*$/
const HR_RE = /^(?:[-*_]\s*){3,}$/
const UL_RE = /^[-*+]\s+(.*)$/
const OL_RE = /^\d+\.\s+(.*)$/
const TABLE_SEP_RE = /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?$/
const FENCE_RE = /^```([^\s`]*)\s*$/

export function isSafeHref(href: string): boolean {
  const trimmed = href.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return false
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true
  return /^(?:https?|mailto):/i.test(trimmed)
}

function unescapeBrackets(text: string): string {
  return text.replace(/\\([[\]\\])/g, '$1')
}

function parseLinkAt(
  text: string,
  start: number,
): { label: string; href: string; end: number } | null {
  if (text[start] !== '[') return null
  let i = start + 1
  let depth = 1
  while (i < text.length && depth > 0) {
    if (text[i] === '\\' && i + 1 < text.length) {
      i += 2
      continue
    }
    if (text[i] === '[') depth += 1
    else if (text[i] === ']') depth -= 1
    i += 1
  }
  if (depth !== 0 || text[i] !== '(') return null

  const label = unescapeBrackets(text.slice(start + 1, i - 1))
  let j = i + 1
  let parenDepth = 1
  while (j < text.length && parenDepth > 0) {
    if (text[j] === '\\' && j + 1 < text.length) {
      j += 2
      continue
    }
    if (text[j] === '(') parenDepth += 1
    else if (text[j] === ')') parenDepth -= 1
    j += 1
  }
  if (parenDepth !== 0) return null

  const href = text.slice(i + 1, j - 1).trim()
  return { label, href, end: j }
}

function renderInline(text: string, keyPrefix = 'i', inLink = false): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let i = 0
  let buf = ''
  let keyIdx = 0

  const flush = () => {
    if (buf) {
      nodes.push(buf)
      buf = ''
    }
  }

  while (i < text.length) {
    const ch = text[i]

    // Inline code: `code`
    if (ch === '`') {
      const end = text.indexOf('`', i + 1)
      if (end !== -1) {
        flush()
        nodes.push(<code key={`${keyPrefix}-c-${keyIdx++}`}>{text.slice(i + 1, end)}</code>)
        i = end + 1
        continue
      }
    }

    // Link: [label](href) including [\[1\]](#cite-1) and [[1]](#cite-1)
    if (ch === '[') {
      const link = parseLinkAt(text, i)
      if (link) {
        flush()
        const k = `${keyPrefix}-a-${keyIdx++}`
        if (!inLink && isSafeHref(link.href)) {
          const isExternal = /^https?:\/\//i.test(link.href)
          nodes.push(
            <a
              key={k}
              href={link.href}
              {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              {renderInline(link.label, k, true)}
            </a>,
          )
        } else if (inLink) {
          nodes.push(...renderInline(link.label, k, true))
        } else {
          nodes.push(link.label)
        }
        i = link.end
        continue
      }
    }

    // Bold: **text** or __text__
    if ((ch === '*' && text[i + 1] === '*') || (ch === '_' && text[i + 1] === '_')) {
      const delim = text.slice(i, i + 2)
      const end = text.indexOf(delim, i + 2)
      if (end > i + 2) {
        flush()
        const k = `${keyPrefix}-b-${keyIdx++}`
        nodes.push(<strong key={k}>{renderInline(text.slice(i + 2, end), k, inLink)}</strong>)
        i = end + 2
        continue
      }
    }

    // Strikethrough: ~~text~~
    if (ch === '~' && text[i + 1] === '~') {
      const end = text.indexOf('~~', i + 2)
      if (end > i + 2) {
        flush()
        const k = `${keyPrefix}-s-${keyIdx++}`
        nodes.push(<del key={k}>{renderInline(text.slice(i + 2, end), k, inLink)}</del>)
        i = end + 2
        continue
      }
    }

    // Italic: *text* or word-bounded _text_
    if (ch === '*' && text[i + 1] !== '*' && text[i + 1] !== ' ') {
      const end = text.indexOf('*', i + 1)
      if (end > i + 1 && text[end - 1] !== ' ') {
        flush()
        const k = `${keyPrefix}-e-${keyIdx++}`
        nodes.push(<em key={k}>{renderInline(text.slice(i + 1, end), k, inLink)}</em>)
        i = end + 1
        continue
      }
    }
    if (
      ch === '_' &&
      text[i + 1] !== '_' &&
      text[i + 1] !== ' ' &&
      (i === 0 || !/[A-Za-z0-9]/.test(text[i - 1]))
    ) {
      const end = text.indexOf('_', i + 1)
      if (
        end > i + 1 &&
        text[end - 1] !== ' ' &&
        (end + 1 >= text.length || !/[A-Za-z0-9]/.test(text[end + 1]))
      ) {
        flush()
        const k = `${keyPrefix}-e-${keyIdx++}`
        nodes.push(<em key={k}>{renderInline(text.slice(i + 1, end), k, inLink)}</em>)
        i = end + 1
        continue
      }
    }

    // Backslash escape for punctuation
    if (ch === '\\' && i + 1 < text.length && /[\\`*_{}[\]()#+\-.!~]/.test(text[i + 1])) {
      buf += text[i + 1]
      i += 2
      continue
    }

    buf += ch
    i += 1
  }

  flush()
  return nodes
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split('|').map((cell) => cell.trim())
}

function splitMarkdownBlocks(content: string): string[] {
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  const blocks: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // Fenced code block
    if (FENCE_RE.test(trimmed)) {
      const chunk: string[] = [line]
      i += 1
      while (i < lines.length) {
        chunk.push(lines[i])
        if (lines[i].trim().startsWith('```')) {
          i += 1
          break
        }
        i += 1
      }
      blocks.push(chunk.join('\n'))
      continue
    }

    // Single-line heading or horizontal rule
    if (HEADING_RE.test(trimmed) || HR_RE.test(trimmed)) {
      blocks.push(trimmed)
      i += 1
      continue
    }

    // GFM table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      TABLE_SEP_RE.test(lines[i + 1].trim())
    ) {
      const chunk: string[] = [line, lines[i + 1]]
      i += 2
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        chunk.push(lines[i])
        i += 1
      }
      blocks.push(chunk.join('\n'))
      continue
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const chunk: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        chunk.push(lines[i])
        i += 1
      }
      blocks.push(chunk.join('\n'))
      continue
    }

    // Unordered list
    if (UL_RE.test(trimmed)) {
      const chunk: string[] = []
      while (i < lines.length && UL_RE.test(lines[i].trim())) {
        chunk.push(lines[i].trim())
        i += 1
      }
      blocks.push(chunk.join('\n'))
      continue
    }

    // Ordered list
    if (OL_RE.test(trimmed)) {
      const chunk: string[] = []
      while (i < lines.length && OL_RE.test(lines[i].trim())) {
        chunk.push(lines[i].trim())
        i += 1
      }
      blocks.push(chunk.join('\n'))
      continue
    }

    // Paragraph
    const chunk: string[] = []
    while (i < lines.length) {
      const cur = lines[i].trim()
      if (
        !cur ||
        FENCE_RE.test(cur) ||
        HEADING_RE.test(cur) ||
        HR_RE.test(cur) ||
        cur.startsWith('>') ||
        UL_RE.test(cur) ||
        OL_RE.test(cur) ||
        (cur.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1].trim()))
      ) {
        break
      }
      chunk.push(cur)
      i += 1
    }
    if (chunk.length > 0) {
      blocks.push(chunk.join('\n'))
    }
  }

  return blocks
}

const MarkdownBlock = React.memo(function MarkdownBlock({ block }: { block: string }) {
  const lines = block.split('\n')
  const first = lines[0].trim()

  // Fenced code block
  const fenceMatch = FENCE_RE.exec(first)
  if (fenceMatch) {
    const lang = fenceMatch[1]
    const hasClosing = lines.length > 1 && lines[lines.length - 1].trim().startsWith('```')
    const codeLines = hasClosing ? lines.slice(1, -1) : lines.slice(1)
    return (
      <pre>
        <code className={lang ? `language-${lang}` : undefined}>{codeLines.join('\n')}</code>
      </pre>
    )
  }

  // Heading
  const headingMatch = HEADING_RE.exec(first)
  if (headingMatch && lines.length === 1) {
    const level = headingMatch[1].length
    const children = renderInline(headingMatch[2], `h${level}`)
    switch (level) {
      case 1:
        return <h1>{children}</h1>
      case 2:
        return <h2>{children}</h2>
      case 3:
        return <h3>{children}</h3>
      case 4:
        return <h4>{children}</h4>
      case 5:
        return <h5>{children}</h5>
      default:
        return <h6>{children}</h6>
    }
  }

  // Horizontal rule
  if (HR_RE.test(first) && lines.length === 1) {
    return <hr />
  }

  // GFM Table
  if (lines.length >= 2 && TABLE_SEP_RE.test(lines[1].trim())) {
    const headers = splitTableCells(lines[0])
    const alignments = splitTableCells(lines[1]).map((sep) => {
      if (sep.startsWith(':') && sep.endsWith(':')) return 'center' as const
      if (sep.endsWith(':')) return 'right' as const
      return 'left' as const
    })
    const rows = lines.slice(2).map(splitTableCells)
    return (
      <table>
        <thead>
          <tr>
            {headers.map((cell, idx) => (
              <th key={idx} style={{ textAlign: alignments[idx] }}>
                {renderInline(cell, `th-${idx}`)}
              </th>
            ))}
          </tr>
        </thead>
        {rows.length > 0 && (
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx}>
                {headers.map((_, cIdx) => (
                  <td key={cIdx} style={{ textAlign: alignments[cIdx] }}>
                    {renderInline(row[cIdx] ?? '', `td-${rIdx}-${cIdx}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        )}
      </table>
    )
  }

  // Blockquote
  if (first.startsWith('>')) {
    const quoteText = lines.map((l) => l.trim().replace(/^>\s?/, '')).join('\n')
    const innerBlocks = splitMarkdownBlocks(quoteText)
    return (
      <blockquote>
        {innerBlocks.map((inner, idx) => (
          <MarkdownBlock key={idx} block={inner} />
        ))}
      </blockquote>
    )
  }

  // Unordered list
  if (UL_RE.test(first)) {
    return (
      <ul>
        {lines.map((line, idx) => {
          const m = UL_RE.exec(line.trim())
          return <li key={idx}>{renderInline(m ? m[1] : line, `ul-${idx}`)}</li>
        })}
      </ul>
    )
  }

  // Ordered list
  if (OL_RE.test(first)) {
    return (
      <ol>
        {lines.map((line, idx) => {
          const m = OL_RE.exec(line.trim())
          return <li key={idx}>{renderInline(m ? m[1] : line, `ol-${idx}`)}</li>
        })}
      </ol>
    )
  }

  // Paragraph
  return <p>{renderInline(lines.join(' '), 'p')}</p>
})

export const MarkdownRenderer = React.memo(function MarkdownRenderer({
  content,
  className,
}: MarkdownRendererProps) {
  const blocks = React.useMemo(() => splitMarkdownBlocks(content), [content])

  return (
    <div
      className={cn(
        'prose prose-neutral dark:prose-invert max-w-none prose-headings:font-semibold prose-a:text-primary prose-code:font-mono prose-code:text-[0.875em]',
        className,
      )}
    >
      {blocks.map((block, index) => (
        <MarkdownBlock key={index} block={block} />
      ))}
    </div>
  )
})
