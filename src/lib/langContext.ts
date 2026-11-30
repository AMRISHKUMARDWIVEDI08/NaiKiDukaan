import { createContext, useContext } from 'react'
import { DICT, SERVICE_NAMES, type DictKey, type Lang } from '@/lib/i18n'
import type { Service } from '@/types'

export interface LangCtx {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: DictKey) => string
  svcName: (service: Service) => string
}

const fallback: LangCtx = {
  lang: 'en',
  setLang: () => {},
  t: key => DICT[key].en,
  svcName: s => s.name,
}

export const LangContext = createContext<LangCtx>(fallback)

export function useLang(): LangCtx {
  return useContext(LangContext)
}

export function makeLangCtx(lang: Lang, setLang: (l: Lang) => void): LangCtx {
  return {
    lang,
    setLang,
    t: key => DICT[key][lang],
    svcName: s => SERVICE_NAMES[s.id]?.[lang] ?? s.name,
  }
}
