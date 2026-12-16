export const supportedI18nLanguages = [
  'de',
  'en',
  'es',
  'fr',
  'ja',
  'ko',
  'ru',
  'vi',
  'zh_Hans',
  'zh_Hant',
] as const

export type SupportedI18nLanguage = (typeof supportedI18nLanguages)[number]

export const languageNativeNames: Record<SupportedI18nLanguage, string> = {
  de: 'Deutsch',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  ja: '日本語',
  ko: '한국어',
  ru: 'Русский',
  vi: 'Tiếng Việt',
  zh_Hans: '简体中文',
  zh_Hant: '繁體中文',
}

const isSupportedLanguage = (value?: string | null): value is SupportedI18nLanguage =>
  Boolean(value && supportedI18nLanguages.includes(value as SupportedI18nLanguage))

export function resolveI18nLanguage(
  language?: string | null,
  script?: string | null,
  region?: string | null,
): SupportedI18nLanguage | undefined {
  if (!language) return undefined
  if (language === 'jp') return 'ja'
  if (language === 'zh') {
    if (script === 'Hans' || script === 'Hant') return `zh_${script}`
    const normalizedRegion = region?.toUpperCase()
    return normalizedRegion === 'TW' || normalizedRegion === 'HK' || normalizedRegion === 'MO' ? 'zh_Hant' : 'zh_Hans'
  }
  return isSupportedLanguage(language) ? language : undefined
}

export const normalizeI18nLanguage = (value?: string | null): SupportedI18nLanguage | null => {
  if (value == null) return null
  if (value === 'jp') return 'ja'
  return isSupportedLanguage(value) ? value : null
}
