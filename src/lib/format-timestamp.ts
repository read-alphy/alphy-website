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

  // Colon format: MM:SS, HH:MM:SS, with optional decimal "." or SRT comma ","
  if (trimmed.includes(':')) {
    const normalized = trimmed.replace(',', '.')
    const parts = normalized.split(':')
    if (parts.length === 2 || parts.length === 3) {
      const nums = parts.map((p) => Number(p))
      if (nums.every((n) => Number.isFinite(n) && n >= 0)) {
        if (nums.length === 2) {
          return nums[0] * 60 + nums[1]
        }
        return nums[0] * 3600 + nums[1] * 60 + nums[2]
      }
    }
    return null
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

export function calculateReadTime(text: string, wpm = 210): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  if (words === 0) {
    return 0
  }
  const safeWpm = wpm > 0 ? wpm : 210
  return Math.max(1, Math.ceil(words / safeWpm))
}
