function parseColonTime(trimmed: string): number | null {
  const firstColon = trimmed.indexOf(':')
  const secondColon = trimmed.indexOf(':', firstColon + 1)
  if (secondColon === -1) {
    const minsPart = trimmed.slice(0, firstColon)
    const secsPart = trimmed.slice(firstColon + 1).replace(',', '.')
    if (!minsPart || !secsPart) return null
    const mins = Number(minsPart)
    const secs = Number(secsPart)
    return Number.isFinite(mins) && Number.isFinite(secs) && mins >= 0 && secs >= 0
      ? mins * 60 + secs
      : null
  }

  // Reject 4+ segments
  if (trimmed.indexOf(':', secondColon + 1) !== -1) {
    return null
  }

  const hrsPart = trimmed.slice(0, firstColon)
  const minsPart = trimmed.slice(firstColon + 1, secondColon)
  const secsPart = trimmed.slice(secondColon + 1).replace(',', '.')
  if (!hrsPart || !minsPart || !secsPart) return null

  const hrs = Number(hrsPart)
  const mins = Number(minsPart)
  const secs = Number(secsPart)
  return Number.isFinite(hrs) &&
    Number.isFinite(mins) &&
    Number.isFinite(secs) &&
    hrs >= 0 &&
    mins >= 0 &&
    secs >= 0
    ? hrs * 3600 + mins * 60 + secs
    : null
}

export function parseTimeToSeconds(
  value: number | string | null | undefined,
): number | null {
  if (value === null || value === undefined) {
    return null
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }

  // Fast path: colon format MM:SS or HH:MM:SS (with optional "." or SRT "," decimals)
  if (trimmed.includes(':')) {
    return parseColonTime(trimmed)
  }

  // Plain numeric string (e.g. "0", "862", "862.5")
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
  }

  // ISO-8601 duration (e.g. "PT0S", "PT1H2M3.5S", "P1DT2H")
  const isoMatch = trimmed.match(
    /^P(?:(\d+)D)?T?(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/i,
  )
  if (
    isoMatch &&
    (isoMatch[1] !== undefined ||
      isoMatch[2] !== undefined ||
      isoMatch[3] !== undefined ||
      isoMatch[4] !== undefined)
  ) {
    const days = isoMatch[1] ? Number(isoMatch[1]) : 0
    const hours = isoMatch[2] ? Number(isoMatch[2]) : 0
    const minutes = isoMatch[3] ? Number(isoMatch[3]) : 0
    const seconds = isoMatch[4] ? Number(isoMatch[4]) : 0
    const total = days * 86400 + hours * 3600 + minutes * 60 + seconds
    return Number.isFinite(total) && total >= 0 ? total : null
  }

  // Compact human format: "1h2m3s", "14m22s", "45s"
  const compactMatch = trimmed.match(
    /^(?:(\d+(?:\.\d+)?)h)?(?:(\d+(?:\.\d+)?)m)?(?:(\d+(?:\.\d+)?)s)?$/i,
  )
  if (
    compactMatch &&
    (compactMatch[1] !== undefined ||
      compactMatch[2] !== undefined ||
      compactMatch[3] !== undefined)
  ) {
    const hours = compactMatch[1] ? Number(compactMatch[1]) : 0
    const minutes = compactMatch[2] ? Number(compactMatch[2]) : 0
    const seconds = compactMatch[3] ? Number(compactMatch[3]) : 0
    const total = hours * 3600 + minutes * 60 + seconds
    return Number.isFinite(total) && total >= 0 ? total : null
  }

  return null
}

export function formatSeconds(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return ''
  }

  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60

  const secStr = String(secs).padStart(2, '0')
  const minStr = String(mins).padStart(2, '0')

  if (hrs > 0) {
    return `${hrs}:${minStr}:${secStr}`
  }

  return `${minStr}:${secStr}`
}

export function countWords(chunks: readonly string[]): number {
  let count = 0
  for (let c = 0; c < chunks.length; c++) {
    const text = chunks[c]
    let inWord = false
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i)
      const isSpace =
        code === 32 ||
        code === 9 ||
        code === 10 ||
        code === 13 ||
        code === 12 ||
        code === 11 ||
        code === 160
      if (isSpace) {
        inWord = false
      } else if (!inWord) {
        inWord = true
        count += 1
      }
    }
  }
  return count
}

export function calculateReadTime(text: string, wpm = 210): number {
  const words = countWords([text])
  if (words === 0) {
    return 0
  }
  const safeWpm = wpm > 0 ? wpm : 210
  return Math.max(1, Math.ceil(words / safeWpm))
}
