export const LANGUAGE_CODES: Record<string, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  pt: 'Português',
  nl: 'Nederlands',
  pl: 'Polski',
  ru: 'Русский',
  ja: '日本語',
  ko: '한국어',
  zh: '中文',
  ar: 'العربية',
  hi: 'हिन्दी',
  tr: 'Türkçe',
  vi: 'Tiếng Việt',
  th: 'ไทย',
  id: 'Bahasa Indonesia',
  ms: 'Bahasa Melayu',
  tl: 'Tagalog',
  sv: 'Svenska',
  da: 'Dansk',
  no: 'Norsk',
  fi: 'Suomi',
  cs: 'Čeština',
  sk: 'Slovenčina',
  hu: 'Magyar',
  ro: 'Română',
  bg: 'Български',
  uk: 'Українська',
  el: 'Ελληνικά',
  he: 'עברית',
  fa: 'فارسی',
  ur: 'اردو',
  bn: 'বাংলা',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  mr: 'मराठी',
  gu: 'ગુજરાતી',
  kn: 'ಕನ್ನಡ',
  ml: 'മലയാളം',
  pa: 'ਪੰਜਾਬੀ',
  sw: 'Kiswahili',
  af: 'Afrikaans',
  ca: 'Català',
  hr: 'Hrvatski',
  sr: 'Српски',
  sl: 'Slovenščina',
  et: 'Eesti',
  lv: 'Latviešu',
  lt: 'Lietuvių',
  is: 'Íslenska',
  cy: 'Cymraeg',
  ga: 'Gaeilge',
  mt: 'Malti',
}

export function getLanguageName(code?: string | null): string {
  if (!code || !code.trim()) {
    return 'Unknown'
  }
  const normalized = code.trim().toLowerCase()
  if (LANGUAGE_CODES[normalized]) {
    return LANGUAGE_CODES[normalized]
  }
  const base = normalized.split(/[-_]/)[0]
  if (base && LANGUAGE_CODES[base]) {
    return LANGUAGE_CODES[base]
  }
  return code.toUpperCase()
}

// Large languages first, then the rest by name.
const MAJOR_LANGUAGES = ['en', 'zh', 'es', 'de', 'fr', 'pt', 'hi', 'ar', 'ru', 'ja', 'tr', 'ko', 'id']

export const LANGUAGE_OPTIONS: [code: string, name: string][] = [
  ...MAJOR_LANGUAGES.map((code): [string, string] => [code, LANGUAGE_CODES[code]]),
  ...Object.entries(LANGUAGE_CODES)
    .filter(([code]) => !MAJOR_LANGUAGES.includes(code))
    .sort((a, b) => a[1].localeCompare(b[1])),
]
