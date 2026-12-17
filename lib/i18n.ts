import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import deText from '../locales/de.json'
import enText from '../locales/en.json'
import esText from '../locales/es.json'
import frText from '../locales/fr.json'
import jaText from '../locales/ja.json'
import koText from '../locales/ko.json'
import ruText from '../locales/ru.json'
import viText from '../locales/vi.json'
import zhHansText from '../locales/zh_Hans.json'
import zhHantText from '../locales/zh_Hant.json'
import type { Locale } from 'expo-localization'
import {
  normalizeI18nLanguage,
  resolveI18nLanguage,
  supportedI18nLanguages,
  type SupportedI18nLanguage,
} from './language'
export { normalizeI18nLanguage, supportedI18nLanguages, type SupportedI18nLanguage } from './language'

const resources: Record<SupportedI18nLanguage, { translation: any }> = {
  de: {
    translation: deText,
  },
  en: {
    translation: enText,
  },
  es: {
    translation: esText,
  },
  fr: {
    translation: frText,
  },
  ja: {
    translation: jaText,
  },
  ko: {
    translation: koText,
  },
  ru: {
    translation: ruText,
  },
  vi: {
    translation: viText,
  },
  zh_Hans: {
    translation: zhHansText,
  },
  zh_Hant: {
    translation: zhHantText,
  },
}

export const resolveI18nLanguageFromExpoLocale = (locale?: Locale): SupportedI18nLanguage | undefined => {
  return resolveI18nLanguage(locale?.languageCode, locale?.languageScriptCode, locale?.regionCode)
}

// eslint-disable-next-line import/no-named-as-default-member
void i18n.use(initReactI18next).init({
  /* debug: true, */
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
  supportedLngs: Object.keys(resources),
  resources,
})
