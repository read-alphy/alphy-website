function sanitizeHost(raw: string | undefined): string {
  const value = (raw ?? '').trim()
  if (!value) {
    return 'api.alphy.app'
  }
  return value.replace(/^https?:\/\//i, '').replace(/\/+$/, '')
}

function isLocalHost(host: string): boolean {
  const normalized = host.toLowerCase()
  return (
    normalized.startsWith('localhost') ||
    normalized.startsWith('127.0.0.1') ||
    normalized.startsWith('0.0.0.0') ||
    normalized.startsWith('[::1]')
  )
}

const rawHost = process.env.NEXT_PUBLIC_REACT_APP_API_HOST || process.env.NEXT_PUBLIC_API_HOST

export const API_HOST: string = sanitizeHost(rawHost)
export const API_SSL: boolean = rawHost
  ? rawHost.toLowerCase().startsWith('http://')
    ? false
    : rawHost.toLowerCase().startsWith('https://')
      ? true
      : !isLocalHost(API_HOST)
  : true

export const API_URL: string = `${API_SSL ? 'https' : 'http'}://${API_HOST}`
export const WS_URL: string = `${API_SSL ? 'wss' : 'ws'}://${API_HOST}`
export const SITE_URL: string = (process.env.NEXT_PUBLIC_SITE_URL || 'https://alphy.app')
  .trim()
  .replace(/\/+$/, '')
