import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LangContext, makeLangCtx } from '@/lib/langContext'
import { LANGS, type Lang } from '@/lib/i18n'

const STORAGE_KEY = 'naikidukaan_lang_v1'

function readStoredLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v && LANGS.some(l => l.code === v)) return v as Lang
  } catch {
    // storage unavailable (private mode) — fall back to English
  }
  return 'en'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readStoredLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const value = useMemo(() => {
    const setLang = (l: Lang) => {
      setLangState(l)
      try { localStorage.setItem(STORAGE_KEY, l) } catch { /* ignore */ }
    }
    return makeLangCtx(lang, setLang)
  }, [lang])

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}
